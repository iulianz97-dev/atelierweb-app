const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Încarcă automat .env local (fără dependențe externe; pe Render au prioritate variabilele din Environment)
(() => {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const k = line.slice(0, eq).trim();
      const v = line.slice(eq + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
      if (k && process.env[k] === undefined) process.env[k] = v;
    }
  } catch {}
})();
function requireOptional(candidates, fallback) {
  for (const rel of candidates) {
    try {
      return require(rel);
    } catch (e) {
      if (e && e.code !== 'MODULE_NOT_FOUND') throw e;
    }
  }
  console.warn('[AtelierulWeb] Modul lipsă (fallback activ):', candidates.join(' / '));
  return fallback;
}

const githubSync = requireOptional(['./github-sync'], {
  isConfigured: () => false,
  getStatus: () => ({ isConfigured: false, lastSyncStatus: 'NECONFIGURAT' }),
  pullJsonFile: async () => ({ success: false }),
  scheduleSync: () => {},
  updateGithubFile: async () => ({ success: false, error: 'github-sync lipsă' })
});
const complianceAuditor = require('./compliance-auditor');
const security = requireOptional(['./security'], {
  getClientIp: () => 'unknown',
  checkRateLimit: () => ({ allowed: true, remaining: 99, retryAfterSec: 0 }),
  getSecurityHeaders: () => ({ 'X-Content-Type-Options': 'nosniff' }),
  verifySameOrigin: () => true,
  renderRobotsTxt: () => 'User-agent: *\nAllow: /\nDisallow: /studio\nDisallow: /api/\n',
  renderSitemapXml: () => '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>',
  renderSecurityTxt: () => 'Contact: mailto:contact@atelierulweb.ro\n'
});
const leadNotifier = requireOptional(['./lead-notifier', './lib/lead-notifier'], {
  notifyNewLead: async () => {},
  buildPublicClientWhatsappUrl: () => null,
  getNotifierStatus: () => ({ anyConfigured: false, channels: {} })
});
const anaf = requireOptional(['./lib/anaf', './anaf'], {
  lookup: async () => { throw new Error('Modulul anaf.js nu a fost urcat pe server.'); }
});
const obligations = requireOptional(['./lib/obligations', './obligations'], {
  obligationsFor: () => ({ profile: {}, list: [], score: 0, done: 0, total: 0 })
});
const catalog = requireOptional(['./lib/catalog', './catalog'], {
  APPS: [],
  COMMON_GOLIVE: []
});
const sabloane = requireOptional(['./lib/sabloane', './sabloane'], {
  VERSION: '0',
  SABLOANE: [],
  byKey: () => null
});
const salesEngine = requireOptional(['./lib/sales-engine', './sales-engine'], {
  SERVICE_CATALOG: [],
  PACKAGES: [],
  diagnoseLead: () => ({ score: 60, priority: 'Ridicat', recommendedPackage: 'Start Local', recommendedServices: [], estimatedOneTime: 1900, estimatedMrr: 350, painPoints: [], roiHeadline: '' }),
  extractBrandFromUrl: async () => { throw new Error('Modul sales-engine lipsă'); },
  generateOfferHtml: () => '<html><body>Ofertă</body></html>',
  generateOutreachKit: () => ({ whatsappText: '', whatsappLink: '', emailSubject: '', emailBody: '', callScript: '', objections: [], followUps: [] })
});
const growthWeapons = requireOptional(['./lib/growth-weapons', './growth-weapons'], {
  buildInteractiveOfferAddons: () => '',
  renderClientPortalHtml: () => '<html><body>Portal Client</body></html>',
  analyzeClientUpsells: () => ({ untappedMrr: 0, untappedOneTime: 0, opportunities: [] })
});
const prospector = requireOptional(['./lib/prospector', './prospector'], {
  RO_COUNTIES: [],
  NICHE_QUERIES: {},
  searchNationalBusinesses: async () => ({ queryLabel: 'România', totalFound: 0, results: [] })
});
const opsCore = requireOptional(['./lib/ops-core', './ops-core'], null);
const lifecycle = requireOptional(['./lib/lifecycle-engine', './lifecycle-engine'], null);
const teamAssistant = requireOptional(['./lib/team-assistant', './team-assistant'], null);
const videoStudio = requireOptional(['./lib/video-studio', './video-studio'], null);
const adCompliance = requireOptional(['./lib/ad-compliance', './ad-compliance'], null);
const companyLookup = requireOptional(['./lib/company-lookup', './company-lookup'], null);
const autopilot = requireOptional(['./lib/autopilot', './autopilot'], null);
const fiscalArbitrage = requireOptional(['./lib/fiscal-arbitrage', './fiscal-arbitrage'], null);
const insuranceBoost = requireOptional(['./lib/insurance-boost', './insurance-boost'], null);
const clientPortal = requireOptional(['./lib/client-portal', './client-portal'], null);

const PORT = process.env.PORT || 3050;
const STUDIO_PASSWORD = (process.env.STUDIO_PASSWORD || 'atelier2026').trim();
const EMPLOYEE_PASSWORD = (process.env.EMPLOYEE_PASSWORD || 'echipa2026').trim();
const CRON_SECRET = (process.env.CRON_SECRET || '').trim();
const SESSION_SECRET = process.env.STUDIO_SECRET || crypto.createHash('sha256').update('aw_secret_' + STUDIO_PASSWORD).digest('hex');
const SESSION_COOKIE = 'aw_studio_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 zile

const PUBLIC_DIR = path.join(__dirname, 'public');
const FONTS_DIR = path.join(PUBLIC_DIR, 'fonts');
const DATA_DIR = path.join(__dirname, 'data');
const SITES_DIR = path.join(__dirname, 'sites');
const OFFERS_DIR = path.join(__dirname, 'oferte');
const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');
const LEADS_FILE = path.join(DATA_DIR, 'leads.json');
const LEADS_CSV_FILE = path.join(DATA_DIR, 'leaduri_fara_site.csv');
const AUDITS_FILE = path.join(DATA_DIR, 'audits.json');
const CLIENTS_FILE = path.join(DATA_DIR, 'clients.json');
const OFFERS_FILE = path.join(DATA_DIR, 'offers.json');
const DISCARDED_FILE = path.join(DATA_DIR, 'discarded_prospects.json');
const INSURANCE_LEADS_FILE = path.join(DATA_DIR, 'insurance_leads.json');

for (const dir of [PUBLIC_DIR, DATA_DIR, SITES_DIR, OFFERS_DIR]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}
if (!fs.existsSync(PROJECTS_FILE)) fs.writeFileSync(PROJECTS_FILE, '[]', 'utf8');
if (!fs.existsSync(AUDITS_FILE)) fs.writeFileSync(AUDITS_FILE, '[]', 'utf8');
if (!fs.existsSync(CLIENTS_FILE)) fs.writeFileSync(CLIENTS_FILE, '[]', 'utf8');
if (!fs.existsSync(OFFERS_FILE)) fs.writeFileSync(OFFERS_FILE, '[]', 'utf8');
if (!fs.existsSync(DISCARDED_FILE)) fs.writeFileSync(DISCARDED_FILE, '[]', 'utf8');
if (!fs.existsSync(INSURANCE_LEADS_FILE)) fs.writeFileSync(INSURANCE_LEADS_FILE, '[]', 'utf8');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm'
};

// ====== AUTENTIFICARE STUDIO ECHIPÄ‚ (COOKIE SEMNAT HMAC) ======
function parseCookies(req) {
  const header = req.headers.cookie || '';
  const map = {};
  header.split(';').forEach(part => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      map[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  });
  return map;
}

function createSessionToken(role = 'admin') {
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ role, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function getStudioSession(req) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (data && (data.role === 'studio' || data.role === 'admin' || data.role === 'angajat') && data.exp && Date.now() < data.exp) {
      return { role: data.role === 'angajat' ? 'angajat' : 'admin', exp: data.exp };
    }
    return null;
  } catch {
    return null;
  }
}

function isStudioAuthenticated(req) {
  return Boolean(getStudioSession(req));
}

function verifyPasswordRole(input) {
  const a = Buffer.from(String(input || '').trim());
  const adminBuf = Buffer.from(STUDIO_PASSWORD);
  if (a.length === adminBuf.length && crypto.timingSafeEqual(a, adminBuf)) return 'admin';
  const empBuf = Buffer.from(EMPLOYEE_PASSWORD);
  if (EMPLOYEE_PASSWORD && a.length === empBuf.length && crypto.timingSafeEqual(a, empBuf)) return 'angajat';
  return null;
}

function renderClientLoginPage() {
  return `<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Cont Client — Autentificare &amp; Creare Cont | Atelier Web</title>
  <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { min-height: 100vh; display: grid; place-items: center; padding: 24px 14px; background: #E8E5E0; color: #141414; font-family: 'Inter', system-ui, sans-serif; }
    .card { width: 100%; max-width: 500px; background: #fff; border: 1px solid #141414; padding: 30px 28px; box-shadow: 0 20px 50px rgba(20,20,20,0.08); }
    .eyebrow { display: block; font-family: 'Barlow Condensed', sans-serif; font-size: 11px; letter-spacing: 0.18em; color: #6F6A63; text-transform: uppercase; margin-bottom: 6px; }
    h1 { font-family: 'Barlow Condensed', sans-serif; font-size: 30px; font-weight: 500; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 14px; line-height: 1.05; }
    .mode-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 18px; }
    .mode-tab { padding: 10px; border: 1px solid #DCD8D1; background: #F6F5F2; color: #141414; font-family: 'Barlow Condensed', sans-serif; font-size: 14px; letter-spacing: 0.14em; text-transform: uppercase; cursor: pointer; }
    .mode-tab.active { background: #141414; color: #fff; border-color: #141414; }
    .panel { display: none; }
    .panel.active { display: block; }
    p { font-size: 13px; color: #52525b; margin-bottom: 16px; line-height: 1.5; }
    .row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 11px; }
    label { font-size: 12px; font-weight: 600; color: #141414; }
    input, select { width: 100%; padding: 10px 11px; border: 1px solid #DCD8D1; font: inherit; font-size: 13.5px; background: #fff; }
    input:focus, select:focus { outline: none; border-color: #141414; }
    .chk-row { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: #52525b; margin: 4px 0 12px; cursor: pointer; }
    .chk-row input { width: auto; }
    .btn { width: 100%; margin-top: 4px; padding: 12px; background: #141414; color: #fff; border: 1px solid #141414; font-family: 'Barlow Condensed', sans-serif; font-size: 15px; letter-spacing: 0.16em; text-transform: uppercase; cursor: pointer; text-align: center; text-decoration: none; display: inline-block; }
    .btn:hover { background: #333; }
    .btn-guest { background: #F6F5F2; color: #141414; border: 1px dashed #141414; margin-top: 10px; font-size: 13.5px; }
    .btn-guest:hover { background: #E8E5E0; }
    .err { color: #991B1B; font-size: 13px; margin-top: 9px; min-height: 18px; }
    .foot { margin-top: 16px; padding-top: 12px; border-top: 1px solid #DCD8D1; display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: #6F6A63; gap: 8px; flex-wrap: wrap; }
    .foot a { color: #141414; text-decoration: none; border-bottom: 1px solid #141414; }
    @media (max-width: 540px) { .row2 { grid-template-columns: 1fr; } .card { padding: 22px 18px; } }
  </style>
</head>
<body>
  <div class="card">
    <span class="eyebrow">ATELIER WEB · PORTAL CLIENT</span>
    <h1>CONTUL TĂU DIGITAL</h1>

    <div class="mode-tabs">
      <button type="button" class="mode-tab active" data-auth-tab="login">Intră în Cont</button>
      <button type="button" class="mode-tab" data-auth-tab="register">Creează Cont</button>
    </div>

    <!-- TAB 1: LOGIN -->
    <form class="panel active" id="clientLoginForm" data-auth-panel="login">
      <p>Autentifică-te cu utilizatorul tău (ex: <code>negrea.mariana</code>), CUI, telefon sau email.</p>
      <div class="field">
        <label for="clIdent">Utilizator, CUI, Telefon sau Email</label>
        <input type="text" id="clIdent" required placeholder="Ex: negrea.mariana sau RO41234567" autofocus />
      </div>
      <div class="field">
        <label for="clCode">Parolă / Cod acces</label>
        <input type="password" id="clCode" required placeholder="Parola contului tău" />
      </div>
      <button type="submit" class="btn" id="clSubmit">Intră în Cont →</button>
      <a href="/portal/guest" class="btn btn-guest">👁️ Intră ca Guest (Previzualizare Acasă)</a>
      <div class="err" id="clErr"></div>
    </form>

    <!-- TAB 2: CREEAZĂ CONT NOU -->
    <form class="panel" id="clientRegisterForm" data-auth-panel="register">
      <p>Completează datele contului tău. CUI-ul este opțional — îl poți adăuga oricând mai târziu.</p>
      <div class="row2">
        <div class="field">
          <label for="regContact">Nume și prenume *</label>
          <input type="text" id="regContact" required placeholder="Ex: Negrea Mariana" />
        </div>
        <div class="field">
          <label for="regUser">Utilizator (username) *</label>
          <input type="text" id="regUser" required placeholder="Ex: negrea.mariana" />
        </div>
      </div>
      <div class="row2">
        <div class="field">
          <label for="regFirm">Nume firmă / Brand *</label>
          <input type="text" id="regFirm" required placeholder="Ex: Negrea Mariana Asigurări" />
        </div>
        <div class="field">
          <label for="regDomain">Domeniu de activitate *</label>
          <select id="regDomain">
            <option value="Vânzare Asigurări (RCA · CASCO · PAD · Viață)">Vânzare Asigurări (RCA · CASCO · PAD · Viață)</option>
            <option value="Salon înfrumusețare / Estetică">Salon înfrumusețare / Estetică</option>
            <option value="Service Auto & ITP">Service Auto &amp; ITP</option>
            <option value="Clinică / Cabinet Medical">Clinică / Cabinet Medical</option>
            <option value="Contabilitate / Juridic / Imobiliare">Contabilitate / Juridic / Imobiliare</option>
            <option value="Construcții / Depozite / Retail">Construcții / Depozite / Retail</option>
            <option value="HoReCa / Restaurant / Pensiune">HoReCa / Restaurant / Pensiune</option>
            <option value="Servicii & Consultanță">Servicii &amp; Consultanță</option>
          </select>
        </div>
      </div>
      <div class="row2">
        <div class="field">
          <label for="regEmail">Adresă de email *</label>
          <input type="email" id="regEmail" required placeholder="nume@domeniu.ro" />
        </div>
        <div class="field">
          <label for="regPhone">Telefon / WhatsApp *</label>
          <input type="tel" id="regPhone" required placeholder="07xx xxx xxx" />
        </div>
      </div>
      <div class="row2">
        <div class="field">
          <label for="regCity">Oraș / Județ *</label>
          <input type="text" id="regCity" required placeholder="Ex: Focșani, Vrancea" />
        </div>
        <div class="field">
          <label for="regCui">CUI firmă (opțional)</label>
          <input type="text" id="regCui" placeholder="RO12345678" />
        </div>
      </div>
      <label class="chk-row">
        <input type="checkbox" id="regCuiLater" />
        <span>Adaug CUI-ul mai târziu din „Contul Meu”</span>
      </label>
      <div class="row2">
        <div class="field">
          <label for="regPass">Parolă (min. 6 caractere) *</label>
          <input type="password" id="regPass" required minlength="6" placeholder="••••••" />
        </div>
        <div class="field">
          <label for="regPass2">Confirmă parola *</label>
          <input type="password" id="regPass2" required minlength="6" placeholder="••••••" />
        </div>
      </div>
      <button type="submit" class="btn" id="regSubmit">Creează Contul Meu →</button>
      <div class="err" id="regErr"></div>
    </form>

    <div class="foot">
      <span>Acces sigur GDPR · Fără spam</span>
      <a href="/">← Înapoi la Atelier Web</a>
    </div>
  </div>
  <script>
    function setAuthTab(t) {
      document.querySelectorAll('[data-auth-tab]').forEach(function(b){ b.classList.toggle('active', b.dataset.authTab === t); });
      document.querySelectorAll('[data-auth-panel]').forEach(function(p){ p.classList.toggle('active', p.dataset.authPanel === t); });
    }
    document.querySelectorAll('[data-auth-tab]').forEach(function(b){
      b.addEventListener('click', function(){ setAuthTab(b.dataset.authTab); });
    });
    if (new URLSearchParams(location.search).get('mode') === 'register') setAuthTab('register');

    document.getElementById('regCuiLater').addEventListener('change', function(){
      var cui = document.getElementById('regCui');
      cui.disabled = this.checked;
      if (this.checked) cui.value = '';
    });

    document.getElementById('clientLoginForm').addEventListener('submit', async function(e){
      e.preventDefault();
      var btn = document.getElementById('clSubmit'), err = document.getElementById('clErr');
      btn.disabled = true; btn.textContent = 'Se verifică...'; err.textContent = '';
      try {
        var r = await fetch('/api/public/client/login', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            identifier: document.getElementById('clIdent').value.trim(),
            accessCode: document.getElementById('clCode').value.trim()
          })
        });
        var d = await r.json().catch(function(){ return {}; });
        if (!r.ok || !d.success) throw new Error(d.error || 'Date de acces incorecte.');
        location.href = d.portalUrl;
      } catch (ex) {
        err.textContent = ex.message;
        btn.disabled = false; btn.textContent = 'Intră în Cont →';
      }
    });

    document.getElementById('clientRegisterForm').addEventListener('submit', async function(e){
      e.preventDefault();
      var btn = document.getElementById('regSubmit'), err = document.getElementById('regErr');
      var p1 = document.getElementById('regPass').value.trim();
      var p2 = document.getElementById('regPass2').value.trim();
      if (p1 !== p2) { err.textContent = 'Parolele nu coincid.'; return; }
      btn.disabled = true; btn.textContent = 'Se creează contul...'; err.textContent = '';
      try {
        var r = await fetch('/api/public/client/register', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            persoanaContact: document.getElementById('regContact').value.trim(),
            username: document.getElementById('regUser').value.trim(),
            numeFirma: document.getElementById('regFirm').value.trim(),
            domeniu: document.getElementById('regDomain').value,
            email: document.getElementById('regEmail').value.trim(),
            telefon: document.getElementById('regPhone').value.trim(),
            localitate: document.getElementById('regCity').value.trim(),
            cui: document.getElementById('regCuiLater').checked ? '' : document.getElementById('regCui').value.trim(),
            cuiLater: document.getElementById('regCuiLater').checked,
            password: p1
          })
        });
        var d = await r.json().catch(function(){ return {}; });
        if (!r.ok || !d.success) throw new Error(d.error || 'Eroare creare cont.');
        location.href = d.portalUrl;
      } catch (ex) {
        err.textContent = ex.message;
        btn.disabled = false; btn.textContent = 'Creează Contul Meu →';
      }
    });
  </script>
</body>
</html>`;
}

function generateClientAccessCode() {
  return 'AW' + String(1000 + crypto.randomInt(0, 9000));
}

function renderStudioLoginPage() {
  return `<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Atelier Web — Acces Studio Echipă</title>
  <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;500;600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh; display: grid; place-items: center; padding: 24px;
      background: #E8E5E0; color: #141414;
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
    }
    .card {
      width: min(400px, 100%); background: #FFFFFF; border: 1px solid #181818;
      padding: 36px 32px; display: flex; flex-direction: column; gap: 16px;
      box-shadow: 0 22px 50px rgba(20,20,20,0.08);
    }
    .brand { display: flex; align-items: center; gap: 12px; font-family: 'Barlow Condensed', sans-serif; font-size: 20px; letter-spacing: 0.16em; text-transform: uppercase; }
    .mark {
      width: 32px; height: 32px; border: 1px solid #141414; color: #141414;
      display: grid; place-items: center; font-size: 13px; font-weight: 600; letter-spacing: 0.08em;
    }
    p { font-size: 13px; color: #6F6A63; line-height: 1.5; }
    input {
      width: 100%; height: 42px; padding: 0 12px;
      border: 1px solid #DCD8D1; background: #F6F5F2; color: #141414;
      font-family: inherit; font-size: 14px; outline: none;
    }
    input:focus { border-color: #141414; background: #FFFFFF; }
    button {
      height: 44px; border: 1px solid #141414; background: #141414; color: #FFFFFF;
      font-family: 'Barlow Condensed', sans-serif; font-size: 14px; letter-spacing: 0.16em; text-transform: uppercase; cursor: pointer;
    }
    button:hover { background: #33312E; }
    .err { font-size: 12.5px; color: #991B1B; min-height: 16px; }
    .back { font-size: 12px; color: #6F6A63; text-decoration: none; text-align: center; }
    .back:hover { color: #141414; text-decoration: underline; }
  </style>
</head>
<body>
  <form class="card" id="loginForm">
    <div class="brand"><span class="mark">AW</span><span>Atelier Web — Studio</span></div>
    <p>Zonă privată pentru echipă: <strong>01 / Vânzare</strong> (CRM &amp; Ofertare Automată) și <strong>02 / Gestionare</strong> (Clienți, Site-uri &amp; Servicii).</p>
    <input type="password" id="pwd" required placeholder="Parolă acces echipă" autofocus />
    <div class="err" id="err"></div>
    <button type="submit">Intră în Studio →</button>
    <a class="back" href="/">← Înapoi la pagina clienți</a>
  </form>
  <script>
    document.getElementById('loginForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var errEl = document.getElementById('err');
      errEl.textContent = '';
      var res = await fetch('/api/studio/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: document.getElementById('pwd').value })
      });
      var data = await res.json().catch(function () { return {}; });
      if (res.ok && data.success) {
        location.href = '/studio';
      } else {
        errEl.textContent = data.error || 'Parolă incorectă.';
      }
    });
  </script>
</body>
</html>`;
}

