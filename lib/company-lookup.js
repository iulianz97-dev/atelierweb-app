'use strict';

/**
 * Motor Universal de Căutare Firmă pe Net -> Date Oficiale (ANAF v9 + Web + OpenStreetMap)
 * Acceptă ORICE introduce angajatul sau clientul:
 *  - CUI / CIF (ex: 14399840 sau RO14399840)
 *  - Nume firmă / Brand (ex: "Dedeman", "Salon Bella Focșani", "SC Exemplu SRL")
 *  - Adresă website (ex: "exemplu.ro")
 *  - Telefon (ex: "0740...")
 * Extrage CUI-ul oficial din surse publice și îl validează LIVE în registrul oficial ANAF v9!
 */

const anaf = require('./anaf');
const opsCore = require('./ops-core');

function cleanQuery(q) {
  return String(q || '').replace(/\s+/g, ' ').trim().slice(0, 140);
}

function extractDirectCui(q) {
  const s = String(q || '').trim().toUpperCase().replace(/[\s.-]+/g, '');
  const m = s.match(/^(?:RO)?(\d{5,10})$/);
  return m ? m[1] : null;
}

function looksLikeDomain(q) {
  const s = String(q || '').trim().toLowerCase();
  if (s.includes(' ')) return false;
  return /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(s);
}

function buildOfficialLinks(name, cui) {
  const qName = encodeURIComponent(name || cui || '');
  const qCui = encodeURIComponent(cui || name || '');
  return {
    anafInfo: 'https://www.anaf.ro/anaf/internet/ANAF/servicii_online/Reg_pers_juridice',
    listafirme: cui
      ? `https://www.listafirme.ro/pagini/cautare.htm?q=${qCui}`
      : `https://www.listafirme.ro/pagini/cautare.htm?q=${qName}`,
    portalJust: `https://portal.just.ro/SitePages/cautare.aspx?k=${qName}`,
    googleOfficial: `https://www.google.com/search?q=${encodeURIComponent(`"${name || cui}" CUI OR CIF Romania`)}`
  };
}

async function lookupAnafCached(cuiRaw) {
  const clean = String(cuiRaw || '').replace(/\D/g, '');
  if (!clean || clean.length < 4 || clean.length > 10) return null;
  const cached = opsCore && opsCore.getCachedAnaf ? opsCore.getCachedAnaf(clean) : null;
  if (cached) return { ...cached, fromCache: true };
  try {
    const data = await anaf.lookup(clean);
    if (data && opsCore && opsCore.setCachedAnaf) opsCore.setCachedAnaf(clean, data);
    return data ? { ...data, fromCache: false } : null;
  } catch {
    return null;
  }
}

function extractCuisFromText(text) {
  const found = new Set();
  const str = String(text || '');
  // Pattern-uri explicite: CUI 12345678, CIF RO12345678, Cod fiscal: 12345678
  const explicitRe = /\b(?:c\.?u\.?i\.?|c\.?i\.?f\.?|cod\s*(?:unic|fiscal)(?:\s+de\s+[îi]nregistrare)?)\b[\s:.\-/]{0,10}(?:RO)?\s*(\d{5,10})\b/gi;
  let m;
  while ((m = explicitRe.exec(str)) !== null) {
    found.add(m[1]);
  }
  // Pattern explicit RO + cifre (ex: RO14399840)
  const roRe = /\bRO\s?(\d{6,10})\b/g;
  while ((m = roRe.exec(str)) !== null) {
    found.add(m[1]);
  }
  return [...found];
}

function extractPhonesFromText(text) {
  const matches = String(text || '').match(/(?:\+?40|0)\s*7\d{2}[\s.-]*\d{3}[\s.-]*\d{3}|02\d{2}[\s.-]*\d{3}[\s.-]*\d{3}|03\d{2}[\s.-]*\d{3}[\s.-]*\d{3}/g) || [];
  return [...new Set(matches.map(p => p.replace(/\s+/g, ' ').trim()))].slice(0, 3);
}

