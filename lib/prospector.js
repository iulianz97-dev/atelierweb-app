'use strict';

/**
 * Atelier Web — Motor Național de Căutare Firme România (Toate cele 42 de județe + București)
 * Folosește OpenStreetMap Overpass API + Nominatim (100% gratuit, fără API key)
 * Returnează firme reale cu nume, adresă, oraș, județ, telefon, status site web (fără site / cu site)
 * + scoring automat și ofertă recomandată prin sales-engine.
 */

const salesEngine = require('./sales-engine');

// Coordonate bounding-box aproximative [south, west, north, east] pentru toate cele 42 de județe RO
const RO_COUNTIES = {
  'Alba': [45.80, 22.75, 46.55, 24.15],
  'Arad': [45.95, 20.75, 46.60, 22.65],
  'Argeș': [44.45, 24.45, 45.60, 25.35],
  'Bacău': [46.05, 26.15, 46.85, 27.45],
  'Bihor': [46.40, 21.40, 47.55, 22.85],
  'Bistrița-Năsăud': [46.85, 23.95, 47.60, 25.10],
  'Botoșani': [47.45, 26.10, 48.26, 27.40],
  'Brașov': [45.40, 24.65, 46.15, 26.05],
  'Brăila': [44.75, 27.15, 45.45, 28.15],
  'București': [44.33, 25.95, 44.55, 26.24],
  'Buzău': [44.80, 26.20, 45.75, 27.35],
  'Caraș-Severin': [44.65, 21.35, 45.65, 22.70],
  'Călărași': [44.08, 26.35, 44.55, 27.95],
  'Cluj': [46.45, 22.70, 47.25, 24.25],
  'Constanța': [43.73, 27.30, 44.75, 28.90],
  'Covasna': [45.55, 25.55, 46.25, 26.45],
  'Dâmbovița': [44.45, 25.15, 45.45, 25.95],
  'Dolj': [43.75, 22.90, 44.65, 24.25],
  'Galați': [45.35, 27.30, 46.15, 28.25],
  'Giurgiu': [43.75, 25.45, 44.50, 26.40],
  'Gorj': [44.65, 22.70, 45.35, 23.90],
  'Harghita': [46.10, 25.00, 47.10, 26.15],
  'Hunedoara': [45.30, 22.40, 46.30, 23.60],
  'Ialomița': [44.40, 26.35, 44.88, 27.95],
  'Iași': [46.85, 26.55, 47.60, 28.10],
  'Ilfov': [44.22, 25.80, 44.75, 26.45],
  'Maramureș': [47.35, 23.15, 48.02, 25.05],
  'Mehedinți': [44.15, 22.05, 45.10, 23.35],
  'Mureș': [46.10, 23.95, 47.05, 25.25],
  'Neamț': [46.65, 25.75, 47.35, 27.10],
  'Olt': [43.70, 23.85, 44.85, 24.85],
  'Prahova': [44.70, 25.55, 45.55, 26.55],
  'Satu Mare': [47.40, 22.15, 48.10, 23.60],
  'Sălaj': [46.85, 22.55, 47.45, 23.85],
  'Sibiu': [45.55, 23.65, 46.28, 24.90],
  'Suceava': [47.15, 24.90, 47.95, 26.65],
  'Teleorman': [43.65, 24.55, 44.45, 25.75],
  'Timiș': [45.25, 20.25, 46.18, 22.50],
  'Tulcea': [44.65, 28.05, 45.45, 29.70],
  'Vaslui': [46.05, 27.20, 46.95, 28.25],
  'Vâlcea': [44.55, 23.60, 45.55, 24.55],
  'Vrancea': [45.45, 26.45, 46.20, 27.55]
};

