const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const githubSync = require('./github-sync');
const complianceAuditor = require('./compliance-auditor');
const security = require('./security');
const leadNotifier = require('./lead-notifier');

const PORT = process.env.PORT || 3051;
const STUDIO_PASSWORD = (process.env.STUDIO_PASSWORD || 'atelier2026').trim();
const SESSION_SECRET = process.env.STUDIO_SECRET || crypto.createHash('sha256').update('aw_secret_' + STUDIO_PASSWORD).digest('hex');
const SESSION_COOKIE = 'aw_studio_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 zile

const PUBLIC_DIR = path.join(__dirname, 'public');
const FONTS_DIR = path.join(PUBLIC_DIR, 'fonts');
const DATA_DIR = path.join(__dirname, 'data');
const SITES_DIR = path.join(__dirname, 'sites');
const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');
const LEADS_FILE = path.join(DATA_DIR, 'leads.json');
const LEADS_CSV_FILE = path.join(DATA_DIR, 'leaduri_fara_site.csv');
const AUDITS_FILE = path.join(DATA_DIR, 'audits.json');

for (const dir of [PUBLIC_DIR, DATA_DIR, SITES_DIR]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}
if (!fs.existsSync(PROJECTS_FILE)) fs.writeFileSync(PROJECTS_FILE, '[]', 'utf8');
if (!fs.existsSync(AUDITS_FILE)) fs.writeFileSync(AUDITS_FILE, '[]', 'utf8');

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
  '.woff2': 'font/woff2'
};

// ====== AUTENTIFICARE STUDIO ECHIPĂ (COOKIE SEMNAT HMAC) ======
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

function createSessionToken() {
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ role: 'studio', exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function isStudioAuthenticated(req) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return Boolean(data && data.role === 'studio' && data.exp && Date.now() < data.exp);
  } catch {
    return false;
  }
}

