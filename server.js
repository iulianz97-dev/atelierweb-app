const http = require('http');
const fs = require('fs');
const path = require('path');
const githubSync = require('./github-sync');
const complianceAuditor = require('./compliance-auditor');

const PORT = process.env.PORT || 3051;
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
if (!fs.existsSync(PROJECTS_FILE)) {
  fs.writeFileSync(PROJECTS_FILE, JSON.stringify([], null, 2), 'utf8');
}
if (!fs.existsSync(AUDITS_FILE)) {
  fs.writeFileSync(AUDITS_FILE, JSON.stringify([], null, 2), 'utf8');
}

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

let cachedSansAiFontCss = null;
function getInlineSansAiFontCss() {
  if (cachedSansAiFontCss) return cachedSansAiFontCss;
  const regPath = path.join(FONTS_DIR, 'sans-ai-regular.ttf');
  const boldPath = path.join(FONTS_DIR, 'sans-ai-bold.ttf');
  if (!fs.existsSync(regPath) || !fs.existsSync(boldPath)) return '';
  const regB64 = fs.readFileSync(regPath).toString('base64');
  const boldB64 = fs.readFileSync(boldPath).toString('base64');
  cachedSansAiFontCss =
    `@font-face{font-family:'SansAI';src:url(data:font/ttf;base64,${regB64}) format('truetype');font-weight:400 500;font-style:normal;font-display:swap;}` +
    `@font-face{font-family:'SansAI';src:url(data:font/ttf;base64,${boldB64}) format('truetype');font-weight:600 800;font-style:normal;font-display:swap;}`;
  return cachedSansAiFontCss;
}

// ====== PARSER CSV SIMPLU PENTRU LEAD-URI ======
function parseCsvLine(line) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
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
    fs.writeFileSync(LEADS_FILE, JSON.stringify([], null, 2), 'utf8');
    return;
  }
  try {
    const raw = fs.readFileSync(LEADS_CSV_FILE, 'utf8').replace(/^\uFEFF/, '');
    const lines = raw.split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) {
      fs.writeFileSync(LEADS_FILE, JSON.stringify([], null, 2), 'utf8');
      return;
    }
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
    fs.writeFileSync(LEADS_FILE, JSON.stringify([], null, 2), 'utf8');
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

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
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
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new Error('JSON invalid'));
      }
    });
    req.on('error', reject);
  });
}

function slugify(str) {
  return String(str || 'site-nou')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50) || 'site-nou';
}