function extractEmailsFromText(text) {
  const matches = String(text || '').match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) || [];
  return [...new Set(matches.filter(e => !/example\.com|sentry|wixpress/i.test(e)))].slice(0, 2);
}

/**
 * Căutare publică pe web (DuckDuckGo HTML) pentru a găsi CUI, site oficial și date de contact după numele firmei.
 */
async function searchWebForCompanySignals(query, city = '') {
  const qParts = [query, city, 'CUI Romania'].filter(Boolean).join(' ');
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(qParts)}`;
  const signals = { cuis: [], websites: [], phones: [], emails: [], snippets: [] };
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        'Accept-Language': 'ro-RO,ro;q=0.9,en;q=0.7'
      },
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) return signals;
    const html = await res.text();
    const plain = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;/g, "'")
      .replace(/\s+/g, ' ');

    signals.cuis = extractCuisFromText(plain).slice(0, 5);
    signals.phones = extractPhonesFromText(plain);
    signals.emails = extractEmailsFromText(plain);

    // Extrage link-urile relevante din rezultate (site-ul oficial vs directoare de firme)
    const linkRe = /class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    let lm;
    const dirHosts = /listafirme\.ro|termene\.ro|risco\.ro|targetare\.ro|firme\.info|recom\.onrc|mfinante|wikipedia|facebook\.com|instagram\.com|linkedin\.com|youtube\.com/i;
    while ((lm = linkRe.exec(html)) !== null) {
      let href = lm[1];
      const title = lm[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      const uddg = href.match(/uddg=([^&]+)/);
      if (uddg) {
        try { href = decodeURIComponent(uddg[1]); } catch {}
      }
      if (/^https?:\/\//i.test(href)) {
        signals.snippets.push({ title, url: href });
        if (!dirHosts.test(href) && !signals.websites.includes(href)) {
          signals.websites.push(href);
        }
        // Unele URL-uri de directoare conțin CUI-ul direct în slug (ex: -12345678/)
        const urlCui = href.match(/(?:listafirme|risco|termene|targetare|cod-fiscal)[^0-9]*?(\d{6,10})(?:\/|$|-)/i);
        if (urlCui && !signals.cuis.includes(urlCui[1])) {
          signals.cuis.push(urlCui[1]);
        }
      }
      if (signals.snippets.length >= 8) break;
    }
  } catch { /* fallback gracefully */ }
  return signals;
}

/**
 * Căutare locații reale în România pe OpenStreetMap Nominatim (adresă, telefon, website, categorie).
 */
async function searchOsmRomania(query, city = '') {
  const qFull = [query, city, 'Romania'].filter(Boolean).join(', ');
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=ro&addressdetails=1&extratags=1&namedetails=1&limit=5&q=${encodeURIComponent(qFull)}`;
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'AtelierulWebCRM/5.2 (contact@atelierulweb.ro)',
        'Accept-Language': 'ro'
      },
      signal: AbortSignal.timeout(7000)
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data.map(item => {
      const addr = item.address || {};
      const ex = item.extratags || {};
      const name = (item.namedetails && (item.namedetails.name || item.namedetails['name:ro'])) || item.name || String(item.display_name || '').split(',')[0];
      const cityVal = addr.city || addr.town || addr.village || addr.municipality || '';
      const countyVal = String(addr.county || '').replace(/^Județul\s+/i, '');
      const website = ex.website || ex['contact:website'] || '';
      const phone = ex.phone || ex['contact:phone'] || '';
      const email = ex.email || ex['contact:email'] || '';
      return {
        source: 'OpenStreetMap România',
        verifiedAnaf: false,
        name,
        cui: '',
        regCom: '',
        address: item.display_name || '',
        city: cityVal,
        county: countyVal,
        phone,
        email,
        website,
        category: item.type || item.class || 'Afacere locală',
        officialLinks: buildOfficialLinks(name, '')
      };
    });
  } catch {
    return [];
  }
}