function verifyPasswordSafe(input) {
  const a = Buffer.from(String(input || '').trim());
  const b = Buffer.from(STUDIO_PASSWORD);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function renderStudioLoginPage() {
  return `<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Atelier Web — Acces Studio Echipă</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh; display: grid; place-items: center; padding: 24px;
      background: #070b14; color: #f1f5f9;
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
    }
    .card {
      width: min(380px, 100%); background: #0f172a; border: 1px solid rgba(148,163,184,0.2);
      border-radius: 14px; padding: 30px 26px; display: flex; flex-direction: column; gap: 16px;
    }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 16px; }
    .mark {
      width: 30px; height: 30px; border-radius: 8px; background: #ffffff; color: #0f172a;
      display: grid; place-items: center; font-size: 12px; font-weight: 800;
    }
    p { font-size: 13px; color: #94a3b8; }
    input {
      width: 100%; height: 42px; padding: 0 12px; border-radius: 8px;
      border: 1px solid rgba(148,163,184,0.28); background: #070b14; color: #fff;
      font-family: inherit; font-size: 14px; outline: none;
    }
    input:focus { border-color: #38bdf8; }
    button {
      height: 42px; border: none; border-radius: 8px; background: #ffffff; color: #0f172a;
      font-family: inherit; font-size: 14px; font-weight: 600; cursor: pointer;
    }
    button:hover { opacity: 0.92; }
    .err { font-size: 12.5px; color: #fca5a5; min-height: 16px; }
    .back { font-size: 12px; color: #64748b; text-decoration: none; text-align: center; }
    .back:hover { color: #cbd5e1; }
  </style>
</head>
<body>
  <form class="card" id="loginForm">
    <div class="brand"><span class="mark">AW</span><span>Atelier Web — Studio</span></div>
    <p>Zonă privată pentru echipă (Constructor site-uri, Conformitate &amp; Lead-uri).</p>
    <input type="password" id="pwd" required placeholder="Parolă acces echipă" autofocus />
    <div class="err" id="err"></div>
    <button type="submit">Intră în Studio</button>
    <a class="back" href="/">← Înapoi la pagina principală</a>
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
        statusSite: cols[6] || 'Fără site propriu',
        temaRecomandata: cols[7] || 'Nordic Curat',
        statusLead: 'De sunat',
        note: '',
        updatedAt: new Date().toISOString()
      };
    }).filter(l => l.numeFirma);
    fs.writeFileSync(LEADS_FILE, JSON.stringify(leads, null, 2), 'utf8');
  } catch (err) {
    console.error('[Leads] Eroare la inițializare din CSV:', err.message);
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
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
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
  const pub = path.join(PUBLIC_DIR, fileName);
  if (fs.existsSync(pub)) return pub;
  return path.join(__dirname, fileName);
}

function buildStateSnapshot() {
  return {
    updatedAt: new Date().toISOString(),
    projects: readJsonSafe(PROJECTS_FILE, []),
    leads: readJsonSafe(LEADS_FILE, []),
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

  // Protecție globală împotriva fișierelor sensibile / dotfiles / traversal
  const lowerPath = pathname.toLowerCase();
  if (lowerPath.includes('..') || lowerPath.includes('/.env') || lowerPath.includes('/.git') || lowerPath.startsWith('/data/')) {
    return sendJson(res, 404, { error: 'Not Found' }, {}, req);
  }

  // Protecție CSRF Same-Origin pe cereri de modificare
  if (!security.verifySameOrigin(req)) {
    return sendJson(res, 403, { success: false, error: 'Cerere respinsă (protecție CSRF Same-Origin).' }, {}, req);
  }

  // Rate limit global pe API (120 req / minut / IP)
  if (pathname.startsWith('/api/') || pathname === '/actualizeaza') {
    const rl = security.checkRateLimit('api', clientIp, 120, 60 * 1000);
    if (!rl.allowed) {
      return sendJson(res, 429, { success: false, error: 'Prea multe cereri. Încearcă din nou în câteva secunde.' }, { 'Retry-After': String(rl.retryAfterSec) }, req);
    }
  }

  // ====== 0. RUTE SEO & CYBERSECURITY (robots.txt, sitemap.xml, security.txt, favicon) ======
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
  if ((pathname === '/' || pathname === '/cerere' || pathname === '/landing' || pathname === '/client') && req.method === 'GET') {
    return serveStaticFile(res, resolvePublicOrRoot('landing.html'), req);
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
        return sendJson(res, 400, { success: false, error: 'Numele și prenumele sunt obligatorii.' });
      }
      if (telefon.replace(/\D/g, '').length < 9) {
        return sendJson(res, 400, { success: false, error: 'Introduceți un număr de telefon valid.' });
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
        domeniu: cui ? `CUI ${cui}` : 'Cerere directă client',
        telefon,
        email,
        cui,
        persoanaContact: fullName,
        adresa: detailsParts.join(' • ') || 'Trimis din Landing Page',
        statusSite: 'Cerere nouă Landing Page',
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
      if (!verifyPasswordSafe(body.password)) {
        return sendJson(res, 401, { success: false, error: 'Parolă incorectă.' }, {}, req);
      }
      const token = createSessionToken();
      const maxAge = Math.floor(SESSION_TTL_MS / 1000);
      const isHttps = req.headers['x-forwarded-proto'] === 'https';
      const cookie = `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${maxAge}; SameSite=Lax${isHttps ? '; Secure' : ''}`;
      return sendJson(res, 200, { success: true }, { 'Set-Cookie': cookie }, req);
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

  // ====== 3. API-URI INTERNE PROTEJATE (DOAR ECHIPA AUTENTIFICATĂ) ======
  const isProtectedApi = pathname.startsWith('/api/') || pathname === '/actualizeaza';
  if (isProtectedApi && !isStudioAuthenticated(req)) {
    return sendJson(res, 401, { success: false, error: 'Acces restricționat. Autentificați-vă în /studio.' });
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
    scheduleGitHubBackup(`Ștergere proiect ${target ? target.name : id}`);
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
        return sendJson(res, 400, { error: 'Trimiteți un URL sau cod HTML pentru verificare.' });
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
    return sendJson(res, 200, { leads: readJsonSafe(LEADS_FILE, []) });
  }

  if (pathname === '/api/leads' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      if (!body.numeFirma || !String(body.numeFirma).trim()) return sendJson(res, 400, { error: 'Numele firmei este obligatoriu.' });
      const leads = readJsonSafe(LEADS_FILE, []);
      const entry = {
        id: 'lead_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        judet: String(body.judet || 'Vrancea').trim(),
        localitate: String(body.localitate || '').trim(),
        numeFirma: String(body.numeFirma).trim(),
        domeniu: String(body.domeniu || 'Servicii locale').trim(),
        telefon: String(body.telefon || '').trim(),
        adresa: String(body.adresa || '').trim(),
        statusSite: String(body.statusSite || 'Fără site propriu').trim(),
        temaRecomandata: String(body.temaRecomandata || 'Nordic Curat').trim(),
        statusLead: String(body.statusLead || 'De sunat').trim(),
        note: String(body.note || '').trim(),
        updatedAt: new Date().toISOString()
      };
      leads.unshift(entry);
      writeJsonSafe(LEADS_FILE, leads);
      scheduleGitHubBackup(`Lead nou: ${entry.numeFirma}`);
      return sendJson(res, 200, { success: true, lead: entry });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  if (pathname.startsWith('/api/leads/') && req.method === 'PATCH') {
    try {
      const id = pathname.replace('/api/leads/', '');
      const body = await readBody(req);
      const leads = readJsonSafe(LEADS_FILE, []);
      const idx = leads.findIndex(l => l.id === id);
      if (idx < 0) return sendJson(res, 404, { error: 'Lead negăsit.' });
      for (const k of ['statusLead', 'note', 'telefon', 'adresa', 'domeniu', 'statusSite', 'temaRecomandata']) {
        if (body[k] !== undefined) leads[idx][k] = String(body[k]);
      }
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

  if (pathname === '/api/github/status' && req.method === 'GET') {
    return sendJson(res, 200, githubSync.getStatus());
  }

  if (pathname === '/api/notify/status' && req.method === 'GET') {
    return sendJson(res, 200, leadNotifier.getNotifierStatus());
  }

  if ((pathname === '/actualizeaza' || pathname === '/api/github/sync') && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const repoPath = body.path || process.env.GITHUB_FILE_PATH || 'data/atelierul_state.json';
      const payload = (body && Object.keys(body).length && body.data) ? body.data : buildStateSnapshot();
      const msg = body.message || 'Update automat din Render (Atelierul Web)';
      const result = await githubSync.updateGithubFile(repoPath, payload, msg);
      if (result.success) {
        return sendJson(res, 200, { success: true, message: 'Fișierul de pe GitHub a fost actualizat!', ...result });
      }
      return sendJson(res, githubSync.isConfigured() ? 500 : 400, { success: false, error: result.error });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // ====== 4. FIȘIERE STATICE (/public + fallback sigur) ======
  const relPublic = pathname.replace(/^\/+/, '');
  const safePublic = path.normalize(relPublic).replace(/^(\.\.(\/|\\|$))+/, '');
  let targetPublic = path.join(PUBLIC_DIR, safePublic);
  if (!targetPublic.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Acces interzis');
  }
  if (!fs.existsSync(targetPublic)) {
    const allowedRootAssets = new Set([
      'landing.html', 'styles.css', 'app.js', 'automations.js', 'generator.js', 'themes.js', 'sans-ai-map.js',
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
  console.log('  ATELIER WEB — Landing Public (/) & Studio (/studio)');
  console.log(`  Landing Clienți: http://localhost:${PORT}/`);
  console.log(`  Studio Echipă:   http://localhost:${PORT}/studio`);
  console.log('====================================================');
});
