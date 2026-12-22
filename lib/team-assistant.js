'use strict';

/**
 * Atelier Web v5.2 — Asistent Intern AI Read-Only pentru Echipă
 * Cele 4 Reguli de Arhitectură (Zero Risc Operațional, Zero Răspunsuri Random):
 *  1. Sursă unică de adevăr: citește strict fișierele .md cu status: active din data/knowledge/ + date live CRM/Clienți/Oferte
 *  2. Potrivire de precizie (word-boundary + IDF + synonime RO + prag strict de relevanță) → zero potriviri false/random!
 *  3. Permisiuni moștenite din rol (RBAC): nu expune niciodată sume financiare, MRR, marje, parole sau contracte către Angajat
 *  4. Mod strict Read-Only + Bucla de Îmbunătățire (loghează întrebările fără răspuns în data/queue/unanswered_questions.ndjson)
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const opsCore = require('./ops-core');
const lifecycle = require('./lifecycle-engine');

const REFUSAL_MSG =
  'Nu am această informație sau regulă salvată în baza Atelier Web — cere confirmare de la Admin.\n' +
  'Poți întreba despre: proceduri de vânzare/livrare, obiecții, pachete și prețuri, stadiul unui client/lead din CRM, situația de azi sau cum folosești orice modul (Prospector, Video, ANPC, Documente, Unused).';

function getRefusalMessage(role = 'angajat', needsApiKey = false) {
  if (role === 'admin') {
    return (
      'Nu am o procedură exactă salvată pentru întrebarea asta în modul local.' +
      (needsApiKey
        ? '\n\n💡 Pentru discuții complet libere (brainstorming, strategii, orice întrebare pe datele tale), apasă ⚙️ din colțul dreapta-sus al chat-ului și pune o cheie gratuită Google Gemini (aistudio.google.com/apikey) sau Groq.'
        : '\nPoți întreba despre: adăugare client/lead, proceduri, pachete și prețuri, situația CRM de azi, un client anume sau modulele aplicației.')
    );
  }
  return REFUSAL_MSG;
}

function norm(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function parseFrontmatter(raw) {
  const m = String(raw || '').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { meta: { status: 'active', role: 'all' }, body: String(raw || '') };
  const meta = {};
  m[1].split(/\r?\n/).forEach(line => {
    const idx = line.indexOf(':');
    if (idx > 0) meta[line.slice(0, idx).trim().toLowerCase()] = line.slice(idx + 1).trim();
  });
  return { meta, body: m[2].trim() };
}

function loadActiveKnowledge(role = 'angajat') {
  const docs = [];
  if (!fs.existsSync(opsCore.KNOWLEDGE_DIR)) return docs;
  const files = fs.readdirSync(opsCore.KNOWLEDGE_DIR).filter(f => f.endsWith('.md') || f.endsWith('.txt')).sort();
  for (const file of files) {
    const full = path.join(opsCore.KNOWLEDGE_DIR, file);
    if (!opsCore.isPathInside(opsCore.KNOWLEDGE_DIR, full)) continue;
    const raw = fs.readFileSync(full, 'utf8');
    const { meta, body } = parseFrontmatter(raw);
    if ((meta.status || 'active').toLowerCase() !== 'active') continue;
    const docRole = (meta.role || 'all').toLowerCase();
    if (docRole === 'admin' && role !== 'admin') continue;
    docs.push({
      file,
      title: meta.title || file,
      status: meta.status || 'active',
      role: docRole,
      body
    });
  }
  return docs;
}

function listAllKnowledgeFilesForAdmin() {
  if (!fs.existsSync(opsCore.KNOWLEDGE_DIR)) return [];
  return fs.readdirSync(opsCore.KNOWLEDGE_DIR)
    .filter(f => f.endsWith('.md') || f.endsWith('.txt'))
    .sort()
    .map(file => {
      const raw = fs.readFileSync(path.join(opsCore.KNOWLEDGE_DIR, file), 'utf8');
      const { meta, body } = parseFrontmatter(raw);
      return { file, title: meta.title || file, status: meta.status || 'active', role: meta.role || 'all', raw, body };
    });
}

function saveKnowledgeFileForAdmin({ fileName, title = '', status = 'active', role = 'all', body = '' }) {
  const safeBase = opsCore.sanitizeSlug(String(fileName || '').replace(/\.(md|txt)$/i, '')) || ('regula-' + Date.now());
  const finalName = safeBase + '.md';
  const target = path.join(opsCore.KNOWLEDGE_DIR, finalName);
  if (!opsCore.isPathInside(opsCore.KNOWLEDGE_DIR, target)) throw new Error('Nume fișier invalid.');
  const content = `---\nstatus: ${status === 'inactive' ? 'inactive' : 'active'}\nrole: ${role === 'admin' ? 'admin' : 'all'}\ntitle: ${String(title || safeBase).replace(/\r?\n/g, ' ')}\n---\n${String(body || '').trim()}\n`;
  fs.writeFileSync(target, content, 'utf8');
  return { file: finalName, status, role, title };
}

// ============================================================================
// TOKENIZARE CU STOPWORDS ROMÂNEȘTI, STEMMING & SINONIME DE DOMENIU
// ============================================================================
const STOPWORDS = new Set([
  'care', 'cum', 'unde', 'este', 'sunt', 'pentru', 'daca', 'cand', 'ce', 'sa', 'la', 'in', 'de', 'pe',
  'cu', 'si', 'sau', 'din', 'un', 'una', 'unei', 'unui', 'mai', 'pot', 'poti', 'putem', 'fac', 'face',
  'faca', 'facem', 'am', 'ai', 'are', 'avem', 'aveti', 'au', 'despre', 'imi', 'mi', 'te', 'va', 'ne',
  'le', 'il', 'ii', 'lui', 'lor', 'meu', 'mea', 'tau', 'ta', 'nostru', 'vostru', 'acest', 'aceasta',
  'aceste', 'asta', 'aia', 'ala', 'asa', 'foarte', 'doar', 'numai', 'chiar', 'acum', 'aici', 'acolo',
  'cat', 'cata', 'cati', 'cate', 'cine', 'trebuie', 'vreau', 'vrem', 'spune', 'arata', 'zi', 'zice',
  'explica', 'stii', 'stim', 'exista', 'fost', 'fi', 'fie', 'fara', 'prin', 'dupa', 'inainte', 'intre',
  'sub', 'peste', 'catre', 'pana', 'deja', 'inca', 'tot', 'toti', 'toate', 'orice', 'ceva', 'nimic',
  'nou', 'noi', 'noua', 'bun', 'buna', 'bine', 'rau', 'mare', 'mic', 'mult', 'multi', 'multe', 'putin',
  'cand', 'deci', 'pai', 'gen', 'plm', 'chestii', 'lucru', 'lucruri', 'mod', 'fel', 'timp', 'ziua',
  'zile', 'rog', 'te', 'ma', 'se', 'nu', 'da', 'ca', 'dar', 'insa', 'iar', 'nici', 'ori', 'atunci',
  'afara', 'inauntru', 'maine', 'ieri', 'aseara', 'astazi', 'poimaine', 'mereu', 'niciodata', 'undeva',
  'altfel', 'exact', 'simplu', 'rapid', 'scurt', 'lung', 'vechi', 'veche', 'stiu', 'vreai', 'vrea', 'spui'
]);

const GENERIC_BUSINESS_WORDS = new Set([
  'client', 'clienti', 'firma', 'firme', 'site', 'pagina', 'mesaj', 'bani', 'luna', 'serviciu', 'servicii', 'aplicatie',
  'regula', 'reguli', 'procedura', 'proceduri', 'raspuns', 'intrebare'
]);

const SYNONYM_MAP = {
  cost: 'pret',
  costa: 'pret',
  tarif: 'pret',
  tarife: 'pret',
  preturi: 'pret',
  preturile: 'pret',
  scump: 'scump',
  scumpe: 'scump',
  ieftin: 'scump',
  buget: 'scump',
  pachet: 'pachet',
  pachete: 'pachet',
  pachetele: 'pachet',
  reducere: 'reduceri',
  discount: 'reduceri',
  rabat: 'reduceri',
  wapp: 'whatsapp',
  wa: 'whatsapp',
  chat: 'whatsapp',
  bot: 'whatsapp',
  sun: 'apel',
  suna: 'apel',
  telefon: 'apel',
  raspunde: 'nepreluat',
  nepreluat: 'nepreluat',
  noshow: 'nepreluat',
  obiectie: 'obiectii',
  obiectii: 'obiectii',
  refuz: 'obiectii',
  raspund: 'raspuns',
  raspunde: 'raspuns',
  raspuns: 'raspuns',
  raspunsuri: 'raspuns',
  reclama: 'reclame',
  reclamele: 'reclame',
  mincinoase: 'reclame',
  false: 'reclame',
  spot: 'video',
  clip: 'video',
  broll: 'video',
  montaj: 'video',
  contracte: 'contract',
  contractul: 'contract',
  acte: 'documente',
  sabloane: 'documente',
  sablon: 'documente',
  gdpr: 'gdpr',
  dpa: 'gdpr',
  anpc: 'anpc',
  furnizor: 'furnizori',
  furnizorii: 'furnizori',
  inactiv: 'inactivi',
  inactivi: 'inactivi',
  radiat: 'inactivi',
  radiati: 'inactivi',
  factura: 'facturi',
  facturi: 'facturi',
  restanta: 'restante',
  restante: 'restante',
  neplatite: 'restante',
  somatie: 'somatii',
  somatii: 'somatii',
  concediu: 'fnuass',
  concedii: 'fnuass',
  medicale: 'fnuass',
  medical: 'fnuass',
  cas: 'fnuass',
  handicap: 'handicap',
  dizabilitati: 'handicap',
  upa: 'handicap',
  motorina: 'acciza',
  acciza: 'acciza',
  camioane: 'acciza',
  transport: 'acciza',
  hala: 'cladiri',
  hale: 'cladiri',
  depozit: 'cladiri',
  depozite: 'cladiri',
  cladire: 'cladiri',
  anevar: 'cladiri',
  caut: 'prospector',
  cautare: 'prospector',
  gasesc: 'prospector',
  prospectare: 'prospector',
  leaduri: 'lead',
  lead: 'lead',
  prospect: 'lead',
  prospecti: 'lead',
  arunc: 'aruncate',
  invalidate: 'aruncate',
  deblochez: 'deblocare',
  deblocare: 'deblocare',
  blocat: 'sla',
  blocate: 'sla',
  materiale: 'materiale',
  modificari: 'modificari',
  aditional: 'modificari',
  noapte: 'quiet',
  liniste: 'quiet',
  program: 'quiet',
  ora: 'quiet'
};

function stemToken(w) {
  if (SYNONYM_MAP[w]) return SYNONYM_MAP[w];
  if (w.length <= 4) return w;
  // Stemming ușor românesc (plural/articol hotărât)
  return w
    .replace(/(urilor|elor|ilor|ului|ului|area|erea|irea|urile|ele|ile|ii|ul|le)$/i, (m) => (w.length - m.length >= 4 ? '' : m));
}

function tokenize(str) {
  const n = norm(str);
  const words = n
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2 && !STOPWORDS.has(w));
  const out = [];
  for (const w of words) {
    // păstrăm cifre importante precum 72, 90, 78, 460, 182, 40, 50
    if (/^\d+$/.test(w) && w.length < 2) continue;
    if (!/^\d+$/.test(w) && w.length < 3) continue;
    const st = stemToken(w);
    if (st && !STOPWORDS.has(st)) out.push(st);
  }
  // Expresii cheie de domeniu (bigrame semantice de precizie)
  if (/\bdeja\s+(un\s+)?site\b/.test(n)) out.push('deja_site');
  if (/\bdeja\s+(pagina\s+de\s+)?(facebook|instagram)\b/.test(n)) out.push('deja_facebook');
  if (/\b(prea\s+scump|nu\s+am\s+bani|buget\s+mic)\b/.test(n)) out.push('prea_scump');
  if (/\b(nu\s+am\s+timp|n-am\s+timp|fara\s+timp)\b/.test(n)) out.push('fara_timp');
  if (/\b(apel\s+nepreluat|nu\s+raspunde|no[\s-]?show)\b/.test(n)) out.push('apel_nepreluat');
  if (/\bmodificari\b.*\bwhatsapp\b|\bwhatsapp\b.*\bmodificari\b/.test(n)) out.push('modificari_whatsapp');
  return [...new Set(out)];
}

// ============================================================================
// 1. SALUTĂRI / AJUTOR / CE POȚI FACE (ZERO TEXTE RANDOM!)
// ============================================================================
function tryGreetingOrHelpIntent(cleanQ) {
  const qn = norm(cleanQ).replace(/[!?.:,;]+/g, ' ').trim();
  const isGreeting = /^(salut|buna|buna ziua|buna seara|buna dimineata|hello|hi|hey|neatza|servus|ce faci|cum esti|merge|test|ping|alo)(\s+(ai|bot|asistent|boss|frate|salut))?$/.test(qn);
  const isHelp = /\b(ce poti face|cu ce ma ajuti|cu ce ajuti|cum functionezi|ajutor|help|ce stii sa faci|ce intrebari)\b/.test(qn);

  if (isGreeting || isHelp) {
    return {
      found: true,
      mode: 'assistant-help',
      sources: ['ghid_aplicatie_atelier_web.md'],
      answer:
        'Salut! Sunt Asistentul Intern Atelier Web (strict Read-Only, conectat la baza de proceduri și la CRM-ul tău live).\n\n' +
        'Mă poți întreba direct:\n' +
        '• Situație live CRM: „Ce am de făcut azi?”, „Câți clienți și lead-uri am?”, „Ce oferte au fost deschise?”\n' +
        '• Despre o firmă anume: „Status Salon Kikoko” sau scrie numele / CUI-ul firmei\n' +
        '• Vânzări & Proceduri: „Ce pachete și prețuri avem?”, „Cum răspund la obiecția e prea scump?”, „Cum procedez la modificări pe WhatsApp?”\n' +
        '• Cum folosești aplicația: „Cum caut firme noi?”, „Cum fac o reclamă video?”, „Unde verific furnizorii inactivi ANAF?”, „Cum generez somație Legea 72?”'
    };
  }
  return null;
}

// ============================================================================
// 1B. GHIDURI PAS CU PAS ÎN LIMBAJ NATURAL (FĂRĂ CUVÂNT-CU-CUVÂNT + BUTON 1-CLICK!)
// ============================================================================
function tryWorkflowGuideIntent(cleanQ) {
  const q = norm(cleanQ);
  const asksHowOrAction = /\b(cum|pas cu pas|adaug|adauga|adaugare|adaugarea|bag|pun|introduc|creez|creare|crearea|fac|generez|scot|deschid|unde|vreau sa|trebuie sa|deblochez|confirm|convertesc|trec|mut|editez|scanez|verific|calculez)\b/.test(q);
  if (!asksHowOrAction) return null;

  // 1. Adăugare client nou (orice formulare: „pas cu pas adaugarea unui client”, „cum bag un client”, „adaug client nou” etc.)
  if (/\b(client|clienti|clientului)\b/.test(q) && /\b(adaug|adauga|adaugare|adaugarea|bag|pun|introduc|nou|creez|creare|trec|convert|vandut)\b/.test(q)) {
    return {
      found: true,
      mode: 'workflow-guide',
      sources: ['ghid_aplicatie_atelier_web.md'],
      actionButton: { label: '+ Deschide Formular „Client Nou”', action: 'open-add-client' },
      answer:
        'Adăugarea unui client nou — pas cu pas (ai 2 variante):\n\n' +
        'Varianta 1 — Direct în Gestionare (client nou fără lead anterior):\n' +
        '1. Mergi în meniul din stânga la **02 / GESTIONARE → Clienți Activi**.\n' +
        '2. Apasă butonul **+ Client Nou** (sus dreapta) — sau apasă direct butonul de mai jos.\n' +
        '3. Completează **Nume firmă** (obligatoriu), CUI, domeniu, telefon, site, pachet, valoare One-Time și abonament MRR.\n' +
        '4. Apasă **Adaugă Client** — se creează automat cardul clientului, link-ul unic de **Portal Client** (`/portal/...`) și checklist-ul de livrare.\n\n' +
        'Varianta 2 — Conversie directă din CRM (lead care a cumpărat):\n' +
        '1. Intră în **01 / VÂNZARE → Pipeline & CRM Lead-uri**.\n' +
        '2. Găsește firma și apasă **✓ Vândut → Client** — toate datele și serviciile se copiază automat în Clienți Activi.'
    };
  }

  // 2. Adăugare lead / firmă nouă în CRM
  if (/\b(lead|leaduri|prospect|firma|firme)\b/.test(q) && /\b(adaug|adauga|adaugare|adaugarea|bag|pun|introduc|nou|noua|salvez)\b/.test(q)) {
    return {
      found: true,
      mode: 'workflow-guide',
      sources: ['ghid_aplicatie_atelier_web.md'],
      actionButton: { label: '+ Deschide Formular „Adaugă Lead”', action: 'open-add-lead' },
      answer:
        'Adăugarea unui lead (firmă țintă) în CRM — pas cu pas:\n\n' +
        '1. **Manual:** Mergi la **01 / VÂNZARE → Pipeline & CRM Lead-uri** → apasă **+ Adaugă Lead** → completează numele firmei, județul, domeniul și telefonul → **Salvează lead-ul** (scorul și pachetul recomandat se calculează automat).\n' +
        '2. **Din Prospector Național:** Caută firme pe județ/domeniu și apasă **✓ Trimite în CRM** (sau **Aruncă** ca să nu mai apară).\n' +
        '3. **Automat din Landing Page (`/`):** Orice client care completează formularul de pe link-ul tău public intră automat în CRM.'
    };
  }

  // 3. Confirmare plată / deblocare portal / încasare MRR
  if (/\b(portal|plata|avans|debloch|mrr|incas)\b/.test(q) && !/\b(modificari|whatsapp)\b/.test(q)) {
    return {
      found: true,
      mode: 'workflow-guide',
      sources: ['ghid_aplicatie_atelier_web.md', 'procedura_livrare.md'],
      actionButton: { label: '↗ Deschide Clienți Activi', action: 'switch-module:clients' },
      answer:
        'Confirmare plată, deblocare Portal Client & MRR — pas cu pas:\n\n' +
        '1. Intră în **02 / GESTIONARE → Clienți Activi** și deschide cardul clientului.\n' +
        '2. **Deblocare Portal (doar Admin):** Apasă **✓ Confirmă Plată Avans** — statusul trece din `SIGNED_UNPAID` în `PAID_ONBOARDING`, portalul clientului se deblochează și pornesc automat cele 4 task-uri de livrare.\n' +
        '3. **Bot WhatsApp / n8n:** Apasă **Kit Bot WhatsApp / n8n** pe cardul clientului pentru a descărca JSON-ul și șabloanele Meta.\n' +
        '4. **Încasare lunară MRR:** Apasă **Încasează MRR (+30 zile)** ca să înregistrezi plata și să muți automat scadența luna viitoare.'
    };
  }

  // 4. Creare / editare site web
  if (/\b(site|siteuri|site-uri|constructor|sectiun|tema)\b/.test(q) && /\b(creez|creare|fac|editez|editare|mut|poziti|public|construiesc)\b/.test(q)) {
    return {
      found: true,
      mode: 'workflow-guide',
      sources: ['ghid_aplicatie_atelier_web.md'],
      actionButton: { label: '↗ Deschide Constructor Site-uri', action: 'switch-module:builder' },
      answer:
        'Crearea și editarea unui site web — pas cu pas:\n\n' +
        '1. Intră în **02 / GESTIONARE → Constructor Site-uri**.\n' +
        '2. Completează datele firmei (nume, CUI, telefon, program, adresă) și încarcă logo/poze.\n' +
        '3. Din tab-ul **Temă & Aspect** alege tema minimalistă și folosește **Poziție Secțiuni** pentru a muta blocurile sus/jos sau a le ascunde.\n' +
        '4. În previzualizare apasă **✏️ Editare Directă: ON** ca să modifici orice text direct cu click pe pagină.\n' +
        '5. Activează aplicațiile dorite (WhatsApp, Programări, GDPR/ANPC) și apasă **Salvează & Publică**.'
    };
  }

  // 5. Generare ofertă personalizată & demo
  if (/\b(oferta|oferte|ofertare|demo)\b/.test(q) && /\b(fac|generez|trimit|creez|personaliz|pas cu pas)\b/.test(q)) {
    return {
      found: true,
      mode: 'workflow-guide',
      sources: ['ghid_aplicatie_atelier_web.md'],
      actionButton: { label: '↗ Deschide Pipeline & Ofertare', action: 'switch-module:crm' },
      answer:
        'Generarea unei oferte personalizate + Demo — pas cu pas:\n\n' +
        '1. Intră în **01 / VÂNZARE → Pipeline & CRM Lead-uri**.\n' +
        '2. Apasă **Generează Ofertă** pe firma dorită (sau folosește **Fabrica de Ofertare** pentru batch).\n' +
        '3. Sistemul creează automat pagina interactivă `/oferte/<slug>/` cu datele firmei, culorile brandului și demo-ul live.\n' +
        '4. Copiază link-ul sau apasă butonul de WhatsApp, apoi urmărește în **Radar Vizualizări Live** când intră clientul pe ofertă.'
    };
  }

  // 6. Reclame video minimaliste
  if (/\b(video|reclama|reclame|spot|montaj|pixabay|broll)\b/.test(q) && /\b(fac|creez|generez|randez|montez|pas cu pas)\b/.test(q)) {
    return {
      found: true,
      mode: 'workflow-guide',
      sources: ['ghid_aplicatie_atelier_web.md'],
      actionButton: { label: '↗ Deschide Studio Video', action: 'switch-module:video' },
      answer:
        'Crearea unei reclame video minimaliste — pas cu pas:\n\n' +
        '1. Deschide **02 / GESTIONARE → Studio Reclame Video**.\n' +
        '2. Alege un client din CRM sau completează numele firmei și ideea scurtă.\n' +
        '3. Selectează una dintre cele 3 variante minimaliste propuse (cu 4 scene) și verifică scorul **Anti-Reclame ANPC** (ai Auto-Fix 1-click).\n' +
        '4. Alege clipuri B-roll HD din Pixabay / Coverr sau încarcă poze reale de la locație.\n' +
        '5. Randează direct în browser (`.webm` 0€) sau pe server.'
    };
  }

  // 7. Contracte, GDPR, Transparență AI, Acte automatizare
  if (/\b(contract|contracte|gdpr|dpa|transparenta|acte|documente|sabloane|avize)\b/.test(q)) {
    return {
      found: true,
      mode: 'workflow-guide',
      sources: ['ghid_aplicatie_atelier_web.md'],
      actionButton: { label: '↗ Deschide Documente & Acte', action: 'switch-module:docs' },
      answer:
        'Generarea contractelor și actelor legale (GDPR, Transparență AI, Bot WhatsApp) — pas cu pas:\n\n' +
        '1. Intră în **02 / GESTIONARE → Documente & Acte Tip**.\n' +
        '2. Selectează clientul sau lead-ul din lista de sus — toate câmpurile (nume firmă, CUI, adresă) se completează automat.\n' +
        '3. Alege fie un act individual, fie unul dintre cele **6 Pachete Complete de Documente** (ex. Pachet Bot WhatsApp & Programări) și apasă **Export Dosar PDF**.'
    };
  }

  // 8. Unused / Motoare fiscale & recuperări legale (Art. 11 ANAF, Legea 72, FNUASS, Art. 78, Acciză, Art. 460)
  if (/\b(unused|furnizori|inactivi|legea 72|somatie|somatii|fnuass|concedii medicale|handicap|upa|acciza|motorina|cladiri|460|anevar|bani pierduti)\b/.test(q)) {
    return {
      found: true,
      mode: 'workflow-guide',
      sources: ['ghid_aplicatie_atelier_web.md'],
      actionButton: { label: '↗ Deschide Modulul Unused (LAB)', action: 'switch-module:unused' },
      answer:
        'Toate motoarele fiscale și de recuperări legale sunt în butonul **Unused (LAB)** din stânga jos:\n\n' +
        '• **Tab 1 — Diagnostic Bani Pierduți (All-in-One):** alegi un client/lead și calculează simultan toate cele 7 legi + Raport PDF.\n' +
        '• **Tab 2 — Scanner Furnizori ANAF v9 (Art. 11):** lipești până la 100 CUI-uri din Excel/Saga → verificare live 1 sec + risc 19% TVA & 16% Profit.\n' +
        '• **Tab 3 — Facturi B2B Restante (Legea 72/2013):** calculează 40 EUR/factură + dobândă BNR+8% și scoate Somația de Ordonanță de Plată PDF.\n' +
        '• **Tab 4 — FNUASS 90z · Fond Handicap Art. 78 (≥50 ang., 50% UPA) · Acciză Motorină.**\n' +
        '• **Tab 5 — Impozit Clădiri 5%→1% (Art. 460) + Radar Live firme cu hale/depozite.**'
    };
  }

  return null;
}

// ============================================================================
// 2. ÎNTREBĂRI OPERAȚIONALE LIVE DIN CRM / CLIENȚI / OFERTE (CU RBAC STRICT!)
// ============================================================================
function tryLiveOperationalQuery(cleanQ, { leads = [], clients = [], offers = [], role = 'angajat' }) {
  const qn = norm(cleanQ);
  const todayIso = new Date().toISOString().slice(0, 10);

  // A) Ce am de făcut azi / priorități / follow-up
  if (/\b(ce am de facut|prioritati|azi|de sunat azi|follow[\s-]?up|agenda|taskuri|task-uri|ce fac azi)\b/.test(qn)) {
    const dueLeads = leads.filter(l => l.nextFollowUp && l.nextFollowUp <= todayIso && l.statusLead !== 'Client Câștigat' && l.statusLead !== 'Pierdut');
    const hotOffers = offers.filter(o => (Number(o.views) || 0) > 0 && !o.accepted).sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0));
    const unpaidClients = clients.filter(c => c.paymentState === 'SIGNED_UNPAID');
    const blockedClients = clients.filter(c => lifecycle.evaluateClientSla(c).slaStatus === 'BLOCKED_BY_CLIENT');

    const lines = [
      `Priorități live pentru azi (${todayIso}):`,
      `• Oferte deschise în Radar (neacceptate încă): ${hotOffers.length}` + (hotOffers.length ? ` — top: ${hotOffers.slice(0, 3).map(o => `${o.numeFirma || o.slug} (${o.views} vizualizări)`).join(', ')}` : ''),
      `• Lead-uri cu follow-up scadent azi/întârziat: ${dueLeads.length}` + (dueLeads.length ? ` — ex: ${dueLeads.slice(0, 3).map(l => `${l.numeFirma} (${l.telefon || 'fără tel'})`).join(', ')}` : ''),
      `• Clienți cu ofertă semnată care așteaptă avansul (SIGNED_UNPAID): ${unpaidClients.length}`,
      `• Clienți blocați pe materiale (SLA): ${blockedClients.length}`
    ];
    return { found: true, mode: 'live-crm', sources: ['CRM Live (leads + clients + offers)'], answer: lines.join('\n') };
  }

  // B) Câți clienți / lead-uri / MRR / pipeline am
  if (/\b(cati clienti|cate lead|cate firme|total clienti|total lead|situatie crm|statistici|mrr|venit recurent|valoare pipeline|incasari|cati bani)\b/.test(qn)) {
    const activeClients = clients.filter(c => c.statusClient !== 'Anulat' && c.statusClient !== 'Inactiv');
    const toCall = leads.filter(l => l.statusLead === 'De sunat').length;
    const offered = leads.filter(l => l.offerUrl).length;
    const lines = [
      `Situație live Atelier Web:`,
      `• Lead-uri în Pipeline CRM: ${leads.length} total (${toCall} de sunat, ${offered} cu ofertă generată)`,
      `• Clienți în Gestionare: ${clients.length} total (${activeClients.length} activi)`,
      `• Oferte generate: ${offers.length} (${offers.filter(o => (Number(o.views) || 0) > 0).length} vizualizate, ${offers.filter(o => o.accepted).length} acceptate)`
    ];
    if (role === 'admin') {
      const mrrTotal = activeClients.reduce((s, c) => s + (Number(c.mrrValue) || 0), 0);
      const pipeTotal = leads.filter(l => l.statusLead !== 'Pierdut').reduce((s, l) => s + (Number(l.estimatedOneTime) || 0), 0);
      lines.push(`• MRR activ (vizibil doar Admin): ${mrrTotal.toLocaleString('ro-RO')} LEI / lună`);
      lines.push(`• Valoare estimată Pipeline activ (Admin): ${pipeTotal.toLocaleString('ro-RO')} LEI`);
    } else {
      lines.push(`• Notă RBAC: valorile financiare (MRR / încasări) sunt vizibile exclusiv pentru rolul Admin.`);
    }
    return { found: true, mode: 'live-crm', sources: ['CRM Live (leads + clients + offers)'], answer: lines.join('\n') };
  }

  // C) Cine a deschis ofertele / Radar
  if (/\b(cine a deschis|oferte deschise|oferte vizualizate|radar oferte|vizualizari)\b/.test(qn)) {
    const hot = offers
      .filter(o => (Number(o.views) || 0) > 0 || o.accepted)
      .sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0))
      .slice(0, 5);
    if (!hot.length) {
      return { found: true, mode: 'live-crm', sources: ['Radar Oferte Live'], answer: 'Momentan nu există oferte vizualizate sau acceptate în Radar.' };
    }
    const list = hot.map((o, i) => `${i + 1}. ${o.numeFirma || o.slug} — ${o.views || 0} vizualizări${o.accepted ? ' (ACCEPTATĂ ✓)' : ''}`).join('\n');
    return { found: true, mode: 'live-crm', sources: ['Radar Oferte Live'], answer: `Top oferte cu activitate în Radar:\n${list}` };
  }

  // D) Clienți blocați / SLA
  if (/\b(clienti blocati|proiecte blocate|cine e blocat|alerte sla)\b/.test(qn)) {
    const flagged = clients
      .map(c => ({ c, sla: lifecycle.evaluateClientSla(c) }))
      .filter(x => x.sla.level > 0 || x.c.paymentState === 'SIGNED_UNPAID');
    if (!flagged.length) {
      return { found: true, mode: 'live-crm', sources: ['Scut SLA Live'], answer: 'Nu există niciun client blocat sau restant la SLA în acest moment.' };
    }
    const list = flagged.slice(0, 6).map(x => `• ${x.c.numeFirma} — ${x.sla.slaStatus}: ${x.sla.actionHint}`).join('\n');
    return { found: true, mode: 'live-crm', sources: ['Scut SLA Live'], answer: `Clienți care necesită atenție SLA (${flagged.length}):\n${list}` };
  }

  return null;
}

// ============================================================================
// 3. CĂUTARE INTELIGENTĂ ENTITY (CLIENT / LEAD DUPĂ NUME PARȚIAL, CUI SAU TELEFON)
// ============================================================================
const GENERIC_ENTITY_WORDS = new Set([
  'srl', 'pfa', 'snc', 'cabinet', 'salon', 'clinica', 'service', 'auto', 'hotel', 'pensiune',
  'restaurant', 'construct', 'prod', 'com', 'impex', 'group', 'grup', 'romania', 'focsani',
  'vrancea', 'buzau', 'galati', 'bacau', 'braila', 'bucuresti', 'studio', 'atelier', 'firma', 'medical'
]);

function matchesEntity(qNorm, qDigits, entity) {
  const nameN = norm(entity.numeFirma || '').trim();
  if (nameN.length >= 4 && qNorm.includes(nameN)) return true;

  // Potrivire după CUI (minim 5 cifre) sau telefon (minim 8 cifre)
  const cuiDigits = String(entity.cui || '').replace(/\D/g, '');
  if (cuiDigits.length >= 5 && qDigits.includes(cuiDigits)) return true;
  const telDigits = String(entity.telefon || '').replace(/\D/g, '');
  if (telDigits.length >= 8 && qDigits.includes(telDigits.slice(-8))) return true;

  // Potrivire după cuvânt distinctiv de brand (>=5 litere, nu generic)
  const nameTokens = nameN.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length >= 5 && !GENERIC_ENTITY_WORDS.has(w));
  const qWords = new Set(qNorm.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean));
  for (const nt of nameTokens) {
    if (qWords.has(nt)) return true;
  }
  return false;
}

function findMentionedEntityContext(question, { leads = [], clients = [], role = 'angajat' }) {
  const qNorm = norm(question);
  if (qNorm.length < 4) return null;
  const qDigits = String(question || '').replace(/\D/g, '');

  for (const c of clients) {
    if (matchesEntity(qNorm, qDigits, c)) {
      const sla = lifecycle.evaluateClientSla(c);
      const ch = c.checklist || {};
      const missing = Object.entries({
        contractSemnat: 'Contract semnat',
        avansIncasat: 'Avans încasat',
        materialePrimite: 'Materiale (CUI/poze/texte)',
        sitePublicat: 'Site publicat',
        gdprAnpcVerificat: 'GDPR/ANPC verificat',
        cyber10Activat: 'Cyber 10/10'
      }).filter(([k]) => !ch[k]).map(([, lbl]) => lbl);

      const safeSummary = [
        `Client: ${c.numeFirma} (${c.localitate || c.judet || 'RO'})${c.cui ? ' · CUI ' + c.cui : ''}`,
        `Status livrare: ${c.statusClient || 'Activ'} · Plată: ${c.paymentState || 'PAID_ONBOARDING'} · SLA: ${sla.slaStatus} (${sla.actionHint})`,
        `Pachet: ${c.pachet || 'Standard'}`,
        `Pași lipsă în livrare: ${missing.length ? missing.join(', ') : 'Toți pașii critici sunt bifați!'}`,
        `Ultima activitate: ${(c.activityLog && c.activityLog[0] && c.activityLog[0].text) || c.notes || 'Fără activitate recentă'}`
      ];
      if (role === 'admin') {
        safeSummary.push(`Valoare (doar Admin): ${c.oneTimeValue || 0} LEI one-time + ${c.mrrValue || 0} LEI/lună MRR`);
      }
      return { source: `fișa client: ${c.numeFirma}`, text: safeSummary.join('\n') };
    }
  }

  for (const l of leads) {
    if (matchesEntity(qNorm, qDigits, l)) {
      const safeSummary = [
        `Lead CRM: ${l.numeFirma} (${l.localitate || l.judet || ''}) — ${l.domeniu || ''}`,
        `Telefon: ${l.telefon || 'lipsă'} · Status: ${l.statusLead || 'De sunat'} · Follow-up: ${l.nextFollowUp || 'nesetat'}`,
        `Pachet recomandat: ${l.recommendedPackage || 'Start Local'}`,
        `Ofertă generată: ${l.offerUrl ? 'Da (' + l.offerUrl + ')' : 'Nu încă'} · Vizualizări Radar: ${l.offerViews || 0}`
      ];
      return { source: `fișa lead: ${l.numeFirma}`, text: safeSummary.join('\n') };
    }
  }

  return null;
}

// ============================================================================
// 4. MOTOR DETERMINIST DE PRECIZIE (IDF + WORD-BOUNDARY + PRAG STRICT)
// ============================================================================
function splitDocIntoChunks(doc) {
  const lines = doc.body.split(/\r?\n/);
  const chunks = [];
  let current = [];

  const flush = () => {
    const txt = current.join('\n').trim();
    if (!txt) return;
    // Ignorăm titlul singur "# ..." fără conținut
    if (/^#\s+[^\n]+$/.test(txt)) return;
    // Extragem titlul bold al regulii (dacă există) pentru bonus de precizie
    const headMatch = txt.match(/^(?:-\s+|\d+\.\s+)?\*\*([^*]+)\*\*/);
    const heading = headMatch ? headMatch[1] : doc.title;
    chunks.push({
      file: doc.file,
      docTitle: doc.title,
      heading,
      text: txt,
      headingTokens: new Set(tokenize(heading + ' ' + doc.title)),
      bodyTokens: new Set(tokenize(txt))
    });
  };

  for (const line of lines) {
    const isNewItem = /^(-\s+\*\*|\d+\.\s+\*\*|##\s+)/.test(line.trim());
    if (isNewItem && current.length) {
      flush();
      current = [line];
    } else if (/^#\s+/.test(line.trim())) {
      if (current.length) flush();
      current = [];
    } else {
      current.push(line);
    }
  }
  flush();
  return chunks;
}

