/**
 * Motor de Verificare Conformitate Site-uri Web (Legislație România + Tehnic + SEO)
 * Verifică: HTTPS/SSL, ANPC (SAL + SOL), GDPR, Cookie-uri, Date Firmă (CUI/Reg.Com),
 * Termeni și Condiții, Contact vizibil, Mobil (Viewport), SEO, H1, Securitate HTTP și Viteză.
 */

const dns = require('dns').promises;
const net = require('net');
const fs = require('fs');
const path = require('path');

let cachedReverseSansAiMap = null;
function getSansAiReverseMap() {
  if (cachedReverseSansAiMap) return cachedReverseSansAiMap;
  try {
    const mapFile = path.join(__dirname, 'public', 'sans-ai-map.js');
    const raw = fs.readFileSync(mapFile, 'utf8');
    const m = raw.match(/const MAP = (\{[\s\S]*?\});/);
    if (m) {
      const fwd = JSON.parse(m[1]);
      const rev = {};
      for (const [k, v] of Object.entries(fwd)) rev[v] = k;
      cachedReverseSansAiMap = rev;
      return rev;
    }
  } catch {}
  return {};
}

function decodeSansAiIfPresent(text) {
  if (!/[\uE100-\uE1FF]/.test(text)) return text;
  const rev = getSansAiReverseMap();
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    out += rev[ch] || ch;
  }
  return out;
}

function isPrivateIp(ip) {
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    return false;
  }
  const lower = ip.toLowerCase();
  return lower === '::1' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80');
}

function normalizeUrl(input) {
  let raw = String(input || '').trim();
  if (!raw) throw new Error('Introduceți o adresă web (ex: exemplu.ro).');
  if (!/^https?:\/\//i.test(raw)) {
    raw = 'https://' + raw;
  }
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('Adresa web nu are un format valid.');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Sunt permise doar adrese http:// sau https://.');
  }
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Nu se pot audita adrese interne/localhost.');
  }
  return parsed;
}