const NICHE_QUERIES = {
  'salon': {
    label: 'Saloane, Coafor, Frizerii, Estetică',
    filters: ['["shop"~"hairdresser|beauty|cosmetics"]', '["amenity"="spa"]']
  },
  'auto': {
    label: 'Service Auto, Vulcanizare, ITP, Piese',
    filters: ['["shop"~"car_repair|tyres|car_parts|car"]', '["amenity"="car_wash"]']
  },
  'clinica': {
    label: 'Clinici, Stomatologie, Medici, Veterinar, Optică',
    filters: ['["amenity"~"dentist|clinic|doctors|veterinary|pharmacy"]', '["healthcare"~".*"]', '["shop"="optician"]']
  },
  'horeca': {
    label: 'Restaurante, Pizzerii, Cafenele, Cofetării, Hoteluri & Pensiuni',
    filters: ['["amenity"~"restaurant|cafe|fast_food|bar"]', '["shop"~"bakery|pastry|confectionery"]', '["tourism"~"hotel|guest_house|motel"]']
  },
  'constructii': {
    label: 'Construcții, Instalații, Mobilă, Amenajări, Meșteri',
    filters: ['["craft"~".*"]', '["shop"~"furniture|hardware|doityourself|interior_decoration|kitchen"]']
  },
  'servicii': {
    label: 'Birouri, Avocatură, Contabilitate, Imobiliare, Asigurări',
    filters: ['["office"~"lawyer|accountant|estate_agent|insurance|architect|company|tax_advisor"]']
  },
  'retail': {
    label: 'Magazine Locale, Florării, Bijuterii, Haine, Sport',
    filters: ['["shop"~"florist|jewelry|clothes|electronics|sports|pet|bicycle|gift"]']
  },
  'depozite_hale': {
    label: 'Depozite, Hale Industriale, Fabrici, En-gros & Materiale Construcții',
    filters: [
      '["building"~"warehouse|industrial"]["name"]',
      '["industrial"~".*"]["name"]',
      '["shop"~"trade|wholesale|doityourself|agrarian|car"]["name"]',
      '["man_made"="works"]["name"]'
    ]
  },
  'toate': {
    label: 'Toate domeniile comerciale (Saloane, Auto, Clinici, HoReCa, Servicii)',
    filters: [
      '["shop"~"hairdresser|beauty|car_repair|tyres|furniture|florist|optician"]',
      '["amenity"~"dentist|clinic|restaurant|cafe|veterinary"]',
      '["tourism"~"hotel|guest_house"]',
      '["craft"~".*"]'
    ]
  }
};

function sanitizeOverpassRegex(str) {
  return String(str || '').replace(/["\\\[\]()^$.*+?{}|]/g, '').trim().slice(0, 60);
}

async function resolveCityBbox(city, county) {
  const q = [city, county, 'Romania'].filter(Boolean).join(', ');
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ro&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'AtelierWebNationalProspector/5.0 (+https://atelierulweb.ro)' },
      signal: AbortSignal.timeout(7000)
    });
    if (!res.ok) return null;
    const arr = await res.json();
    if (Array.isArray(arr) && arr[0] && Array.isArray(arr[0].boundingbox)) {
      const [s, n, w, e] = arr[0].boundingbox.map(Number);
      // Extindem ușor bbox-ul pentru orașe mici (min ~0.08 deg)
      const padLat = Math.max(0.02, (0.08 - (n - s)) / 2);
      const padLon = Math.max(0.03, (0.10 - (e - w)) / 2);
      return [s - padLat, w - padLon, n + padLat, e + padLon];
    }
  } catch {}
  return null;
}

const searchCache = new Map();

function safeParseJsonText(rawText) {
  const txt = String(rawText || '').trim();
  if (!txt || txt.startsWith('<')) return null;
  try { return JSON.parse(txt); } catch { return null; }
}

async function runOverpass(query) {
  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://lz4.overpass-api.de/api/interpreter',
    'https://z.overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter'
  ];
  let lastErr = new Error('Serviciul de hărți este temporar ocupat.');
  for (const ep of endpoints) {
    try {
      const res = await fetch(ep, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'Accept': 'application/json',
          'User-Agent': 'AtelierWebNationalProspector/5.1 (+https://atelierulweb.ro)'
        },
        body: 'data=' + encodeURIComponent(query),
        signal: AbortSignal.timeout(14000)
      });
      const txt = await res.text();
      if (!res.ok) {
        lastErr = new Error(`Mirror ocupat (HTTP ${res.status})`);
        continue;
      }
      const data = safeParseJsonText(txt);
      if (!data || !Array.isArray(data.elements)) {
        lastErr = new Error('Mirror a întors XML/HTML temporar (limită trafic).');
        continue;
      }
      return data.elements;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