// ====== FONT BUNDLE INLINE SANS AI ======
let cachedSansAiFontCss = null;
function getInlineSansAiFontCss() {
  if (cachedSansAiFontCss) return cachedSansAiFontCss;
  const regPath = fs.existsSync(path.join(FONTS_DIR, 'sans-ai-regular.ttf'))
    ? path.join(FONTS_DIR, 'sans-ai-regular.ttf')
    : path.join(__dirname, 'sans-ai-regular.ttf');
  const boldPath = fs.existsSync(path.join(FONTS_DIR, 'sans-ai-bold.ttf'))
    ? path.join(FONTS_DIR, 'sans-ai-bold.ttf')
    : path.join(__dirname, 'sans-ai-bold.ttf');
  if (!fs.existsSync(regPath) || !fs.existsSync(boldPath)) return '';
  const regB64 = fs.readFileSync(regPath).toString('base64');
  const boldB64 = fs.readFileSync(boldPath).toString('base64');
  cachedSansAiFontCss =
    `@font-face{font-family:'SansAI';src:url(data:font/ttf;base64,${regB64}) format('truetype');font-weight:400 500;font-style:normal;font-display:swap;}` +
    `@font-face{font-family:'SansAI';src:url(data:font/ttf;base64,${boldB64}) format('truetype');font-weight:600 800;font-style:normal;font-display:swap;}`;
  return cachedSansAiFontCss;
}

// ====== PARSER CSV LEAD-URI ======
function parseCsvLine(line) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

function seedLeadsFromCsvIfNeeded() {
  if (fs.existsSync(LEADS_FILE)) return;
  if (!fs.existsSync(LEADS_CSV_FILE)) {
    fs.writeFileSync(LEADS_FILE, '[]', 'utf8');
    return;
  }
  try {
    const raw = fs.readFileSync(LEADS_CSV_FILE, 'utf8').replace(/^\uFEFF/, '');
    const lines = raw.split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) { fs.writeFileSync(LEADS_FILE, '[]', 'utf8'); return; }
    const leads = lines.slice(1).map((line, idx) => {
      const cols = parseCsvLine(line);
      return {
        id: `lead_${idx + 1}`,
        judet: cols[0] || '',
        localitate: cols[1] || '',
        numeFirma: cols[2] || '',
        domeniu: cols[3] || '',
        telefon: cols[4] || '',
        adresa: cols[5] || '',
        statusSite: cols[6] || 'FÄƒrÄƒ site propriu',
        temaRecomandata: cols[7] || 'Nordic Curat',
        statusLead: 'De sunat',
        note: '',
        updatedAt: new Date().toISOString()
      };
    }).filter(l => l.numeFirma);
    fs.writeFileSync(LEADS_FILE, JSON.stringify(leads, null, 2), 'utf8');
  } catch (err) {
    console.error('[Leads] Eroare la iniÈ›ializare din CSV:', err.message);
    fs.writeFileSync(LEADS_FILE, '[]', 'utf8');
  }
}

seedLeadsFromCsvIfNeeded();

function readJsonSafe(filePath, fallback = []) {
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonSafe(filePath, data) {
  if (opsCore && opsCore.writeJsonAtomic) {
    opsCore.writeJsonAtomic(filePath, data, { guardShrink: true });
  } else {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  }
}

function notifyWithRetry(payload, { bypassQuietHours = false } = {}) {
  if (!bypassQuietHours && opsCore && opsCore.isQuietHours()) {
    opsCore.enqueueRetry('notify', payload, 'Quiet Hours (20:30–08:30) — programat pentru dimineață');
    return;
  }
  leadNotifier.notifyNewLead(payload).catch(err => {
    if (opsCore) opsCore.enqueueRetry('notify', payload, err.message);
  });
}

function sendJson(res, status, data, extraHeaders = {}, req = null) {
  const sec = req ? security.getSecurityHeaders(req) : { 'X-Content-Type-Options': 'nosniff' };
  res.writeHead(status, {
    ...sec,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 15 * 1024 * 1024) {
        reject(new Error('Payload prea mare (max 15MB)'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); }
      catch { reject(new Error('JSON invalid')); }
    });
    req.on('error', reject);
  });
}

function slugify(str) {
  return String(str || 'site-nou')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'site-nou';
}

function serveStaticFile(res, filePath, req = null, secOpts = {}) {
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
      res.end('404 - Fișierul nu a fost găsit');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const sec = req ? security.getSecurityHeaders(req, secOpts) : { 'X-Content-Type-Options': 'nosniff' };
    res.writeHead(200, {
      ...sec,
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream'
    });
    res.end(content);
  });
}