/**
 * Extrage CUI, telefon, email și nume firmă direct de pe un website.
 */
async function inspectWebsiteForOfficialData(rawUrl) {
  const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AtelierulWebBot/1.0)' },
      signal: AbortSignal.timeout(7000),
      redirect: 'follow'
    });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 350000);
    const titleM = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleM ? titleM[1].replace(/\s+/g, ' ').trim() : rawUrl;
    const text = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    return {
      url: res.url || url,
      title,
      cuis: extractCuisFromText(text),
      phones: extractPhonesFromText(text),
      emails: extractEmailsFromText(text)
    };
  } catch {
    return null;
  }
}

function mapAnafToCard(anafData, extra = {}) {
  const name = anafData.name || extra.name || 'Firmă verificată ANAF';
  const cui = anafData.cui || '';
  return {
    source: anafData.fromCache ? 'ANAF Oficial v9 (cache 24h)' : 'ANAF Oficial v9 (LIVE)',
    verifiedAnaf: true,
    name,
    cui,
    regCom: anafData.regCom || '',
    address: anafData.address || extra.address || '',
    county: anafData.county || extra.county || '',
    city: extra.city || '',
    phone: anafData.phone || extra.phone || '',
    email: extra.email || '',
    website: extra.website || '',
    caen: anafData.caen || '',
    legalForm: anafData.legalForm || '',
    registrationState: anafData.registrationState || 'ACTIVĂ',
    vatPayer: Boolean(anafData.vatPayer),
    eFactura: Boolean(anafData.eFactura),
    vatOnCollection: Boolean(anafData.vatOnCollection),
    inactive: Boolean(anafData.inactive),
    checkedAt: anafData.checkedAt || new Date().toISOString(),
    officialLinks: buildOfficialLinks(name, cui)
  };
}

/**
 * Punct de intrare principal: Caută orice firmă pe net (CUI / Nume / Website / Telefon) și returnează date oficiale ANAF + Web.
 */
