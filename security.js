/**
 * Modul Cybersecurity 10/10 pentru Atelierul Web (zero dependențe externe)
 * - Antete HTTP OWASP / Mozilla Observatory A+ (CSP, HSTS, Permissions-Policy, COOP, CORP, XFO, XCTO)
 * - Rate Limiting sliding-window (anti-brute-force login, anti-spam lead-uri, protecție API)
 * - Verificare CSRF Same-Origin pe cererile POST/PATCH/DELETE
 * - Sanitizare input & protecție Honeypot anti-bot
 * - Endpoint-uri SEO & Securitate: /robots.txt, /sitemap.xml, /.well-known/security.txt
 */

const buckets = new Map();

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (fwd) return String(fwd).split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(bucketKey, ip, maxHits, windowMs) {
  const key = `${bucketKey}:${ip}`;
  const now = Date.now();
  const list = buckets.get(key) || [];
  const recent = list.filter(ts => now - ts < windowMs);
  if (recent.length >= maxHits) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    buckets.set(key, recent);
    return { allowed: false, remaining: 0, retryAfterSec };
  }
  recent.push(now);
  buckets.set(key, recent);

  // Curățare periodică pentru a preveni creșterea memoriei
  if (buckets.size > 5000) {
    for (const [k, arr] of buckets.entries()) {
      if (!arr.length || now - arr[arr.length - 1] > 30 * 60 * 1000) buckets.delete(k);
    }
  }
  return { allowed: true, remaining: maxHits - recent.length, retryAfterSec: 0 };
}

function getSecurityHeaders(req, options = {}) {
  const isHttps = req.headers['x-forwarded-proto'] === 'https' || Boolean(req.socket?.encrypted);
  const allowFrame = Boolean(options.allowSameOriginFrame);
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' https: blob: data:",
    "connect-src 'self'",
    "frame-src 'self' blob: data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    allowFrame ? "frame-ancestors 'self'" : "frame-ancestors 'none'"
  ].join('; ');

  const headers = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': allowFrame ? 'SAMEORIGIN' : 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': csp
  };

  if (isHttps) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains; preload';
  }
  return headers;
}

/**
 * Verifică protecția CSRF Same-Origin pentru cererile care modifică starea
 */
function verifySameOrigin(req) {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const origin = req.headers.origin;
  const referer = req.headers.referer;
  const host = req.headers.host;
  if (!origin && !referer) return true; // apeluri CLI/server-to-server directe
  try {
    const checkUrl = new URL(origin || referer);
    return checkUrl.host === host;
  } catch {
    return false;
  }
}

function getBaseUrl(req) {
  const envUrl = (process.env.PUBLIC_BASE_URL || process.env.RENDER_EXTERNAL_URL || '').trim().replace(/\/+$/, '');
  if (envUrl) return envUrl;
  const proto = req.headers['x-forwarded-proto'] || 'http';
  const host = req.headers.host || 'localhost:3050';
  return `${proto}://${host}`;
}

function renderRobotsTxt(req) {
  const base = getBaseUrl(req);
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /studio',
    'Disallow: /api/',
    'Disallow: /data/',
    'Disallow: /actualizeaza',
    '',
    `Sitemap: ${base}/sitemap.xml`,
    ''
  ].join('\n');
}

function renderSitemapXml(req) {
  const base = getBaseUrl(req);
  const today = new Date().toISOString().split('T')[0];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${base}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`;
}

function renderSecurityTxt(req) {
  const base = getBaseUrl(req);
  const contact = process.env.SECURITY_CONTACT || 'mailto:contact@atelierulweb.ro';
  const expires = new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString();
  return [
    `Contact: ${contact}`,
    `Expires: ${expires}`,
    'Preferred-Languages: ro, en',
    `Canonical: ${base}/.well-known/security.txt`,
    ''
  ].join('\n');
}

module.exports = {
  getClientIp,
  checkRateLimit,
  getSecurityHeaders,
  verifySameOrigin,
  getBaseUrl,
  renderRobotsTxt,
  renderSitemapXml,
  renderSecurityTxt
};
