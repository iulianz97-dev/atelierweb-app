'use strict';
// Interogare publică ANAF (fără cont): registrul TVA, inactivi, e-Factura.
// Serviciu oficial: https://webservicesp.anaf.ro/api/PlatitorTvaRest/v9/tva (instrucțiuni publicate 04.02.2025)
// ANAF cere maximum 1 cerere pe secundă.
const ENDPOINT = process.env.AW_ANAF_URL || 'https://webservicesp.anaf.ro/api/PlatitorTvaRest/v9/tva';
let lastCall = 0;
const cache = new Map();

function mapResult(f) {
  const g = f.date_generale || {};
  const tva = f.inregistrare_scop_Tva || {};
  const inactiv = f.stare_inactiv || {};
  const tvaInc = f.inregistrare_RTVAI || {};
  const split = f.inregistrare_SplitTVA || {};
  const sediu = f.adresa_sediu_social || {};
  const regState = String(g.stare_inregistrare || '');
  const isRadiat = /RADIERE|RADIAT/i.test(regState) || Boolean(inactiv.dataRadiere);
  return {
    cui: String(g.cui || ''),
    name: g.denumire || '',
    address: g.adresa || '',
    regCom: g.nrRegCom || '',
    phone: g.telefon || '',
    caen: g.cod_CAEN ? String(g.cod_CAEN) : '',
    legalForm: g.forma_juridica || '',
    registrationState: regState,
    eFactura: !!g.statusRO_e_Factura,
    vatPayer: !!tva.scpTVA,
    vatMessage: tva.mesaj_ScpTVA || '',
    vatOnCollection: !!tvaInc.statusTvaIncasare,
    splitTva: !!split.statusSplitTVA,
    inactive: !!inactiv.statusInactivi,
    inactiveDate: inactiv.dataInactivare || '',
    reactivationDate: inactiv.dataReactivare || '',
    radiationDate: inactiv.dataRadiere || '',
    isRadiat,
    county: sediu.sdenumire_Judet || '',
    countyCode: sediu.scod_JudetAuto ? `RO-${sediu.scod_JudetAuto}` : '',
    checkedAt: new Date().toISOString()
  };
}

function normalizeCuiNumber(cuiRaw) {
  const clean = String(cuiRaw || '').toUpperCase().replace(/^RO/i, '').replace(/\D/g, '').trim();
  const cui = Number(clean);
  if (!clean || !Number.isInteger(cui) || cui <= 0 || clean.length < 2 || clean.length > 10) return null;
  return cui;
}

async function lookup(cuiRaw, fetchImpl = globalThis.fetch) {
  const cui = normalizeCuiNumber(cuiRaw);
  if (!cui) throw new Error('CUI invalid');
  const hit = cache.get(cui);
  if (hit && Date.now() - hit.t < 6 * 3600000) return hit.v;
  const wait = 1100 - (Date.now() - lastCall);
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  lastCall = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetchImpl(ENDPOINT, {
      method: 'POST', signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'AtelierulWebCRM/1.0' },
      body: JSON.stringify([{ cui, data: new Date().toISOString().slice(0, 10) }])
    });
    if (!res.ok) throw new Error(`ANAF a răspuns cu ${res.status}`);
    const json = await res.json();
    const found = (json.found || [])[0];
    if (!found) return null;
    const v = mapResult(found);
    cache.set(cui, { t: Date.now(), v });
    return v;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('ANAF nu a răspuns în 12 secunde');
    throw e;
  } finally { clearTimeout(timer); }
}

/**
 * Interogare NATIVĂ BATCH ANAF v9: până la 100 CUI-uri într-un SINGUR POST HTTP!
 * Respectă cache-ul de 6 ore și limita de 1 cerere/sec între tranșe.
 */
async function lookupBatch(cuisRaw = [], fetchImpl = globalThis.fetch) {
  const today = new Date().toISOString().slice(0, 10);
  const uniqueCuis = [];
  const invalid = [];
  const seen = new Set();

  for (const raw of cuisRaw) {
    const cui = normalizeCuiNumber(raw);
    if (!cui) {
      if (String(raw || '').trim()) invalid.push(String(raw).trim());
      continue;
    }
    if (!seen.has(cui)) {
      seen.add(cui);
      uniqueCuis.push(cui);
    }
  }

  const foundMap = new Map();
  const notFound = [];
  const toFetch = [];

  for (const cui of uniqueCuis) {
    const hit = cache.get(cui);
    if (hit && Date.now() - hit.t < 6 * 3600000) {
      foundMap.set(cui, { ...hit.v, fromCache: true });
    } else {
      toFetch.push(cui);
    }
  }

  // ANAF v9 permite maxim 100 de CUI-uri per apel POST
  for (let i = 0; i < toFetch.length; i += 100) {
    const chunk = toFetch.slice(i, i + 100);
    const wait = 1100 - (Date.now() - lastCall);
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    lastCall = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 16000);
    try {
      const res = await fetchImpl(ENDPOINT, {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'AtelierulWebCRM/1.0' },
        body: JSON.stringify(chunk.map(cui => ({ cui, data: today })))
      });
      if (!res.ok) throw new Error(`ANAF Batch a răspuns cu HTTP ${res.status}`);
      const json = await res.json();
      const foundList = Array.isArray(json.found) ? json.found : [];
      const foundInChunk = new Set();
      for (const item of foundList) {
        const mapped = mapResult(item);
        const num = Number(mapped.cui);
        if (num) {
          cache.set(num, { t: Date.now(), v: mapped });
          foundMap.set(num, { ...mapped, fromCache: false });
          foundInChunk.add(num);
        }
      }
      for (const cui of chunk) {
        if (!foundInChunk.has(cui)) notFound.push(String(cui));
      }
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('ANAF Batch nu a răspuns în 16 secunde');
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    checkedAt: new Date().toISOString(),
    totalRequested: uniqueCuis.length,
    found: uniqueCuis.filter(c => foundMap.has(c)).map(c => foundMap.get(c)),
    notFound,
    invalid
  };
}

module.exports = { lookup, lookupBatch, mapResult, normalizeCuiNumber, ENDPOINT };