async function searchOfficialCompany({ query = '', city = '' } = {}) {
  const q = cleanQuery(query);
  const cityClean = cleanQuery(city);
  if (!q || q.length < 2) {
    throw new Error('Introdu un CUI, un nume de firmă, un website sau un număr de telefon.');
  }

  const results = [];
  const seenCuis = new Set();
  const sourcesUsed = [];

  // 1. CUI direct -> verificare instant LIVE ANAF v9 + locație OSM
  const directCui = extractDirectCui(q);
  if (directCui) {
    sourcesUsed.push('ANAF v9 Direct');
    const anafData = await lookupAnafCached(directCui);
    if (anafData) {
      seenCuis.add(anafData.cui);
      const osm = await searchOsmRomania(anafData.name, anafData.county || cityClean);
      const bestOsm = osm[0] || {};
      results.push(mapAnafToCard(anafData, {
        website: bestOsm.website || '',
        phone: bestOsm.phone || '',
        email: bestOsm.email || '',
        city: bestOsm.city || cityClean
      }));
    }
    return {
      query: q,
      mode: 'cui_direct',
      sourcesUsed,
      officialCount: results.filter(r => r.verifiedAnaf).length,
      results,
      webReferences: [],
      officialLinks: buildOfficialLinks(results[0]?.name || q, directCui)
    };
  }

  // 2. Website direct -> scanează site-ul după CUI/contact și verifică LIVE în ANAF v9
  if (looksLikeDomain(q)) {
    sourcesUsed.push('Scanare Website');
    const siteInfo = await inspectWebsiteForOfficialData(q);
    if (siteInfo && siteInfo.cuis.length) {
      sourcesUsed.push('ANAF v9 Oficial');
      for (const cui of siteInfo.cuis.slice(0, 2)) {
        if (seenCuis.has(cui)) continue;
        const anafData = await lookupAnafCached(cui);
        if (anafData) {
          seenCuis.add(anafData.cui);
          results.push(mapAnafToCard(anafData, {
            website: siteInfo.url,
            phone: siteInfo.phones[0] || '',
            email: siteInfo.emails[0] || '',
            city: cityClean
          }));
        }
      }
    }
    if (!results.length && siteInfo) {
      results.push({
        source: 'Site Web Oficial (fără CUI afișat — risc amendă!)',
        verifiedAnaf: false,
        name: siteInfo.title || q,
        cui: '',
        regCom: '',
        address: '',
        county: '',
        city: cityClean,
        phone: siteInfo.phones[0] || '',
        email: siteInfo.emails[0] || '',
        website: siteInfo.url,
        officialLinks: buildOfficialLinks(siteInfo.title || q, '')
      });
    }
    return {
      query: q,
      mode: 'website_lookup',
      sourcesUsed,
      officialCount: results.filter(r => r.verifiedAnaf).length,
      results,
      webReferences: siteInfo ? [{ title: siteInfo.title, url: siteInfo.url }] : [],
      officialLinks: buildOfficialLinks(q, results[0]?.cui || '')
    };
  }

  // 3. Căutare după Nume Firmă / Brand / Telefon -> paralel Web (DuckDuckGo) + OpenStreetMap RO -> validare LIVE ANAF v9
  sourcesUsed.push('Căutare Web Publică', 'OpenStreetMap RO');
  const [webSignals, osmResults] = await Promise.all([
    searchWebForCompanySignals(q, cityClean),
    searchOsmRomania(q, cityClean)
  ]);

  // Dacă am găsit un website oficial dar încă n-avem CUI, verificăm rapid și homepage-ul site-ului!
  const candidateCuis = [...webSignals.cuis];
  let primaryWebsite = webSignals.websites[0] || (osmResults[0] && osmResults[0].website) || '';
  if (!candidateCuis.length && primaryWebsite) {
    const siteInfo = await inspectWebsiteForOfficialData(primaryWebsite);
    if (siteInfo && siteInfo.cuis.length) {
      candidateCuis.push(...siteInfo.cuis);
      if (!webSignals.phones.length && siteInfo.phones.length) webSignals.phones.push(...siteInfo.phones);
      if (!webSignals.emails.length && siteInfo.emails.length) webSignals.emails.push(...siteInfo.emails);
    }
  }

  // Validăm primele max 3 CUI-uri unice LIVE prin ANAF Oficial v9
  if (candidateCuis.length) {
    sourcesUsed.push('ANAF v9 Oficial');
    for (const cui of [...new Set(candidateCuis)].slice(0, 3)) {
      if (seenCuis.has(cui)) continue;
      const anafData = await lookupAnafCached(cui);
      if (anafData) {
        seenCuis.add(anafData.cui);
        results.push(mapAnafToCard(anafData, {
          website: primaryWebsite,
          phone: webSignals.phones[0] || (osmResults[0] && osmResults[0].phone) || '',
          email: webSignals.emails[0] || (osmResults[0] && osmResults[0].email) || '',
          city: cityClean || (osmResults[0] && osmResults[0].city) || ''
        }));
      }
    }
  }

  // Adăugăm și locațiile fizice OSM găsite (dacă nu duplică exact un rezultat ANAF)
  for (const o of osmResults) {
    const dup = results.some(r => r.name && o.name && r.name.toLowerCase().includes(o.name.toLowerCase()));
    if (!dup) results.push(o);
  }

  return {
    query: q,
    city: cityClean,
    mode: 'name_web_official',
    sourcesUsed,
    officialCount: results.filter(r => r.verifiedAnaf).length,
    results,
    webReferences: webSignals.snippets.slice(0, 5),
    officialLinks: buildOfficialLinks(q, results[0]?.cui || '')
  };
}

module.exports = {
  searchOfficialCompany,
  extractDirectCui,
  extractCuisFromText
};