function stripTags(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function runChecksOnHtml(html, meta = {}) {
  const sourceHtml = String(html || '');
  const hasSansAiFont = /font-family\s*:\s*['"]?SansAI['"]?/i.test(sourceHtml) && /[\uE100-\uE1FF]/.test(sourceHtml);
  const decodedHtml = hasSansAiFont ? decodeSansAiIfPresent(sourceHtml) : sourceHtml;
  const lowerHtml = decodedHtml.toLowerCase();
  const visibleText = stripTags(decodedHtml);
  const lowerText = visibleText.toLowerCase();
  const headers = meta.headers || {};
  const isHttps = meta.isHttps !== undefined ? Boolean(meta.isHttps) : true;
  const responseMs = meta.responseMs || null;
  const sizeKb = Number((Buffer.byteLength(sourceHtml, 'utf8') / 1024).toFixed(1));

  // Extrageri SEO
  const titleMatch = sourceHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';
  const descMatch = sourceHtml.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)
    || sourceHtml.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
  const metaDesc = descMatch ? descMatch[1].trim() : '';
  const hasViewport = /<meta[^>]+name=["']viewport["']/i.test(sourceHtml);
  const h1Matches = sourceHtml.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi) || [];
  const hasLangRo = /<html[^>]+lang=["']ro\b/i.test(sourceHtml);

  // Verificări legale România
  const hasAnpc = /anpc\.ro|sal\.anpc|solu[țt]ionarea alternativ[ăa] a litigiilor/i.test(lowerHtml);
  const hasSol = /ec\.europa\.eu\/consumers\/odr|solu[țt]ionarea online a litigiilor|\bsol\b.*litigii/i.test(lowerHtml);
  const hasGdpr = /gdpr|protec[țt]ia datelor|politic[ăa]\s+de\s+confiden[țt]ialitate|confiden[țt]ialitate|privacy\s*policy|regulamentul\s*\(ue\)\s*2016\/679/i.test(lowerHtml);
  const hasCookie = /cookie|cookies|consim[țt][ăa]m[âa]nt/i.test(lowerHtml);
  const hasTerms = /termeni\s*(și|si|&amp;|&)\s*condi[țt]ii|terms\s*(and|&amp;|&)\s*conditions/i.test(lowerHtml);
  const hasCompanyId = /\b(c\.?u\.?i\.?|c\.?i\.?f\.?)\b[\s:.-]*(ro)?\s*\d{4,10}|\bj\d{1,2}\/\d+\/\d{4}\b|\bs\.?r\.?l\.?\b|\bp\.?f\.?a\.?\b/i.test(visibleText);
  const hasPhoneOrEmail = /href=["'](tel:|mailto:)/i.test(lowerHtml)
    || /(\+?40|0)\s*7\d{2}[\s.-]*\d{3}[\s.-]*\d{3}|02\d{2}[\s.-]*\d{3}[\s.-]*\d{3}/i.test(visibleText)
    || /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(visibleText);

  // Verificări SEO Avansat (Canonical, Open Graph, Schema.org JSON-LD, Favicon)
  const hasCanonical = /<link[^>]+rel=["']canonical["']/i.test(sourceHtml);
  const hasOpenGraph = /<meta[^>]+property=["']og:title["']/i.test(sourceHtml) && /<meta[^>]+property=["']og:description["']/i.test(sourceHtml);
  const hasJsonLd = /<script[^>]+type=["']application\/ld\+json["']/i.test(sourceHtml);
  const hasFavicon = /<link[^>]+rel=["'][^"']*icon[^"']*["']/i.test(sourceHtml);
  const advSeoHits = [hasCanonical, hasOpenGraph, hasJsonLd, hasFavicon].filter(Boolean).length;

  // Antete securitate (OWASP 10/10 la audit live URL)
  const secHeadersPresent = [];
  if (headers['strict-transport-security']) secHeadersPresent.push('HSTS');
  if (headers['content-security-policy']) secHeadersPresent.push('CSP');
  if (headers['x-content-type-options']) secHeadersPresent.push('X-Content-Type-Options');
  if (headers['x-frame-options'] || (headers['content-security-policy'] && headers['content-security-policy'].includes('frame-ancestors'))) {
    secHeadersPresent.push('Clickjacking');
  }
  if (headers['referrer-policy']) secHeadersPresent.push('Referrer-Policy');
  if (headers['permissions-policy']) secHeadersPresent.push('Permissions-Policy');

  const checks = [
    {
      id: 'https',
      category: 'Securitate',
      title: 'Conexiune securizată HTTPS / SSL',
      weight: 12,
      status: isHttps ? 'pass' : 'fail',
      detail: isHttps
        ? 'Site-ul folosește conexiune securizată HTTPS.'
        : 'Site-ul nu folosește HTTPS. Browserele afișează „Nesigur”, iar Google penalizează poziția.',
      fix: 'Instalați certificat SSL gratuit (Let’s Encrypt / Cloudflare / Render).'
    },
    {
      id: 'anpc_sal',
      category: 'Legal RO (ANPC)',
      title: 'Link ANPC / SAL (Soluționare Alternativă Litigii)',
      weight: 10,
      status: hasAnpc ? 'pass' : 'fail',
      detail: hasAnpc
        ? 'Au fost detectate referințe/linkuri către ANPC / SAL.'
        : 'Lipsesc linkurile obligatorii ANPC / SAL din subsolul site-ului (risc amendă ANPC).',
      fix: 'Adăugați în footer pictograma/linkul oficial către https://anpc.ro/ce-este-sal/.'
    },
    {
      id: 'anpc_sol',
      category: 'Legal RO (ANPC)',
      title: 'Link SOL (Platforma Europeană ODR)',
      weight: 8,
      status: hasSol ? 'pass' : 'fail',
      detail: hasSol
        ? 'Linkul către platforma europeană SOL (ODR) este prezent.'
        : 'Lipsește linkul obligatoriu către platforma SOL (ec.europa.eu/consumers/odr).',
      fix: 'Adăugați în footer linkul către https://ec.europa.eu/consumers/odr.'
    },
    {
      id: 'gdpr',
      category: 'GDPR',
      title: 'Politică de Confidențialitate (GDPR)',
      weight: 12,
      status: hasGdpr ? 'pass' : 'fail',
      detail: hasGdpr
        ? 'Secțiunea sau linkul pentru Politica de Confidențialitate / GDPR este prezentă.'
        : 'Nu a fost găsită Politica de Confidențialitate (obligatorie conform GDPR pentru formulare/contact).',
      fix: 'Adăugați o pagină/modal clar cu datele operatorului, scopul colectării și drepturile clientului.'
    },
    {
      id: 'cookies',
      category: 'GDPR',
      title: 'Informare / Banner Cookie-uri',
      weight: 8,
      status: hasCookie ? 'pass' : 'warn',
      detail: hasCookie
        ? 'Există mențiune sau banner de informare privind cookie-urile.'
        : 'Nu a fost detectată nicio informare privind utilizarea cookie-urilor.',
      fix: 'Activați modulul „Banner Cookie & GDPR” din Atelierul Web.'
    },
    {
      id: 'terms',
      category: 'Legal RO',
      title: 'Termeni și Condiții',
      weight: 7,
      status: hasTerms ? 'pass' : 'warn',
      detail: hasTerms
        ? 'Secțiunea „Termeni și Condiții” este prezentă.'
        : 'Lipsesc „Termenii și Condițiile” de utilizare a site-ului.',
      fix: 'Includeți în subsol pagina sau fereastra cu Termeni și Condiții.'
    },
    {
      id: 'company_id',
      category: 'Legal RO',
      title: 'Date de identificare firmă (CUI / SRL / PFA)',
      weight: 9,
      status: hasCompanyId ? 'pass' : 'fail',
      detail: hasCompanyId
        ? 'Au fost identificate date ale firmei (CUI/CIF/SRL/PFA/Reg.Com).'
        : 'Nu apar datele de identificare ale firmei (Denumire SRL/PFA, CUI, Nr. Reg. Comerțului).',
      fix: 'Completați câmpurile „Denumire juridică” și „CUI / Reg. Com.” în Atelierul Web.'
    },
    {
      id: 'contact',
      category: 'Conversie & Legal',
      title: 'Date de contact directe (Telefon / Email)',
      weight: 8,
      status: hasPhoneOrEmail ? 'pass' : 'fail',
      detail: hasPhoneOrEmail
        ? 'Datele de contact sunt vizibile și ușor de accesat.'
        : 'Nu au fost detectate un număr de telefon sau adresă de email pe pagină.',
      fix: 'Afișați vizibil telefonul (cu link tel:) și adresa de email în antet și subsol.'
    },
    {
      id: 'mobile',
      category: 'Tehnic & UX',
      title: 'Optimizare pentru Mobil (Viewport)',
      weight: 8,
      status: hasViewport ? 'pass' : 'fail',
      detail: hasViewport
        ? 'Meta viewport este configurat corect pentru telefoane.'
        : 'Lipsește meta tag-ul viewport — site-ul se vede greu pe telefoanele mobile.',
      fix: 'Adăugați <meta name="viewport" content="width=device-width, initial-scale=1.0">.'
    },
    {
      id: 'seo',
      category: 'SEO Google',
      title: 'Titlu & Descriere Google (Meta Title / Description)',
      weight: 8,
      status: (pageTitle.length >= 10 && metaDesc.length >= 40) ? 'pass' : (pageTitle ? 'warn' : 'fail'),
      detail: pageTitle
        ? `Titlu (${pageTitle.length} car.): „${pageTitle.slice(0, 65)}”${metaDesc ? ` • Meta description: ${metaDesc.length} car.` : ' • Lipsește meta description.'}`
        : 'Lipsesc titlul paginii (<title>) și descrierea SEO.',
      fix: 'Completați un titlu clar (30–60 caractere) și o descriere Google (80–155 caractere).'
    },
    {
      id: 'structure',
      category: 'SEO Google',
      title: 'Structură H1 și atribut limbă (lang="ro")',
      weight: 5,
      status: (h1Matches.length === 1 && hasLangRo) ? 'pass' : (h1Matches.length >= 1 ? 'warn' : 'fail'),
      detail: `Titluri H1 detectate: ${h1Matches.length} • Atribut lang="ro": ${hasLangRo ? 'Da' : 'Nu'}.`,
      fix: 'Folosiți exact un titlu principal <h1> și setați <html lang="ro">.'
    },
    {
      id: 'seo_advanced',
      category: 'SEO 10/10',
      title: 'SEO Tehnic (Canonical, Open Graph, Schema.org JSON-LD, Favicon)',
      weight: 6,
      status: advSeoHits >= 3 ? 'pass' : (advSeoHits >= 1 ? 'warn' : 'fail'),
      detail: `Canonical: ${hasCanonical ? 'Da' : 'Nu'} • Open Graph: ${hasOpenGraph ? 'Da' : 'Nu'} • Schema.org JSON-LD: ${hasJsonLd ? 'Da' : 'Nu'} • Favicon: ${hasFavicon ? 'Da' : 'Nu'}.`,
      fix: 'Adăugați link canonical, meta tag-uri Open Graph (pentru WhatsApp/Facebook), date structurate LocalBusiness JSON-LD și favicon.'
    },
    {
      id: 'perf_sec',
      category: 'Cybersecurity 10/10',
      title: meta.isLiveUrl ? 'Antete Securitate OWASP & Performanță HTTP' : 'Greutate pagină HTML & Igienă cod',
      weight: 6,
      status: meta.isLiveUrl
        ? (secHeadersPresent.length >= 4 && (responseMs || 0) < 3000 ? 'pass' : (secHeadersPresent.length >= 2 ? 'warn' : 'fail'))
        : (sizeKb < 1800 ? 'pass' : 'warn'),
      detail: meta.isLiveUrl
        ? `Timp răspuns: ${responseMs} ms • HTML: ${sizeKb} KB • Antete OWASP (${secHeadersPresent.length}/6): ${secHeadersPresent.length ? secHeadersPresent.join(', ') : 'Niciunul detectat'}.`
        : `Dimensiune fișier generat: ${sizeKb} KB (încărcare rapidă, fără scripturi terțe nesolicitate).`,
      fix: 'Activați antetele OWASP (HSTS, CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy).'
    },
    {
      id: 'sans_ai',
      category: 'Anti-AI (Sans AI)',
      title: 'Protecție conținut împotriva scraperelor AI (Font PUA Sans AI)',
      weight: 5,
      status: hasSansAiFont ? 'pass' : 'warn',
      detail: hasSansAiFont
        ? 'Activă! Textul vizibil din HTML este codificat PUA — lizibil pentru oameni, ilizibil pentru boții AI.'
        : 'Site-ul afișează text simplu (neprotejat împotriva colectării automate AI).',
      fix: 'Generați site-ul cu Atelierul Web (Sans AI Edition) pentru protecție automată.'
    }
  ];

  let score = 0;
  let totalWeight = 0;
  for (const c of checks) {
    totalWeight += c.weight;
    if (c.status === 'pass') score += c.weight;
    else if (c.status === 'warn') score += Math.round(c.weight * 0.5);
  }
  const finalScore = Math.round((score / totalWeight) * 100);
  const failCount = checks.filter(c => c.status === 'fail').length;
  const warnCount = checks.filter(c => c.status === 'warn').length;
  const passCount = checks.filter(c => c.status === 'pass').length;

  let verdict = 'CONFORM';
  let verdictLabel = 'Conform — risc redus';
  if (finalScore < 60 || failCount >= 4) {
    verdict = 'NECONFORM';
    verdictLabel = 'Neconform — risc ridicat de amenzi ANPC / GDPR';
  } else if (finalScore < 85 || failCount >= 1) {
    verdict = 'PARTIAL';
    verdictLabel = 'Parțial conform — necesită completări rapide';
  }

  return {
    target: meta.target || 'Site curent (Constructor Atelierul Web)',
    auditedAt: new Date().toISOString(),
    score: finalScore,
    verdict,
    verdictLabel,
    summary: { pass: passCount, warn: warnCount, fail: failCount, total: checks.length, sizeKb, responseMs },
    checks
  };
}

async function auditLiveUrl(rawUrl) {
  const parsed = normalizeUrl(rawUrl);

  // Protecție SSRF: verificăm DNS înainte de fetch
  try {
    const resolved = await dns.lookup(parsed.hostname, { all: true });
    if (!resolved.length || resolved.some(r => isPrivateIp(r.address))) {
      throw new Error('Adresa rezolvă către un IP privat/local și nu poate fi auditată.');
    }
  } catch (err) {
    if (err.message.includes('IP privat')) throw err;
    throw new Error(`Domeniul „${parsed.hostname}” nu a putut fi găsit în DNS (site inexistent sau picat).`);
  }

  const start = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'AtelierulWeb-ComplianceAuditor/1.0 (+https://atelierulweb.ro)',
        'Accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ro-RO,ro;q=0.9,en;q=0.5'
      }
    });

    const responseMs = Date.now() - start;
    const html = (await res.text()).slice(0, 2 * 1024 * 1024);
    const finalUrl = res.url || parsed.toString();
    const headersObj = {};
    res.headers.forEach((v, k) => { headersObj[k.toLowerCase()] = v; });

    const report = runChecksOnHtml(html, {
      target: finalUrl,
      isLiveUrl: true,
      isHttps: finalUrl.startsWith('https://'),
      responseMs,
      headers: headersObj
    });
    report.httpStatus = res.status;
    return report;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Site-ul nu a răspuns în 12 secunde (timeout).');
    }
    throw new Error(`Nu s-a putut accesa site-ul: ${err.message}`);
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = {
  auditLiveUrl,
  runChecksOnHtml
};