const NICHE_NOMINATIM_TERMS = {
  salon: ['salon infrumusetare', 'coafor', 'frizerie'],
  auto: ['service auto', 'vulcanizare', 'spalatorie auto'],
  clinica: ['clinica', 'stomatologie', 'cabinet medical'],
  horeca: ['restaurant', 'cafenea', 'pensiune'],
  constructii: ['mobila', 'constructii', 'instalatii'],
  servicii: ['avocat', 'contabilitate', 'imobiliare'],
  retail: ['florarie', 'magazin', 'bijuterii'],
  toate: ['salon', 'service auto', 'restaurant', 'clinica']
};

async function fallbackNominatimSearch({ bbox, niche, keyword, city, county, maxItems }) {
  const terms = keyword ? [keyword] : (NICHE_NOMINATIM_TERMS[niche] || NICHE_NOMINATIM_TERMS.toate).slice(0, 2);
  const place = [city, county, 'Romania'].filter(Boolean).join(', ');
  const viewbox = bbox ? `${bbox[1]},${bbox[2]},${bbox[3]},${bbox[0]}` : '';
  const elements = [];

  for (const term of terms) {
    try {
      const q = `${term} ${place}`.trim();
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&extratags=1&addressdetails=1&countrycodes=ro&limit=${Math.min(40, maxItems)}${viewbox ? `&viewbox=${encodeURIComponent(viewbox)}&bounded=1` : ''}&q=${encodeURIComponent(q)}`;
      const res = await fetch(url, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'AtelierWebNationalProspector/5.1 (+https://atelierulweb.ro)'
        },
        signal: AbortSignal.timeout(9000)
      });
      if (!res.ok) continue;
      const arr = safeParseJsonText(await res.text());
      if (!Array.isArray(arr)) continue;
      for (const item of arr) {
        const ext = item.extratags || {};
        const addr = item.address || {};
        elements.push({
          type: item.osm_type || 'node',
          id: item.osm_id || item.place_id,
          tags: {
            name: item.name || (item.display_name || '').split(',')[0],
            shop: item.class === 'shop' ? item.type : undefined,
            amenity: item.class === 'amenity' ? item.type : undefined,
            tourism: item.class === 'tourism' ? item.type : undefined,
            office: item.class === 'office' ? item.type : undefined,
            phone: ext.phone || ext['contact:phone'] || '',
            website: ext.website || ext['contact:website'] || ext.url || '',
            email: ext.email || ext['contact:email'] || '',
            opening_hours: ext.opening_hours || '',
            'addr:street': addr.road || '',
            'addr:housenumber': addr.house_number || '',
            'addr:city': addr.city || addr.town || addr.village || city || '',
            'addr:county': addr.county || county || ''
          }
        });
      }
    } catch {}
  }
  return elements;
}

function mapTagToDomainRo(tags = {}) {
  const map = {
    hairdresser: 'Salon Coafor / Frizerie',
    beauty: 'Salon Înfrumusețare / Estetică',
    cosmetics: 'Cosmetică & Îngrijire',
    car_repair: 'Service Auto',
    tyres: 'Vulcanizare / Anvelope',
    car_parts: 'Piese Auto',
    car_wash: 'Spălătorie Auto',
    dentist: 'Cabinet Stomatologic',
    clinic: 'Clinică Medicală',
    doctors: 'Cabinet Medical',
    veterinary: 'Cabinet Veterinar',
    pharmacy: 'Farmacie',
    optician: 'Optică Medicală',
    restaurant: 'Restaurant',
    cafe: 'Cafenea / Bistro',
    fast_food: 'Fast-Food / Pizzerie',
    bakery: 'Brutărie / Patiserie',
    pastry: 'Cofetărie',
    hotel: 'Hotel',
    guest_house: 'Pensiune',
    furniture: 'Mobilă & Amenajări',
    florist: 'Florărie',
    lawyer: 'Cabinet Avocatură',
    accountant: 'Contabilitate & Consultanță',
    estate_agent: 'Agenție Imobiliară',
    architect: 'Birou Arhitectură / Design',
    insurance: 'Broker Asigurări'
  };
  for (const key of ['shop', 'amenity', 'tourism', 'office', 'healthcare', 'craft']) {
    if (tags[key]) {
      return map[tags[key]] || String(tags[key]).replace(/_/g, ' ');
    }
  }
  return 'Servicii locale';
}

/**
 * Caută firme reale în orice județ/oraș din România (sau la nivel național) cu filtre avansate.
 */
async function searchNationalBusinesses({
  county = '',
  city = '',
  niche = 'toate',
  keyword = '',
  onlyNoWebsite = true,
  onlyWithPhone = false,
  excludeExisting = true,
  existingLeads = [],
  discardedProspects = [],
  page = 1,
  limit = 12
} = {}) {
  const cleanCounty = String(county || '').trim();
  const cleanCity = String(city || '').trim();
  const cleanKw = sanitizeOverpassRegex(keyword);
  const maxItems = Math.max(5, Math.min(50, Number(limit) || 12));
  const currentPage = Math.max(1, Number(page) || 1);

  let bbox = null;
  let searchLabel = 'România';

  if (cleanCity) {
    bbox = await resolveCityBbox(cleanCity, cleanCounty);
    searchLabel = cleanCounty ? `${cleanCity}, ${cleanCounty}` : cleanCity;
  }
  if (!bbox && cleanCounty && RO_COUNTIES[cleanCounty]) {
    bbox = RO_COUNTIES[cleanCounty];
    searchLabel = `Județul ${cleanCounty}`;
  }
  if (!bbox) {
    bbox = [44.20, 25.80, 46.85, 28.20];
    if (cleanKw) bbox = [43.65, 20.25, 48.26, 29.70];
    searchLabel = cleanKw ? 'Toată România' : 'România (zonă extinsă — selectează un județ sau oraș pentru precizie maximă)';
  }

  // Cache pe lista completă (până la 450 firme) ca paginarea și excluderea CRM să fie instantanee
  const cacheKey = JSON.stringify({ cleanCounty, cleanCity, niche, cleanKw, onlyNoWebsite, onlyWithPhone });
  let fullResults = null;
  let sourceUsed = 'cache';
  const cached = searchCache.get(cacheKey);
  if (cached && (Date.now() - cached.ts) < 15 * 60 * 1000) {
    fullResults = cached.list;
    sourceUsed = cached.sourceUsed;
  }

  if (!fullResults) {
    const bboxStr = bbox.map(n => Number(n).toFixed(4)).join(',');
    const nicheCfg = NICHE_QUERIES[niche] || NICHE_QUERIES.toate;
    const extraWebsiteFilter = onlyNoWebsite ? '[!"website"][!"contact:website"][!"url"]' : '';
    const kwFilter = cleanKw ? `["name"~"${cleanKw}",i]` : '';

    const statements = [];
    if (cleanKw && niche === 'toate') {
      statements.push(`node["name"~"${cleanKw}",i]${extraWebsiteFilter}(${bboxStr});`);
      statements.push(`way["name"~"${cleanKw}",i]${extraWebsiteFilter}(${bboxStr});`);
    } else {
      for (const f of nicheCfg.filters) {
        statements.push(`node["name"]${f}${kwFilter}${extraWebsiteFilter}(${bboxStr});`);
        statements.push(`way["name"]${f}${kwFilter}${extraWebsiteFilter}(${bboxStr});`);
      }
    }

    const ql = `[out:json][timeout:14];(\n${statements.join('\n')}\n);out tags center 450;`;
    let elements = [];
    sourceUsed = 'overpass';
    try {
      elements = await runOverpass(ql);
    } catch {
      sourceUsed = 'nominatim-fallback';
      elements = await fallbackNominatimSearch({
        bbox,
        niche,
        keyword: cleanKw,
        city: cleanCity,
        county: cleanCounty,
        maxItems: 60
      });
    }

    const seen = new Set();
    fullResults = [];

    for (const el of elements) {
      const t = el.tags || {};
      const name = String(t.name || '').trim();
      if (!name || name.length < 2) continue;

      const website = String(t.website || t['contact:website'] || t.url || '').trim();
      if (onlyNoWebsite && website) continue;

      const phone = String(t.phone || t['contact:phone'] || t['mobile'] || '').trim();
      if (onlyWithPhone && !phone) continue;

      const dedupKey = `${name.toLowerCase()}|${(t['addr:city'] || cleanCity || '').toLowerCase()}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);

      const addrParts = [
        t['addr:street'] ? `${t['addr:street']}${t['addr:housenumber'] ? ' nr. ' + t['addr:housenumber'] : ''}` : '',
        t['addr:city'] || cleanCity || '',
        cleanCounty || ''
      ].filter(Boolean);

      const domeniu = mapTagToDomainRo(t);
      const localitate = t['addr:city'] || cleanCity || cleanCounty || 'România';
      const judet = cleanCounty || t['addr:county'] || 'România';

      const candidate = {
        osmId: `${el.type}_${el.id}`,
        numeFirma: name,
        judet,
        localitate,
        domeniu,
        telefon: phone,
        email: String(t.email || t['contact:email'] || '').trim(),
        websiteUrl: website,
        adresa: addrParts.join(', ') || searchLabel,
        statusSite: website ? `Are site (${website.replace(/^https?:\/\//i, '').slice(0, 32)})` : 'Fără site propriu (verificat OSM)',
        schedule: String(t.opening_hours || '').trim(),
        facebookUrl: String(t['contact:facebook'] || t.facebook || '').trim()
      };

      const diag = salesEngine.diagnoseLead(candidate);
      fullResults.push({
        ...candidate,
        winScore: diag.score,
        priority: diag.priority,
        recommendedPackage: diag.recommendedPackage,
        estimatedOneTime: diag.estimatedOneTime,
        estimatedMrr: diag.estimatedMrr
      });
    }

    fullResults.sort((a, b) => {
      const pA = a.telefon ? 20 : 0;
      const pB = b.telefon ? 20 : 0;
      const wA = a.websiteUrl ? 0 : 15;
      const wB = b.websiteUrl ? 0 : 15;
      return (b.winScore + pB + wB) - (a.winScore + pA + wA);
    });

    if (fullResults.length > 0) {
      searchCache.set(cacheKey, { ts: Date.now(), list: fullResults, sourceUsed });
      if (searchCache.size > 60) searchCache.delete(searchCache.keys().next().value);
    }
  }

  // Excludere automată: (1) firme deja în CRM + (2) firme aruncate/invalidate permanent (nu reapar niciodată!)
  let pool = fullResults;
  let skippedInCrm = 0;
  let skippedDiscarded = 0;

  const discOsm = new Set((discardedProspects || []).map(d => String(d.osmId || '')).filter(Boolean));
  const discNames = new Set((discardedProspects || []).map(d => `${String(d.numeFirma || '').toLowerCase().trim()}|${String(d.localitate || '').toLowerCase().trim()}`));
  const discPhones = new Set((discardedProspects || []).map(d => String(d.telefon || '').replace(/\D/g, '')).filter(d => d.length >= 9));

  const existingNames = excludeExisting ? new Set((existingLeads || []).map(l => String(l.numeFirma || '').toLowerCase().trim())) : new Set();
  const existingPhones = excludeExisting ? new Set((existingLeads || []).map(l => String(l.telefon || '').replace(/\D/g, '')).filter(d => d.length >= 9)) : new Set();

  pool = fullResults.filter(f => {
    const nKey = String(f.numeFirma || '').toLowerCase().trim();
    const nlKey = `${nKey}|${String(f.localitate || '').toLowerCase().trim()}`;
    const pKey = String(f.telefon || '').replace(/\D/g, '');
    if ((f.osmId && discOsm.has(f.osmId)) || discNames.has(nlKey) || (pKey.length >= 9 && discPhones.has(pKey))) {
      skippedDiscarded++;
      return false;
    }
    if (excludeExisting && (existingNames.has(nKey) || (pKey.length >= 9 && existingPhones.has(pKey)))) {
      skippedInCrm++;
      return false;
    }
    return true;
  });

  const totalAvailable = pool.length;
  const totalPages = Math.max(1, Math.ceil(totalAvailable / maxItems));
  const safePage = Math.min(currentPage, totalPages);
  const start = (safePage - 1) * maxItems;

  return {
    queryLabel: searchLabel,
    sourceUsed,
    totalFound: fullResults.length,
    totalAvailable,
    skippedInCrm,
    skippedDiscarded,
    page: safePage,
    totalPages,
    hasNextPage: safePage < totalPages,
    results: pool.slice(start, start + maxItems)
  };
}

module.exports = {
  RO_COUNTIES: Object.keys(RO_COUNTIES).sort((a, b) => a.localeCompare(b, 'ro')),
  NICHE_QUERIES,
  searchNationalBusinesses
};