function resolvePublicOrRoot(fileName) {
  const candidates = [
    path.join(PUBLIC_DIR, fileName),
    path.join(__dirname, fileName),
    path.join(__dirname, 'atelierul-web', 'public', fileName),
    path.join(__dirname, 'atelierul-web-sans-ai', 'public', fileName)
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

function renderFallbackLandingHtml() {
  return `<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Atelier Web — Solicită ofertă</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { min-height: 100vh; background: #fafafa; color: #111; font-family: 'Inter', system-ui, sans-serif; display: grid; place-items: center; padding: 24px; }
    .wrap { width: min(480px, 100%); background: #fff; border: 1px solid #e5e5e5; border-radius: 14px; padding: 32px 28px; }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 15px; margin-bottom: 18px; }
    .mark { width: 28px; height: 28px; border-radius: 7px; background: #111; color: #fff; display: grid; place-items: center; font-size: 11px; }
    h1 { font-size: 24px; letter-spacing: -0.02em; margin-bottom: 8px; }
    .sub { color: #52525b; font-size: 14px; margin-bottom: 22px; line-height: 1.5; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .field { display: flex; flex-direction: column; gap: 5px; margin-bottom: 12px; }
    label { font-size: 12.5px; font-weight: 500; color: #27272a; }
    input { height: 42px; padding: 0 12px; border: 1px solid #d4d4d8; border-radius: 8px; font: inherit; font-size: 14px; outline: none; }
    input:focus { border-color: #111; }
    button { width: 100%; height: 44px; border: none; border-radius: 8px; background: #111; color: #fff; font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; margin-top: 6px; }
    button:hover { background: #27272a; }
    .msg { font-size: 13px; margin-top: 12px; min-height: 18px; }
    .hp { position: absolute; left: -9999px; opacity: 0; pointer-events: none; }
    @media (max-width: 520px) { .grid { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <form class="wrap" id="f">
    <div class="brand"><span class="mark">AW</span><span>Atelier Web</span></div>
    <h1>Lasă-ne datele de contact</h1>
    <p class="sub">Site-uri web, conformitate GDPR/ANPC, automatizări IMM, SEO și Cybersecurity 10/10. Te contactăm rapid cu o propunere clară.</p>
    <input class="hp" name="website_url" tabindex="-1" autocomplete="off" />
    <div class="grid">
      <div class="field"><label>Nume *</label><input name="nume" required placeholder="Popescu" /></div>
      <div class="field"><label>Prenume *</label><input name="prenume" required placeholder="Andrei" /></div>
    </div>
    <div class="field"><label>Telefon *</label><input name="telefon" type="tel" required placeholder="07xx xxx xxx" /></div>
    <div class="field"><label>Email (opțional)</label><input name="email" type="email" placeholder="contact@firma.ro" /></div>
    <div class="grid">
      <div class="field"><label>Nume firmă (opțional)</label><input name="numeFirma" placeholder="SC Exemplu SRL" /></div>
      <div class="field"><label>CUI (opțional)</label><input name="cui" placeholder="RO12345678" /></div>
    </div>
    <button type="submit" id="btn">Trimite solicitarea</button>
    <div class="msg" id="msg"></div>
  </form>
  <script>
    document.getElementById('f').addEventListener('submit', async function(e) {
      e.preventDefault();
      var btn = document.getElementById('btn'), msg = document.getElementById('msg');
      btn.disabled = true; btn.textContent = 'Se trimite...'; msg.textContent = '';
      var fd = new FormData(e.target);
      var payload = Object.fromEntries(fd.entries());
      try {
        var r = await fetch('/api/client-lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        var d = await r.json().catch(function(){ return {}; });
        if (r.ok && d.success) {
          msg.style.color = '#15803d';
          msg.textContent = 'Mulțumim! Solicitarea a fost înregistrată. Te contactăm în scurt timp.';
          e.target.reset();
        } else {
          msg.style.color = '#b91c1c';
          msg.textContent = d.error || 'Eroare la trimitere. Încearcă din nou.';
        }
      } catch (err) {
        msg.style.color = '#b91c1c';
        msg.textContent = 'Eroare de conexiune. Încearcă din nou.';
      }
      btn.disabled = false; btn.textContent = 'Trimite solicitarea';
    });
  </script>
</body>
</html>`;
}

function buildStateSnapshot() {
  return {
    updatedAt: new Date().toISOString(),
    projects: readJsonSafe(PROJECTS_FILE, []),
    leads: readJsonSafe(LEADS_FILE, []),
    clients: readJsonSafe(CLIENTS_FILE, []),
    offers: readJsonSafe(OFFERS_FILE, []).slice(0, 100),
    discardedProspects: readJsonSafe(DISCARDED_FILE, []).slice(0, 1000),
    insuranceLeads: readJsonSafe(INSURANCE_LEADS_FILE, []).slice(0, 1000),
    audits: readJsonSafe(AUDITS_FILE, []).slice(0, 50)
  };
}

function scheduleGitHubBackup(reason) {
  if (!githubSync.isConfigured()) return;
  const repoPath = process.env.GITHUB_FILE_PATH || 'data/atelierul_state.json';
  githubSync.scheduleSync(repoPath, () => buildStateSnapshot(), `Atelierul Web: ${reason}`);
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = decodeURIComponent(parsedUrl.pathname);
  const clientIp = security.getClientIp(req);

  const lowerPath = pathname.toLowerCase();
  if (lowerPath.includes('..') || lowerPath.includes('/.env') || lowerPath.includes('/.git') || lowerPath.startsWith('/data/')) {
    return sendJson(res, 404, { error: 'Not Found' }, {}, req);
  }
  if (!security.verifySameOrigin(req)) {
    return sendJson(res, 403, { success: false, error: 'Cerere respinsă (protecție CSRF Same-Origin).' }, {}, req);
  }
  if (pathname.startsWith('/api/') || pathname === '/actualizeaza') {
    const rl = security.checkRateLimit('api', clientIp, 120, 60 * 1000);
    if (!rl.allowed) {
      return sendJson(res, 429, { success: false, error: 'Prea multe cereri. Încearcă din nou în câteva secunde.' }, { 'Retry-After': String(rl.retryAfterSec) }, req);
    }
  }

  // ====== 0. RUTE SEO & CYBERSECURITY ======
  if (pathname === '/robots.txt' && req.method === 'GET') {
    res.writeHead(200, { ...security.getSecurityHeaders(req), 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
    return res.end(security.renderRobotsTxt(req));
  }
  if (pathname === '/sitemap.xml' && req.method === 'GET') {
    res.writeHead(200, { ...security.getSecurityHeaders(req), 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
    return res.end(security.renderSitemapXml(req));
  }
  if (pathname === '/.well-known/security.txt' && req.method === 'GET') {
    res.writeHead(200, { ...security.getSecurityHeaders(req), 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' });
    return res.end(security.renderSecurityTxt(req));
  }
  if (pathname === '/favicon.ico' && req.method === 'GET') {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#111"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#fff" font-family="Inter,Arial,sans-serif" font-weight="700" font-size="26">AW</text></svg>';
    res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=604800', 'X-Content-Type-Options': 'nosniff' });
    return res.end(svg);
  }

  // ====== 1. RUTE PUBLICE (PENTRU CLIENȚI) ======
  if ((pathname === '/' || pathname === '/cerere' || pathname === '/landing') && req.method === 'GET') {
    const landingPath = resolvePublicOrRoot('landing.html');
    if (fs.existsSync(landingPath)) {
      return serveStaticFile(res, landingPath, req);
    }
    res.writeHead(200, { ...security.getSecurityHeaders(req), 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(renderFallbackLandingHtml());
  }

  if (pathname === '/health' && (req.method === 'GET' || req.method === 'HEAD')) {
    if (req.method === 'HEAD') {
      res.writeHead(200, { ...security.getSecurityHeaders(req), 'Cache-Control': 'no-store' });
      return res.end();
    }
    return sendJson(res, 200, { ok: true, app: 'atelierul-web', security: 'hardened', uptimeSec: Math.round(process.uptime()) }, {}, req);
  }

  if (pathname === '/api/client-lead' && req.method === 'POST') {
    const leadRl = security.checkRateLimit('client_lead', clientIp, 8, 15 * 60 * 1000);
    if (!leadRl.allowed) {
      return sendJson(res, 429, { success: false, error: 'Ai trimis prea multe solicitări recent. Te rugăm să revii în câteva minute.' }, { 'Retry-After': String(leadRl.retryAfterSec) }, req);
    }
    try {
      const body = await readBody(req);
      if (body.website_url && String(body.website_url).trim().length > 0) {
        return sendJson(res, 200, { success: true }, {}, req);
      }
      const nume = String(body.nume || '').trim().slice(0, 80);
      const prenume = String(body.prenume || '').trim().slice(0, 80);
      const telefon = String(body.telefon || '').trim().slice(0, 30);
      const email = String(body.email || '').trim().slice(0, 120);
      const numeFirma = String(body.numeFirma || '').trim().slice(0, 120);
      const cui = String(body.cui || '').trim().slice(0, 32);

      if (!nume || !prenume) {
        return sendJson(res, 400, { success: false, error: 'Numele È™i prenumele sunt obligatorii.' });
      }
      if (telefon.replace(/\D/g, '').length < 9) {
        return sendJson(res, 400, { success: false, error: 'IntroduceÈ›i un numÄƒr de telefon valid.' });
      }

      const fullName = `${nume} ${prenume}`;
      const displayFirma = numeFirma || fullName;
      const detailsParts = [];
      if (numeFirma) detailsParts.push(`Contact: ${fullName}`);
      if (email) detailsParts.push(`Email: ${email}`);
      if (cui) detailsParts.push(`CUI: ${cui}`);

      const leads = readJsonSafe(LEADS_FILE, []);
      const entry = {
        id: 'client_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        judet: 'Cerere Online',
        localitate: 'Landing Page',
        numeFirma: displayFirma,
        domeniu: cui ? `CUI ${cui}` : 'Cerere directÄƒ client',
        telefon,
        email,
        cui,
        persoanaContact: fullName,
        adresa: detailsParts.join(' â€¢ ') || 'Trimis din Landing Page',
        statusSite: 'Cerere nouÄƒ Landing Page',
        temaRecomandata: 'Nordic Curat',
        statusLead: 'Interesat',
        note: detailsParts.join(' | '),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      leads.unshift(entry);
      writeJsonSafe(LEADS_FILE, leads);
      scheduleGitHubBackup(`Cerere client Landing Page: ${displayFirma}`);
      leadNotifier.notifyNewLead(entry).catch(err => console.error('[LeadNotifier]', err.message));
      const whatsappUrl = leadNotifier.buildPublicClientWhatsappUrl(entry);
      return sendJson(res, 200, { success: true, whatsappUrl });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // Site-uri demo generate (/sites/<slug>/) — publice pentru a le trimite clienților pe WhatsApp
  if (pathname.startsWith('/sites/')) {
    const relPath = pathname.replace(/^\/sites\//, '');
    const safePath = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '');
    let targetFile = path.join(SITES_DIR, safePath);
    if (fs.existsSync(targetFile) && fs.statSync(targetFile).isDirectory()) {
      targetFile = path.join(targetFile, 'index.html');
    }
    if (!targetFile.startsWith(SITES_DIR)) {
      res.writeHead(403);
      return res.end('Acces interzis');
    }
    return serveStaticFile(res, targetFile);
  }

  // Oferte personalizate generate (/oferte/<slug>/) — publice pentru a le trimite direct prospecților
  if (pathname.startsWith('/oferte/')) {
    const relPath = pathname.replace(/^\/oferte\//, '');
    const safePath = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '');
    let targetFile = path.join(OFFERS_DIR, safePath);
    if (fs.existsSync(targetFile) && fs.statSync(targetFile).isDirectory()) {
      targetFile = path.join(targetFile, 'index.html');
    }
    if (!targetFile.startsWith(OFFERS_DIR)) {
      res.writeHead(403);
      return res.end('Acces interzis');
    }
    return serveStaticFile(res, targetFile);
  }

  // Videoclipuri randate de Studio Reclame Video (/videos/<fisier>.mp4|.webm)
  if (pathname.startsWith('/videos/') && videoStudio && videoStudio.VIDEOS_DIR) {
    const relPath = pathname.replace(/^\/videos\//, '');
    const safePath = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '');
    const targetFile = path.join(videoStudio.VIDEOS_DIR, safePath);
    const isInside = opsCore && opsCore.isPathInside
      ? opsCore.isPathInside(videoStudio.VIDEOS_DIR, targetFile)
      : targetFile.startsWith(videoStudio.VIDEOS_DIR);
    if (!isInside || !fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Video negăsit.');
    }
    return serveStaticFile(res, targetFile, req);
  }

  // ====== 1B. PAGINĂ PUBLICĂ & CAPTARE LEAD-URI ASIGURĂRI (/asigurari) ======
  if ((pathname === '/asigurari' || pathname === '/asigurari/') && req.method === 'GET') {
    if (!insuranceBoost) {
      res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Modulul insurance-boost lipsește.');
    }
    const agentName = parsedUrl.searchParams.get('agent') || 'Atelier Web · Asigurări';
    const agentPhone = parsedUrl.searchParams.get('tel') || process.env.WHATSAPP_PUBLIC_PHONE || '';
    const city = parsedUrl.searchParams.get('oras') || '';
    const html = insuranceBoost.renderInsuranceLandingHtml({ agentName, agentPhone, city });
    res.writeHead(200, { ...security.getSecurityHeaders(req), 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(html);
  }

  if (pathname === '/api/public/insurance-lead' && req.method === 'POST') {
    const insRl = security.checkRateLimit('insurance_lead', clientIp, 10, 15 * 60 * 1000);
    if (!insRl.allowed) {
      return sendJson(res, 429, { success: false, error: 'Ai trimis prea multe cereri recent. Încearcă peste câteva minute.' }, { 'Retry-After': String(insRl.retryAfterSec) }, req);
    }
    try {
      const body = await readBody(req);
      if (body.website_url && String(body.website_url).trim().length > 0) {
        return sendJson(res, 200, { success: true }, {}, req);
      }
      const nume = String(body.nume || '').trim().slice(0, 100);
      const telefon = String(body.telefon || '').trim().slice(0, 30);
      const policyType = String(body.policyType || 'RCA Auto').trim().slice(0, 60);
      const expiryDate = String(body.expiryDate || '').trim().slice(0, 20);
      const plateOrAsset = String(body.plateOrAsset || '').trim().slice(0, 120);
      const county = String(body.county || 'Vrancea').trim().slice(0, 60);
      const notes = String(body.notes || '').trim().slice(0, 300);

      if (!nume) return sendJson(res, 400, { success: false, error: 'Introduceți numele și prenumele.' });
      if (telefon.replace(/\D/g, '').length < 9) return sendJson(res, 400, { success: false, error: 'Introduceți un număr de telefon WhatsApp valid.' });

      const reminderDate = insuranceBoost ? insuranceBoost.computeReminderDate(expiryDate, 14) : new Date().toISOString().slice(0, 10);
      const agentName = String(body.agentName || '').trim().slice(0, 80);
      const agentPhoneRaw = String(body.agentPhone || process.env.WHATSAPP_PUBLIC_PHONE || '').trim();
      const agentWhatsapp = insuranceBoost ? insuranceBoost.normalizeWaPhone(agentPhoneRaw) : '';
      const alertSummaryLines = [
        `🛡️ LEAD NOU ASIGURĂRI — ${policyType}`,
        `• Client: ${nume}`,
        `• Telefon: ${telefon}`,
        plateOrAsset ? `• Auto / Bun: ${plateOrAsset}` : '',
        expiryDate ? `• Expiră polița: ${expiryDate} (Reminder T-14z: ${reminderDate})` : '',
        county ? `• Oraș / Județ: ${county}` : '',
        notes ? `• Detalii client: ${notes}` : '',
        agentName ? `• Sursă pagină: ${agentName}` : ''
      ].filter(Boolean).join('\n');
      const agentAlertWaUrl = agentWhatsapp.length >= 10
        ? `https://wa.me/${agentWhatsapp}?text=${encodeURIComponent(alertSummaryLines)}`
        : '';

      const now = new Date().toISOString();
      const insEntry = {
        id: 'ins_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        policyType,
        nume,
        telefon,
        expiryDate,
        reminderDate,
        plateOrAsset,
        county,
        notes,
        agentName,
        agentWhatsapp,
        alertSummaryText: alertSummaryLines,
        agentAlertWaUrl,
        source: String(body.source || (agentName ? `Landing /asigurari (${agentName})` : 'Landing /asigurari')).trim(),
        status: 'Nou',
        createdAt: now,
        updatedAt: now
      };
      const insList = readJsonSafe(INSURANCE_LEADS_FILE, []);
      insList.unshift(insEntry);
      writeJsonSafe(INSURANCE_LEADS_FILE, insList);

      // Oglindire automată și în CRM Pipeline (leads.json) cu follow-up la T-14 zile!
      const leads = readJsonSafe(LEADS_FILE, []);
      const crmLead = {
        id: 'lead_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        judet: county || 'Vrancea',
        localitate: county || '',
        numeFirma: `${nume} (${policyType}${plateOrAsset ? ' · ' + plateOrAsset : ''})`,
        domeniu: `Asigurări — ${policyType}`,
        telefon,
        email: '',
        cui: '',
        websiteUrl: '',
        adresa: '',
        eticheta: `🛡️ Lead Asigurări — ${policyType}`,
        statusSite: 'Cerere Asigurare',
        statusLead: 'De sunat',
        nextFollowUp: reminderDate,
        note: alertSummaryLines.replace(/\n/g, ' | '),
        winScore: 92,
        priority: 'Fierbinte',
        createdAt: now,
        updatedAt: now
      };
      leads.unshift(crmLead);
      writeJsonSafe(LEADS_FILE, leads);

      // Notificare completă (Telegram/CallMeBot + dacă agentPhone e setat și e CallMeBot/WhatsApp, conține toate câmpurile completate!)
      notifyWithRetry({
        numeFirma: `🛡️ LEAD ASIGURĂRI (${policyType}): ${nume}`,
        persoanaContact: [plateOrAsset, expiryDate ? 'Expiră ' + expiryDate : '', county, notes].filter(Boolean).join(' · ') || 'Cerere nouă',
        telefon,
        note: alertSummaryLines
      });
      scheduleGitHubBackup(`Lead asigurări: ${nume} (${policyType})`);

      return sendJson(res, 200, {
        success: true,
        entry: insEntry,
        agentWhatsapp,
        agentAlertWaUrl,
        alertSummaryText: alertSummaryLines
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // Endpoint securizat pentru Cron / n8n (returnează polițele care expiră în ≤N zile pentru remindere WhatsApp)
  if (pathname === '/api/public/insurance/due-renewals' && req.method === 'GET') {
    const reqSecret = String(parsedUrl.searchParams.get('secret') || req.headers['x-cron-secret'] || '').trim();
    const isAuthedStudio = Boolean(isStudioAuthenticated(req));
    if (!isAuthedStudio && (!CRON_SECRET || reqSecret !== CRON_SECRET)) {
      return sendJson(res, 401, { success: false, error: 'Neautorizat (setează CRON_SECRET sau autentifică-te în Studio).' });
    }
    const maxDays = Math.max(1, Math.min(90, Number(parsedUrl.searchParams.get('days')) || 14));
    const list = readJsonSafe(INSURANCE_LEADS_FILE, []);
    const enriched = insuranceBoost ? insuranceBoost.sortInsuranceLeads(list) : [];
    const due = enriched
      .filter(x => x.daysLeft !== null && x.daysLeft <= maxDays)
      .map(x => ({
        id: x.id,
        nume: x.nume,
        telefon: x.telefon,
        waPhone: insuranceBoost.normalizeWaPhone(x.telefon),
        policyType: x.policyType,
        plateOrAsset: x.plateOrAsset,
        expiryDate: x.expiryDate,
        daysLeft: x.daysLeft,
        whatsappMessage: x.whatsappMessage
      }));
    return sendJson(res, 200, { success: true, count: due.length, due });
  }

  // Autentificare Cont Client (/client, /portal, /client/logout, POST /api/public/client/login)
  if ((pathname === '/client' || pathname === '/client/' || pathname === '/portal' || pathname === '/portal/') && req.method === 'GET') {
    res.writeHead(200, { ...security.getSecurityHeaders(req), 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(renderClientLoginPage());
  }

  if (pathname === '/client/logout' && req.method === 'GET') {
    res.writeHead(302, {
      ...security.getSecurityHeaders(req),
      'Set-Cookie': 'aw_client_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax',
      Location: '/client'
    });
    return res.end();
  }

  if (pathname === '/api/public/client/login' && req.method === 'POST') {
    const clRl = security.checkRateLimit('client_login', clientIp, 10, 15 * 60 * 1000);
    if (!clRl.allowed) {
      return sendJson(res, 429, { success: false, error: `Prea multe încercări. Încearcă din nou peste ${clRl.retryAfterSec}s.` });
    }
    try {
      const body = await readBody(req);
      const rawId = String(body.identifier || '').trim();
      const rawCode = String(body.accessCode || '').trim();
      if (!rawId || !rawCode) {
        return sendJson(res, 400, { success: false, error: 'Completează CUI / Telefon / Email și codul de acces.' });
      }
      const idLower = rawId.toLowerCase();
      const idDigits = rawId.replace(/\D/g, '');
      const idCui = rawId.toUpperCase().replace(/^RO/i, '').replace(/\D/g, '');

      const clients = readJsonSafe(CLIENTS_FILE, []);
      let changed = false;
      for (const item of clients) {
        if (!item.portalToken) { item.portalToken = crypto.randomBytes(8).toString('hex'); changed = true; }
        if (!item.clientAccessCode) { item.clientAccessCode = generateClientAccessCode(); changed = true; }
      }
      if (changed) writeJsonSafe(CLIENTS_FILE, clients);

      const client = clients.find(c => {
        const cUser = String(c.username || '').trim().toLowerCase();
        const cCui = String(c.cui || '').toUpperCase().replace(/^RO/i, '').replace(/\D/g, '');
        const cTel = String(c.telefon || '').replace(/\D/g, '');
        const cEmail = String(c.email || '').trim().toLowerCase();
        const cTok = String(c.portalToken || '').trim().toLowerCase();
        if (cUser && idLower === cUser) return true;
        if (idCui && cCui && idCui === cCui) return true;
        if (idDigits.length >= 8 && cTel.length >= 8 && cTel.slice(-9) === idDigits.slice(-9)) return true;
        if (cEmail && idLower === cEmail) return true;
        if (cTok && idLower === cTok) return true;
        return false;
      });

      if (!client || String(client.clientAccessCode || '').trim().toLowerCase() !== rawCode.toLowerCase()) {
        return sendJson(res, 401, { success: false, error: 'Date de autentificare incorecte. Verifică CUI-ul / telefonul și codul de acces primit.' });
      }

      const tokCookie = crypto.createHmac('sha256', SESSION_SECRET).update(`cli:${client.id}:${client.portalToken}`).digest('hex').slice(0, 32);
      const secureFlag = process.env.NODE_ENV === 'production' ? '; Secure' : '';
      res.writeHead(200, {
        ...security.getSecurityHeaders(req),
        'Content-Type': 'application/json; charset=utf-8',
        'Set-Cookie': `aw_client_session=${encodeURIComponent(client.portalToken + '.' + tokCookie)}; HttpOnly; Path=/; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}; SameSite=Lax${secureFlag}`
      });
      return res.end(JSON.stringify({
        success: true,
        numeFirma: client.numeFirma,
        portalUrl: `/portal/${client.portalToken}`
      }));
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // Creare Cont Client Nou (POST /api/public/client/register — CUI opțional / „mai târziu”)
  if (pathname === '/api/public/client/register' && req.method === 'POST') {
    const regRl = security.checkRateLimit('client_register', clientIp, 8, 15 * 60 * 1000);
    if (!regRl.allowed) {
      return sendJson(res, 429, { success: false, error: `Prea multe încercări. Încearcă peste ${regRl.retryAfterSec}s.` });
    }
    try {
      const body = await readBody(req);
      const persoanaContact = String(body.persoanaContact || '').trim().slice(0, 100);
      const username = String(body.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 48);
      const numeFirma = String(body.numeFirma || persoanaContact || '').trim().slice(0, 120);
      const domeniu = String(body.domeniu || 'Servicii').trim().slice(0, 100);
      const email = String(body.email || '').trim().toLowerCase().slice(0, 120);
      const telefon = String(body.telefon || '').trim().slice(0, 32);
      const localitate = String(body.localitate || '').trim().slice(0, 80);
      const cui = body.cuiLater ? '' : String(body.cui || '').trim().slice(0, 32);
      const password = String(body.password || '').trim();

      if (!persoanaContact || !numeFirma) return sendJson(res, 400, { success: false, error: 'Completează numele și denumirea firmei / brandului.' });
      if (!username || username.length < 3) return sendJson(res, 400, { success: false, error: 'Alege un utilizator (minim 3 caractere, ex: nume.prenume).' });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendJson(res, 400, { success: false, error: 'Introduceți o adresă de email validă.' });
      if (telefon.replace(/\D/g, '').length < 9) return sendJson(res, 400, { success: false, error: 'Introduceți un număr de telefon valid.' });
      if (password.length < 6 || password.length > 64) return sendJson(res, 400, { success: false, error: 'Parola trebuie să aibă minim 6 caractere.' });

      const clients = readJsonSafe(CLIENTS_FILE, []);
      if (clients.some(c => String(c.username || '').toLowerCase() === username)) {
        return sendJson(res, 409, { success: false, error: 'Acest utilizator există deja. Alege altul sau autentifică-te.' });
      }
      if (clients.some(c => String(c.email || '').toLowerCase() === email)) {
        return sendJson(res, 409, { success: false, error: 'Există deja un cont cu acest email. Autentifică-te din „Intră în Cont”.' });
      }

      const now = new Date().toISOString();
      const portalToken = (opsCore ? opsCore.sanitizeSlug(username) : username.replace(/[^a-z0-9]/g, '-')) + '-' + crypto.randomBytes(3).toString('hex');
      const isInsurance = /asig|broker|rca|casco/i.test(domeniu);
      const newClient = {
        id: 'cli_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        username,
        portalToken,
        clientAccessCode: password,
        numeFirma,
        cui,
        domeniu,
        judet: localitate,
        localitate,
        adresa: localitate,
        telefon,
        email,
        persoanaContact,
        websiteUrl: '',
        pachet: isInsurance ? 'Boost Lead-uri Asigurări & Birou Digital' : 'Cont Client & Birou Digital Atelier Web',
        oneTimeValue: 0,
        mrrValue: 0,
        statusClient: 'Activ',
        paymentState: 'PAID_ONBOARDING',
        createdAt: now,
        updatedAt: now,
        checklist: {
          contractSemnat: true, avansIncasat: true, materialePrimite: false, sitePublicat: false,
          gdprAnpcVerificat: true, cyber10Activat: true, seoLocalSetat: false, automatizariTestate: false
        },
        renewals: { domainExpiry: 'Pregătit', sslExpiry: 'Activ', hostingExpiry: 'Activ' },
        services: isInsurance ? [
          { id: 'boost_leaduri_asigurari', name: 'Pagină Captare Lead-uri Asigurări & Reminder T-14z (/asigurari)', category: 'Asigurări', oneTime: 0, mrr: 0, status: 'Activ' },
          { id: 'studio_apps_lab', name: 'Studio Creativ (Foto / Placement / Video) & Apps Lab', category: 'Marketing', oneTime: 0, mrr: 0, status: 'Activ' }
        ] : [
          { id: 'studio_apps_lab', name: 'Studio Creativ (Foto / Placement / Video) & Apps Lab', category: 'Marketing', oneTime: 0, mrr: 0, status: 'Activ' }
        ],
        clientMaterials: {},
        deliveryTasks: [],
        payments: [],
        tickets: [],
        activityLog: [{ at: now, text: `🆕 Cont nou creat online (${username}${cui ? ', CUI ' + cui : ', CUI va fi adăugat ulterior'}).` }],
        notes: `Înregistrat self-service din /client (domeniu: ${domeniu})`
      };
      clients.unshift(newClient);
      writeJsonSafe(CLIENTS_FILE, clients);
      notifyWithRetry({ numeFirma: `🆕 CONT CLIENT NOU: ${numeFirma}`, persoanaContact: `${persoanaContact} (${domeniu})`, telefon });
      scheduleGitHubBackup(`Cont client nou: ${numeFirma}`);

      const tokCookie = crypto.createHmac('sha256', SESSION_SECRET).update(`cli:${newClient.id}:${portalToken}`).digest('hex').slice(0, 32);
      const secureFlag = process.env.NODE_ENV === 'production' ? '; Secure' : '';
      res.writeHead(200, {
        ...security.getSecurityHeaders(req),
        'Content-Type': 'application/json; charset=utf-8',
        'Set-Cookie': `aw_client_session=${encodeURIComponent(portalToken + '.' + tokCookie)}; HttpOnly; Path=/; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}; SameSite=Lax${secureFlag}`
      });
      return res.end(JSON.stringify({ success: true, portalUrl: `/portal/${portalToken}`, username }));
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // Mod Vizitator / Guest (/portal/guest — activ doar tab-ul Acasă, restul tab-urilor inactive)
  if ((pathname === '/portal/guest' || pathname === '/portal/guest/') && req.method === 'GET') {
    const guestClient = {
      id: 'guest',
      portalToken: 'guest',
      numeFirma: 'Mod Vizitator (Guest)',
      cui: '',
      domeniu: 'Previzualizare Cont Client',
      pachet: 'Previzualizare Acasă',
      statusClient: 'Guest',
      paymentState: 'PAID_ONBOARDING',
      checklist: { contractSemnat: true, avansIncasat: true, materialePrimite: false, sitePublicat: false, gdprAnpcVerificat: true, cyber10Activat: true, seoLocalSetat: false, automatizariTestate: false },
      renewals: { domainExpiry: 'Activ după creare cont', sslExpiry: 'Inclus', hostingExpiry: 'Inclus' },
      services: []
    };
    const html = clientPortal && clientPortal.renderClientPortalPage
      ? clientPortal.renderClientPortalPage(guestClient, salesEngine.SERVICE_CATALOG, {}, { isGuest: true })
      : 'Portal Guest indisponibil';
    res.writeHead(200, { ...security.getSecurityHeaders(req), 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(html);
  }

  // Portal privat auto-servire client (/portal/<token>)
  if (pathname.startsWith('/portal/') && req.method === 'GET') {
    const rawTok = pathname.replace(/^\/portal\//, '').replace(/\/.*$/, '').trim();
    const token = opsCore ? opsCore.sanitizeToken(rawTok) : rawTok;
    const clients = readJsonSafe(CLIENTS_FILE, []);
    const client = clients.find(c => c.portalToken && c.portalToken === token);
    if (!client) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Portalul nu a fost găsit sau link-ul a expirat.');
    }
    const flags = opsCore ? opsCore.getFeatureFlags() : {};
    const sla = lifecycle ? lifecycle.evaluateClientSla(client) : null;
    const contracts = opsCore ? opsCore.listContractSnapshots(client.id) : [];
    const html = clientPortal && clientPortal.renderClientPortalPage
      ? clientPortal.renderClientPortalPage(client, salesEngine.SERVICE_CATALOG, {}, {
        paymentGateEnabled: Boolean(flags.ENABLE_PORTAL_PAYMENT_GATE),
        sla,
        contracts
      })
      : growthWeapons.renderClientPortalHtml(client, salesEngine.SERVICE_CATALOG, {}, {
        paymentGateEnabled: Boolean(flags.ENABLE_PORTAL_PAYMENT_GATE),
        sla,
        contracts
      });
    res.writeHead(200, { ...security.getSecurityHeaders(req), 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(html);
  }

  // Telemetrie LIVE vizualizare ofertă (Radarul de Tăcere + Scor Intenție + De-escaladare Scroll)
  if (pathname === '/api/public/offer-event' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const slug = opsCore ? opsCore.sanitizeSlug(body.slug) : String(body.slug || '').trim();
      const ev = String(body.event || 'open').trim();
      if (!slug) return sendJson(res, 200, { ok: true });

      const offers = readJsonSafe(OFFERS_FILE, []);
      const idx = offers.findIndex(o => o.slug === slug);
      const now = new Date().toISOString();
      if (idx >= 0) {
        const o = offers[idx];
        const flags = opsCore ? opsCore.getFeatureFlags() : {};
        const evalRes = lifecycle
          ? lifecycle.evaluateOfferTelemetry(o, {
            event: ev,
            meta: body.meta || {},
            ip: clientIp,
            userAgent: req.headers['user-agent'] || '',
            filterBots: Boolean(flags.ENABLE_BOT_RADAR_FILTER)
          })
          : { isBot: false, shouldAlert: ev === 'open', intentScore: 50, surgicalHint: '' };

        writeJsonSafe(OFFERS_FILE, offers);

        if (!evalRes.isBot && o.leadId) {
          const leads = readJsonSafe(LEADS_FILE, []);
          const lIdx = leads.findIndex(l => l.id === o.leadId);
          if (lIdx >= 0) {
            leads[lIdx].offerViews = o.views || 1;
            leads[lIdx].lastViewedAt = now;
            leads[lIdx].intentScore = evalRes.intentScore || 0;
            leads[lIdx].surgicalHint = evalRes.surgicalHint || '';
            if (ev === 'demo_click') leads[lIdx].demoClicks = (Number(leads[lIdx].demoClicks) || 0) + 1;
            if ((leads[lIdx].winScore || 65) < 92) leads[lIdx].winScore = Math.min(98, (leads[lIdx].winScore || 70) + 10);
            writeJsonSafe(LEADS_FILE, leads);
          }
        }

        if (evalRes.shouldAlert) {
          notifyWithRetry({
            numeFirma: `🔥 INTENȚIE REALĂ (${evalRes.intentScore}%): ${o.numeFirma}`,
            persoanaContact: evalRes.surgicalHint || `Eveniment ${ev} — sună acum`,
            telefon: o.telefon || '',
            note: `Ofertă: ${o.offerUrl}`
          });
        }
        return sendJson(res, 200, { ok: true, isBot: evalRes.isBot, intentScore: evalRes.intentScore, state: evalRes.state });
      }
      return sendJson(res, 200, { ok: true });
    } catch {
      return sendJson(res, 200, { ok: true });
    }
  }

  // Acceptare 1-Click Direct pe Pagina de Ofertă -> Snapshot Imutabil SHA-256 + SIGNED_UNPAID + Portal
  if (pathname === '/api/public/offer-accept' && req.method === 'POST') {
    const accRl = security.checkRateLimit('offer_accept', clientIp, 10, 15 * 60 * 1000);
    if (!accRl.allowed) return sendJson(res, 429, { success: false, error: 'Prea multe cereri.' });
    try {
      const body = await readBody(req);
      const slug = opsCore ? opsCore.sanitizeSlug(body.slug) : String(body.slug || '').trim();
      const contactName = String(body.contactName || '').trim().slice(0, 100);
      const phone = String(body.phone || '').trim().slice(0, 30);
      const cui = String(body.cui || '').trim().slice(0, 32);
      if (!slug || !contactName || !phone) {
        return sendJson(res, 400, { success: false, error: 'Completează numele și telefonul pentru confirmare.' });
      }

      const offers = readJsonSafe(OFFERS_FILE, []);
      const oIdx = offers.findIndex(o => o.slug === slug);
      const offer = oIdx >= 0 ? offers[oIdx] : null;
      const now = new Date().toISOString();

      const leads = readJsonSafe(LEADS_FILE, []);
      const lIdx = offer && offer.leadId ? leads.findIndex(l => l.id === offer.leadId) : -1;
      const lead = lIdx >= 0 ? leads[lIdx] : {};

      const clients = readJsonSafe(CLIENTS_FILE, []);
      let client = clients.find(c => (offer && offer.leadId && c.sourceLeadId === offer.leadId) || c.acceptedOfferSlug === slug);

      // Idempotență la dublu-click: dacă a fost deja acceptat, returnăm același hash și portal fără duplicare
      if (client && client.receiptHash) {
        return sendJson(res, 200, { success: true, idempotent: true, receiptHash: client.receiptHash, portalUrl: `/portal/${client.portalToken}`, paymentState: client.paymentState || 'SIGNED_UNPAID' });
      }

      const chosenServices = Array.isArray(body.services) && body.services.length
        ? body.services.map(s => ({
          id: String(s.id || ''),
          name: String(s.name || 'Serviciu'),
          category: String(s.category || 'Serviciu'),
          oneTime: Number(s.oneTime) || 0,
          mrr: Number(s.mrr) || 0,
          status: 'De făcut'
        }))
        : [];

      const finalOneTime = body.oneTimeValue !== undefined ? (Number(body.oneTimeValue) || 0) : ((offer && offer.oneTime) || 0);
      const finalMrr = body.mrrValue !== undefined ? (Number(body.mrrValue) || 0) : ((offer && offer.mrr) || 0);
      const plusDays = (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
      const flags = opsCore ? opsCore.getFeatureFlags() : {};
      const initialPayState = flags.ENABLE_PORTAL_PAYMENT_GATE ? 'SIGNED_UNPAID' : 'PAID_ONBOARDING';

      const portalToken = crypto.randomBytes(8).toString('hex');
      client = {
        id: 'cli_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        portalToken,
        sourceLeadId: lead.id || '',
        acceptedOfferSlug: slug,
        paymentState: initialPayState,
        numeFirma: (offer && offer.numeFirma) || lead.numeFirma || contactName,
        cui: cui || lead.cui || '',
        domeniu: lead.domeniu || '',
        judet: lead.judet || '',
        localitate: lead.localitate || '',
        adresa: lead.adresa || '',
        telefon: phone || lead.telefon || '',
        email: lead.email || '',
        persoanaContact: contactName,
        websiteUrl: lead.websiteUrl || '',
        demoUrl: (offer && offer.demoUrl) || lead.demoUrl || '',
        offerUrl: (offer && offer.offerUrl) || `/oferte/${slug}/index.html`,
        statusClient: 'Onboarding',
        pachet: lead.recommendedPackage || 'Ofertă Acceptată Online',
        oneTimeValue: finalOneTime,
        mrrValue: finalMrr,
        services: chosenServices,
        renewals: { domainExpiry: plusDays(365), sslExpiry: plusDays(90), hostingExpiry: plusDays(365), nextBillingDate: plusDays(30) },
        checklist: { contractSemnat: true, avansIncasat: initialPayState === 'PAID_ONBOARDING', materialePrimite: false, sitePublicat: false, gdprAnpcVerificat: false, cyber10Activat: false, seoLocalSetat: false, automatizariTestate: false },
        notes: `Acceptat online de ${contactName} (${phone})`,
        activityLog: [],
        createdAt: now,
        updatedAt: now
      };

      const snap = opsCore && flags.ENABLE_IMMUTABLE_CONTRACTS
        ? opsCore.saveImmutableContractSnapshot({
          client, offer, contactName, phone, cui,
          services: chosenServices, oneTimeValue: finalOneTime, mrrValue: finalMrr,
          ip: clientIp, userAgent: req.headers['user-agent'] || '', type: 'CONTRACT_INITIAL'
        })
        : { sha256: crypto.createHash('sha256').update(`${slug}|${contactName}|${phone}|${now}`).digest('hex') };

      client.receiptHash = snap.sha256;
      client.notes = `Acceptat online de ${contactName} (${phone}) · SHA ${snap.sha256.slice(0, 12)} · ${initialPayState}`;
      client.activityLog.unshift({ at: now, text: `🎉 Ofertă acceptată online (${finalOneTime} LEI + ${finalMrr} LEI/l) · Stare: ${initialPayState} · SHA ${snap.sha256.slice(0, 10)}` });

      clients.unshift(client);
      writeJsonSafe(CLIENTS_FILE, clients);

      if (oIdx >= 0) {
        offers[oIdx].accepted = true;
        offers[oIdx].salesState = initialPayState;
        offers[oIdx].acceptedAt = now;
        offers[oIdx].acceptedBy = contactName;
        offers[oIdx].receiptHash = snap.sha256;
        writeJsonSafe(OFFERS_FILE, offers);
      }
      if (lIdx >= 0) {
        leads[lIdx].statusLead = 'Client';
        leads[lIdx].convertedClientId = client.id;
        leads[lIdx].updatedAt = now;
        writeJsonSafe(LEADS_FILE, leads);
      }

      notifyWithRetry({
        numeFirma: `🎉 CONTRACT ACCEPTAT ONLINE: ${client.numeFirma}`,
        persoanaContact: `${contactName} (${initialPayState})`,
        telefon: phone,
        cui,
        note: `Valoare: ${client.oneTimeValue} LEI + ${client.mrrValue} LEI/lună`
      }, { bypassQuietHours: true });

      scheduleGitHubBackup(`Contract acceptat online: ${client.numeFirma}`);
      return sendJson(res, 200, { success: true, receiptHash: snap.sha256, paymentState: initialPayState, portalUrl: `/portal/${client.portalToken}` });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // Self-Service Portal: clientul trimite materiale & poze direct în fișa lui (blocat în SIGNED_UNPAID)
  if (pathname.match(/^\/api\/public\/portal\/[^/]+\/materials$/) && req.method === 'POST') {
    try {
      const token = opsCore ? opsCore.sanitizeToken(pathname.split('/')[4]) : pathname.split('/')[4];
      const body = await readBody(req);
      const clients = readJsonSafe(CLIENTS_FILE, []);
      const idx = clients.findIndex(c => c.portalToken && c.portalToken === token);
      if (idx < 0) return sendJson(res, 404, { success: false, error: 'Portal invalid.' });

      const c = clients[idx];
      const flags = opsCore ? opsCore.getFeatureFlags() : {};
      if (flags.ENABLE_PORTAL_PAYMENT_GATE && c.paymentState === 'SIGNED_UNPAID') {
        return sendJson(res, 402, { success: false, error: 'Portalul este în mod previzualizare până la confirmarea avansului de către echipă.' });
      }
      const now = new Date().toISOString();
      c.clientMaterials = {
        cui: String(body.cui || '').trim().slice(0, 40),
        schedule: String(body.schedule || '').trim().slice(0, 120),
        whatsappDedicated: String(body.whatsappDedicated || '').trim().slice(0, 40),
        calendarEmail: String(body.calendarEmail || '').trim().slice(0, 140),
        servicesText: String(body.servicesText || '').trim().slice(0, 4000),
        notes: String(body.notes || '').trim().slice(0, 2000),
        updatedAt: now
      };
      if (c.clientMaterials.cui && !c.cui) c.cui = c.clientMaterials.cui;
      c.checklist = { ...(c.checklist || {}), materialePrimite: true };
      c.portalUnreadChange = true;
      c.tickets = Array.isArray(c.tickets) ? c.tickets : [];
      c.tickets.unshift({
        id: 'tkt_' + Date.now().toString(36),
        title: c.clientMaterials.notes
          ? `Portal: ${c.clientMaterials.notes.slice(0, 90)}`
          : 'Portal: Materiale & program de lucru actualizate de client',
        priority: 'Normal',
        source: 'Portal Client',
        status: 'Nou',
        createdAt: now
      });
      c.tickets = c.tickets.slice(0, 50);
      c.activityLog = [{ at: now, text: `📥 PORTAL_ASSETS_COMPLETE: Clientul a încărcat materiale (${c.clientMaterials.notes ? c.clientMaterials.notes.slice(0, 80) : 'servicii & program'})` }, ...(c.activityLog || [])].slice(0, 50);
      c.updatedAt = now;
      writeJsonSafe(CLIENTS_FILE, clients);
      scheduleGitHubBackup(`Materiale primite în portal: ${c.numeFirma}`);
      return sendJson(res, 200, { success: true });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // Self-Service Portal: feedback & router recenzii Google (4-5* -> Google / 1-3* -> alertă internă Admin)
  if (pathname.match(/^\/api\/public\/portal\/[^/]+\/feedback$/) && req.method === 'POST') {
    try {
      const token = opsCore ? opsCore.sanitizeToken(pathname.split('/')[4]) : pathname.split('/')[4];
      const body = await readBody(req);
      const stars = Math.max(1, Math.min(5, Number(body.stars) || 5));
      const clients = readJsonSafe(CLIENTS_FILE, []);
      const idx = clients.findIndex(c => c.portalToken && c.portalToken === token);
      if (idx < 0) return sendJson(res, 404, { success: false, error: 'Portal invalid.' });
      const c = clients[idx];
      const now = new Date().toISOString();
      c.lastRating = { stars, at: now };
      c.activityLog = [{ at: now, text: stars >= 4 ? `⭐ Clientul a acordat ${stars}/5★ în portal (eligibil recenzie Google + referral)` : `⚠️ ALERTĂ FEEDBACK ${stars}/5★ din portal — contactați urgent clientul!` }, ...(c.activityLog || [])].slice(0, 50);
      c.updatedAt = now;
      writeJsonSafe(CLIENTS_FILE, clients);
      if (stars <= 3) {
        notifyWithRetry({ numeFirma: `⚠️ FEEDBACK ${stars}/5★: ${c.numeFirma}`, persoanaContact: 'Intervenție retenție', telefon: c.telefon || '' }, { bypassQuietHours: true });
      }
      return sendJson(res, 200, { success: true, stars });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // Self-Service Portal: clientul cere 1-click activarea unui serviciu nou (Upsell -> Act Adițional SHA-256)
  if (pathname.match(/^\/api\/public\/portal\/[^/]+\/upsell$/) && req.method === 'POST') {
    try {
      const token = opsCore ? opsCore.sanitizeToken(pathname.split('/')[4]) : pathname.split('/')[4];
      const body = await readBody(req);
      const clients = readJsonSafe(CLIENTS_FILE, []);
      const idx = clients.findIndex(c => c.portalToken && c.portalToken === token);
      if (idx < 0) return sendJson(res, 404, { success: false, error: 'Portal invalid.' });

      const c = clients[idx];
      const now = new Date().toISOString();
      const srvName = String(body.serviceName || body.serviceId || 'Serviciu nou').slice(0, 120);
      const srvCatalog = (salesEngine.SERVICE_CATALOG || []).find(s => s.id === body.serviceId);
      let addendumHash = '';
      if (opsCore) {
        const snap = opsCore.saveImmutableContractSnapshot({
          client: c,
          contactName: c.persoanaContact || c.numeFirma,
          phone: c.telefon || '',
          cui: c.cui || '',
          services: srvCatalog ? [srvCatalog] : [{ id: String(body.serviceId || ''), name: srvName, oneTime: 0, mrr: 0 }],
          oneTimeValue: srvCatalog ? srvCatalog.oneTime : 0,
          mrrValue: srvCatalog ? srvCatalog.mrr : 0,
          ip: clientIp,
          userAgent: req.headers['user-agent'] || '',
          type: 'ADDENDUM_UPSELL_PORTAL',
          parentHash: c.receiptHash || null
        });
        addendumHash = snap.sha256;
      }
      c.upsellRequests = [{ at: now, serviceId: String(body.serviceId || ''), serviceName: srvName, classification: 'EXTINDERE_PLATITA', sha256: addendumHash }, ...(c.upsellRequests || [])].slice(0, 20);
      c.portalUnreadChange = true;
      c.activityLog = [{ at: now, text: `💰 UPSELL CERUT DIN PORTAL (Extindere plătită): ${srvName}${addendumHash ? ' · SHA ' + addendumHash.slice(0, 8) : ''}` }, ...(c.activityLog || [])].slice(0, 50);
      c.updatedAt = now;
      writeJsonSafe(CLIENTS_FILE, clients);
      notifyWithRetry({
        numeFirma: `💰 CERERE UPSELL PORTAL: ${c.numeFirma}`,
        persoanaContact: srvName,
        telefon: c.telefon || ''
      });
      scheduleGitHubBackup(`Cerere upsell: ${c.numeFirma} -> ${srvName}`);
      return sendJson(res, 200, { success: true, addendumHash });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // Self-Service Portal: Biroul Digital Client — Generare 1-Click Acte Tip Pre-Completate cu Datele Firmei Clientului
  if (pathname.match(/^\/api\/public\/portal\/[^/]+\/render-doc$/) && req.method === 'POST') {
    const docRl = security.checkRateLimit('portal_doc', clientIp, 30, 60 * 1000);
    if (!docRl.allowed) return sendJson(res, 429, { success: false, error: 'Prea multe cereri. Încearcă peste 1 minut.' });
    try {
      const token = opsCore ? opsCore.sanitizeToken(pathname.split('/')[4]) : pathname.split('/')[4];
      const clients = readJsonSafe(CLIENTS_FILE, []);
      const c = clients.find(x => x.portalToken && x.portalToken === token);
      if (!c) return sendJson(res, 404, { success: false, error: 'Portal invalid.' });

      const body = await readBody(req);
      const key = String(body.key || '').trim();
      const allowedKeys = Array.isArray(sabloane.CLIENT_PORTAL_DOC_KEYS)
        ? sabloane.CLIENT_PORTAL_DOC_KEYS
        : ['imputernicire', 'pv-predare-primire', 'oferta-comerciala', 'notificare-plata', 'acord-marketing', 'nota-informare-gdpr'];
      if (!allowedKeys.includes(key)) {
        return sendJson(res, 403, { success: false, error: 'Acest șablon nu este disponibil în Portalul Client.' });
      }
      const tpl = sabloane.byKey(key);
      if (!tpl) return sendJson(res, 404, { success: false, error: 'Șablon negăsit.' });

      const mat = c.clientMaterials || {};
      const values = body.values || {};
      const firma = {
        denumire: c.numeFirma || '',
        cui: mat.cui || c.cui || '',
        sediu: c.adresa || [c.localitate, c.judet].filter(Boolean).join(', '),
        email: String(values.firma_email || c.email || '').trim(),
        telefon: c.telefon || '',
        reprezentant: String(body.reprezentantFirma || c.persoanaContact || '').trim(),
        iban: String(body.ibanFirma || values.firma_iban || c.iban || '').trim(),
        banca: String(body.bancaFirma || values.firma_banca || c.banca || '').trim(),
        regCom: String(body.regComFirma || c.regCom || '').trim()
      };
      const aliasMap = {
        nr_factura: ['nr_factura', 'factura_nr'],
        zile_plata: ['zile_plata', 'termen_zile'],
        actiuni: ['actiuni', 'obiect'],
        descriere_oferta: ['descriere_oferta', 'descriere']
      };
      const today = new Date().toLocaleDateString('ro-RO');
      const docNr = String(body.nr || `${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`);
      const localitate = String(c.localitate || c.judet || 'România');

      const missing = [];
      const rendered = tpl.body
        .replace(/\{\{([^}]+)\}\}/g, (_, rawKey) => {
          const k = String(rawKey).trim();
          if (k === 'azi') return today;
          if (k === 'nr') return docNr;
          if (k === 'localitate') return localitate;
          if (k.startsWith('firma.')) {
            const v = String(firma[k.slice(6)] || '').trim();
            if (v) return v;
            missing.push(k);
            return '..............................';
          }
          const keysToCheck = aliasMap[k] || [k];
          for (const candidate of keysToCheck) {
            const v = String(values[candidate] || '').trim();
            if (v) return v;
          }
          missing.push(k);
          return '..............................';
        })
        .replace(/\[\[semnaturi\]\]/g, `\n${firma.denumire || 'Emitent'}                                   Beneficiar / Primitor\nSemnătura: ..............................        Semnătura: ..............................`);

      return sendJson(res, 200, {
        success: true,
        key: tpl.key,
        name: tpl.name,
        nr: docNr,
        date: today,
        missing,
        text: rendered
      });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // Self-Service Portal: Biroul Digital Client — Verificare Rapidă Partener / Furnizor în ANAF v9 (Art. 11)
  if (pathname.match(/^\/api\/public\/portal\/[^/]+\/anaf-check$/) && req.method === 'POST') {
    const anafRl = security.checkRateLimit('portal_anaf', clientIp, 15, 60 * 1000);
    if (!anafRl.allowed) return sendJson(res, 429, { success: false, error: 'Limita de 15 verificări/minut atinsă. Încearcă imediat din nou.' });
    try {
      const token = opsCore ? opsCore.sanitizeToken(pathname.split('/')[4]) : pathname.split('/')[4];
      const clients = readJsonSafe(CLIENTS_FILE, []);
      const c = clients.find(x => x.portalToken && x.portalToken === token);
      if (!c) return sendJson(res, 404, { success: false, error: 'Portal invalid.' });

      const body = await readBody(req);
      const cuiRaw = String(body.cui || '').trim();
      if (!cuiRaw) return sendJson(res, 400, { success: false, error: 'Introduceți un CUI valid (ex: RO14399840).' });
      const cached = opsCore ? opsCore.getCachedAnaf(cuiRaw) : null;
      const data = cached || await anaf.lookup(cuiRaw);
      if (!data) return sendJson(res, 404, { success: false, error: 'Firma nu a fost găsită în registrul oficial ANAF.' });
      if (!cached && opsCore) opsCore.setCachedAnaf(cuiRaw, data);
      return sendJson(res, 200, { success: true, company: data });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // Self-Service Portal: Lead-uri Asigurări primite de client + Alerte WhatsApp cu toate datele completate
  if (pathname.match(/^\/api\/public\/portal\/[^/]+\/insurance-leads$/) && req.method === 'GET') {
    const token = opsCore ? opsCore.sanitizeToken(pathname.split('/')[4]) : pathname.split('/')[4];
    const clients = readJsonSafe(CLIENTS_FILE, []);
    const c = clients.find(x => x.portalToken && x.portalToken === token);
    if (!c) return sendJson(res, 404, { success: false, error: 'Portal invalid.' });
    const myWa = insuranceBoost ? insuranceBoost.normalizeWaPhone(c.telefon || '') : '';
    const myNameNorm = String(c.persoanaContact || c.numeFirma || '').toLowerCase();
    const all = readJsonSafe(INSURANCE_LEADS_FILE, []);
    const mine = all.filter(item => {
      if (myWa && item.agentWhatsapp && item.agentWhatsapp === myWa) return true;
      if (myNameNorm && item.agentName && String(item.agentName).toLowerCase().includes(myNameNorm.split(' ')[0])) return true;
      if (!item.agentWhatsapp && !item.agentName) return true;
      return false;
    });
    const sorted = insuranceBoost ? insuranceBoost.sortInsuranceLeads(mine) : mine;
    return sendJson(res, 200, { success: true, myWhatsapp: myWa, count: sorted.length, leads: sorted });
  }

  // Self-Service Portal: Marketing — Editare Directă Site Client & Publicare Live (/sites/client-<slug>/)
  if (pathname.match(/^\/api\/public\/portal\/[^/]+\/site-edit$/) && req.method === 'POST') {
    try {
      const token = opsCore ? opsCore.sanitizeToken(pathname.split('/')[4]) : pathname.split('/')[4];
      const clients = readJsonSafe(CLIENTS_FILE, []);
      const idx = clients.findIndex(x => x.portalToken && x.portalToken === token);
      if (idx < 0) return sendJson(res, 404, { success: false, error: 'Portal invalid.' });
      const c = clients[idx];
      const body = await readBody(req);
      const cfg = {
        heroTitle: String(body.heroTitle || c.numeFirma || '').trim().slice(0, 140),
        heroSubtitle: String(body.heroSubtitle || '').trim().slice(0, 360),
        ctaText: String(body.ctaText || 'Contactează-ne').trim().slice(0, 60),
        accentColor: /^#[0-9a-fA-F]{6}$/.test(String(body.accentColor || '')) ? body.accentColor : '#141414',
        phone: String(body.phone || c.telefon || '').trim().slice(0, 40),
        schedule: String(body.schedule || '').trim().slice(0, 100),
        address: String(body.address || c.adresa || '').trim().slice(0, 160),
        servicesText: String(body.servicesText || '').trim().slice(0, 3000),
        updatedAt: new Date().toISOString()
      };
      c.clientSiteConfig = cfg;

      // Publică automat pagina live editată în /sites/<slug>/index.html
      const slug = 'client-' + (opsCore ? opsCore.sanitizeSlug(c.numeFirma) : String(c.id).replace(/[^a-z0-9-]/gi, '').toLowerCase());
      const siteDir = path.join(SITES_DIR, slug);
      if (!fs.existsSync(siteDir)) fs.mkdirSync(siteDir, { recursive: true });
      const escH = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const cardsHtml = cfg.servicesText.split(/\r?\n/).map(x => x.trim()).filter(Boolean).map(line => {
        const parts = line.split(/\s+[—–-]\s+/);
        return `<div class="srv"><strong>${escH(parts[0])}</strong><span>${escH(parts[1] || '')}</span></div>`;
      }).join('');
      const digits = cfg.phone.replace(/\D/g, '');
      const waHref = digits.length >= 9 ? `https://wa.me/${digits.startsWith('0') ? '4' + digits : digits}` : '#contact';
      const siteHtml = `<!DOCTYPE html><html lang="ro"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escH(cfg.heroTitle)} | ${escH(c.numeFirma)}</title><style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:Inter,system-ui,sans-serif;color:#141414;background:#faf9f7;line-height:1.6}header{background:#fff;border-bottom:1px solid #e4e4e7;padding:18px 24px;display:flex;justify-content:space-between;align-items:center;max-width:1040px;margin:0 auto}.hero{max-width:1040px;margin:0 auto;padding:56px 24px;background:#fff;border-bottom:1px solid #e4e4e7}.hero h1{font-size:36px;margin:8px 0 12px}.btn{display:inline-block;margin-top:18px;padding:12px 22px;background:${escH(cfg.accentColor)};color:#fff;text-decoration:none;font-weight:600}.sec{max-width:1040px;margin:0 auto;padding:36px 24px}.srv{background:#fff;border:1px solid #e4e4e7;padding:14px 18px;margin-top:10px;display:flex;justify-content:space-between;gap:12px}.srv span{font-weight:700;color:${escH(cfg.accentColor)}}footer{max-width:1040px;margin:20px auto 0;padding:24px;background:#141414;color:#d4d4d8;font-size:13px}</style></head><body><header><strong>${escH(c.numeFirma)}</strong><span>${escH(cfg.phone)}</span></header><section class="hero"><div style="font-size:12px;text-transform:uppercase;letter-spacing:.14em;color:${escH(cfg.accentColor)}">${escH(c.domeniu || 'Prezentare Oficială')}</div><h1>${escH(cfg.heroTitle)}</h1><p style="font-size:16px;color:#52525b;max-width:680px">${escH(cfg.heroSubtitle)}</p><a class="btn" href="${escH(waHref)}" target="_blank" rel="noopener">${escH(cfg.ctaText)} →</a></section><section class="sec"><h2>Servicii &amp; Tarife</h2>${cardsHtml}</section><footer id="contact"><strong>${escH(c.numeFirma)}</strong> · CUI ${escH(c.cui || '—')}<br>${escH(cfg.address)} · ${escH(cfg.schedule)} · Tel: ${escH(cfg.phone)}</footer></body></html>`;
      fs.writeFileSync(path.join(siteDir, 'index.html'), siteHtml, 'utf8');

      const liveSiteUrl = `/sites/${slug}/`;
      c.demoUrl = liveSiteUrl;
      c.activityLog = [{ at: cfg.updatedAt, text: `🌐 Clientul a editat și publicat site-ul direct din Portal (${liveSiteUrl}).` }, ...(c.activityLog || [])].slice(0, 50);
      c.updatedAt = cfg.updatedAt;
      writeJsonSafe(CLIENTS_FILE, clients);
      scheduleGitHubBackup(`Editare site din portal: ${c.numeFirma}`);
      return sendJson(res, 200, { success: true, liveSiteUrl, siteConfig: cfg });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // Self-Service Portal: Contul Meu — Informații cont
  if (pathname.match(/^\/api\/public\/portal\/[^/]+\/account\/profile$/) && req.method === 'POST') {
    try {
      const token = opsCore ? opsCore.sanitizeToken(pathname.split('/')[4]) : pathname.split('/')[4];
      const clients = readJsonSafe(CLIENTS_FILE, []);
      const idx = clients.findIndex(x => x.portalToken && x.portalToken === token);
      if (idx < 0) return sendJson(res, 404, { success: false, error: 'Portal invalid.' });
      const body = await readBody(req);
      const c = clients[idx];
      if (body.numeFirma && String(body.numeFirma).trim()) c.numeFirma = String(body.numeFirma).trim().slice(0, 120);
      if (body.cui !== undefined) c.cui = String(body.cui || '').trim().slice(0, 32);
      if (body.persoanaContact !== undefined) c.persoanaContact = String(body.persoanaContact || '').trim().slice(0, 100);
      if (body.telefon !== undefined) c.telefon = String(body.telefon || '').trim().slice(0, 32);
      if (body.domeniu !== undefined) c.domeniu = String(body.domeniu || '').trim().slice(0, 100);
      if (body.adresa !== undefined) c.adresa = String(body.adresa || '').trim().slice(0, 180);
      c.updatedAt = new Date().toISOString();
      c.activityLog = [{ at: c.updatedAt, text: '👤 Clientul și-a actualizat informațiile de cont din Portal.' }, ...(c.activityLog || [])].slice(0, 50);
      writeJsonSafe(CLIENTS_FILE, clients);
      scheduleGitHubBackup(`Actualizare cont client: ${c.numeFirma}`);
      return sendJson(res, 200, { success: true, client: { numeFirma: c.numeFirma, cui: c.cui, persoanaContact: c.persoanaContact, telefon: c.telefon, domeniu: c.domeniu, adresa: c.adresa } });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // Self-Service Portal: Contul Meu — Asociază adresa de email
  if (pathname.match(/^\/api\/public\/portal\/[^/]+\/account\/email$/) && req.method === 'POST') {
    try {
      const token = opsCore ? opsCore.sanitizeToken(pathname.split('/')[4]) : pathname.split('/')[4];
      const clients = readJsonSafe(CLIENTS_FILE, []);
      const idx = clients.findIndex(x => x.portalToken && x.portalToken === token);
      if (idx < 0) return sendJson(res, 404, { success: false, error: 'Portal invalid.' });
      const body = await readBody(req);
      const email = String(body.email || '').trim().toLowerCase().slice(0, 120);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return sendJson(res, 400, { success: false, error: 'Introduceți o adresă de email validă.' });
      }
      clients[idx].email = email;
      clients[idx].updatedAt = new Date().toISOString();
      clients[idx].activityLog = [{ at: clients[idx].updatedAt, text: `✉️ Clientul a asociat adresa de email: ${email}` }, ...(clients[idx].activityLog || [])].slice(0, 50);
      writeJsonSafe(CLIENTS_FILE, clients);
      scheduleGitHubBackup(`Asociere email client: ${clients[idx].numeFirma}`);
      return sendJson(res, 200, { success: true, email });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // Self-Service Portal: Contul Meu — Schimbă parola / codul de acces
  if (pathname.match(/^\/api\/public\/portal\/[^/]+\/account\/password$/) && req.method === 'POST') {
    try {
      const token = opsCore ? opsCore.sanitizeToken(pathname.split('/')[4]) : pathname.split('/')[4];
      const clients = readJsonSafe(CLIENTS_FILE, []);
      const idx = clients.findIndex(x => x.portalToken && x.portalToken === token);
      if (idx < 0) return sendJson(res, 404, { success: false, error: 'Portal invalid.' });
      const body = await readBody(req);
      const oldPassword = String(body.oldPassword || '').trim();
      const newPassword = String(body.newPassword || '').trim();
      const currentCode = String(clients[idx].clientAccessCode || '').trim();
      if (!currentCode || oldPassword.toLowerCase() !== currentCode.toLowerCase()) {
        return sendJson(res, 401, { success: false, error: 'Parola / codul actual este incorect.' });
      }
      if (newPassword.length < 6 || newPassword.length > 64) {
        return sendJson(res, 400, { success: false, error: 'Parola nouă trebuie să aibă între 6 și 64 de caractere.' });
      }
      clients[idx].clientAccessCode = newPassword;
      clients[idx].updatedAt = new Date().toISOString();
      clients[idx].activityLog = [{ at: clients[idx].updatedAt, text: '🔑 Clientul și-a schimbat parola de acces din Portal.' }, ...(clients[idx].activityLog || [])].slice(0, 50);
      writeJsonSafe(CLIENTS_FILE, clients);
      scheduleGitHubBackup(`Schimbare parolă client: ${clients[idx].numeFirma}`);
      return sendJson(res, 200, { success: true });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // Self-Service Portal: Contul Meu — Șterge contul permanent (GDPR Art. 17)
  if (pathname.match(/^\/api\/public\/portal\/[^/]+\/account\/delete$/) && req.method === 'POST') {
    try {
      const token = opsCore ? opsCore.sanitizeToken(pathname.split('/')[4]) : pathname.split('/')[4];
      const clients = readJsonSafe(CLIENTS_FILE, []);
      const idx = clients.findIndex(x => x.portalToken && x.portalToken === token);
      if (idx < 0) return sendJson(res, 404, { success: false, error: 'Portal invalid.' });
      const body = await readBody(req);
      const pwd = String(body.password || '').trim();
      const confirmWord = String(body.confirmWord || '').trim().toUpperCase();
      const currentCode = String(clients[idx].clientAccessCode || '').trim();
      if (confirmWord !== 'STERGE') {
        return sendJson(res, 400, { success: false, error: 'Confirmare invalidă. Scrie exact STERGE.' });
      }
      if (!currentCode || pwd.toLowerCase() !== currentCode.toLowerCase()) {
        return sendJson(res, 401, { success: false, error: 'Parola / codul actual este incorect.' });
      }
      const removed = clients[idx];
      clients.splice(idx, 1);
      writeJsonSafe(CLIENTS_FILE, clients);
      scheduleGitHubBackup(`Ștergere cont client (GDPR): ${removed.numeFirma}`);
      res.writeHead(200, {
        ...security.getSecurityHeaders(req),
        'Content-Type': 'application/json; charset=utf-8',
        'Set-Cookie': 'aw_client_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax'
      });
      return res.end(JSON.stringify({ success: true }));
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // ====== 2. AUTENTIFICARE STUDIO (/studio, /api/studio/login, /studio/logout) ======
  if (pathname === '/api/studio/login' && req.method === 'POST') {
    const loginRl = security.checkRateLimit('studio_login', clientIp, 5, 15 * 60 * 1000);
    if (!loginRl.allowed) {
      return sendJson(res, 429, {
        success: false,
        error: `Prea multe încercări de autentificare. Încearcă din nou peste ${Math.ceil(loginRl.retryAfterSec / 60)} min.`
      }, { 'Retry-After': String(loginRl.retryAfterSec) }, req);
    }
    try {
      const body = await readBody(req);
      const role = verifyPasswordRole(body.password);
      if (!role) {
        return sendJson(res, 401, { success: false, error: 'Parolă incorectă.' }, {}, req);
      }
      const token = createSessionToken(role);
      const maxAge = Math.floor(SESSION_TTL_MS / 1000);
      const isHttps = req.headers['x-forwarded-proto'] === 'https';
      const cookie = `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${maxAge}; SameSite=Lax${isHttps ? '; Secure' : ''}`;
      return sendJson(res, 200, { success: true, role }, { 'Set-Cookie': cookie }, req);
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message }, {}, req);
    }
  }

  if (pathname === '/studio/logout' || (pathname === '/api/studio/logout' && req.method === 'POST')) {
    res.writeHead(302, {
      ...security.getSecurityHeaders(req),
      'Set-Cookie': `${SESSION_COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`,
      'Location': '/studio'
    });
    return res.end();
  }

  if (pathname === '/index.html') {
    res.writeHead(302, { ...security.getSecurityHeaders(req), Location: '/studio' });
    return res.end();
  }

  if ((pathname === '/studio' || pathname === '/studio/') && req.method === 'GET') {
    if (!isStudioAuthenticated(req)) {
      res.writeHead(200, { ...security.getSecurityHeaders(req), 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(renderStudioLoginPage());
    }
    return serveStaticFile(res, resolvePublicOrRoot('index.html'), req, { allowSameOriginFrame: true });
  }

  // ====== 3. API-URI INTERNE PROTEJATE (DOAR ECHIPA AUTENTIFICATĂ: ADMIN / ANGAJAT) ======
  const isProtectedApi = pathname.startsWith('/api/') || pathname === '/actualizeaza';
  const studioSession = getStudioSession(req);
  const hasCronToken = Boolean(CRON_SECRET && req.headers['x-cron-secret'] === CRON_SECRET);
  if (isProtectedApi && !studioSession && !(pathname === '/api/governance/daily-sweep' && hasCronToken)) {
    return sendJson(res, 401, { success: false, error: 'Acces restricționat. Autentificați-vă în /studio.' });
  }
  const currentRole = studioSession ? studioSession.role : (hasCronToken ? 'admin' : 'angajat');

  if (pathname === '/api/studio/me' && req.method === 'GET') {
    return sendJson(res, 200, {
      success: true,
      role: currentRole,
      isAdmin: currentRole === 'admin',
      flags: opsCore ? opsCore.getFeatureFlags() : {}
    });
  }

  if (pathname === '/api/sans-ai/font-bundle' && req.method === 'GET') {
    const css = getInlineSansAiFontCss();
    return sendJson(res, 200, { ok: Boolean(css), css });
  }

  if (pathname === '/api/projects' && req.method === 'GET') {
    return sendJson(res, 200, { projects: readJsonSafe(PROJECTS_FILE, []) });
  }

  if (pathname === '/api/projects' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const { id, config, html } = body;
      if (!config || !config.businessName) return sendJson(res, 400, { error: 'Numele afacerii este obligatoriu.' });

      const projects = readJsonSafe(PROJECTS_FILE, []);
      const now = new Date().toISOString();
      const projectId = id || 'prj_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const slug = slugify(config.businessName);
      const existingIdx = projects.findIndex(p => p.id === projectId);

      if (existingIdx >= 0 && projects[existingIdx].slug && projects[existingIdx].slug !== slug) {
        const oldSlug = projects[existingIdx].slug;
        if (!projects.some((p, i) => i !== existingIdx && p.slug === oldSlug)) {
          fs.rmSync(path.join(SITES_DIR, oldSlug), { recursive: true, force: true });
        }
      }

      let publishedUrl = null;
      if (typeof html === 'string' && html.trim()) {
        const siteDir = path.join(SITES_DIR, slug);
        if (!fs.existsSync(siteDir)) fs.mkdirSync(siteDir, { recursive: true });
        fs.writeFileSync(path.join(siteDir, 'index.html'), html, 'utf8');
        publishedUrl = `/sites/${slug}/index.html`;
      }

      const entry = {
        id: projectId, slug, name: config.businessName, themeId: config.themeId,
        employeeName: config.employeeName || '', publishedUrl, updatedAt: now,
        createdAt: existingIdx >= 0 ? projects[existingIdx].createdAt : now, config
      };
      if (existingIdx >= 0) projects[existingIdx] = entry;
      else projects.unshift(entry);

      writeJsonSafe(PROJECTS_FILE, projects);
      scheduleGitHubBackup(`Salvare proiect ${entry.name}`);
      return sendJson(res, 200, { success: true, project: entry });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  if (pathname.startsWith('/api/projects/') && req.method === 'DELETE') {
    const id = pathname.replace('/api/projects/', '');
    const projects = readJsonSafe(PROJECTS_FILE, []);
    const target = projects.find(p => p.id === id);
    const filtered = projects.filter(p => p.id !== id);
    writeJsonSafe(PROJECTS_FILE, filtered);
    if (target && target.slug && !filtered.some(p => p.slug === target.slug)) {
      fs.rmSync(path.join(SITES_DIR, target.slug), { recursive: true, force: true });
    }
    scheduleGitHubBackup(`È˜tergere proiect ${target ? target.name : id}`);
    return sendJson(res, 200, { success: true });
  }

  if (pathname === '/api/audit-site' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      let report;
      if (body.mode === 'html' && typeof body.html === 'string') {
        report = complianceAuditor.runChecksOnHtml(body.html, {
          target: body.targetName || 'Site curent (Constructor Atelierul Web)',
          isLiveUrl: false, isHttps: true
        });
      } else if (body.url) {
        report = await complianceAuditor.auditLiveUrl(body.url);
      } else {
        return sendJson(res, 400, { error: 'TrimiteÈ›i un URL sau cod HTML pentru verificare.' });
      }
      const audits = readJsonSafe(AUDITS_FILE, []);
      audits.unshift({
        id: 'aud_' + Date.now(), target: report.target, score: report.score,
        verdict: report.verdict, failCount: report.summary.fail, auditedAt: report.auditedAt
      });
      writeJsonSafe(AUDITS_FILE, audits.slice(0, 50));
      scheduleGitHubBackup(`Audit conformitate ${report.target} (${report.score}%)`);
      return sendJson(res, 200, { success: true, report });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  if (pathname === '/api/audits' && req.method === 'GET') {
    return sendJson(res, 200, { audits: readJsonSafe(AUDITS_FILE, []) });
  }

  if (pathname === '/api/leads' && req.method === 'GET') {
    const leads = readJsonSafe(LEADS_FILE, []).map(l => {
      if (typeof l.winScore === 'number' && l.recommendedPackage) return l;
      const d = salesEngine.diagnoseLead(l);
      return {
        ...l,
        winScore: d.score,
        priority: d.priority,
        recommendedPackage: d.recommendedPackage,
        estimatedOneTime: d.estimatedOneTime,
        estimatedMrr: d.estimatedMrr
      };
    });
    return sendJson(res, 200, { leads });
  }

  if (pathname === '/api/leads' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      if (!body.numeFirma || !String(body.numeFirma).trim()) return sendJson(res, 400, { error: 'Numele firmei este obligatoriu.' });
      const leads = readJsonSafe(LEADS_FILE, []);
      if (lifecycle && !body.allowDuplicate) {
        const dup = lifecycle.findDuplicateLead(leads, body);
        if (dup.duplicate) {
          return sendJson(res, 409, { success: false, duplicate: true, reason: dup.reason, error: `Lead duplicat detectat după ${dup.reason}: ${dup.match.numeFirma}.`, existing: dup.match });
        }
      }
      const baseEntry = {
        id: 'lead_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        judet: String(body.judet || 'Vrancea').trim(),
        localitate: String(body.localitate || '').trim(),
        numeFirma: String(body.numeFirma).trim(),
        domeniu: String(body.domeniu || 'Servicii locale').trim(),
        telefon: String(body.telefon || '').trim(),
        email: String(body.email || '').trim(),
        cui: String(body.cui || '').trim(),
        websiteUrl: String(body.websiteUrl || '').trim(),
        adresa: String(body.adresa || '').trim(),
        statusSite: String(body.statusSite || (body.websiteUrl ? 'Are site (de auditat)' : 'Fără site propriu')).trim(),
        temaRecomandata: String(body.temaRecomandata || 'Editorial Minimalist').trim(),
        statusLead: String(body.statusLead || 'De sunat').trim(),
        nextFollowUp: String(body.nextFollowUp || '').trim(),
        note: String(body.note || '').trim(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const diag = salesEngine.diagnoseLead(baseEntry);
      const qInfo = lifecycle ? lifecycle.assessLeadQuarantine(baseEntry) : { quarantined: false, reasons: [] };
      const entry = {
        ...baseEntry,
        quarantine: qInfo.quarantined,
        quarantineReasons: qInfo.reasons,
        manual_override: Boolean(body.manual_override),
        winScore: Number(body.winScore) || diag.score,
        priority: qInfo.quarantined ? 'Carantină' : (body.priority || diag.priority),
        recommendedPackage: body.recommendedPackage || diag.recommendedPackage,
        estimatedOneTime: Number(body.estimatedOneTime) || diag.estimatedOneTime,
        estimatedMrr: Number(body.estimatedMrr) || diag.estimatedMrr
      };
      leads.unshift(entry);
      writeJsonSafe(LEADS_FILE, leads);
      scheduleGitHubBackup(`Lead nou: ${entry.numeFirma}`);
      return sendJson(res, 200, { success: true, lead: entry });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  if (pathname.match(/^\/api\/leads\/[^/]+\/convert$/) && req.method === 'POST') {
    try {
      const id = pathname.split('/')[3];
      const body = await readBody(req);
      const leads = readJsonSafe(LEADS_FILE, []);
      const idx = leads.findIndex(l => l.id === id);
      if (idx < 0) return sendJson(res, 404, { success: false, error: 'Lead negăsit.' });

      const lead = leads[idx];
      const diag = salesEngine.diagnoseLead(lead);
      const clients = readJsonSafe(CLIENTS_FILE, []);
      const existing = clients.find(c => c.sourceLeadId === lead.id);
      if (existing) {
        return sendJson(res, 200, { success: true, client: existing, alreadyExists: true });
      }

      const now = new Date().toISOString();
      const plusDays = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
      const contractedServices = Array.isArray(body.services) && body.services.length
        ? body.services
        : diag.recommendedServices.map(s => ({
          id: s.id,
          name: s.name,
          category: s.category,
          oneTime: s.oneTime,
          mrr: s.mrr,
          status: 'În lucru'
        }));

      const client = {
        id: 'cli_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        portalToken: crypto.randomBytes(8).toString('hex'),
        sourceLeadId: lead.id,
        numeFirma: lead.numeFirma,
        cui: lead.cui || '',
        domeniu: lead.domeniu || '',
        judet: lead.judet || '',
        localitate: lead.localitate || '',
        adresa: lead.adresa || '',
        telefon: lead.telefon || '',
        email: lead.email || '',
        persoanaContact: lead.persoanaContact || '',
        websiteUrl: lead.websiteUrl || '',
        demoUrl: lead.demoUrl || '',
        offerUrl: lead.offerUrl || '',
        brandAccent: lead.brandAccent || diag.recommendedAccent || '#181818',
        statusClient: 'Onboarding',
        pachet: body.pachet || lead.recommendedPackage || diag.recommendedPackage,
        oneTimeValue: Number(body.oneTimeValue ?? lead.estimatedOneTime ?? diag.estimatedOneTime) || 0,
        mrrValue: Number(body.mrrValue ?? lead.estimatedMrr ?? diag.estimatedMrr) || 0,
        services: contractedServices,
        renewals: {
          domainExpiry: plusDays(365),
          sslExpiry: plusDays(90),
          hostingExpiry: plusDays(365),
          nextBillingDate: plusDays(30)
        },
        checklist: {
          contractSemnat: false,
          avansIncasat: false,
          materialePrimite: false,
          sitePublicat: false,
          gdprAnpcVerificat: false,
          cyber10Activat: false,
          seoLocalSetat: false,
          automatizariTestate: false
        },
        notes: lead.note || '',
        activityLog: [
          { at: now, text: `Client activat din modulul Vânzare (${lead.recommendedPackage || diag.recommendedPackage})` }
        ],
        createdAt: now,
        updatedAt: now
      };

      clients.unshift(client);
      writeJsonSafe(CLIENTS_FILE, clients);

      leads[idx].statusLead = 'Client';
      leads[idx].convertedClientId = client.id;
      leads[idx].updatedAt = now;
      writeJsonSafe(LEADS_FILE, leads);

      scheduleGitHubBackup(`Client nou câștigat: ${client.numeFirma}`);
      return sendJson(res, 200, { success: true, client, lead: leads[idx] });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  if (pathname.startsWith('/api/leads/') && req.method === 'PATCH') {
    try {
      const id = pathname.replace('/api/leads/', '');
      const body = await readBody(req);
      const leads = readJsonSafe(LEADS_FILE, []);
      const idx = leads.findIndex(l => l.id === id);
      if (idx < 0) return sendJson(res, 404, { error: 'Lead negăsit.' });
      const strFields = [
        'statusLead', 'note', 'telefon', 'email', 'cui', 'websiteUrl', 'adresa',
        'domeniu', 'statusSite', 'temaRecomandata', 'recommendedPackage',
        'priority', 'nextFollowUp', 'offerUrl', 'demoUrl', 'brandAccent', 'persoanaContact'
      ];
      for (const k of strFields) {
        if (body[k] !== undefined) leads[idx][k] = String(body[k]);
      }
      for (const nk of ['winScore', 'estimatedOneTime', 'estimatedMrr']) {
        if (body[nk] !== undefined) leads[idx][nk] = Number(body[nk]) || 0;
      }
      if (Array.isArray(body.photos)) leads[idx].photos = body.photos.slice(0, 6);
      leads[idx].updatedAt = new Date().toISOString();
      writeJsonSafe(LEADS_FILE, leads);
      scheduleGitHubBackup(`Update lead ${leads[idx].numeFirma} -> ${leads[idx].statusLead}`);
      return sendJson(res, 200, { success: true, lead: leads[idx] });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  if (pathname.startsWith('/api/leads/') && req.method === 'DELETE') {
    const id = pathname.replace('/api/leads/', '');
    const leads = readJsonSafe(LEADS_FILE, []);
    writeJsonSafe(LEADS_FILE, leads.filter(l => l.id !== id));
    scheduleGitHubBackup(`Ștergere lead ${id}`);
    return sendJson(res, 200, { success: true });
  }

  // ====== CĂUTARE NAȚIONALĂ FIRME ROMÂNIA (42 JUDEȚE + IMPORT BULK ÎN CRM) ======
  if (pathname === '/api/prospect/meta' && req.method === 'GET') {
    return sendJson(res, 200, {
      success: true,
      counties: prospector.RO_COUNTIES,
      niches: Object.entries(prospector.NICHE_QUERIES).map(([id, v]) => ({ id, label: v.label }))
    });
  }

  if (pathname === '/api/prospect/search' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const data = await prospector.searchNationalBusinesses({
        county: body.county || '',
        city: body.city || '',
        niche: body.niche || 'toate',
        keyword: body.keyword || '',
        onlyNoWebsite: body.onlyNoWebsite !== false,
        onlyWithPhone: Boolean(body.onlyWithPhone),
        excludeExisting: body.excludeExisting !== false,
        existingLeads: readJsonSafe(LEADS_FILE, []),
        discardedProspects: readJsonSafe(DISCARDED_FILE, []),
        page: Number(body.page) || 1,
        limit: Number(body.limit) || 12
      });
      return sendJson(res, 200, { success: true, ...data });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: 'Căutarea live a eșuat: ' + err.message });
    }
  }

  // Memorie permanentă firme aruncate / invalidate (ca să nu reapară niciodată la căutări viitoare)
  if (pathname === '/api/prospect/discarded' && req.method === 'GET') {
    const list = readJsonSafe(DISCARDED_FILE, []);
    return sendJson(res, 200, { success: true, count: list.length, discarded: list.slice(0, 200) });
  }

  if (pathname === '/api/prospect/discard' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const name = String(body.numeFirma || '').trim();
      if (!name) return sendJson(res, 400, { success: false, error: 'Numele firmei este obligatoriu.' });
      const list = readJsonSafe(DISCARDED_FILE, []);
      const loc = String(body.localitate || '').trim();
      const osmId = String(body.osmId || '').trim();
      const exists = list.some(d => (osmId && d.osmId === osmId) || (d.numeFirma.toLowerCase() === name.toLowerCase() && (d.localitate || '').toLowerCase() === loc.toLowerCase()));
      if (!exists) {
        list.unshift({
          id: 'disc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
          osmId,
          numeFirma: name,
          judet: String(body.judet || '').trim(),
          localitate: loc,
          telefon: String(body.telefon || '').trim(),
          reason: String(body.reason || 'Invalidată la triaj').trim().slice(0, 80),
          discardedAt: new Date().toISOString()
        });
        writeJsonSafe(DISCARDED_FILE, list.slice(0, 2000));
        scheduleGitHubBackup(`Firmă invalidată: ${name}`);
      }
      return sendJson(res, 200, { success: true, count: list.length });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  if (pathname.startsWith('/api/prospect/discarded/') && req.method === 'DELETE') {
    const id = pathname.replace('/api/prospect/discarded/', '');
    const list = readJsonSafe(DISCARDED_FILE, []);
    const next = list.filter(d => d.id !== id);
    writeJsonSafe(DISCARDED_FILE, next);
    return sendJson(res, 200, { success: true, count: next.length });
  }

  if (pathname === '/api/leads/bulk-import' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const items = Array.isArray(body.leads) ? body.leads.slice(0, 100) : [];
      if (!items.length) return sendJson(res, 400, { success: false, error: 'Lista de firme este goală.' });

      const leads = readJsonSafe(LEADS_FILE, []);
      const existingKeys = new Set(leads.map(l => `${String(l.numeFirma || '').toLowerCase().trim()}|${String(l.localitate || '').toLowerCase().trim()}`));
      let added = 0;
      const now = new Date().toISOString();

      for (const raw of items) {
        const name = String(raw.numeFirma || '').trim();
        if (!name) continue;
        const loc = String(raw.localitate || '').trim();
        const key = `${name.toLowerCase()}|${loc.toLowerCase()}`;
        if (existingKeys.has(key)) continue;
        existingKeys.add(key);

        const base = {
          id: 'lead_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          judet: String(raw.judet || 'România').trim(),
          localitate: loc,
          numeFirma: name,
          domeniu: String(raw.domeniu || 'Servicii locale').trim(),
          telefon: String(raw.telefon || '').trim(),
          email: String(raw.email || '').trim(),
          websiteUrl: String(raw.websiteUrl || '').trim(),
          adresa: String(raw.adresa || loc).trim(),
          eticheta: String(raw.eticheta || '').trim(),
          statusSite: String(raw.statusSite || (raw.websiteUrl ? 'Are site' : 'Fără site propriu')).trim(),
          temaRecomandata: 'Editorial Minimalist',
          statusLead: String(raw.statusLead || 'De sunat').trim(),
          note: [raw.eticheta ? `Etichetă: ${raw.eticheta}` : '', raw.schedule ? `Program: ${raw.schedule}` : ''].filter(Boolean).join(' · '),
          createdAt: now,
          updatedAt: now
        };
        const diag = salesEngine.diagnoseLead(base);
        leads.unshift({
          ...base,
          winScore: diag.score,
          priority: diag.priority,
          recommendedPackage: diag.recommendedPackage,
          estimatedOneTime: diag.estimatedOneTime,
          estimatedMrr: diag.estimatedMrr
        });
        added++;
      }

      if (added > 0) {
        writeJsonSafe(LEADS_FILE, leads);
        scheduleGitHubBackup(`Import național ${added} firme noi`);
      }
      return sendJson(res, 200, { success: true, added, skipped: items.length - added, totalLeads: leads.length });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // ====== MOTOR VÂNZARE: DIAGNOZĂ, EXTRACTOR BRAND, GENERATOR OFERTE & OUTREACH ======
  if (pathname === '/api/sales/catalog' && req.method === 'GET') {
    return sendJson(res, 200, {
      success: true,
      services: salesEngine.SERVICE_CATALOG,
      packages: salesEngine.PACKAGES
    });
  }

  if (pathname === '/api/sales/diagnose' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const diagnosis = salesEngine.diagnoseLead(body.lead || body, body.audit || null);
      return sendJson(res, 200, { success: true, diagnosis });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  if (pathname === '/api/sales/extract-brand' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      if (!body.url) return sendJson(res, 400, { success: false, error: 'Introdu URL-ul site-ului firmei.' });
      const brand = await salesEngine.extractBrandFromUrl(body.url, complianceAuditor);
      return sendJson(res, 200, { success: true, brand });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  if (pathname === '/api/sales/generate-offer' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const lead = body.lead || {};
      if (!lead.numeFirma) return sendJson(res, 400, { success: false, error: 'Selectează sau introdu numele firmei.' });

      const diagnosis = body.diagnosis || salesEngine.diagnoseLead(lead, body.brand && body.brand.audit);
      const slug = slugify(lead.numeFirma) + '-' + String(Date.now()).slice(-4);
      const offerDir = path.join(OFFERS_DIR, slug);
      if (!fs.existsSync(offerDir)) fs.mkdirSync(offerDir, { recursive: true });

      const proto = req.headers['x-forwarded-proto'] || 'http';
      const host = req.headers.host || `localhost:${PORT}`;
      const baseOrigin = `${proto}://${host}`;

      const demoRelUrl = body.demoUrl || lead.demoUrl || '';
      const demoAbsUrl = demoRelUrl ? (demoRelUrl.startsWith('http') ? demoRelUrl : `${baseOrigin}${demoRelUrl}`) : '';
      const offerRelUrl = `/oferte/${slug}/index.html`;
      const offerAbsUrl = `${baseOrigin}${offerRelUrl}`;

      const html = salesEngine.generateOfferHtml({
        offerSlug: slug,
        lead,
        diagnosis,
        brand: body.brand || null,
        demoUrl: demoAbsUrl,
        agency: body.agency || {},
        photos: body.photos || [],
        accentColor: body.accentColor || '',
        selectedServices: body.selectedServices || null,
        customNote: body.customNote || ''
      });
      fs.writeFileSync(path.join(offerDir, 'index.html'), html, 'utf8');

      const outreach = salesEngine.generateOutreachKit({
        lead,
        diagnosis,
        demoUrl: demoAbsUrl,
        offerUrl: offerAbsUrl,
        agency: body.agency || {}
      });

      const offers = readJsonSafe(OFFERS_FILE, []);
      const offerMeta = {
        id: 'off_' + Date.now(),
        slug,
        leadId: lead.id || '',
        numeFirma: lead.numeFirma,
        telefon: lead.telefon || '',
        offerUrl: offerRelUrl,
        demoUrl: demoRelUrl,
        oneTime: diagnosis.estimatedOneTime,
        mrr: diagnosis.estimatedMrr,
        views: 0,
        demoClicks: 0,
        accepted: false,
        lastViewedAt: null,
        createdAt: new Date().toISOString()
      };
      offers.unshift(offerMeta);
      writeJsonSafe(OFFERS_FILE, offers.slice(0, 100));

      // Actualizează automat lead-ul în CRM cu oferta generată + follow-up peste 2 zile
      if (lead.id) {
        const leads = readJsonSafe(LEADS_FILE, []);
        const lIdx = leads.findIndex(l => l.id === lead.id);
        if (lIdx >= 0) {
          const followUpDate = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
          leads[lIdx].offerUrl = offerRelUrl;
          if (demoRelUrl) leads[lIdx].demoUrl = demoRelUrl;
          if (body.accentColor) leads[lIdx].brandAccent = body.accentColor;
          if (body.brand && body.brand.url) leads[lIdx].websiteUrl = body.brand.url;
          leads[lIdx].recommendedPackage = diagnosis.recommendedPackage;
          leads[lIdx].estimatedOneTime = diagnosis.estimatedOneTime;
          leads[lIdx].estimatedMrr = diagnosis.estimatedMrr;
          leads[lIdx].winScore = diagnosis.score;
          leads[lIdx].nextFollowUp = leads[lIdx].nextFollowUp || followUpDate;
          if (leads[lIdx].statusLead === 'De sunat') leads[lIdx].statusLead = 'Ofertă Pregătită';
          leads[lIdx].updatedAt = new Date().toISOString();
          writeJsonSafe(LEADS_FILE, leads);
        }
      }

      scheduleGitHubBackup(`Ofertă personalizată: ${lead.numeFirma}`);
      return sendJson(res, 200, {
        success: true,
        offerUrl: offerRelUrl,
        offerAbsUrl,
        demoAbsUrl,
        offer: offerMeta,
        diagnosis,
        outreach
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  if (pathname === '/api/offers' && req.method === 'GET') {
    return sendJson(res, 200, { offers: readJsonSafe(OFFERS_FILE, []) });
  }

  // RADAR LIVE VIZUALIZĂRI OFERTE (Cine a deschis oferta ta acum!)
  if (pathname === '/api/sales/radar' && req.method === 'GET') {
    const offers = readJsonSafe(OFFERS_FILE, []);
    const hot = offers
      .filter(o => (Number(o.views) || 0) > 0 || o.accepted)
      .sort((a, b) => new Date(b.lastViewedAt || b.acceptedAt || b.createdAt).getTime() - new Date(a.lastViewedAt || a.acceptedAt || a.createdAt).getTime())
      .slice(0, 15);
    return sendJson(res, 200, {
      success: true,
      totalOffers: offers.length,
      totalViews: offers.reduce((s, o) => s + (Number(o.views) || 0), 0),
      totalAccepted: offers.filter(o => o.accepted).length,
      hot
    });
  }

  // RADAR UPSELL & MRR NEACTIVAT PE CLIENȚI ACTIVI
  if (pathname === '/api/clients/upsell-radar' && req.method === 'GET') {
    const clients = readJsonSafe(CLIENTS_FILE, []);
    const radar = growthWeapons.analyzeClientUpsells(clients, salesEngine.SERVICE_CATALOG);
    return sendJson(res, 200, { success: true, ...radar });
  }

  // MATRICE DIRECTĂ: PACHETE AUTOMATIZĂRI PE NIȘE -> CLIENȚII & PROSPECȚII ȚINTĂ DIN CRM
  if (pathname === '/api/automation-matches' && req.method === 'GET') {
    const leads = readJsonSafe(LEADS_FILE, []);
    const clients = readJsonSafe(CLIENTS_FILE, []);
    const matches = salesEngine.buildNicheAutomationMatches
      ? salesEngine.buildNicheAutomationMatches(leads, clients)
      : [];
    return sendJson(res, 200, { success: true, matches });
  }

  // ====== MODUL GESTIONARE: CLIENȚI ACTIVI, SERVICII, MRR & SCADENȚE ======
  if (pathname === '/api/clients' && req.method === 'GET') {
    const clients = readJsonSafe(CLIENTS_FILE, []);
    let changed = false;
    const enriched = clients.map(c => {
      if (!c.portalToken) { c.portalToken = crypto.randomBytes(8).toString('hex'); changed = true; }
      if (!c.clientAccessCode) { c.clientAccessCode = generateClientAccessCode(); changed = true; }
      const sla = lifecycle ? lifecycle.evaluateClientSla(c) : null;
      const semaphore = lifecycle ? lifecycle.computeBillingSemaphore(c) : null;
      const arbiter = lifecycle ? lifecycle.decideNextClientMessage(c) : null;
      const out = { ...c, sla, semaphore, arbiter };
      // RBAC: Angajatul vede masa de lucru, fără sumele financiare sensibile / hash-uri de contract
      if (currentRole === 'angajat') {
        out.oneTimeValue = null;
        out.mrrValue = null;
        out.receiptHash = null;
      }
      return out;
    });
    if (changed) writeJsonSafe(CLIENTS_FILE, clients);
    return sendJson(res, 200, { clients: enriched, role: currentRole });
  }

  // Confirmare plată (SIGNED_UNPAID -> PAID_ONBOARDING) & deblocare Portal Client (strict Admin)
  if (pathname.match(/^\/api\/clients\/[^/]+\/confirm-payment$/) && req.method === 'POST') {
    if (currentRole !== 'admin') return sendJson(res, 403, { success: false, error: 'Doar Adminul poate confirma încasarea și debloca portalul.' });
    const id = pathname.split('/')[3];
    const clients = readJsonSafe(CLIENTS_FILE, []);
    const idx = clients.findIndex(c => c.id === id);
    if (idx < 0) return sendJson(res, 404, { success: false, error: 'Client negăsit.' });
    const now = new Date().toISOString();
    clients[idx].paymentState = 'PAID_ONBOARDING';
    clients[idx].paidAt = now;
    clients[idx].checklist = { ...(clients[idx].checklist || {}), avansIncasat: true };
    clients[idx].payments = Array.isArray(clients[idx].payments) ? clients[idx].payments : [];
    const avansVal = Math.round((Number(clients[idx].oneTimeValue) || 0) * 0.5) || Number(clients[idx].oneTimeValue) || 0;
    if (avansVal > 0) {
      clients[idx].payments.unshift({
        id: 'pay_' + Date.now().toString(36),
        date: now.slice(0, 10),
        type: 'Avans 50%',
        amount: avansVal,
        invoiceNo: `AV-${now.slice(2, 4)}${String(Date.now()).slice(-4)}`,
        status: 'Încasat',
        note: 'Confirmare plată avans (deblocare Portal)'
      });
    }
    if (autopilot && (!Array.isArray(clients[idx].deliveryTasks) || !clients[idx].deliveryTasks.length)) {
      clients[idx].deliveryTasks = autopilot.buildDeliveryTasksForClient(clients[idx]);
    }
    clients[idx].activityLog = [{ at: now, text: '✅ Plată avans confirmată (Admin) → Portal deblocat, cronometru SLA & task-uri livrare 4 zile pornite automat.' }, ...(clients[idx].activityLog || [])].slice(0, 50);
    clients[idx].updatedAt = now;
    writeJsonSafe(CLIENTS_FILE, clients);

    const offers = readJsonSafe(OFFERS_FILE, []);
    const oIdx = offers.findIndex(o => o.slug === clients[idx].acceptedOfferSlug);
    if (oIdx >= 0) {
      offers[oIdx].salesState = 'PAID_ONBOARDING';
      writeJsonSafe(OFFERS_FILE, offers);
    }
    scheduleGitHubBackup(`Plată confirmată: ${clients[idx].numeFirma}`);
    const baseUrl = (process.env.PUBLIC_BASE_URL || process.env.RENDER_EXTERNAL_URL || `http://${req.headers.host || 'localhost:' + PORT}`).replace(/\/+$/, '');
    const kit = autopilot ? autopilot.generateClientAutomationKit({ client: clients[idx], baseUrl }) : null;
    return sendJson(res, 200, {
      success: true,
      client: clients[idx],
      welcomeWhatsappUrl: kit ? kit.welcomeWhatsappUrl : '',
      welcomeMessage: kit ? kit.welcomeMessage : ''
    });
  }

  // 1-Click Încasare MRR (+30 zile automat la scadența lunară)
  if (pathname.match(/^\/api\/clients\/[^/]+\/mark-mrr-paid$/) && req.method === 'POST') {
    if (currentRole !== 'admin') return sendJson(res, 403, { success: false, error: 'Doar Adminul poate marca încasarea MRR.' });
    const id = pathname.split('/')[3];
    const clients = readJsonSafe(CLIENTS_FILE, []);
    const idx = clients.findIndex(c => c.id === id);
    if (idx < 0) return sendJson(res, 404, { success: false, error: 'Client negăsit.' });
    const now = new Date();
    const curDue = clients[idx].renewals && clients[idx].renewals.nextBillingDate
      ? new Date(clients[idx].renewals.nextBillingDate)
      : now;
    const baseDate = Number.isFinite(curDue.getTime()) && curDue.getTime() > now.getTime() ? curDue : now;
    const nextDate = new Date(baseDate.getTime() + 30 * 86400000).toISOString().slice(0, 10);
    clients[idx].renewals = { ...(clients[idx].renewals || {}), nextBillingDate: nextDate };
    clients[idx].payments = Array.isArray(clients[idx].payments) ? clients[idx].payments : [];
    clients[idx].payments.unshift({
      id: 'pay_' + Date.now().toString(36),
      date: now.toISOString().slice(0, 10),
      type: 'Abonament MRR',
      amount: Number(clients[idx].mrrValue) || 0,
      invoiceNo: `MRR-${now.toISOString().slice(2, 7).replace('-', '')}`,
      status: 'Încasat',
      note: `Scadență nouă: ${nextDate}`
    });
    clients[idx].activityLog = [{ at: now.toISOString(), text: `💰 Abonament MRR (${clients[idx].mrrValue || 0} LEI) marcat încasat → următoarea scadență: ${nextDate}` }, ...(clients[idx].activityLog || [])].slice(0, 50);
    clients[idx].updatedAt = now.toISOString();
    writeJsonSafe(CLIENTS_FILE, clients);
    scheduleGitHubBackup(`MRR încasat: ${clients[idx].numeFirma}`);
    return sendJson(res, 200, { success: true, nextBillingDate: nextDate, client: clients[idx] });
  }

  // Generator 1-Click Kit Bot WhatsApp (n8n JSON personalizat + Meta Templates + Proformă + Bun-Venit)
  if (pathname.match(/^\/api\/clients\/[^/]+\/automation-kit$/) && req.method === 'GET') {
    if (!autopilot) return sendJson(res, 503, { success: false, error: 'Modulul autopilot lipsește.' });
    const id = pathname.split('/')[3];
    const clients = readJsonSafe(CLIENTS_FILE, []);
    const client = clients.find(c => c.id === id);
    if (!client) return sendJson(res, 404, { success: false, error: 'Client negăsit.' });
    const baseUrl = (process.env.PUBLIC_BASE_URL || process.env.RENDER_EXTERNAL_URL || `http://${req.headers.host || 'localhost:' + PORT}`).replace(/\/+$/, '');
    const kit = autopilot.generateClientAutomationKit({ client, baseUrl });
    if (parsedUrl.searchParams.get('download') === 'n8n') {
      const fname = `${slugify(client.numeFirma)}-n8n-whatsapp-bot.json`;
      res.writeHead(200, {
        ...security.getSecurityHeaders(req),
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${fname}"`
      });
      return res.end(JSON.stringify(kit.n8nWorkflow, null, 2));
    }
    return sendJson(res, 200, { success: true, kit });
  }

  // CENTRUL DE COMANDĂ ZILNIC — AUTOPILOT AZI (toate acțiunile critice + mesaje WhatsApp pre-scrise)
  if (pathname === '/api/autopilot/today' && req.method === 'GET') {
    if (!autopilot) return sendJson(res, 503, { success: false, error: 'Modulul autopilot lipsește.' });
    const leads = readJsonSafe(LEADS_FILE, []);
    const clients = readJsonSafe(CLIENTS_FILE, []);
    const offers = readJsonSafe(OFFERS_FILE, []);
    const baseUrl = (process.env.PUBLIC_BASE_URL || process.env.RENDER_EXTERNAL_URL || `http://${req.headers.host || 'localhost:' + PORT}`).replace(/\/+$/, '');
    const data = autopilot.buildDailyAutopilot({ leads, clients, offers, baseUrl });
    return sendJson(res, 200, { success: true, role: currentRole, ...data });
  }

  // Act adițional incremental legat de hash-ul părinte SHA-256 (strict Admin)
  if (pathname.match(/^\/api\/clients\/[^/]+\/addendum$/) && req.method === 'POST') {
    if (currentRole !== 'admin') return sendJson(res, 403, { success: false, error: 'Doar Adminul poate emite acte adiționale.' });
    try {
      const id = pathname.split('/')[3];
      const body = await readBody(req);
      const clients = readJsonSafe(CLIENTS_FILE, []);
      const idx = clients.findIndex(c => c.id === id);
      if (idx < 0) return sendJson(res, 404, { success: false, error: 'Client negăsit.' });
      const c = clients[idx];
      const title = String(body.title || 'Modificare scope / serviciu adițional').trim().slice(0, 140);
      const deltaOne = Number(body.oneTimeValue) || 0;
      const deltaMrr = Number(body.mrrValue) || 0;
      const snap = opsCore.saveImmutableContractSnapshot({
        client: c,
        contactName: c.persoanaContact || c.numeFirma,
        phone: c.telefon || '',
        cui: c.cui || '',
        services: [{ id: 'addendum', name: title, oneTime: deltaOne, mrr: deltaMrr }],
        oneTimeValue: deltaOne,
        mrrValue: deltaMrr,
        ip: clientIp,
        userAgent: req.headers['user-agent'] || '',
        type: 'ACT_ADITIONAL',
        parentHash: c.receiptHash || null
      });
      const now = new Date().toISOString();
      c.oneTimeValue = (Number(c.oneTimeValue) || 0) + deltaOne;
      c.mrrValue = (Number(c.mrrValue) || 0) + deltaMrr;
      c.activityLog = [{ at: now, text: `📜 Act adițional SHA ${snap.sha256.slice(0, 10)}: ${title} (+${deltaOne} LEI / +${deltaMrr} LEI/l)` }, ...(c.activityLog || [])].slice(0, 50);
      c.updatedAt = now;
      writeJsonSafe(CLIENTS_FILE, clients);
      return sendJson(res, 200, { success: true, snapshot: snap.record, client: c });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // ====== GUVERNANȚĂ, KPI EXECUTIVE, CHURN, SLA, DOVEZI, KNOWLEDGE & ASISTENT AI INTERN ======
  if (pathname === '/api/governance/overview' && req.method === 'GET') {
    const leads = readJsonSafe(LEADS_FILE, []);
    const clients = readJsonSafe(CLIENTS_FILE, []);
    const offers = readJsonSafe(OFFERS_FILE, []);
    const audits = readJsonSafe(AUDITS_FILE, []);
    const sweep = lifecycle ? lifecycle.runDailySweep({ leads, clients, offers }) : {};
    const proofCards = lifecycle ? lifecycle.buildProofCards(clients, audits) : [];
    const health = opsCore ? opsCore.getSystemHealth() : {};
    const isAdmin = currentRole === 'admin';
    return sendJson(res, 200, {
      success: true,
      role: currentRole,
      isAdmin,
      executiveKpis: sweep.executiveKpis || {},
      slaEscalations: sweep.slaEscalations || [],
      churn: isAdmin ? (sweep.churn || { count: 0, mrrAtRisk: 0, alerts: [] }) : { count: (sweep.churn && sweep.churn.count) || 0, mrrAtRisk: null, alerts: [] },
      ofertaVie: sweep.ofertaVieCandidates || [],
      fridge: sweep.fridge || { d30: 0, d60: 0, d90: 0, samples: [] },
      proofCards,
      highTicketChains: lifecycle ? lifecycle.HIGH_TICKET_CHAINS : [],
      health,
      unansweredQuestions: isAdmin && opsCore ? opsCore.readNdjson(opsCore.UNANSWERED_FILE, 25) : [],
      dlq: isAdmin && opsCore ? opsCore.readNdjson(opsCore.DLQ_FILE, 20) : [],
      contracts: isAdmin && opsCore ? opsCore.listContractSnapshots().slice(0, 20) : []
    });
  }

  if (pathname === '/api/governance/daily-sweep' && req.method === 'POST') {
    if (currentRole !== 'admin') return sendJson(res, 403, { success: false, error: 'Doar Adminul poate rula sweep-ul zilnic.' });
    const leads = readJsonSafe(LEADS_FILE, []);
    const clients = readJsonSafe(CLIENTS_FILE, []);
    const offers = readJsonSafe(OFFERS_FILE, []);
    const retryRes = opsCore
      ? await opsCore.processRetryQueue({ notify: async (p) => leadNotifier.notifyNewLead(p) })
      : { processed: 0, remaining: 0, dlqMoved: 0 };
    const sweep = lifecycle ? lifecycle.runDailySweep({ leads, clients, offers }) : {};
    // Auto-aplicăm statusul BLOCKED_BY_CLIENT pentru proiectele care au depășit pragul SLA Nivel 2
    let autoBlocked = 0;
    if (opsCore && opsCore.getFeatureFlags().ENABLE_SLA_SHIELD && Array.isArray(sweep.slaEscalations)) {
      for (const esc of sweep.slaEscalations) {
        if (esc.slaStatus === 'BLOCKED_BY_CLIENT') {
          const c = clients.find(x => x.id === esc.clientId);
          if (c && c.statusClient !== 'Așteptare client') {
            c.statusClient = 'Așteptare client';
            c.activityLog = [{ at: new Date().toISOString(), text: `🛡️ Scut SLA Nivel ${esc.level}: Status trecut automat în Așteptare client (SLA intern înghețat).` }, ...(c.activityLog || [])].slice(0, 50);
            autoBlocked++;
          }
        }
      }
      if (autoBlocked > 0) writeJsonSafe(CLIENTS_FILE, clients);
    }
    return sendJson(res, 200, { success: true, retryRes, autoBlocked, sweep });
  }

  // Baza de cunoștințe SOP (data/knowledge/*.md) — strict Admin
  if (pathname === '/api/knowledge' && req.method === 'GET') {
    if (currentRole !== 'admin') return sendJson(res, 403, { success: false, error: 'Doar Adminul poate administra baza de cunoștințe.' });
    return sendJson(res, 200, { success: true, files: teamAssistant ? teamAssistant.listAllKnowledgeFilesForAdmin() : [] });
  }

  if (pathname === '/api/knowledge' && req.method === 'POST') {
    if (currentRole !== 'admin') return sendJson(res, 403, { success: false, error: 'Doar Adminul poate salva reguli în baza de cunoștințe.' });
    try {
      const body = await readBody(req);
      const saved = teamAssistant.saveKnowledgeFileForAdmin(body);
      return sendJson(res, 200, { success: true, saved });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // STATUS, TEST & CONFIGURARE PROVIDER AI CONVERSAȚIONAL (Gemini / Groq / OpenAI / Ollama)
  if (pathname === '/api/team-ai/status' && req.method === 'GET') {
    const status = teamAssistant && teamAssistant.getAiProviderStatus
      ? teamAssistant.getAiProviderStatus()
      : { configured: false, activeProvider: 'local', activeModel: 'local', providers: {} };
    return sendJson(res, 200, { success: true, isAdmin: currentRole === 'admin', ...status });
  }

  if (pathname === '/api/team-ai/test' && req.method === 'POST') {
    if (currentRole !== 'admin') return sendJson(res, 403, { success: false, error: 'Doar Adminul poate testa conexiunea AI.' });
    const resTest = teamAssistant && teamAssistant.testAiConnection
      ? await teamAssistant.testAiConnection()
      : { ok: false, error: 'Modulul team-assistant lipsește.' };
    return sendJson(res, 200, { success: true, ...resTest });
  }

  if (pathname === '/api/team-ai/config' && req.method === 'POST') {
    if (currentRole !== 'admin') return sendJson(res, 403, { success: false, error: 'Doar Adminul poate configura cheia AI.' });
    try {
      const body = await readBody(req);
      const provider = String(body.provider || 'gemini').toLowerCase().trim();
      const apiKey = String(body.apiKey || '').trim().replace(/[\r\n]/g, '');
      const model = String(body.model || '').trim().replace(/[\r\n]/g, '');

      const envMap = {
        gemini: { keyVar: 'GEMINI_API_KEY', modelVar: 'GEMINI_MODEL' },
        groq: { keyVar: 'GROQ_API_KEY', modelVar: 'GROQ_MODEL' },
        openai: { keyVar: 'OPENAI_API_KEY', modelVar: 'OPENAI_MODEL' },
        ollama: { keyVar: 'OLLAMA_URL', modelVar: 'OLLAMA_MODEL' }
      };
      const cfg = envMap[provider];
      if (!cfg) return sendJson(res, 400, { success: false, error: 'Provider invalid (folosește gemini, groq, openai sau ollama).' });
      if (!apiKey) return sendJson(res, 400, { success: false, error: provider === 'ollama' ? 'Introduceți URL-ul Ollama (ex: http://127.0.0.1:11434).' : 'Introduceți cheia API.' });

      // Activăm instant în memorie (fără restart server)
      process.env[cfg.keyVar] = apiKey;
      if (model) process.env[cfg.modelVar] = model;

      // Salvăm și în .env local (protejat de .gitignore) ca să persiste după restart local
      try {
        const envPath = path.join(__dirname, '.env');
        let envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '# Configurație locală Atelier Web (ignorată de Git prin .gitignore)\n';
        const upsertVar = (text, varName, val) => {
          const rx = new RegExp(`^${varName}=.*$`, 'm');
          const line = `${varName}=${val}`;
          return rx.test(text) ? text.replace(rx, line) : (text.endsWith('\n') ? text : text + '\n') + line + '\n';
        };
        envContent = upsertVar(envContent, cfg.keyVar, apiKey);
        if (model) envContent = upsertVar(envContent, cfg.modelVar, model);
        fs.writeFileSync(envPath, envContent, 'utf8');
      } catch {}

      const status = teamAssistant && teamAssistant.getAiProviderStatus ? teamAssistant.getAiProviderStatus() : { configured: true, activeProvider: provider };
      return sendJson(res, 200, { success: true, ...status, envVarName: cfg.keyVar });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // ASISTENT INTERN AI READ-ONLY PENTRU ECHIPĂ (Admin + Angajat, izolat de Portal Client)
  if (pathname === '/api/team-ai/ask' && req.method === 'POST') {
    const flags = opsCore ? opsCore.getFeatureFlags() : {};
    if (!flags.ENABLE_TEAM_AI_CHAT) {
      return sendJson(res, 403, { success: false, error: 'Asistentul Intern AI este dezactivat (ENABLE_TEAM_AI_CHAT=false).' });
    }
    try {
      const body = await readBody(req);
      const leads = readJsonSafe(LEADS_FILE, []);
      const clients = readJsonSafe(CLIENTS_FILE, []);
      const offers = readJsonSafe(OFFERS_FILE, []);
      const projects = readJsonSafe(PROJECTS_FILE, []);
      const reply = await teamAssistant.askTeamAssistant({
        question: body.question || '',
        history: Array.isArray(body.history) ? body.history : [],
        role: currentRole,
        leads,
        clients,
        offers,
        projects
      });
      return sendJson(res, 200, { success: true, role: currentRole, ...reply });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // ====== STUDIO RECLAME VIDEO MINIMALISTE (AI Creative Director + Stock B-Roll + 3-Tier Render) ======
  if (pathname === '/api/video/status' && req.method === 'GET') {
    if (!videoStudio) return sendJson(res, 503, { success: false, error: 'Modulul video-studio lipsește.' });
    return sendJson(res, 200, {
      success: true,
      ...videoStudio.getVideoStudioStatus(),
      jobs: videoStudio.listJobs()
    });
  }

  if (pathname === '/api/video/variants' && req.method === 'POST') {
    if (!videoStudio) return sendJson(res, 503, { success: false, error: 'Modulul video-studio lipsește.' });
    const status = videoStudio.getVideoStudioStatus();
    if (!status.enabled) return sendJson(res, 403, { success: false, error: 'Studio Reclame Video este dezactivat (ENABLE_VIDEO_STUDIO=false).' });
    try {
      const body = await readBody(req);
      const result = await videoStudio.generateMinimalistVariants(body);
      return sendJson(res, 200, { success: true, ...result });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  if (pathname === '/api/video/broll' && req.method === 'POST') {
    if (!videoStudio) return sendJson(res, 503, { success: false, error: 'Modulul video-studio lipsește.' });
    try {
      const body = await readBody(req);
      const result = await videoStudio.searchStockBroll(body.query || '', body.format || '9:16', body.perPage || 6);
      return sendJson(res, 200, { success: true, ...result });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  if (pathname === '/api/video/render' && req.method === 'POST') {
    if (!videoStudio) return sendJson(res, 503, { success: false, error: 'Modulul video-studio lipsește.' });
    const status = videoStudio.getVideoStudioStatus();
    if (!status.enabled) return sendJson(res, 403, { success: false, error: 'Studio Reclame Video este dezactivat.' });
    try {
      const body = await readBody(req);
      const job = videoStudio.startRenderJob(body);
      return sendJson(res, 200, { success: true, job });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  if (pathname === '/api/video/jobs' && req.method === 'GET') {
    if (!videoStudio) return sendJson(res, 503, { success: false, error: 'Modulul video-studio lipsește.' });
    return sendJson(res, 200, { success: true, jobs: videoStudio.listJobs() });
  }

  if (pathname.match(/^\/api\/video\/jobs\/[^/]+$/) && req.method === 'GET') {
    if (!videoStudio) return sendJson(res, 503, { success: false, error: 'Modulul video-studio lipsește.' });
    const id = pathname.split('/')[4];
    const job = videoStudio.getJob(id);
    if (!job) return sendJson(res, 404, { success: false, error: 'Job video negăsit.' });
    return sendJson(res, 200, { success: true, job });
  }

  // ====== AUDIT ANTI-RECLAME FALSE / MINCINOASE (LEGEA 363/2007 ANPC & LEGEA 158/2008) ======
  if (pathname === '/api/audit/ad-copy' && req.method === 'POST') {
    if (!adCompliance) return sendJson(res, 503, { success: false, error: 'Modulul ad-compliance lipsește.' });
    try {
      const body = await readBody(req);
      const report = adCompliance.auditAdCopy({
        text: body.text || '',
        scenes: Array.isArray(body.scenes) ? body.scenes : null,
        isWebsite: Boolean(body.isWebsite)
      });
      return sendJson(res, 200, { success: true, report });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // RADAR IMPOZIT CLĂDIRI 5% -> 1% (ART. 460 ALIN. 8 COD FISCAL) — CAUTĂ FIRME CU HALE/DEPOZITE/CLĂDIRI PROPRII
  if (pathname === '/api/unused/search-building-tax' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const county = String(body.county || 'Vrancea').trim();
      const city = String(body.city || '').trim();
      const buildingType = String(body.buildingType || 'depozite_hale').trim();
      const estVal = Math.max(100000, Number(body.estimatedValueLei) || 1000000);
      const normalRate = Math.max(0.2, Math.min(2.5, Number(body.normalRate) || 1.3));
      const data = await prospector.searchNationalBusinesses({
        county,
        city,
        niche: buildingType,
        keyword: String(body.keyword || '').trim(),
        onlyWithoutWebsite: false,
        onlyWithPhone: Boolean(body.onlyWithPhone),
        limit: Math.min(25, Math.max(5, Number(body.limit) || 15))
      });
      const savingPerYear = Math.round(estVal * ((5 - normalRate) / 100));
      const enriched = (data.results || []).map(r => {
        const digits = String(r.telefon || '').replace(/\D/g, '');
        const waNum = digits.startsWith('0') ? '4' + digits : digits;
        const msg = `Bună ziua! O întrebare scurtă pentru ${r.numeFirma}: la clădirea/hala pe care o dețineți în ${r.localitate || county}, aveți actualizat raportul de evaluare ANEVAR din ultimii 5 ani? Vă întreb pentru că multe firme ajung automat la cota penalizată de 5% conform Art. 460 alin. (8) Cod Fiscal în loc de ~${normalRate}% — ceea ce înseamnă zeci de mii de lei plătiți în plus anual la primărie. Dacă vreți, vă pot trimite pe scurt cum verificați în 2 minute pe decizia de impunere.`;
        return {
          ...r,
          estPenalty5Pct: Math.round(estVal * 0.05),
          estNormalTax: Math.round(estVal * (normalRate / 100)),
          estAnnualSaving: savingPerYear,
          whatsappText: msg,
          whatsappUrl: waNum.length >= 10 ? `https://wa.me/${waNum}?text=${encodeURIComponent(msg)}` : '',
          listafirmeUrl: `https://www.listafirme.ro/pagini/cautare.htm?q=${encodeURIComponent(r.numeFirma)}`
        };
      });
      return sendJson(res, 200, {
        success: true,
        queryLabel: data.queryLabel,
        totalFound: enriched.length,
        results: enriched
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // ====== MOTOARE FISCALE & RECUPERĂRI LEGALE B2B (UNUSED / LAB) ======
  // 1. SCANNER BATCH FURNIZORI INACTIVI ANAF v9 (Art. 11 Cod Fiscal — până la 100 CUI-uri într-un singur POST!)
  if (pathname === '/api/unused/anaf-batch-suppliers' && req.method === 'POST') {
    if (!fiscalArbitrage) return sendJson(res, 503, { success: false, error: 'Modulul fiscal-arbitrage lipsește.' });
    try {
      const body = await readBody(req);
      const entries = fiscalArbitrage.parseSupplierInput(body.suppliers || body.rawText || '').slice(0, 100);
      if (!entries.length) {
        return sendJson(res, 400, { success: false, error: 'Introduceți cel puțin un CUI (ex: RO12345678, 45000).' });
      }
      const uniqueCuis = [...new Set(entries.map(e => e.cui))];
      let batchResult;
      if (typeof anaf.lookupBatch === 'function') {
        batchResult = await anaf.lookupBatch(uniqueCuis);
      } else {
        const found = [];
        const notFound = [];
        for (const c of uniqueCuis) {
          try {
            const one = await anaf.lookup(c);
            if (one) found.push(one);
            else notFound.push(c);
          } catch {
            notFound.push(c);
          }
        }
        batchResult = { checkedAt: new Date().toISOString(), totalRequested: uniqueCuis.length, found, notFound, invalid: [] };
      }
      if (opsCore && Array.isArray(batchResult.found)) {
        for (const item of batchResult.found) {
          if (item && item.cui) opsCore.setCachedAnaf(item.cui, item);
        }
      }
      const evaluation = fiscalArbitrage.evaluateSupplierBatch(entries, batchResult);
      return sendJson(res, 200, { success: true, ...evaluation });
    } catch (err) {
      return sendJson(res, 502, { success: false, error: `Eroare interogare ANAF v9: ${err.message}` });
    }
  }

  // 2. MOTOR RECUPERARE FACTURI B2B RESTANTE — LEGEA 72/2013 (40 EUR/factură + BNR+8%)
  if (pathname === '/api/unused/legea72' && req.method === 'POST') {
    if (!fiscalArbitrage) return sendJson(res, 503, { success: false, error: 'Modulul fiscal-arbitrage lipsește.' });
    try {
      const body = await readBody(req);
      const result = fiscalArbitrage.calculateLegea72B2B(body);
      return sendJson(res, 200, { success: true, ...result });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // 3. TRACKER & CERERE CONCEDII MEDICALE FNUASS (OUG 158/2005 — PRAG 90 ZILE)
  if (pathname === '/api/unused/fnuass' && req.method === 'POST') {
    if (!fiscalArbitrage) return sendJson(res, 503, { success: false, error: 'Modulul fiscal-arbitrage lipsește.' });
    try {
      const body = await readBody(req);
      const result = fiscalArbitrage.analyzeFnuassMedicalLeaves(body);
      return sendJson(res, 200, { success: true, ...result });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // 4. OPTIMIZATOR FOND HANDICAP (LEGEA 448/2006 ART. 78) + ACCIZĂ MOTORINĂ TRANSPORTATORI
  if (pathname === '/api/unused/art78-fuel' && req.method === 'POST') {
    if (!fiscalArbitrage) return sendJson(res, 503, { success: false, error: 'Modulul fiscal-arbitrage lipsește.' });
    try {
      const body = await readBody(req);
      const art78 = fiscalArbitrage.calculateDisabilityTaxArt78(body.art78 || body);
      const fuel = fiscalArbitrage.calculateFuelExciseRecovery(body.fuel || body);
      return sendJson(res, 200, { success: true, art78, fuel });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // 5. DIAGNOSTIC UNIFICAT „BANI PIERDUȚI” (TOATE CELE 7 PÂRGHII LEGALE ROMÂNEȘTI)
  if (pathname === '/api/unused/unified-diagnostic' && req.method === 'POST') {
    if (!fiscalArbitrage) return sendJson(res, 503, { success: false, error: 'Modulul fiscal-arbitrage lipsește.' });
    try {
      const body = await readBody(req);
      const report = fiscalArbitrage.buildUnifiedSavingsDiagnostic(body);
      return sendJson(res, 200, { success: true, report });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // ====== BOOST LEAD-URI & AUTOMATIZARE ASIGURĂRI (STUDIO) ======
  if (pathname === '/api/insurance/leads' && req.method === 'GET') {
    if (!insuranceBoost) return sendJson(res, 503, { success: false, error: 'Modulul insurance-boost lipsește.' });
    const list = readJsonSafe(INSURANCE_LEADS_FILE, []);
    const summary = insuranceBoost.summarizeInsuranceLeads(list);
    const baseUrl = (process.env.PUBLIC_BASE_URL || process.env.RENDER_EXTERNAL_URL || `http://${req.headers.host || 'localhost:' + PORT}`).replace(/\/+$/, '');
    const campaigns = insuranceBoost.buildInsuranceBoostCampaigns({
      city: parsedUrl.searchParams.get('city') || 'Focșani',
      county: parsedUrl.searchParams.get('county') || 'Vrancea',
      landingUrl: `${baseUrl}/asigurari`
    });
    return sendJson(res, 200, {
      success: true,
      ...summary,
      publicUrl: `${baseUrl}/asigurari`,
      campaigns
    });
  }

  if (pathname === '/api/insurance/leads' && req.method === 'POST') {
    if (!insuranceBoost) return sendJson(res, 503, { success: false, error: 'Modulul insurance-boost lipsește.' });
    try {
      const body = await readBody(req);
      const nume = String(body.nume || '').trim().slice(0, 100);
      const telefon = String(body.telefon || '').trim().slice(0, 30);
      if (!nume || !telefon) return sendJson(res, 400, { success: false, error: 'Numele și telefonul sunt obligatorii.' });
      const expiryDate = String(body.expiryDate || '').trim();
      const now = new Date().toISOString();
      const entry = {
        id: 'ins_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        policyType: String(body.policyType || 'RCA Auto').trim(),
        nume,
        telefon,
        expiryDate,
        reminderDate: insuranceBoost.computeReminderDate(expiryDate, 14),
        plateOrAsset: String(body.plateOrAsset || '').trim(),
        county: String(body.county || 'Vrancea').trim(),
        notes: String(body.notes || '').trim(),
        source: 'Manual Studio',
        status: 'Activ Radar',
        createdAt: now,
        updatedAt: now
      };
      const list = readJsonSafe(INSURANCE_LEADS_FILE, []);
      list.unshift(entry);
      writeJsonSafe(INSURANCE_LEADS_FILE, list);
      scheduleGitHubBackup(`Poliță asigurare adăugată: ${nume}`);
      return sendJson(res, 200, { success: true, entry: insuranceBoost.enrichInsuranceLead(entry) });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  if (pathname.match(/^\/api\/insurance\/leads\/[^/]+\/renew$/) && req.method === 'POST') {
    if (!insuranceBoost) return sendJson(res, 503, { success: false, error: 'Modulul insurance-boost lipsește.' });
    const id = pathname.split('/')[4];
    const list = readJsonSafe(INSURANCE_LEADS_FILE, []);
    const idx = list.findIndex(x => x.id === id);
    if (idx < 0) return sendJson(res, 404, { success: false, error: 'Înregistrare negăsită.' });
    const newExpiry = insuranceBoost.addMonthsIso(list[idx].expiryDate, 12);
    list[idx].expiryDate = newExpiry;
    list[idx].reminderDate = insuranceBoost.computeReminderDate(newExpiry, 14);
    list[idx].status = 'Reînnoit (+12 luni)';
    list[idx].updatedAt = new Date().toISOString();
    writeJsonSafe(INSURANCE_LEADS_FILE, list);
    scheduleGitHubBackup(`Reînnoire poliță +12 luni: ${list[idx].nume}`);
    return sendJson(res, 200, { success: true, entry: insuranceBoost.enrichInsuranceLead(list[idx]) });
  }

  if (pathname.match(/^\/api\/insurance\/leads\/[^/]+$/) && req.method === 'DELETE') {
    const id = pathname.split('/')[4];
    const list = readJsonSafe(INSURANCE_LEADS_FILE, []);
    const next = list.filter(x => x.id !== id);
    writeJsonSafe(INSURANCE_LEADS_FILE, next);
    scheduleGitHubBackup(`Ștergere lead asigurări: ${id}`);
    return sendJson(res, 200, { success: true });
  }

  if (pathname === '/api/insurance/n8n-workflow' && req.method === 'GET') {
    if (!insuranceBoost) return sendJson(res, 503, { success: false, error: 'Modulul insurance-boost lipsește.' });
    const baseUrl = (process.env.PUBLIC_BASE_URL || process.env.RENDER_EXTERNAL_URL || `http://${req.headers.host || 'localhost:' + PORT}`).replace(/\/+$/, '');
    const wf = insuranceBoost.buildInsuranceN8nWorkflow({ baseUrl, cronSecret: CRON_SECRET || 'SETEAZA_CRON_SECRET_IN_RENDER' });
    res.writeHead(200, {
      ...security.getSecurityHeaders(req),
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="atelier-web-asigurari-n8n.json"'
    });
    return res.end(JSON.stringify(wf, null, 2));
  }

  if (pathname === '/api/insurance/search-fleets' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const county = String(body.county || 'Vrancea').trim();
      const city = String(body.city || '').trim();
      const fleetNiche = String(body.fleetNiche || 'depozite_hale').trim();
      const data = await prospector.searchNationalBusinesses({
        county,
        city,
        niche: fleetNiche,
        keyword: String(body.keyword || '').trim(),
        onlyWithoutWebsite: false,
        onlyWithPhone: Boolean(body.onlyWithPhone),
        limit: Math.min(20, Math.max(5, Number(body.limit) || 15))
      });
      const enriched = (data.results || []).map(r => {
        const waNum = insuranceBoost ? insuranceBoost.normalizeWaPhone(r.telefon) : '';
        const msg = `Bună ziua! O întrebare scurtă pentru ${r.numeFirma}: la flota auto a firmei (autoutilitare / mașini de serviciu), aveți un sistem centralizat de alerte înainte de expirarea RCA / CASCO / ITP sau le țineți separat? Putem să vă pregătim gratuit calendarul de scadențe și oferte comparative înainte de fiecare reînnoire.`;
        return {
          ...r,
          whatsappText: msg,
          whatsappUrl: waNum.length >= 10 ? `https://wa.me/${waNum}?text=${encodeURIComponent(msg)}` : ''
        };
      });
      return sendJson(res, 200, { success: true, queryLabel: data.queryLabel, totalFound: enriched.length, results: enriched });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // ====== CĂUTARE UNIVERSALĂ FIRMĂ PE NET -> INFO OFICIALE ANAF v9 + WEB ======
  if (pathname === '/api/company/search-official' && req.method === 'POST') {
    if (!companyLookup) return sendJson(res, 503, { success: false, error: 'Modulul company-lookup lipsește.' });
    try {
      const body = await readBody(req);
      const data = await companyLookup.searchOfficialCompany({
        query: body.query || '',
        city: body.city || ''
      });
      return sendJson(res, 200, { success: true, ...data });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // Export CSV Clienți Activi & MRR (pentru contabilitate / facturare lunară — strict Admin)
  if (pathname === '/api/clients/export.csv' && req.method === 'GET') {
    if (currentRole !== 'admin') return sendJson(res, 403, { success: false, error: 'Doar Adminul poate exporta situația financiară a clienților.' });
    const clients = readJsonSafe(CLIENTS_FILE, []);
    const qCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = ['Firma', 'CUI', 'Status', 'StarePlata', 'Pachet', 'OneTime_LEI', 'MRR_LEI', 'Scadenta_MRR', 'Exp_Domeniu', 'Exp_SSL', 'Website', 'Telefon', 'Email', 'PersoanaContact'];
    const rows = clients.map(c => {
      const r = c.renewals || {};
      return [
        c.numeFirma, c.cui, c.statusClient, c.paymentState || 'PAID_ONBOARDING', c.pachet,
        Number(c.oneTimeValue) || 0, Number(c.mrrValue) || 0,
        r.nextBillingDate || '', r.domainExpiry || '', r.sslExpiry || '',
        c.websiteUrl || '', c.telefon || '', c.email || '', c.persoanaContact || ''
      ].map(qCsv).join(',');
    });
    const csv = '\uFEFF' + [header.join(','), ...rows].join('\r\n');
    res.writeHead(200, {
      ...security.getSecurityHeaders(req),
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="atelier-web-clienti-${new Date().toISOString().slice(0, 10)}.csv"`
    });
    return res.end(csv);
  }

  // Registru Încasări / Facturi pe Client (strict Admin)
  if (pathname.match(/^\/api\/clients\/[^/]+\/payments$/) && req.method === 'POST') {
    if (currentRole !== 'admin') return sendJson(res, 403, { success: false, error: 'Doar Adminul poate înregistra încasări/facturi.' });
    try {
      const id = pathname.split('/')[3];
      const body = await readBody(req);
      const clients = readJsonSafe(CLIENTS_FILE, []);
      const idx = clients.findIndex(c => c.id === id);
      if (idx < 0) return sendJson(res, 404, { success: false, error: 'Client negăsit.' });
      const now = new Date().toISOString();
      const entry = {
        id: 'pay_' + Date.now().toString(36),
        date: String(body.date || now.slice(0, 10)).slice(0, 16),
        type: String(body.type || 'Factură').slice(0, 40),
        amount: Number(body.amount) || 0,
        invoiceNo: String(body.invoiceNo || '').trim().slice(0, 40),
        status: String(body.status || 'Încasat').slice(0, 24),
        note: String(body.note || '').trim().slice(0, 140)
      };
      clients[idx].payments = [entry, ...(clients[idx].payments || [])].slice(0, 100);
      clients[idx].activityLog = [{ at: now, text: `🧾 ${entry.status}: ${entry.type} ${entry.invoiceNo ? '#' + entry.invoiceNo : ''} — ${entry.amount.toLocaleString('ro-RO')} LEI` }, ...(clients[idx].activityLog || [])].slice(0, 50);
      clients[idx].updatedAt = now;
      writeJsonSafe(CLIENTS_FILE, clients);
      scheduleGitHubBackup(`Plată înregistrată: ${clients[idx].numeFirma}`);
      return sendJson(res, 200, { success: true, payment: entry, client: clients[idx] });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // Tichete Suport & Cereri Modificări (Admin + Angajat)
  if (pathname.match(/^\/api\/clients\/[^/]+\/tickets$/) && req.method === 'POST') {
    try {
      const id = pathname.split('/')[3];
      const body = await readBody(req);
      const title = String(body.title || '').trim().slice(0, 160);
      if (!title) return sendJson(res, 400, { success: false, error: 'Descrierea tichetului este obligatorie.' });
      const clients = readJsonSafe(CLIENTS_FILE, []);
      const idx = clients.findIndex(c => c.id === id);
      if (idx < 0) return sendJson(res, 404, { success: false, error: 'Client negăsit.' });
      const now = new Date().toISOString();
      const ticket = {
        id: 'tkt_' + Date.now().toString(36),
        title,
        priority: body.priority === 'Urgent' ? 'Urgent' : 'Normal',
        source: String(body.source || 'Echipă').slice(0, 30),
        status: 'Nou',
        due: String(body.due || '').slice(0, 16),
        createdAt: now
      };
      clients[idx].tickets = [ticket, ...(clients[idx].tickets || [])].slice(0, 60);
      clients[idx].activityLog = [{ at: now, text: `🎫 Tichet nou (${ticket.priority}): ${ticket.title}` }, ...(clients[idx].activityLog || [])].slice(0, 50);
      clients[idx].updatedAt = now;
      writeJsonSafe(CLIENTS_FILE, clients);
      return sendJson(res, 200, { success: true, ticket, client: clients[idx] });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  if (pathname.match(/^\/api\/clients\/[^/]+\/tickets\/[^/]+$/) && req.method === 'PATCH') {
    try {
      const parts = pathname.split('/');
      const id = parts[3];
      const tid = parts[5];
      const body = await readBody(req);
      const clients = readJsonSafe(CLIENTS_FILE, []);
      const idx = clients.findIndex(c => c.id === id);
      if (idx < 0) return sendJson(res, 404, { success: false, error: 'Client negăsit.' });
      const tickets = Array.isArray(clients[idx].tickets) ? clients[idx].tickets : [];
      const t = tickets.find(x => x.id === tid);
      if (!t) return sendJson(res, 404, { success: false, error: 'Tichet negăsit.' });
      if (body.status) t.status = String(body.status).slice(0, 24);
      if (body.priority) t.priority = body.priority === 'Urgent' ? 'Urgent' : 'Normal';
      const now = new Date().toISOString();
      t.updatedAt = now;
      clients[idx].activityLog = [{ at: now, text: `🎫 Tichet „${t.title.slice(0, 50)}” → ${t.status}` }, ...(clients[idx].activityLog || [])].slice(0, 50);
      clients[idx].updatedAt = now;
      writeJsonSafe(CLIENTS_FILE, clients);
      return sendJson(res, 200, { success: true, ticket: t, client: clients[idx] });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  if (pathname === '/api/clients' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      if (!body.numeFirma || !String(body.numeFirma).trim()) {
        return sendJson(res, 400, { success: false, error: 'Numele firmei client este obligatoriu.' });
      }
      const clients = readJsonSafe(CLIENTS_FILE, []);
      const now = new Date().toISOString();
      const plusDays = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
      const client = {
        id: 'cli_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        portalToken: crypto.randomBytes(8).toString('hex'),
        numeFirma: String(body.numeFirma).trim(),
        cui: String(body.cui || '').trim(),
        domeniu: String(body.domeniu || '').trim(),
        judet: String(body.judet || 'Vrancea').trim(),
        localitate: String(body.localitate || '').trim(),
        adresa: String(body.adresa || '').trim(),
        telefon: String(body.telefon || '').trim(),
        email: String(body.email || '').trim(),
        persoanaContact: String(body.persoanaContact || '').trim(),
        websiteUrl: String(body.websiteUrl || '').trim(),
        demoUrl: String(body.demoUrl || '').trim(),
        offerUrl: String(body.offerUrl || '').trim(),
        brandAccent: String(body.brandAccent || '#181818').trim(),
        statusClient: String(body.statusClient || 'Activ').trim(),
        pachet: String(body.pachet || 'Pachet Start Local').trim(),
        oneTimeValue: Number(body.oneTimeValue) || 0,
        mrrValue: Number(body.mrrValue) || 0,
        services: Array.isArray(body.services) ? body.services : [],
        renewals: body.renewals || {
          domainExpiry: plusDays(365),
          sslExpiry: plusDays(90),
          hostingExpiry: plusDays(365),
          nextBillingDate: plusDays(30)
        },
        checklist: body.checklist || {
          contractSemnat: false,
          avansIncasat: false,
          materialePrimite: false,
          sitePublicat: false,
          gdprAnpcVerificat: false,
          cyber10Activat: false,
          seoLocalSetat: false,
          automatizariTestate: false
        },
        notes: String(body.notes || '').trim(),
        deliveryTasks: Array.isArray(body.deliveryTasks) ? body.deliveryTasks : (autopilot ? autopilot.buildDeliveryTasksForClient(body) : []),
        tickets: Array.isArray(body.tickets) ? body.tickets : [],
        payments: Array.isArray(body.payments) ? body.payments : [],
        paymentState: String(body.paymentState || 'PAID_ONBOARDING').trim(),
        activityLog: [{ at: now, text: 'Client adăugat direct în modulul Gestionare' }],
        createdAt: now,
        updatedAt: now
      };
      clients.unshift(client);
      writeJsonSafe(CLIENTS_FILE, clients);
      scheduleGitHubBackup(`Client nou: ${client.numeFirma}`);
      return sendJson(res, 200, { success: true, client });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  if (pathname.startsWith('/api/clients/') && req.method === 'PATCH') {
    try {
      const id = pathname.replace('/api/clients/', '');
      const body = await readBody(req);
      const clients = readJsonSafe(CLIENTS_FILE, []);
      const idx = clients.findIndex(c => c.id === id);
      if (idx < 0) return sendJson(res, 404, { success: false, error: 'Client negăsit.' });

      const c = clients[idx];
      const strFields = [
        'numeFirma', 'cui', 'domeniu', 'judet', 'localitate', 'adresa',
        'telefon', 'email', 'persoanaContact', 'websiteUrl', 'demoUrl',
        'offerUrl', 'brandAccent', 'statusClient', 'pachet', 'notes'
      ];
      for (const k of strFields) {
        if (body[k] !== undefined) c[k] = String(body[k]);
      }
      // Protecție RBAC: doar Adminul poate modifica valorile financiare (previne suprascrierea cu 0 de către rolul angajat)
      if (currentRole === 'admin') {
        if (body.oneTimeValue !== undefined && body.oneTimeValue !== null) c.oneTimeValue = Number(body.oneTimeValue) || 0;
        if (body.mrrValue !== undefined && body.mrrValue !== null) c.mrrValue = Number(body.mrrValue) || 0;
        if (body.paymentState !== undefined) c.paymentState = String(body.paymentState);
      }
      if (Array.isArray(body.services)) c.services = body.services;
      if (Array.isArray(body.deliveryTasks)) c.deliveryTasks = body.deliveryTasks;
      if (Array.isArray(body.tickets)) c.tickets = body.tickets;
      if (body.portalUnreadChange !== undefined) c.portalUnreadChange = Boolean(body.portalUnreadChange);
      if (body.renewals && typeof body.renewals === 'object') c.renewals = { ...(c.renewals || {}), ...body.renewals };
      if (body.checklist && typeof body.checklist === 'object') c.checklist = { ...(c.checklist || {}), ...body.checklist };
      if (body.logEntry && String(body.logEntry).trim()) {
        c.activityLog = [{ at: new Date().toISOString(), text: String(body.logEntry).trim() }, ...(c.activityLog || [])].slice(0, 50);
      }
      c.updatedAt = new Date().toISOString();
      writeJsonSafe(CLIENTS_FILE, clients);
      scheduleGitHubBackup(`Actualizare client: ${c.numeFirma}`);
      return sendJson(res, 200, { success: true, client: c });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  if (pathname.startsWith('/api/clients/') && req.method === 'DELETE') {
    if (currentRole !== 'admin') return sendJson(res, 403, { success: false, error: 'Doar Adminul poate șterge un client.' });
    const id = pathname.replace('/api/clients/', '');
    const clients = readJsonSafe(CLIENTS_FILE, []);
    writeJsonSafe(CLIENTS_FILE, clients.filter(c => c.id !== id));
    scheduleGitHubBackup(`Ștergere client ${id}`);
    return sendJson(res, 200, { success: true });
  }

  if (pathname === '/api/github/status' && req.method === 'GET') {
    return sendJson(res, 200, githubSync.getStatus());
  }

  if (pathname === '/api/notify/status' && req.method === 'GET') {
    return sendJson(res, 200, leadNotifier.getNotifierStatus());
  }

  // ====== MODULE SUITE IMM: ANAF, OBLIGAȚII RO, CATALOG, ACTE TIP, PROSPECTARE BATCH ======
  if (pathname === '/api/anaf-lookup' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const cuiRaw = String(body.cui || '').trim();
      if (!cuiRaw) return sendJson(res, 400, { success: false, error: 'Introduceți un CUI.' });
      const cached = opsCore ? opsCore.getCachedAnaf(cuiRaw) : null;
      if (cached) return sendJson(res, 200, { success: true, company: cached, cached: true });
      const data = await anaf.lookup(cuiRaw);
      if (!data) return sendJson(res, 404, { success: false, error: 'Firma nu a fost găsită în registrul ANAF.' });
      if (opsCore) opsCore.setCachedAnaf(cuiRaw, data);
      return sendJson(res, 200, { success: true, company: data, cached: false });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  if (pathname === '/api/obligations' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const result = obligations.obligationsFor(
        { website: body.website || '', profile: body.profile || {} },
        body.checklist || {}
      );
      return sendJson(res, 200, { success: true, ...result });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  if (pathname === '/api/catalog' && req.method === 'GET') {
    return sendJson(res, 200, {
      success: true,
      apps: catalog.APPS,
      automationExamples: catalog.AUTOMATION_EXAMPLES || [],
      commonGolive: catalog.COMMON_GOLIVE
    });
  }

  if (pathname === '/api/sabloane' && req.method === 'GET') {
    return sendJson(res, 200, {
      success: true,
      version: sabloane.VERSION,
      sabloane: sabloane.SABLOANE,
      automationPacks: sabloane.AUTOMATION_DOC_PACKS || []
    });
  }

  if (pathname === '/api/render-doc' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const tpl = sabloane.byKey(String(body.key || ''));
      if (!tpl) return sendJson(res, 404, { success: false, error: 'Șablon negăsit.' });

      const firma = body.firma || {};
      const values = body.values || {};
      const today = new Date().toLocaleDateString('ro-RO');
      const docNr = String(body.nr || `AW-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`);
      const localitate = String(body.localitate || firma.localitate || 'Focșani');

      const missing = [];
      const rendered = tpl.body.replace(/\{\{([^}]+)\}\}/g, (_, rawKey) => {
        const k = String(rawKey).trim();
        if (k === 'azi') return today;
        if (k === 'nr') return docNr;
        if (k === 'localitate') return localitate;
        if (k.startsWith('firma.')) {
          const fk = k.slice(6);
          const v = String(firma[fk] || '').trim();
          if (v) return v;
          if (!missing.includes(k)) missing.push(k);
          return '..............................';
        }
        const v = String(values[k] || '').trim();
        if (v) return v;
        if (!missing.includes(k)) missing.push(k);
        return '..............................';
      });

      const sha256 = crypto.createHash('sha256').update(rendered, 'utf8').digest('hex');
      return sendJson(res, 200, {
        success: true,
        key: tpl.key,
        name: tpl.name,
        category: tpl.category,
        nr: docNr,
        date: today,
        sha256,
        missing,
        text: rendered
      });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  if (pathname === '/api/batch-audit' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const rawUrls = Array.isArray(body.urls) ? body.urls : String(body.urls || '').split(/\r?\n/);
      const urls = rawUrls.map(u => String(u || '').trim()).filter(Boolean).slice(0, 10);
      if (!urls.length) return sendJson(res, 400, { success: false, error: 'Introduceți cel puțin un URL (max. 10).' });

      const results = [];
      for (const u of urls) {
        try {
          const report = await complianceAuditor.auditLiveUrl(u);
          results.push({
            url: report.target || u,
            ok: true,
            score: report.score,
            verdict: report.verdict,
            failCount: report.summary ? report.summary.fail : 0,
            warnCount: report.summary ? report.summary.warn : 0,
            topIssues: (report.checks || []).filter(c => c.status === 'fail').slice(0, 3).map(c => c.title)
          });
        } catch (err) {
          results.push({ url: u, ok: false, score: -1, error: err.message });
        }
      }
      results.sort((a, b) => (a.ok === b.ok ? a.score - b.score : (a.ok ? -1 : 1)));
      return sendJson(res, 200, { success: true, results });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  if ((pathname === '/actualizeaza' || pathname === '/api/github/sync') && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const repoPath = body.path || process.env.GITHUB_FILE_PATH || 'data/atelierul_state.json';
      const payload = (body && Object.keys(body).length && body.data) ? body.data : buildStateSnapshot();
      const msg = body.message || 'Update automat din Render (Atelierul Web)';
      const result = await githubSync.updateGithubFile(repoPath, payload, msg);
      if (result.success) {
        return sendJson(res, 200, { success: true, message: 'FiÈ™ierul de pe GitHub a fost actualizat!', ...result });
      }
      return sendJson(res, githubSync.isConfigured() ? 500 : 400, { success: false, error: result.error });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // ====== 4. FIÈ˜IERE STATICE (/public + fallback sigur) ======
  const relPublic = pathname.replace(/^\/+/, '');
  const safePublic = path.normalize(relPublic).replace(/^(\.\.(\/|\\|$))+/, '');
  let targetPublic = path.join(PUBLIC_DIR, safePublic);
  if (!targetPublic.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Acces interzis');
  }
  if (!fs.existsSync(targetPublic)) {
    const allowedRootAssets = new Set([
      'landing.html', 'styles.css', 'app.js', 'automations.js', 'suite-extras.js', 'sales-ops.js', 'governance.js', 'video-studio.js', 'unused-lab.js', 'insurance-boost.js', 'client-portal.js', 'generator.js', 'themes.js', 'sans-ai-map.js',
      'sans-ai-regular.ttf', 'sans-ai-bold.ttf'
    ]);
    const baseName = path.basename(safePublic);
    if (allowedRootAssets.has(baseName)) {
      const rootCandidate = path.join(__dirname, baseName);
      if (fs.existsSync(rootCandidate)) targetPublic = rootCandidate;
    }
  }
  return serveStaticFile(res, targetPublic);
});

async function initFromGitHubOnStartup() {
  if (!githubSync.isConfigured()) return;
  const repoPath = process.env.GITHUB_FILE_PATH || 'data/atelierul_state.json';
  const pulled = await githubSync.pullJsonFile(repoPath);
  if (pulled.success && pulled.data) {
    if (Array.isArray(pulled.data.projects) && pulled.data.projects.length > 0) writeJsonSafe(PROJECTS_FILE, pulled.data.projects);
    if (Array.isArray(pulled.data.leads) && pulled.data.leads.length > 0) writeJsonSafe(LEADS_FILE, pulled.data.leads);
    if (Array.isArray(pulled.data.clients) && pulled.data.clients.length > 0) writeJsonSafe(CLIENTS_FILE, pulled.data.clients);
    if (Array.isArray(pulled.data.offers) && pulled.data.offers.length > 0) writeJsonSafe(OFFERS_FILE, pulled.data.offers);
    if (Array.isArray(pulled.data.discardedProspects) && pulled.data.discardedProspects.length > 0) writeJsonSafe(DISCARDED_FILE, pulled.data.discardedProspects);
    if (Array.isArray(pulled.data.audits) && pulled.data.audits.length > 0) writeJsonSafe(AUDITS_FILE, pulled.data.audits);
    console.log('[AtelierGitHubSync] Stare restaurată din GitHub la pornire!');
  }
}

function startRenderKeepAlive() {
  const baseUrl = (process.env.KEEP_ALIVE_URL || process.env.RENDER_EXTERNAL_URL || '').trim().replace(/\/+$/, '');
  if (!baseUrl) return;
  const intervalMs = Math.max(60_000, Number(process.env.KEEP_ALIVE_INTERVAL_MS) || 10 * 60 * 1000);
  const pingUrl = baseUrl.endsWith('/health') ? baseUrl : `${baseUrl}/health`;

  const ping = async () => {
    try {
      const res = await fetch(pingUrl, {
        method: 'GET',
        headers: { 'User-Agent': 'AtelierulWeb-KeepAlive/1.0' },
        signal: AbortSignal.timeout(10_000)
      });
      if (!res.ok) console.warn(`[KeepAlive] Ping ${pingUrl} -> HTTP ${res.status}`);
    } catch (err) {
      console.warn(`[KeepAlive] Eroare ping ${pingUrl}:`, err.message);
    }
  };

  setInterval(ping, intervalMs).unref();
  console.log(`[KeepAlive] Activ: ping la fiecare ${Math.round(intervalMs / 60000)} min -> ${pingUrl}`);
}

server.listen(PORT, '0.0.0.0', async () => {
  await initFromGitHubOnStartup();
  startRenderKeepAlive();
  console.log('====================================================');
  console.log('  ATELIER WEB â€” Landing Public (/) & Studio (/studio)');
  console.log(`  Landing ClienÈ›i: http://localhost:${PORT}/`);
  console.log(`  Studio EchipÄƒ:   http://localhost:${PORT}/studio`);
  console.log('====================================================');
});

