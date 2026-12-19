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
  const sediu = f.adresa_sediu_social || {};
  return {
    cui: String(g.cui || ''),
    name: g.denumire || '',
    address: g.adresa || '',
    regCom: g.nrRegCom || '',
    phone: g.telefon || '',
    caen: g.cod_CAEN ? String(g.cod_CAEN) : '',
    legalForm: g.forma_juridica || '',
    registrationState: g.stare_inregistrare || '',
    eFactura: !!g.statusRO_e_Factura,
    vatPayer: !!tva.scpTVA,
    vatOnCollection: !!tvaInc.statusTvaIncasare,
    inactive: !!inactiv.statusInactivi,
    county: sediu.sdenumire_Judet || '',
    countyCode: sediu.scod_JudetAuto ? `RO-${sediu.scod_JudetAuto}` : '',
    checkedAt: new Date().toISOString()
  };
}

async function lookup(cuiRaw, fetchImpl = globalThis.fetch) {
  const cui = Number(String(cuiRaw).toUpperCase().replace(/^RO/, '').trim());
  if (!Number.isInteger(cui) || cui <= 0) throw new Error('CUI invalid');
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

module.exports = { lookup, mapResult, ENDPOINT };