function serveStaticFile(res, filePath) {
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 - Fișierul nu a fost găsit');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(content);
  });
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

  // Font bundle inline base64 pentru export HTML autonom cu Sans AI
  if (pathname === '/api/sans-ai/font-bundle' && req.method === 'GET') {
    const css = getInlineSansAiFontCss();
    return sendJson(res, 200, { ok: Boolean(css), css });
  }

  // Healthcheck (Render)
  if (pathname === '/health' && req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      app: 'atelierul-web',
      githubSync: githubSync.getStatus(),
      counts: {
        projects: readJsonSafe(PROJECTS_FILE, []).length,
        leads: readJsonSafe(LEADS_FILE, []).length,
        audits: readJsonSafe(AUDITS_FILE, []).length
      }
    });
  }

  // ====== PROIECTE SITE-URI ======
  if (pathname === '/api/projects' && req.method === 'GET') {
    return sendJson(res, 200, { projects: readJsonSafe(PROJECTS_FILE, []) });
  }

  if (pathname === '/api/projects' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const { id, config, html } = body;
      if (!config || !config.businessName) {
        return sendJson(res, 400, { error: 'Numele afacerii este obligatoriu.' });
      }

      const projects = readJsonSafe(PROJECTS_FILE, []);
      const now = new Date().toISOString();
      const projectId = id || 'prj_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const slug = slugify(config.businessName);

      const existingIdx = projects.findIndex(p => p.id === projectId);
      // Dacă s-a redenumit firma, curățăm vechiul director dacă nu e folosit de alt proiect
      if (existingIdx >= 0 && projects[existingIdx].slug && projects[existingIdx].slug !== slug) {
        const oldSlug = projects[existingIdx].slug;
        const usedByOther = projects.some((p, i) => i !== existingIdx && p.slug === oldSlug);
        if (!usedByOther) {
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
        id: projectId,
        slug,
        name: config.businessName,
        themeId: config.themeId,
        employeeName: config.employeeName || '',
        publishedUrl,
        updatedAt: now,
        createdAt: existingIdx >= 0 ? projects[existingIdx].createdAt : now,
        config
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

  // ====== VERIFICATOR CONFORMITATE ======
  if (pathname === '/api/audit-site' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      let report;
      if (body.mode === 'html' && typeof body.html === 'string') {
        report = complianceAuditor.runChecksOnHtml(body.html, {
          target: body.targetName || 'Site curent (Constructor Atelierul Web)',
          isLiveUrl: false,
          isHttps: true
        });
      } else if (body.url) {
        report = await complianceAuditor.auditLiveUrl(body.url);
      } else {
        return sendJson(res, 400, { error: 'Trimiteți un URL sau cod HTML pentru verificare.' });
      }

      const audits = readJsonSafe(AUDITS_FILE, []);
      audits.unshift({
        id: 'aud_' + Date.now(),
        target: report.target,
        score: report.score,
        verdict: report.verdict,
        failCount: report.summary.fail,
        auditedAt: report.auditedAt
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

  // ====== LANDING PAGE PUBLIC PENTRU CLIENȚI (/cerere, /landing, /client) ======
  if ((pathname === '/cerere' || pathname === '/landing' || pathname === '/client') && req.method === 'GET') {
    const lpPublic = path.join(PUBLIC_DIR, 'landing.html');
    const lpRoot = path.join(__dirname, 'landing.html');
    return serveStaticFile(res, fs.existsSync(lpPublic) ? lpPublic : lpRoot);
  }

  if (pathname === '/api/client-lead' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const nume = String(body.nume || '').trim();
      const prenume = String(body.prenume || '').trim();
      const telefon = String(body.telefon || '').trim();
      const email = String(body.email || '').trim();
      const numeFirma = String(body.numeFirma || '').trim();
      const cui = String(body.cui || '').trim();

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
      return sendJson(res, 200, { success: true, lead: entry });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // ====== LEAD-URI ZONA (VN, BZ, BR, GL, BC) ======
  if (pathname === '/api/leads' && req.method === 'GET') {
    return sendJson(res, 200, { leads: readJsonSafe(LEADS_FILE, []) });
  }

  if (pathname === '/api/leads' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      if (!body.numeFirma || !String(body.numeFirma).trim()) {
        return sendJson(res, 400, { error: 'Numele firmei este obligatoriu.' });
      }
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

      const allowed = ['statusLead', 'note', 'telefon', 'adresa', 'domeniu', 'statusSite', 'temaRecomandata'];
      for (const k of allowed) {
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
    const filtered = leads.filter(l => l.id !== id);
    writeJsonSafe(LEADS_FILE, filtered);
    scheduleGitHubBackup(`Ștergere lead ${id}`);
    return sendJson(res, 200, { success: true });
  }

  // ====== GITHUB SYNC & TRIGGER /actualizeaza (RENDER) ======
  if (pathname === '/api/github/status' && req.method === 'GET') {
    return sendJson(res, 200, githubSync.getStatus());
  }

  if ((pathname === '/actualizeaza' || pathname === '/api/github/sync') && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const repoPath = body.path || process.env.GITHUB_FILE_PATH || 'data/atelierul_state.json';
      const payload = (body && Object.keys(body).length && body.data) ? body.data : buildStateSnapshot();
      const msg = body.message || 'Update automat din Render (Atelierul Web)';
      const result = await githubSync.updateGithubFile(repoPath, payload, msg);
      if (result.success) {
        return sendJson(res, 200, {
          success: true,
          message: 'Fișierul de pe GitHub a fost actualizat!',
          ...result
        });
      }
      return sendJson(res, githubSync.isConfigured() ? 500 : 400, {
        success: false,
        error: result.error || 'Eroare la actualizarea pe GitHub.'
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // ====== SERVIRE SITE-URI GENERATE (/sites/) ======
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

  // ====== SERVIRE FIȘIERE STATICE (/public + fallback sigur în rădăcină) ======
  const relPublic = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const safePublic = path.normalize(relPublic).replace(/^(\.\.(\/|\\|$))+/, '');
  let targetPublic = path.join(PUBLIC_DIR, safePublic);
  if (!targetPublic.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Acces interzis');
  }
  if (!fs.existsSync(targetPublic)) {
    const allowedRootAssets = new Set([
      'index.html', 'landing.html', 'styles.css', 'app.js', 'generator.js', 'themes.js', 'sans-ai-map.js',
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
    if (Array.isArray(pulled.data.projects) && pulled.data.projects.length > 0) {
      writeJsonSafe(PROJECTS_FILE, pulled.data.projects);
    }
    if (Array.isArray(pulled.data.leads) && pulled.data.leads.length > 0) {
      writeJsonSafe(LEADS_FILE, pulled.data.leads);
    }
    if (Array.isArray(pulled.data.audits) && pulled.data.audits.length > 0) {
      writeJsonSafe(AUDITS_FILE, pulled.data.audits);
    }
    console.log('[AtelierGitHubSync] Stare restaurată din GitHub la pornire!');
  }
}

server.listen(PORT, '0.0.0.0', async () => {
  await initFromGitHubOnStartup();
  console.log('====================================================');
  console.log('  ATELIERUL WEB — Site-uri, Conformitate & Lead-uri');
  console.log(`  Deschide în browser: http://localhost:${PORT}`);
  if (githubSync.isConfigured()) {
    console.log(`  GitHub Auto-Sync ACTIV: ${githubSync.owner}/${githubSync.repo}`);
  }
  console.log('====================================================');
});