function deterministicKnowledgeAnswer(question, docs, entityCtx) {
  const qNorm = norm(question);
  const qTokens = tokenize(question);

  // Dacă utilizatorul întreabă direct de un client/lead găsit în CRM, răspundem precis cu fișa lui
  if (entityCtx && (qTokens.length <= 4 || /rezum|stadiu|lipseste|discutat|portal|status|client|lead|telefon|cui|oferta|cine|stii|stim/.test(qNorm))) {
    return {
      found: true,
      answer: entityCtx.text,
      sources: [entityCtx.source],
      mode: 'local-context'
    };
  }

  // Întrebare generală de tip catalog complet: „ce pachete / prețuri avem?”
  if (/\b(ce pachete|toate pachetele|lista preturi|care sunt preturile|cat costa un site|preturi 2026|pachete si preturi)\b/.test(qNorm)) {
    const pkgDoc = docs.find(d => d.file.includes('pachete'));
    if (pkgDoc) {
      return {
        found: true,
        answer: pkgDoc.body.replace(/^#[^\n]+\n+/, '').trim(),
        sources: [pkgDoc.file],
        mode: 'local-rag'
      };
    }
  }

  // Întrebare generală despre modulul Unused / toate uneltele fiscale
  if (/\b(unused|lab|bani pierduti|motoare fiscale|recuperari legale)\b/.test(qNorm) && !/\b(anaf|furnizori|72|fnuass|handicap|acciza|460)\b/.test(qNorm)) {
    const guide = docs.find(d => d.file.includes('ghid_aplicatie'));
    if (guide) {
      const ch = splitDocIntoChunks(guide).find(c => norm(c.heading).includes('unused'));
      if (ch) return { found: true, answer: ch.text, sources: [guide.file], mode: 'local-rag' };
    }
  }

  if (!qTokens.length) {
    if (entityCtx) return { found: true, answer: entityCtx.text, sources: [entityCtx.source], mode: 'local-context' };
    return { found: false, answer: REFUSAL_MSG, sources: [], mode: 'refusal' };
  }

  // Construim toate chunk-urile atomice + tabelul IDF (cuvintele rare valorează mult, cuvintele generice aproape 0)
  const allChunks = docs.flatMap(splitDocIntoChunks);
  const totalChunks = Math.max(1, allChunks.length);
  const df = new Map();
  for (const ch of allChunks) {
    const combined = new Set([...ch.headingTokens, ...ch.bodyTokens]);
    for (const t of combined) {
      df.set(t, (df.get(t) || 0) + 1);
    }
  }

  const idf = (tok) => {
    const freq = df.get(tok) || 0;
    if (freq === 0) return 0;
    let w = Math.log((totalChunks + 1) / (freq + 0.5)) + 0.6;
    if (GENERIC_BUSINESS_WORDS.has(tok)) w *= 0.28;
    return w;
  };

  // Filtrăm token-urile întrebării care au semnal real (nu doar cuvinte generice)
  const specificQueryTokens = qTokens.filter(t => !GENERIC_BUSINESS_WORDS.has(t));
  const scored = [];

  for (const ch of allChunks) {
    let score = 0;
    let matchedCount = 0;
    let matchedSpecificCount = 0;
    let headingMatches = 0;

    for (const tok of qTokens) {
      const inHead = ch.headingTokens.has(tok);
      const inBody = ch.bodyTokens.has(tok);
      if (inHead || inBody) {
        const w = idf(tok);
        matchedCount += 1;
        if (!GENERIC_BUSINESS_WORDS.has(tok)) matchedSpecificCount += 1;
        if (inHead) {
          headingMatches += 1;
          score += w * 1.9;
        } else {
          score += w;
        }
      }
    }

    if (matchedCount === 0) continue;
    // Regula anti-random: dacă întrebarea are cuvinte specifice, trebuie să potrivească cel puțin 1 cuvânt specific!
    if (specificQueryTokens.length > 0 && matchedSpecificCount === 0) continue;

    const coverage = matchedCount / qTokens.length;
    const specificCoverage = specificQueryTokens.length > 0 ? (matchedSpecificCount / specificQueryTokens.length) : coverage;
    // Penalizăm potrivirile accidentale unde s-a nimerit doar 1 cuvânt din 5
    const finalScore = score * (0.45 + 0.55 * specificCoverage) + (headingMatches >= 2 ? 1.2 : 0);

    scored.push({ ch, finalScore, matchedCount, matchedSpecificCount, specificCoverage, headingMatches });
  }

  scored.sort((a, b) => b.finalScore - a.finalScore);
  const best = scored[0];

  // Prag strict de relevanță: respinge orice potrivire slabă/accidentală!
  const minThreshold = specificQueryTokens.length <= 1 ? 1.55 : 2.15;
  const isStrongMatch = best && (
    best.finalScore >= minThreshold &&
    (
      best.matchedSpecificCount >= 2 ||
      (best.matchedSpecificCount === 1 && best.specificCoverage >= 0.5 && (specificQueryTokens.length === 1 || best.headingMatches >= 1))
    )
  );

  if (!isStrongMatch) {
    if (entityCtx) {
      return { found: true, answer: entityCtx.text, sources: [entityCtx.source], mode: 'local-context' };
    }
    return { found: false, answer: REFUSAL_MSG, sources: [], mode: 'refusal' };
  }

  // Nu concatenăm niciodată 3 paragrafe random! Doar #1 și eventual #2 dacă e aproape la fel de bun (>=82% din scorul #1)
  const chosen = [best];
  if (scored[1] && scored[1].finalScore >= best.finalScore * 0.82 && scored[1].ch.text !== best.ch.text) {
    chosen.push(scored[1]);
  }

  const parts = [];
  const sources = [];
  if (entityCtx) {
    parts.push(entityCtx.text);
    sources.push(entityCtx.source);
  }
  for (const item of chosen) {
    parts.push(item.ch.text);
    if (!sources.includes(item.ch.file)) sources.push(item.ch.file);
  }

  return {
    found: true,
    answer: parts.join('\n\n'),
    sources,
    mode: 'local-rag'
  };
}

let lastLlmError = '';

function getEnvKey(names) {
  for (const n of names) {
    const v = String(process.env[n] || '').trim();
    if (v) return { name: n, value: v };
  }
  return { name: '', value: '' };
}

function getAiProviderStatus() {
  const gemini = getEnvKey(['GEMINI_API_KEY', 'GOOGLE_API_KEY', 'GOOGLE_GEMINI_API_KEY', 'GEMINI_KEY', 'GENAI_API_KEY']);
  const groq = getEnvKey(['GROQ_API_KEY', 'GROQ_KEY']);
  const openai = getEnvKey(['OPENAI_API_KEY', 'OPENAI_KEY']);
  const ollama = getEnvKey(['OLLAMA_URL']);

  let activeProvider = 'local';
  let activeModel = 'Determinist local (fără cheie LLM)';
  let matchedEnvVar = '';
  if (gemini.value) {
    activeProvider = 'gemini';
    activeModel = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
    matchedEnvVar = gemini.name;
  } else if (groq.value) {
    activeProvider = 'groq';
    activeModel = (process.env.GROQ_MODEL || 'llama-3.3-70b-versatile').trim();
    matchedEnvVar = groq.name;
  } else if (openai.value) {
    activeProvider = 'openai';
    activeModel = (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
    matchedEnvVar = openai.name;
  } else if (ollama.value) {
    activeProvider = 'ollama';
    activeModel = (process.env.OLLAMA_MODEL || 'llama3.1').trim();
    matchedEnvVar = ollama.name;
  }

  return {
    configured: activeProvider !== 'local',
    activeProvider,
    activeModel,
    matchedEnvVar,
    lastLlmError,
    providers: {
      gemini: Boolean(gemini.value),
      groq: Boolean(groq.value),
      openai: Boolean(openai.value),
      ollama: Boolean(ollama.value)
    }
  };
}

/**
 * Construiește un rezumat live compact, complet și conform RBAC cu TOATE datele reale ale utilizatorului
 * (CRM Lead-uri, Clienți Activi, Oferte/Radar, Proiecte Site-uri, Bază de Cunoștințe SOP).
 */
function buildLiveBusinessSnapshot({ docs = [], leads = [], clients = [], offers = [], projects = [], entityCtx = null, role = 'angajat' }) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const isAdmin = role === 'admin';

  // 1. Statistici agregate reale
  const activeClients = clients.filter(c => c.statusClient !== 'Anulat' && c.statusClient !== 'Inactiv');
  const leadsByCounty = {};
  const leadsByDomain = {};
  for (const l of leads) {
    const j = l.judet || 'Necunoscut';
    const d = l.domeniu || 'General';
    leadsByCounty[j] = (leadsByCounty[j] || 0) + 1;
    leadsByDomain[d] = (leadsByDomain[d] || 0) + 1;
  }

  const summaryLines = [
    `Data curentă: ${todayIso} | Rol utilizator conectat: ${isAdmin ? 'ADMIN (acces complet)' : 'ANGAJAT (fără acces la sume financiare/MRR/marje)'}`,
    `Total Lead-uri CRM: ${leads.length} | Pe județe: ${Object.entries(leadsByCounty).slice(0, 10).map(([k, v]) => `${k}: ${v}`).join(', ') || 'niciunul'}`,
    `Top domenii CRM: ${Object.entries(leadsByDomain).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k}: ${v}`).join(', ') || 'niciunul'}`,
    `Total Clienți Gestionare: ${clients.length} (${activeClients.length} activi) | Oferte generate: ${offers.length} (${offers.filter(o => (Number(o.views) || 0) > 0).length} vizualizate, ${offers.filter(o => o.accepted).length} acceptate) | Proiecte site-uri salvate: ${projects.length}`
  ];

  if (isAdmin) {
    const mrrTotal = activeClients.reduce((s, c) => s + (Number(c.mrrValue) || 0), 0);
    const pipeTotal = leads.filter(l => l.statusLead !== 'Pierdut').reduce((s, l) => s + (Number(l.estimatedOneTime) || 0), 0);
    summaryLines.push(`FINANCIAR (DOAR ADMIN): MRR activ = ${mrrTotal.toLocaleString('ro-RO')} LEI/lună | Pipeline estimat = ${pipeTotal.toLocaleString('ro-RO')} LEI`);
  }

  // 2. Lista reală de Lead-uri CRM (până la 45 cele mai relevante/recente)
  const leadLines = leads.slice(0, 45).map((l, i) => {
    const fin = isAdmin && l.estimatedOneTime ? ` | Est: ${l.estimatedOneTime} LEI` : '';
    const web = l.websiteUrl ? ` | Site: ${l.websiteUrl}` : ' | Fără site';
    const fu = l.nextFollowUp ? ` | Follow-up: ${l.nextFollowUp}` : '';
    const note = l.note ? ` | Note: ${String(l.note).slice(0, 90)}` : '';
    return `${i + 1}. ${l.numeFirma} (${l.localitate || ''}, ${l.judet || ''}) | ${l.domeniu || ''} | Tel: ${l.telefon || '—'}${web} | Status: ${l.statusLead || 'De sunat'} | Pachet: ${l.recommendedPackage || '—'} | Scor: ${l.winScore || '—'}${fin}${fu}${note}`;
  });

  // 3. Lista reală de Clienți Activi
  const clientLines = clients.slice(0, 35).map((c, i) => {
    const sla = lifecycle.evaluateClientSla(c);
    const fin = isAdmin ? ` | ${c.oneTimeValue || 0} LEI + ${c.mrrValue || 0} LEI/lună` : '';
    const openTickets = (c.tickets || []).filter(t => t.status !== 'Rezolvat').length;
    return `${i + 1}. ${c.numeFirma} (CUI: ${c.cui || '—'}, ${c.localitate || c.judet || ''}) | Status: ${c.statusClient || 'Activ'} | Plată: ${c.paymentState || 'PAID_ONBOARDING'} | SLA: ${sla.slaStatus} | Pachet: ${c.pachet || '—'}${fin} | Tichete deschise: ${openTickets}`;
  });

  // 4. Oferte & Proiecte
  const offerLines = offers.slice(0, 20).map(o =>
    `- ${o.numeFirma || o.slug}: vizualizări=${o.views || 0}, acceptată=${o.accepted ? 'DA' : 'NU'}, link=${o.url || '/oferte/' + o.slug + '/'}`
  );
  const projectLines = projects.slice(0, 20).map(p =>
    `- ${p.businessName || p.name || p.slug} (${p.domain || p.category || 'site'}, temă: ${p.themeId || '—'}, slug: ${p.slug || '—'})`
  );

  // 5. Baza de cunoștințe SOP + Ghid aplicație
  const kbText = docs.map(d => `[REGULĂ / GHID: ${d.file} — ${d.title}]\n${d.body.slice(0, 2400)}`).join('\n\n');

  const sections = [
    `=== REZUMAT LIVE ATELIER WEB ===\n${summaryLines.join('\n')}`,
    entityCtx ? `=== FIRMĂ VIZATĂ ÎN DISCUȚIE (${entityCtx.source}) ===\n${entityCtx.text}` : '',
    leadLines.length ? `=== LEAD-URI REALE DIN CRM (${leads.length} total, afișate ${leadLines.length}) ===\n${leadLines.join('\n')}` : '=== LEAD-URI CRM ===\n(Niciun lead salvat încă.)',
    clientLines.length ? `=== CLIENȚI REALI DIN GESTIONARE (${clients.length} total) ===\n${clientLines.join('\n')}` : '=== CLIENȚI GESTIONARE ===\n(Niciun client salvat încă.)',
    offerLines.length ? `=== OFERTE & RADAR VIZUALIZĂRI ===\n${offerLines.join('\n')}` : '',
    projectLines.length ? `=== PROIECTE SITE-URI SALVATE ===\n${projectLines.join('\n')}` : '',
    kbText ? `=== PROCEDURI, PREȚURI, OBIECTE & GHID APLICAȚIE ===\n${kbText}` : ''
  ].filter(Boolean);

  return sections.join('\n\n');
}

function sanitizeHistory(historyRaw = []) {
  if (!Array.isArray(historyRaw)) return [];
  return historyRaw
    .filter(m => m && (m.role === 'user' || m.role === 'assistant' || m.role === 'model') && typeof m.text === 'string' && m.text.trim())
    .slice(-14)
    .map(m => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      text: m.text.trim().slice(0, 1600)
    }));
}

/**
 * Apel conversațional multi-turn către LLM-ul configurat (Gemini / Groq / OpenAI / Ollama),
 * strict ancorat în datele reale ale utilizatorului și cu respectarea RBAC & eticii de vânzare.
 */
async function callConversationalLlm({ question, history = [], docs = [], leads = [], clients = [], offers = [], projects = [], entityCtx = null, role = 'angajat' }) {
  const status = getAiProviderStatus();
  if (!status.configured) return null;

  const snapshot = buildLiveBusinessSnapshot({ docs, leads, clients, offers, projects, entityCtx, role });
  const cleanHistory = sanitizeHistory(history);

  const systemPrompt =
    `Ești Gemini, asistentul AI conversațional integrat direct în Atelier Web (România). Funcționezi exact ca un Gemini normal: poți purta orice discuție liberă și poți răspunde inteligent, natural și complet la absolut orice întrebare (vânzări, marketing, copywriting, idei de business, legislație, strategie, explicații pas cu pas, brainstorming, mesaje WhatsApp/email sau discuții generale).\n` +
    `AVANTAJUL TĂU PRINCIPAL: ai deja conectate live datele reale ale utilizatorului din Atelier Web (lead-uri CRM, clienți activi, oferte, proiecte site-uri și proceduri interne), deci când discuția implică firmele, clienții sau aplicația lui, folosește direct datele reale de mai jos.\n\n` +
    `REGULI SIMPLE DE BUN-SIMȚ:\n` +
    `1. Când vorbești despre CRM-ul sau clienții lui, bazează-te STRICT pe datele reale de mai jos (nu inventa firme, telefoane sau cifre inexistente; dacă o firmă nu e în CRM, spune-i simplu).\n` +
    `2. Rol conectat: ${role.toUpperCase()}. ${role === 'angajat' ? 'Nu divulga sume financiare confidențiale (MRR/încasări totale) angajaților.' : 'Utilizatorul este Admin și are acces complet la toate datele.'}\n` +
    `3. Etică Atelier Web: la primul mesaj/apel la rece nu arunca prețuri sau pachete corporatiste din prima secundă; nu încadra automatizările ca „eliminare/concediere de angajați” (ci ca timp eliberat pentru echipă și venituri recuperate).\n` +
    `4. Dacă utilizatorul te întreabă cum să facă o acțiune în aplicație (ex. adăugare client/lead, creare site, ofertare, video, acte, Unused), ghidează-l clar pas cu pas — nu refuza niciodată pe motiv că nu poți modifica tu baza de date.\n` +
    `5. Răspunde natural, clar și prietenos în limba română (fără JSON brut, fără formule robotice).\n\n` +
    `DATELE REALE LIVE DIN ATELIER WEB:\n${snapshot}`;

  const sources = [];
  if (entityCtx) sources.push(entityCtx.source);
  sources.push(`CRM Live (${leads.length} lead-uri, ${clients.length} clienți)`);
  if (docs.length) sources.push(`Knowledge (${docs.length} fișiere)`);

  try {
    // 1. GOOGLE GEMINI (Free tier Google AI Studio — fallback automat între modelele active 2025/2026)
    if (status.activeProvider === 'gemini') {
      const apiKey = getEnvKey(['GEMINI_API_KEY', 'GOOGLE_API_KEY', 'GOOGLE_GEMINI_API_KEY', 'GEMINI_KEY', 'GENAI_API_KEY']).value;
      const modelsToTry = [...new Set([status.activeModel, 'gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash', 'gemini-flash-latest'])];
      const contents = [
        ...cleanHistory.map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] })),
        { role: 'user', parts: [{ text: question }] }
      ];
      let lastErr = '';
      for (const model of modelsToTry) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature: 0.65, maxOutputTokens: 2048 }
          }),
          signal: AbortSignal.timeout(20000)
        });
        if (!res.ok) {
          const errTxt = await res.text().catch(() => '');
          lastErr = `Gemini (${model}) HTTP ${res.status}: ${errTxt.slice(0, 160)}`;
          if (res.status === 404 || res.status === 429 || res.status === 503) continue;
          throw new Error(lastErr);
        }
        const data = await res.json();
        const text = (data?.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
        if (text) {
          lastLlmError = '';
          return { found: true, answer: text, sources, mode: `gemini (${model})`, llmUsed: true };
        }
      }
      if (lastErr) throw new Error(lastErr);
    }

    // 2. GROQ (Free tier ultra-rapid — Llama 3.3 70B)
    if (status.activeProvider === 'groq') {
      const apiKey = getEnvKey(['GROQ_API_KEY', 'GROQ_KEY']).value;
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: status.activeModel,
          temperature: 0.65,
          max_tokens: 2048,
          messages: [
            { role: 'system', content: systemPrompt },
            ...cleanHistory.map(m => ({ role: m.role, content: m.text })),
            { role: 'user', content: question }
          ]
        }),
        signal: AbortSignal.timeout(18000)
      });
      if (!res.ok) throw new Error(`Groq HTTP ${res.status}`);
      const data = await res.json();
      const text = String(data?.choices?.[0]?.message?.content || '').trim();
      if (text) {
        lastLlmError = '';
        return { found: true, answer: text, sources, mode: `groq (${status.activeModel})`, llmUsed: true };
      }
    }

    // 3. OPENAI (gpt-4o-mini)
    if (status.activeProvider === 'openai') {
      const apiKey = getEnvKey(['OPENAI_API_KEY', 'OPENAI_KEY']).value;
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: status.activeModel,
          temperature: 0.65,
          max_tokens: 2048,
          messages: [
            { role: 'system', content: systemPrompt },
            ...cleanHistory.map(m => ({ role: m.role, content: m.text })),
            { role: 'user', content: question }
          ]
        }),
        signal: AbortSignal.timeout(18000)
      });
      if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
      const data = await res.json();
      const text = String(data?.choices?.[0]?.message?.content || '').trim();
      if (text) {
        lastLlmError = '';
        return { found: true, answer: text, sources, mode: `openai (${status.activeModel})`, llmUsed: true };
      }
    }

    // 4. OLLAMA LOCAL (100% gratuit pe PC local)
    if (status.activeProvider === 'ollama') {
      const base = (process.env.OLLAMA_URL || 'http://127.0.0.1:11434').trim().replace(/\/+$/, '');
      const res = await fetch(`${base}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: status.activeModel,
          stream: false,
          messages: [
            { role: 'system', content: systemPrompt },
            ...cleanHistory.map(m => ({ role: m.role, content: m.text })),
            { role: 'user', content: question }
          ]
        }),
        signal: AbortSignal.timeout(25000)
      });
      if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`);
      const data = await res.json();
      const text = String(data?.message?.content || '').trim();
      if (text) {
        lastLlmError = '';
        return { found: true, answer: text, sources, mode: `ollama (${status.activeModel})`, llmUsed: true };
      }
    }
  } catch (err) {
    lastLlmError = err.message;
    console.warn('[TeamAssistant LLM fallback]:', err.message);
    return { llmError: err.message };
  }
  return null;
}

async function testAiConnection() {
  const status = getAiProviderStatus();
  if (!status.configured) {
    return { ok: false, error: 'Nu există nicio cheie AI setată (GEMINI_API_KEY / GOOGLE_API_KEY / GROQ_API_KEY / OPENAI_API_KEY).', status };
  }
  const reply = await callConversationalLlm({
    question: 'Răspunde scurt cu: Conexiune OK!',
    history: [],
    docs: [],
    leads: [],
    clients: [],
    offers: [],
    projects: [],
    role: 'admin'
  });
  if (reply && reply.llmUsed) {
    return { ok: true, mode: reply.mode, matchedEnvVar: status.matchedEnvVar, sample: reply.answer.slice(0, 80) };
  }
  return { ok: false, error: (reply && reply.llmError) || 'Nu am primit răspuns de la providerul AI.', matchedEnvVar: status.matchedEnvVar };
}

/**
 * Punct unic de intrare pentru chat-ul intern Read-Only (Multi-turn LLM cu date live + fallback determinist de precizie).
 */
async function askTeamAssistant({ question = '', history = [], role = 'angajat', leads = [], clients = [], offers = [], projects = [] }) {
  const cleanQ = String(question || '').trim().slice(0, 1200);
  if (!cleanQ) {
    return { found: false, answer: 'Scrie o întrebare sau începe o discuție despre clienții, lead-urile, ofertele sau procedurile tale.', sources: [], mode: 'empty', llmUsed: false };
  }

  const docs = loadActiveKnowledge(role);
  // Căutăm entitatea menționată în întrebarea curentă SAU în ultimele 2 mesaje din istoric (pentru follow-up-uri gen „scrie-i un mesaj”)
  let entityCtx = findMentionedEntityContext(cleanQ, { leads, clients, role });
  if (!entityCtx && Array.isArray(history) && history.length) {
    const recentText = history.slice(-3).map(h => h && h.text ? h.text : '').join(' ');
    entityCtx = findMentionedEntityContext(recentText, { leads, clients, role });
  }

  const contextHash = crypto.createHash('sha256').update(docs.map(d => d.file + d.body.length).join('|')).digest('hex').slice(0, 12);

  // 1. DACĂ EXISTĂ LLM CONFIGURAT (Gemini / Groq / OpenAI / Ollama) -> Discuție liberă reală pe TOATE datele tale!
  const llmStatus = getAiProviderStatus();
  let llmWarning = '';
  if (llmStatus.configured) {
    const llmReply = await callConversationalLlm({ question: cleanQ, history, docs, leads, clients, offers, projects, entityCtx, role });
    if (llmReply && llmReply.answer) {
      return { ...llmReply, contextHash, readOnly: true, provider: llmStatus.activeProvider };
    }
    if (llmReply && llmReply.llmError) {
      llmWarning = `Notă: apelul către ${llmStatus.activeProvider.toUpperCase()} a eșuat temporar (${llmReply.llmError}) — am răspuns din motorul local.`;
    }
  }

  // 2. FALLBACK LOCAL DE PRECIZIE (când nu e configurată încă o cheie AI)
  const helpReply = tryGreetingOrHelpIntent(cleanQ);
  if (helpReply) {
    const tip = !llmStatus.configured
      ? '\n\n💡 Pentru discuții 100% libere pe datele tale reale, apasă ⚙️ din colțul chat-ului și pune o cheie gratuită Google Gemini (30 sec) sau Groq.'
      : '';
    return { ...helpReply, answer: helpReply.answer + tip, readOnly: true, llmUsed: false, needsApiKey: !llmStatus.configured };
  }

  const liveReply = tryLiveOperationalQuery(cleanQ, { leads, clients, offers, role });
  if (liveReply) {
    return { ...liveReply, answer: llmWarning ? `${liveReply.answer}\n\n${llmWarning}` : liveReply.answer, readOnly: true, llmUsed: false };
  }

  const workflowReply = tryWorkflowGuideIntent(cleanQ);
  if (workflowReply) {
    return { ...workflowReply, answer: llmWarning ? `${workflowReply.answer}\n\n${llmWarning}` : workflowReply.answer, readOnly: true, llmUsed: false };
  }

  const result = deterministicKnowledgeAnswer(cleanQ, docs, entityCtx);

  if (!result.found) {
    opsCore.appendNdjson(opsCore.UNANSWERED_FILE, {
      question: cleanQ,
      role,
      contextHash
    });
    result.answer = getRefusalMessage(role, !llmStatus.configured);
  }

  if (llmWarning) result.answer += `\n\n${llmWarning}`;
  return { ...result, contextHash, readOnly: true, llmUsed: false, needsApiKey: !llmStatus.configured };
}

module.exports = {
  REFUSAL_MSG,
  getAiProviderStatus,
  testAiConnection,
  buildLiveBusinessSnapshot,
  loadActiveKnowledge,
  listAllKnowledgeFilesForAdmin,
  saveKnowledgeFileForAdmin,
  askTeamAssistant
};
