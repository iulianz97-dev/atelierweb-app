'use strict';

/**
 * Atelier Web v5.1 — Fundație Operațională & Siguranță (Atomic I/O, DLQ, Quiet Hours, Idempotență, Snapshot-uri SHA-256, Feature Flags)
 * Proiectat pentru hosting românesc persistent (VPS Linux + PM2 / cPanel Node.js) și 100% compatibil Render.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT_DIR = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const KNOWLEDGE_DIR = path.join(DATA_DIR, 'knowledge');
const QUEUE_DIR = path.join(DATA_DIR, 'queue');
const CONTRACTS_DIR = path.join(DATA_DIR, 'contracts');
const RETRY_FILE = path.join(QUEUE_DIR, 'retry_queue.json');
const DLQ_FILE = path.join(QUEUE_DIR, 'dead_letter.ndjson');
const UNANSWERED_FILE = path.join(QUEUE_DIR, 'unanswered_questions.ndjson');
const IDEMPOTENCY_FILE = path.join(QUEUE_DIR, 'idempotency.json');
const ANAF_CACHE_FILE = path.join(DATA_DIR, 'anaf_cache.json');
const HEALTH_LOG_FILE = path.join(QUEUE_DIR, 'system_events.ndjson');

for (const d of [DATA_DIR, KNOWLEDGE_DIR, QUEUE_DIR, CONTRACTS_DIR]) {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
}

// Feature Flags (additive-only — controlabile prin variabile de mediu .env)
function envFlag(name, defaultVal = true) {
  const v = process.env[name];
  if (v === undefined || v === '') return defaultVal;
  return !['0', 'false', 'off', 'no'].includes(String(v).toLowerCase().trim());
}

function getFeatureFlags() {
  return {
    ENABLE_TEAM_AI_CHAT: envFlag('ENABLE_TEAM_AI_CHAT', true),
    ENABLE_PORTAL_PAYMENT_GATE: envFlag('ENABLE_PORTAL_PAYMENT_GATE', true),
    ENABLE_QUIET_HOURS: envFlag('ENABLE_QUIET_HOURS', true),
    ENABLE_BOT_RADAR_FILTER: envFlag('ENABLE_BOT_RADAR_FILTER', true),
    ENABLE_IMMUTABLE_CONTRACTS: envFlag('ENABLE_IMMUTABLE_CONTRACTS', true),
    ENABLE_SLA_SHIELD: envFlag('ENABLE_SLA_SHIELD', true),
    ENABLE_CHURN_RADAR: envFlag('ENABLE_CHURN_RADAR', true),
    ENABLE_OFERTA_VIE: envFlag('ENABLE_OFERTA_VIE', true)
  };
}

// Validare strictă căi & identificatori (anti Path Traversal)
function sanitizeSlug(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 80);
}

function sanitizeToken(raw) {
  return String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
}

function isPathInside(baseDir, targetPath) {
  const resolvedBase = path.resolve(baseDir) + path.sep;
  const resolvedTarget = path.resolve(targetPath);
  return resolvedTarget.startsWith(resolvedBase) || resolvedTarget === path.resolve(baseDir);
}

// Scriere atomică (.tmp -> rename) + protecție anti-suprascriere fișier gol
function writeJsonAtomic(filePath, data, { guardShrink = false } = {}) {
  const serialized = JSON.stringify(data, null, 2);
  if (guardShrink && fs.existsSync(filePath)) {
    const prevSize = fs.statSync(filePath).size;
    // Protecție: dacă un fișier cu date (>500B) scade brusc la array gol [], salvăm copie de urgență
    if (prevSize > 500 && serialized.length < 10) {
      const safetyCopy = `${filePath}.bak_${Date.now()}`;
      try { fs.copyFileSync(filePath, safetyCopy); } catch {}
      appendNdjson(HEALTH_LOG_FILE, { type: 'SHRINK_GUARD_BACKUP', file: path.basename(filePath), prevSize, newSize: serialized.length });
    }
  }
  const tmpPath = `${filePath}.tmp_${process.pid}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  fs.writeFileSync(tmpPath, serialized, 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function appendNdjson(filePath, obj) {
  try {
    const line = JSON.stringify({ at: new Date().toISOString(), ...obj }) + '\n';
    fs.appendFileSync(filePath, line, 'utf8');
  } catch {}
}

function readNdjson(filePath, limit = 50) {
  try {
    if (!fs.existsSync(filePath)) return [];
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/).filter(Boolean);
    return lines.slice(-limit).reverse().map(l => {
      try { return JSON.parse(l); } catch { return null; }
    }).filter(Boolean);
  } catch {
    return [];
  }
}

// Fereastră de liniște (Quiet Hours: 20:30 – 08:30 ora României)
function isQuietHours(date = new Date()) {
  if (!getFeatureFlags().ENABLE_QUIET_HOURS) return false;
  try {
    const roStr = date.toLocaleTimeString('en-GB', { timeZone: 'Europe/Bucharest', hour12: false });
    const [h, m] = roStr.split(':').map(Number);
    const mins = h * 60 + m;
    return mins >= (20 * 60 + 30) || mins < (8 * 60 + 30);
  } catch {
    const h = date.getHours();
    return h >= 21 || h < 8;
  }
}

// Idempotență (previne mesaje/facturi/acceptări duplicate)
function checkIdempotency(key, ttlHours = 24) {
  const store = readJsonSafe(IDEMPOTENCY_FILE, {});
  const now = Date.now();
  if (store[key] && (now - store[key]) < ttlHours * 3600 * 1000) {
    return true; // deja procesat
  }
  store[key] = now;
  // Curățare intrări expirate
  for (const k of Object.keys(store)) {
    if (now - store[k] > 7 * 86400 * 1000) delete store[k];
  }
  writeJsonAtomic(IDEMPOTENCY_FILE, store);
  return false;
}

// Coadă locală Retry + Dead-Letter Queue (DLQ) cu backoff (+1m, +5m, +15m)
function enqueueRetry(taskType, payload, errorMsg = '') {
  const queue = readJsonSafe(RETRY_FILE, []);
  const item = {
    id: 'rt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    taskType,
    payload,
    attempts: 1,
    maxAttempts: 3,
    lastError: String(errorMsg || ''),
    nextRunAt: new Date(Date.now() + 60 * 1000).toISOString(),
    createdAt: new Date().toISOString()
  };
  queue.push(item);
  writeJsonAtomic(RETRY_FILE, queue.slice(-200));
  return item;
}

async function processRetryQueue(handlers = {}) {
  const queue = readJsonSafe(RETRY_FILE, []);
  if (!queue.length) return { processed: 0, remaining: 0, dlqMoved: 0 };
  const now = Date.now();
  const nextQueue = [];
  let processed = 0;
  let dlqMoved = 0;
  const delaysMin = [1, 5, 15];

  for (const item of queue) {
    if (new Date(item.nextRunAt).getTime() > now) {
      nextQueue.push(item);
      continue;
    }
    const fn = handlers[item.taskType];
    if (!fn) {
      nextQueue.push(item);
      continue;
    }
    try {
      await fn(item.payload);
      processed++;
    } catch (err) {
      item.attempts = (Number(item.attempts) || 1) + 1;
      item.lastError = err.message || String(err);
      if (item.attempts > (item.maxAttempts || 3)) {
        appendNdjson(DLQ_FILE, { ...item, movedToDlqAt: new Date().toISOString() });
        dlqMoved++;
      } else {
        const delay = delaysMin[Math.min(item.attempts - 1, delaysMin.length - 1)] * 60 * 1000;
        item.nextRunAt = new Date(now + delay).toISOString();
        nextQueue.push(item);
      }
    }
  }

  writeJsonAtomic(RETRY_FILE, nextQueue);
  return { processed, remaining: nextQueue.length, dlqMoved };
}

// Cache ANAF 24h / CUI (previne blocarea sau rate-limit la rulări în lot)
function getCachedAnaf(cui) {
  const clean = String(cui || '').replace(/\D/g, '');
  if (!clean) return null;
  const cache = readJsonSafe(ANAF_CACHE_FILE, {});
  const hit = cache[clean];
  if (!hit) return null;
  if (Date.now() - hit.cachedAt > 24 * 3600 * 1000) return null;
  return hit.data;
}

function setCachedAnaf(cui, data) {
  const clean = String(cui || '').replace(/\D/g, '');
  if (!clean || !data) return;
  const cache = readJsonSafe(ANAF_CACHE_FILE, {});
  cache[clean] = { cachedAt: Date.now(), data };
  // Păstrăm max 500 intrări
  const keys = Object.keys(cache);
  if (keys.length > 500) {
    keys.sort((a, b) => cache[a].cachedAt - cache[b].cachedAt).slice(0, keys.length - 500).forEach(k => delete cache[k]);
  }
  writeJsonAtomic(ANAF_CACHE_FILE, cache);
}

// Snapshot Probatoriu Imutabil SHA-256 + Lanț Acte Adiționale (parentHash)
function saveImmutableContractSnapshot({ client, offer, contactName, phone, cui, services, oneTimeValue, mrrValue, ip, userAgent, type = 'CONTRACT_INITIAL', parentHash = null }) {
  const now = new Date().toISOString();
  const canonicalPayload = {
    type,
    version: parentHash ? 'addendum' : '1.0',
    parentHash: parentHash || null,
    acceptedAt: now,
    clientId: client.id,
    numeFirma: client.numeFirma,
    cui: cui || client.cui || '',
    contactName,
    phone,
    offerSlug: (offer && offer.slug) || client.acceptedOfferSlug || '',
    services: (services || []).map(s => ({ id: s.id, name: s.name, oneTime: Number(s.oneTime) || 0, mrr: Number(s.mrr) || 0 })),
    oneTimeValue: Number(oneTimeValue) || 0,
    mrrValue: Number(mrrValue) || 0,
    ip: ip || 'unknown',
    userAgent: String(userAgent || '').slice(0, 180)
  };
  const canonicalStr = JSON.stringify(canonicalPayload);
  const sha256 = crypto.createHash('sha256').update(canonicalStr).digest('hex');
  const fullRecord = { sha256, ...canonicalPayload };

  const safeId = sanitizeSlug((cui || client.numeFirma || client.id).replace(/[^a-z0-9]/gi, '-')) || client.id;
  const ts = now.replace(/[:.]/g, '-');
  const fileName = `${safeId}-${ts}-${sha256.slice(0, 8)}.json`;
  const target = path.join(CONTRACTS_DIR, fileName);
  if (isPathInside(CONTRACTS_DIR, target)) {
    writeJsonAtomic(target, fullRecord);
  }
  return { sha256, fileName, record: fullRecord };
}

function listContractSnapshots(clientId = '') {
  try {
    const files = fs.readdirSync(CONTRACTS_DIR).filter(f => f.endsWith('.json')).sort().reverse();
    const list = [];
    for (const f of files.slice(0, 120)) {
      const rec = readJsonSafe(path.join(CONTRACTS_DIR, f), null);
      if (!rec) continue;
      if (clientId && rec.clientId !== clientId) continue;
      list.push({ fileName: f, ...rec });
    }
    return list;
  } catch {
    return [];
  }
}

// Inițializare fișiere SOP implicite în data/knowledge/ (sursă unică de adevăr pentru Asistentul AI intern)
function seedDefaultKnowledgeBase() {
  const defaults = {
    'procedura_vanzare.md': `---
status: active
role: all
title: Procedură Vânzare, Power Dialer & Follow-up
---
# Procedură Vânzare & Power Dialer (Atelier Web)

1. **Regula Speed-to-Lead (<5 minute):** Când apare un prospect în **Radar Vizualizări Live** cu interacțiune reală (>25s, slider ROI sau click Demo), se apelează prioritar în primele 5 minute.
2. **Apel nepreluat / No-show:** În Power Dialer se apasă „Nu răspunde (+2 zile)”, se trimite 1 mesaj scurt pe WhatsApp cu link-ul ofertei și se programează automat revenirea.
3. **Secvență multi-canal:** Ziua 0 (Demo + Ofertă pe WhatsApp) → Ziua 2 (Revenire scurtă pe WhatsApp) → Ziua 5 (Apel scurt + Email) → Ziua 10 (Mesaj politicos de închidere).
4. **Fereastră de liniște (Quiet Hours):** Nu se trimit mesaje comerciale sau remindere între 20:30 și 08:30.
5. **Prag aprobare reduceri:** Angajații nu pot acorda reduceri >10% sau termene sub 4 zile fără aprobarea Adminului.
`,
    'procedura_livrare.md': `---
status: active
role: all
title: Procedură Livrare, Portal Client & Acte Adiționale
---
# Procedură Livrare & Scut SLA

1. **Deblocare Portal Client:** După acceptarea ofertei online (status \`SIGNED_UNPAID\`), portalul \`/portal/<token>\` rămâne în mod previzualizare/plată până la confirmarea avansului de către Admin (\`PAID_ONBOARDING\`).
2. **Escaladare lipsă materiale (Scut SLA):**
   - **+48h de la plată** fără CUI/poze/servicii: reminder prietenos cu link direct spre portal.
   - **+5 zile fără materiale critice:** statusul trece automat în \`BLOCKED_BY_CLIENT\` și cronometrul intern de livrare îngheață.
   - **+10 zile blocat:** escaladare la Admin pentru apel de 2 minute sau lansare cu date publice.
3. **Modificări cerute pe WhatsApp în afara portalului:** Orice modificare de scope sau serviciu nou se înregistrează prin **Portal Client** sau ca **Act Adițional** legat de hash-ul SHA-256 al contractului inițial — nu se livrează gratuit ca „suport”.
4. **QA Pre-Lansare:** Înainte de marcarea livrării la 100%, se rulează verificarea automată de 14 criterii (SSL, ANPC SAL, GDPR, Cookie v2, CUI, SEO, OWASP).
`,
    'obiectii_si_scripturi.md': `---
status: active
role: all
title: Obiecții Frecvente & Răspunsuri Aprobate
---
# Obiecții Frecvente & Răspunsuri Aprobate

- **„Avem deja pagină de Facebook / Instagram.”**
  Răspuns: Site-ul nu înlocuiește Facebook-ul, ci aduce clienții care caută direct pe Google Maps în oraș, afișează tarife clare, preia programări automat și oferă protecție legală ANPC/GDPR.
- **„Avem deja un site și nu vrem să-l schimbăm.”**
  Răspuns: Nu e nevoie să-l refaceți de la zero dacă arată bine — putem aplica Pachetul de Remediere Conformitate, Cyber 10/10 & Automatizare Lead-uri (1.650 LEI) care elimină riscul de amendă ANPC/GDPR (5.000+ LEI) și dublează cererile.
- **„E prea scump acum.”**
  Răspuns: Putem porni cu varianta Landing Page (1.100 LEI) sau Start Local (1.900 LEI), care se amortizează din primii 3–4 clienți noi, și adăugăm automatizările ulterior.
- **„Nu am timp să mă ocup de poze și texte.”**
  Răspuns: Demo-ul este deja pregătit! Ne ocupăm noi de structură, texte și conformitate — prin Portalul Client trimiteți în 5 minute doar programul și câteva poze din telefon.
`,
    'pachete_si_reguli.md': `---
status: active
role: all
title: Pachete Standard, Prețuri 2026 & Politică Comercială
---
# Pachete Oficiale Atelier Web (2026, fără TVA)

- **Landing Page Minimalist:** 1.100 LEI (1 pagină rapidă, formular lead-uri, WhatsApp, GDPR/ANPC).
- **Pachet Start Local (Prezență & Conformitate):** 1.900 LEI + opțional 350 LEI/lună (Site 4–6 pagini, GDPR/ANPC SAL, SEO Tehnic 10/10).
- **Pachet Creștere IMM (Site + Programări & WhatsApp):** 2.950 LEI + opțional 550 LEI/lună (include programări online cu reminder automat 24h/2h și solicitare automată recenzii Google).
- **Pachet Creștere Complet (Site + Automatizări + Cyber 10/10):** 3.400 LEI + opțional 650 LEI/lună.
- **Pachet Remediere Conformitate & Cyber 10/10:** 1.650 LEI (pentru firme care au deja site, dar pică auditul legal/tehnic).
- **Lanțuri High-Ticket MRR vândute clienților:** Recuperare Apeluri Ratate, Anti No-Show, Colectare Facturi, Pre-Calificare Lead, Monitorizare 24/7 & Legal.
`
  };

  for (const [name, content] of Object.entries(defaults)) {
    const p = path.join(KNOWLEDGE_DIR, name);
    if (!fs.existsSync(p)) {
      fs.writeFileSync(p, content.trim() + '\n', 'utf8');
    }
  }
}

seedDefaultKnowledgeBase();

function getSystemHealth() {
  const retryQueue = readJsonSafe(RETRY_FILE, []);
  const dlq = readNdjson(DLQ_FILE, 30);
  const unanswered = readNdjson(UNANSWERED_FILE, 30);
  const contracts = listContractSnapshots();
  const dataFiles = ['leads.json', 'clients.json', 'offers.json', 'projects.json', 'audits.json'].map(f => {
    const fp = path.join(DATA_DIR, f);
    return { file: f, exists: fs.existsSync(fp), sizeBytes: fs.existsSync(fp) ? fs.statSync(fp).size : 0 };
  });
  return {
    ok: true,
    quietHoursActive: isQuietHours(),
    flags: getFeatureFlags(),
    retryQueueCount: retryQueue.length,
    dlqCount: dlq.length,
    unansweredQuestionsCount: unanswered.length,
    immutableContractsCount: contracts.length,
    uptimeSec: Math.round(process.uptime()),
    memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
    dataFiles
  };
}

module.exports = {
  ROOT_DIR,
  DATA_DIR,
  KNOWLEDGE_DIR,
  QUEUE_DIR,
  CONTRACTS_DIR,
  RETRY_FILE,
  DLQ_FILE,
  UNANSWERED_FILE,
  HEALTH_LOG_FILE,
  getFeatureFlags,
  sanitizeSlug,
  sanitizeToken,
  isPathInside,
  writeJsonAtomic,
  readJsonSafe,
  appendNdjson,
  readNdjson,
  isQuietHours,
  checkIdempotency,
  enqueueRetry,
  processRetryQueue,
  getCachedAnaf,
  setCachedAnaf,
  saveImmutableContractSnapshot,
  listContractSnapshots,
  getSystemHealth
};
