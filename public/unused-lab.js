// Modul separat „Unused” — Smart Calculatoare Monetizabile RO 2026 & Instrumente Juridice Recuperate
document.addEventListener('DOMContentLoaded', () => {
  const view = document.getElementById('view-unused');
  if (!view) return;

  let cachedClients = [];
  let cachedLeads = [];
  let lastGeneratedLetter = { title: '', text: '' };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmt(n) {
    return Math.round(Number(n) || 0).toLocaleString('ro-RO');
  }

  function fmtDec(n) {
    return (Number(n) || 0).toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function toast(msg, type = 'info') {
    if (window.AtelierBridge && window.AtelierBridge.showToast) {
      window.AtelierBridge.showToast(msg, type);
    }
  }

  async function copyText(txt, okMsg = 'Copiat în clipboard!') {
    try {
      await navigator.clipboard.writeText(txt);
      toast(okMsg, 'success');
    } catch {
      toast('Nu am putut copia automat — selectează textul manual.', 'info');
    }
  }

  // Sub-tab switcher în interiorul paginii Unused
  const subTabs = view.querySelectorAll('[data-unused-tab]');
  const subPanels = view.querySelectorAll('[data-unused-panel]');
  subTabs.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.unusedTab;
      subTabs.forEach(b => b.classList.toggle('active', b === btn));
      subPanels.forEach(p => p.classList.toggle('hidden', p.dataset.unusedPanel !== target));
    });
  });

  // =========================================================================
  // 1. CALCULATOR FISCAL RO 2026: MICRO / PROFIT / PFA + DEPOZITE 10% + CASS
  // =========================================================================
  const SALARIU_MINIM_REF = 4050; // Referință 2025-2026 praguri CASS (6 / 12 / 24 salarii)

  function calcCassExtra(venitNetExtra) {
    if (venitNetExtra < 6 * SALARIU_MINIM_REF) return 0;
    if (venitNetExtra < 12 * SALARIU_MINIM_REF) return Math.round(6 * SALARIU_MINIM_REF * 0.10);
    if (venitNetExtra < 24 * SALARIU_MINIM_REF) return Math.round(12 * SALARIU_MINIM_REF * 0.10);
    return Math.round(24 * SALARIU_MINIM_REF * 0.10);
  }

  function recalcFiscal2026() {
    const rev = Math.max(0, Number(document.getElementById('unFiscRev')?.value) || 0);
    const exp = Math.max(0, Number(document.getElementById('unFiscExp')?.value) || 0);
    const microRate = Number(document.getElementById('unFiscMicroRate')?.value) || 1;
    const divRate = Number(document.getElementById('unFiscDivRate')?.value) || 10;
    const depSum = Math.max(0, Number(document.getElementById('unDepSum')?.value) || 0);
    const depApr = Math.max(0, Number(document.getElementById('unDepApr')?.value) || 0);
    const depMonths = Math.max(1, Number(document.getElementById('unDepMonths')?.value) || 12);

    const profitBrut = Math.max(0, rev - exp);

    // A) SRL Micro (1% sau 3% din venit + dividend)
    const impMicro = Math.round(rev * (microRate / 100));
    const profitDupMicro = Math.max(0, profitBrut - impMicro);
    const impDivMicro = Math.round(profitDupMicro * (divRate / 100));
    const netDivMicro = Math.max(0, profitDupMicro - impDivMicro);
    const cassMicro = calcCassExtra(netDivMicro);
    const ramaneMicro = Math.max(0, netDivMicro - cassMicro);

    // B) SRL Impozit pe Profit (16% din profit + dividend)
    const impProfit = Math.round(profitBrut * 0.16);
    const profitDupProf = Math.max(0, profitBrut - impProfit);
    const impDivProf = Math.round(profitDupProf * (divRate / 100));
    const netDivProf = Math.max(0, profitDupProf - impDivProf);
    const cassProf = calcCassExtra(netDivProf);
    const ramaneProf = Math.max(0, netDivProf - cassProf);

    // C) PFA Sistem Real (10% impozit + CAS 25% la 12/24 salarii + CASS 10% plafonat 60 salarii)
    const casPfa = profitBrut >= 24 * SALARIU_MINIM_REF
      ? Math.round(24 * SALARIU_MINIM_REF * 0.25)
      : (profitBrut >= 12 * SALARIU_MINIM_REF ? Math.round(12 * SALARIU_MINIM_REF * 0.25) : 0);
    const cassPfaBase = Math.min(profitBrut, 60 * SALARIU_MINIM_REF);
    const cassPfa = profitBrut > 0 ? Math.max(Math.round(6 * SALARIU_MINIM_REF * 0.10), Math.round(cassPfaBase * 0.10)) : 0;
    const impPfa = Math.round(Math.max(0, profitBrut - casPfa - cassPfa) * 0.10);
    const ramanePfa = Math.max(0, profitBrut - casPfa - cassPfa - impPfa);

    // D) Depozit Bancar (impozit 10% reținut la sursă + verificare prag CASS dacă depășește 6 salarii)
    const dobandaBruta = depSum * (depApr / 100) * (depMonths / 12);
    const impDepozit = dobandaBruta * 0.10;
    const dobandaNeta = dobandaBruta - impDepozit;
    const cassDepozit = calcCassExtra(dobandaNeta);
    const realDepozitNet = Math.max(0, dobandaNeta - cassDepozit);

    const best = [
      { name: `SRL Micro (${microRate}%)`, net: ramaneMicro },
      { name: 'SRL Profit (16%)', net: ramaneProf },
      { name: 'PFA Sistem Real', net: ramanePfa }
    ].sort((a, b) => b.net - a.net)[0];

    const out = document.getElementById('unFiscalResult');
    if (out) {
      out.innerHTML = `
        <div class="unused-kpi-row">
          <div class="unused-kpi"><span>Cea mai avantajoasă formă</span><strong>${esc(best.name)}</strong><small>Net în mână: ${fmt(best.net)} LEI/an</small></div>
          <div class="unused-kpi"><span>SRL Micro (${microRate}%)</span><strong>${fmt(ramaneMicro)} LEI</strong><small>Taxe totale: ${fmt(profitBrut - ramaneMicro)} LEI</small></div>
          <div class="unused-kpi"><span>SRL Profit (16%)</span><strong>${fmt(ramaneProf)} LEI</strong><small>Taxe totale: ${fmt(profitBrut - ramaneProf)} LEI</small></div>
          <div class="unused-kpi"><span>PFA Sistem Real</span><strong>${fmt(ramanePfa)} LEI</strong><small>Taxe totale: ${fmt(profitBrut - ramanePfa)} LEI</small></div>
        </div>
        <div class="unused-subcard" style="margin-top:12px">
          <strong>🏦 Simulator Depozit Bancar (${fmt(depSum)} LEI · ${depApr}%/an · ${depMonths} luni):</strong>
          <div class="unused-kv-4" style="margin-top:8px">
            <div><span>Dobândă brută</span><strong>${fmtDec(dobandaBruta)} LEI</strong></div>
            <div><span>Impozit 10% (la sursă)</span><strong>-${fmtDec(impDepozit)} LEI</strong></div>
            <div><span>CASS estimat (prag 6/12/24)</span><strong>${cassDepozit ? '-' + fmt(cassDepozit) + ' LEI' : '0 LEI (sub prag)'}</strong></div>
            <div><span>Câștig net real</span><strong>${fmtDec(realDepozitNet)} LEI</strong></div>
          </div>
          <div class="hint" style="margin-top:6px">* Calcul orientativ pe referința salariului minim ${fmt(SALARIU_MINIM_REF)} LEI; verificați cotele finale cu contabilul firmei.</div>
        </div>
      `;
    }
  }

  ['unFiscRev', 'unFiscExp', 'unFiscMicroRate', 'unFiscDivRate', 'unDepSum', 'unDepApr', 'unDepMonths'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', recalcFiscal2026);
    document.getElementById(id)?.addEventListener('change', recalcFiscal2026);
  });

  document.getElementById('btnCopyFiscalWidget')?.addEventListener('click', () => {
    const snippet = `<!-- Widget Calculator Impozit Depozite & Taxe Firmă RO (Atelier Web) -->
<div id="aw-calc-dep" style="max-width:440px;border:1px solid #141414;padding:20px;font-family:Inter,sans-serif;background:#fff">
  <div style="font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#666">CALCULATOR IMPOZIT DEPOZIT BANCAR RO</div>
  <h3 style="margin:6px 0 12px;font-size:20px">Află dobânda netă după impozitul de 10%</h3>
  <label style="display:block;font-size:12px;margin-bottom:4px">Sumă depozit (LEI)</label>
  <input id="awDS" type="number" value="50000" style="width:100%;padding:8px;margin-bottom:10px;border:1px solid #ccc">
  <label style="display:block;font-size:12px;margin-bottom:4px">Dobândă anuală (%)</label>
  <input id="awDR" type="number" step="0.1" value="6.5" style="width:100%;padding:8px;margin-bottom:10px;border:1px solid #ccc">
  <label style="display:block;font-size:12px;margin-bottom:4px">Perioadă (luni)</label>
  <input id="awDM" type="number" value="12" style="width:100%;padding:8px;margin-bottom:12px;border:1px solid #ccc">
  <div id="awDOut" style="padding:12px;background:#f6f5f2;border:1px solid #dcd8d1;font-size:13px"></div>
</div>
<script>(function(){function c(){var s=+awDS.value||0,r=+awDR.value||0,m=+awDM.value||12,b=s*(r/100)*(m/12),i=b*0.1,n=b-i;awDOut.innerHTML='Dobândă brută: <b>'+b.toFixed(2)+' LEI</b><br>Impozit 10%: <b>-'+i.toFixed(2)+' LEI</b><br>Dobândă netă în mână: <b style="color:#166534">'+n.toFixed(2)+' LEI</b>';}['awDS','awDR','awDM'].forEach(function(id){document.getElementById(id).oninput=c;});c();})();</script>`;
    copyText(snippet, 'Codul Widget HTML (Impozit Depozite) a fost copiat! Gata de instalat pe site-ul unui client.');
  });

  // =========================================================================
  // 2. CALCULATOR TIMP ELIBERAT PENTRU ECHIPĂ & VENITURI RECUPERATE
  // =========================================================================
  let lastRoiPitchText = '';
  function recalcStaffVsAuto() {
    const repHoursWeek = Math.max(0, Number(document.getElementById('unRepHours')?.value) || 0);
    const missedMonth = Math.max(0, Number(document.getElementById('unMissedClients')?.value) || 0);
    const avgTicket = Math.max(0, Number(document.getElementById('unAvgTicket')?.value) || 0);
    const recoverPct = Math.max(10, Math.min(100, Number(document.getElementById('unRecoverPct')?.value) || 60));

    const hoursMonth = Math.round(repHoursWeek * 4.3);
    const hoursYear = Math.round(repHoursWeek * 50);
    const daysYear = Math.round(hoursYear / 8);
    const clientsRecoveredMonth = Math.round((missedMonth * recoverPct) / 100 * 10) / 10;
    const revMonth = Math.round(clientsRecoveredMonth * avgTicket);
    const revYear = revMonth * 12;

    lastRoiPitchText =
      `Automatizările nu înlocuiesc echipa — îi iau din cârcă cele ~${hoursMonth} ore/lună (≈ ${daysYear} zile de muncă pe an) pierdute cu telefoane de confirmare, copy-paste și căutat acte, ca să se poată ocupa liniștită de clienți. ` +
      `În plus, recuperând chiar și ${recoverPct}% din programările uitate sau cererile de seară (${clientsRecoveredMonth} clienți/lună × ${fmt(avgTicket)} LEI), firma aduce înapoi ~${fmt(revMonth)} LEI/lună (${fmt(revYear)} LEI/an) care altfel se pierdeau.`;

    const out = document.getElementById('unStaffResult');
    if (out) {
      out.innerHTML = `
        <div class="unused-kpi-row">
          <div class="unused-kpi"><span>Timp eliberat echipei / lună</span><strong>${fmt(hoursMonth)} ore</strong><small>Fără ore suplimentare și stres administrativ</small></div>
          <div class="unused-kpi"><span>Zile de muncă câștigate / an</span><strong>${fmt(daysYear)} zile</strong><small>Echipa se concentrează pe clienți și calitate</small></div>
          <div class="unused-kpi"><span>Venit recuperat / lună</span><strong style="color:#166534">+${fmt(revMonth)} LEI</strong><small>~${clientsRecoveredMonth} clienți salvați din neprezentări/seară</small></div>
          <div class="unused-kpi"><span>Impact estimat / an</span><strong style="color:#166534">+${fmt(revYear)} LEI</strong><small>Bani recuperați din cereri deja existente</small></div>
        </div>
        <div class="unused-subcard" style="margin-top:12px">
          <div class="micro-eyebrow" style="margin-bottom:4px">REZUMAT CURAT PENTRU CLIENT (FĂRĂ PRESIUNE)</div>
          <div style="font-size:13px">${esc(lastRoiPitchText)}</div>
        </div>
      `;
    }
  }

  ['unRepHours', 'unMissedClients', 'unAvgTicket', 'unRecoverPct'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', recalcStaffVsAuto);
  });
  document.getElementById('btnCopyStaffPitch')?.addEventListener('click', () => {
    copyText(lastRoiPitchText, 'Rezumatul (Timp eliberat & Venituri recuperate) a fost copiat!');
  });

  // =========================================================================
  // 3. IMPOZIT CLĂDIRI NEREZIDENȚIALE PJ: 5% PENALITATE VS. 1%–1,3% (ART. 460 ALIN. 8)
  //    + RADAR LIVE DE CĂUTARE FIRME CU HALE / DEPOZITE / CLĂDIRI PROPRII
  // =========================================================================
  let lastArt460Msg = '';
  let lastArt460Sheet = '';

  function recalcBuildingTax460() {
    const val = Math.max(0, Number(document.getElementById('unBldVal')?.value) || 0);
    const normalRate = Math.max(0.2, Number(document.getElementById('unBldNormalRate')?.value) || 1.3);
    const penaltyRate = Math.max(normalRate, Number(document.getElementById('unBldPenaltyRate')?.value) || 5.0);
    const evalCost = Math.max(0, Number(document.getElementById('unBldEvalCost')?.value) || 2500);

    const taxPenalty = Math.round(val * (penaltyRate / 100));
    const taxNormal = Math.round(val * (normalRate / 100));
    const saveYear = Math.max(0, taxPenalty - taxNormal);
    const save5Years = Math.max(0, saveYear * 5 - evalCost);

    lastArt460Msg =
      `Bună ziua! O întrebare scurtă — la hala/clădirea pe care o dețineți pe firmă, aveți raportul de evaluare ANEVAR actualizat în ultimii 5 ani? ` +
      `Conform Art. 460 alin. (8) Cod Fiscal, dacă expiră cei 5 ani, primăria aplică automat cota de ${penaltyRate}% în loc de ~${normalRate}% (la o clădire de ${fmt(val)} LEI înseamnă ${fmt(taxPenalty)} LEI/an în loc de ${fmt(taxNormal)} LEI/an — adică ${fmt(saveYear)} LEI/an plătiți în plus degeaba). ` +
      `Vă pot arăta în 2 minute unde verificați pe decizia de impunere dacă sunteți pe cota de 5%.`;

    lastArt460Sheet = [
      `NOTĂ DE INFORMARE FISCALĂ — REDUCERE LEGALĂ IMPOZIT CLĂDIRI PJ (ART. 460 ALIN. 8 COD FISCAL)`,
      `Data: ${new Date().toLocaleDateString('ro-RO')}`,
      ``,
      `1. BAZA LEGALĂ:`,
      `- Art. 460 alin. (2) Cod Fiscal: Pentru clădirile nerezidențiale (hale, depozite, sedii, spații comerciale) ale persoanelor juridice, impozitul normal este între 0,2% și 1,3% (cota analizată: ${normalRate}%).`,
      `- Art. 460 alin. (8) Cod Fiscal: Dacă proprietarul NU a actualizat valoarea impozabilă a clădirii în ultimii 5 ani anteriori anului de referință printr-un raport de evaluare ANEVAR depus la DITL până la 31 martie, cota impozitului crește automat la ${penaltyRate}%!`,
      ``,
      `2. SIMULARE FINANCIARĂ (Valoare impozabilă: ${fmt(val)} LEI):`,
      `- Impozit penalizat fără evaluare la 5 ani (${penaltyRate}%): ${fmt(taxPenalty)} LEI / an`,
      `- Impozit legal după raport evaluare ANEVAR (${normalRate}%): ${fmt(taxNormal)} LEI / an`,
      `- ECONOMIE REALĂ ANUALĂ: ${fmt(saveYear)} LEI / an`,
      `- Cost orientativ evaluare ANEVAR (valabilă 5 ani): ${fmt(evalCost)} LEI`,
      `- ECONOMIE NETĂ PE 5 ANI: ${fmt(save5Years)} LEI`,
      ``,
      `3. CUM VERIFICAȚI ÎN 2 MINUTE:`,
      `Verificați pe Decizia de Impunere primită de la Direcția de Taxe și Impozite Locale (DITL) cota aplicată și data ultimei evaluări ANEVAR înregistrate.`
    ].join('\n');

    const out = document.getElementById('unWarehouseResult');
    if (out) {
      out.innerHTML = `
        <div class="unused-kpi-row">
          <div class="unused-kpi"><span>Impozit penalizat (${penaltyRate}% — fără evaluare)</span><strong style="color:#991b1b">${fmt(taxPenalty)} LEI / an</strong><small>Art. 460 alin. (8) Cod Fiscal</small></div>
          <div class="unused-kpi"><span>Impozit normal (${normalRate}% — cu ANEVAR)</span><strong>${fmt(taxNormal)} LEI / an</strong><small>După depunere raport până la 31 martie</small></div>
          <div class="unused-kpi"><span>ECONOMIE REALĂ / AN</span><strong style="color:#166534">+${fmt(saveYear)} LEI / an</strong><small>Bani salvați direct din taxe locale</small></div>
          <div class="unused-kpi"><span>ECONOMIE NETĂ PE 5 ANI</span><strong style="color:#166534">+${fmt(save5Years)} LEI</strong><small>După scăderea evaluării (${fmt(evalCost)} LEI)</small></div>
        </div>
        <div class="unused-subcard" style="margin-top:12px">
          <div class="micro-eyebrow" style="margin-bottom:4px">MESAJ SCURT DE DESCHIDERE (FĂRĂ VRĂJEALĂ — REDUCERE REALĂ)</div>
          <div style="font-size:13px">${esc(lastArt460Msg)}</div>
        </div>
      `;
    }
  }

  ['unBldVal', 'unBldNormalRate', 'unBldPenaltyRate', 'unBldEvalCost'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', recalcBuildingTax460);
  });
  document.getElementById('btnCopyArt460Msg')?.addEventListener('click', () => {
    copyText(lastArt460Msg, 'Mesajul scurt Art. 460 (5% → 1%) a fost copiat!');
  });
  document.getElementById('btnPrintArt460Sheet')?.addEventListener('click', () => {
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html lang="ro"><head><meta charset="UTF-8"><title>Reducere Impozit Clădiri Art. 460</title>
      <style>body{font-family:Inter,Segoe UI,Arial,sans-serif;max-width:740px;margin:40px auto;color:#111;line-height:1.65;font-size:13.5px;white-space:pre-wrap}@media print{body{margin:15mm}}</style>
      </head><body>${esc(lastArt460Sheet)}</body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 200);
  });

  // Populare județe pentru Radar Firme cu Hale / Clădiri
  async function loadBuildingCounties() {
    const sel = document.getElementById('unBldCounty');
    if (!sel || sel.options.length > 2) return;
    try {
      const r = await fetch('/api/prospect/meta').then(x => x.json());
      const counties = Array.isArray(r.counties) ? r.counties : ['Vrancea', 'Buzău', 'Brăila', 'Galați', 'Bacău', 'București', 'Cluj', 'Iași', 'Brașov', 'Constanța'];
      sel.innerHTML = counties.map(c => `<option value="${esc(c)}" ${c === 'Vrancea' ? 'selected' : ''}>${esc(c)}</option>`).join('');
    } catch {
      sel.innerHTML = '<option value="Vrancea">Vrancea</option><option value="Buzău">Buzău</option><option value="Galați">Galați</option><option value="Bacău">Bacău</option>';
    }
  }

  document.getElementById('btnSearchBuildingTax')?.addEventListener('click', async () => {
    const btn = document.getElementById('btnSearchBuildingTax');
    const out = document.getElementById('unBldSearchResults');
    if (!btn || !out) return;
    btn.disabled = true;
    btn.textContent = 'Caut firme cu clădiri...';
    out.innerHTML = '<div class="hint">Se caută firme cu hale, depozite și clădiri proprii în județul ales...</div>';
    try {
      const res = await fetch('/api/unused/search-building-tax', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          county: document.getElementById('unBldCounty')?.value || 'Vrancea',
          city: document.getElementById('unBldCity')?.value.trim() || '',
          buildingType: document.getElementById('unBldType')?.value || 'depozite_hale',
          onlyWithPhone: Boolean(document.getElementById('unBldOnlyPhone')?.checked),
          estimatedValueLei: Number(document.getElementById('unBldVal')?.value) || 1000000,
          normalRate: Number(document.getElementById('unBldNormalRate')?.value) || 1.3,
          limit: 15
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Eroare căutare');
      const rows = data.results || [];
      if (!rows.length) {
        out.innerHTML = '<div class="hint">Nu am găsit rezultate pe acest filtru. Încearcă alt tip de clădire sau debifează „Doar cu telefon”.</div>';
        return;
      }
      out.innerHTML = `
        <div class="hint" style="margin-bottom:8px">Găsite <strong>${rows.length} firme</strong> cu active fizice în <strong>${esc(data.queryLabel)}</strong> (potențial economie Art. 460: ~<strong>${fmt(rows[0].estAnnualSaving)} LEI/an</strong> la 1M LEI valoare hală):</div>
        <div style="display:flex;flex-direction:column;gap:8px">
          ${rows.map((r, i) => `
            <div class="niche-target-row">
              <div>
                <strong>${esc(r.numeFirma)}</strong> <span class="hint">· ${esc(r.domeniu || '')} · ${esc(r.localitate || r.judet || '')}</span>
                <div class="hint">${esc(r.adresa || '—')} ${r.telefon ? '· Tel: ' + esc(r.telefon) : ''} ${r.websiteUrl ? '· Site: ' + esc(r.websiteUrl) : ''}</div>
              </div>
              <div class="niche-target-acts">
                ${r.whatsappUrl ? `<a class="btn btn-primary btn-sm" href="${esc(r.whatsappUrl)}" target="_blank" rel="noopener">↗ WhatsApp Art. 460</a>` : ''}
                <a class="btn btn-ghost btn-sm" href="${esc(r.listafirmeUrl)}" target="_blank" rel="noopener">↗ Vezi CUI / Vechime</a>
                <button type="button" class="btn btn-secondary btn-sm" data-bld-save="${i}">✓ Trimite în CRM</button>
              </div>
            </div>
          `).join('')}
        </div>
      `;
      out.querySelectorAll('[data-bld-save]').forEach(b => {
        b.addEventListener('click', async () => {
          const r = rows[Number(b.dataset.bldSave)];
          if (!r) return;
          b.disabled = true;
          try {
            const sr = await fetch('/api/leads', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                numeFirma: r.numeFirma,
                judet: r.judet || 'Vrancea',
                localitate: r.localitate || '',
                domeniu: r.domeniu || 'Clădire / Hală proprie',
                telefon: r.telefon || '',
                adresa: r.adresa || '',
                websiteUrl: r.websiteUrl || '',
                eticheta: '🎯 Impozit 5%→1% (Art. 460)',
                statusSite: r.websiteUrl ? 'Site existent' : 'Fără site propriu',
                statusLead: 'De sunat',
                note: `Țintă verificare reevaluare ANEVAR 5 ani (Art. 460 alin. 8 Cod Fiscal — 5% vs ~1.3%)`
              })
            });
            const sj = await sr.json();
            if (!sr.ok || !sj.success) throw new Error(sj.error || 'Eroare salvare');
            b.textContent = '✓ În CRM';
            toast(`Salvat în CRM cu eticheta Art. 460: ${r.numeFirma}`, 'success');
            if (window.AtelierBridge && window.AtelierBridge.loadLeads) window.AtelierBridge.loadLeads();
          } catch (e) {
            b.disabled = false;
            toast(e.message, 'error');
          }
        });
      });
    } catch (err) {
      out.innerHTML = `<div class="hint" style="color:#991b1b">${esc(err.message)}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = '🔎 Caută Firme cu Clădiri →';
    }
  });

  // =========================================================================
  // 4. INSTRUMENTE RECUPERATE DIN STRATUL 0 & 3 (CORECTATE LEGAL 100%)
  //    - Dobândă ANAF Art. 182 (0,02%/zi!)
  //    - Somație Legea 9/2023 („Fără dosar cu șină”)
  //    - Somație Civilă Garanție Chirie (Cod Civil)
  // =========================================================================
  async function loadUnusedClientPicker() {
    const sel = document.getElementById('unLegalClientPick');
    if (!sel) return;
    try {
      const [cRes, lRes] = await Promise.all([
        fetch('/api/clients').then(r => r.json()).catch(() => ({ clients: [] })),
        fetch('/api/leads').then(r => r.json()).catch(() => ({ leads: [] }))
      ]);
      cachedClients = Array.isArray(cRes.clients) ? cRes.clients : [];
      cachedLeads = Array.isArray(lRes.leads) ? lRes.leads : [];
      let html = '<option value="">— Completează manual sau alege Client / Lead —</option>';
      if (cachedClients.length) {
        html += '<optgroup label="Clienți Activi">';
        cachedClients.slice(0, 60).forEach(c => {
          html += `<option value="client:${esc(c.id)}">${esc(c.numeFirma)} ${c.cui ? '(' + esc(c.cui) + ')' : ''}</option>`;
        });
        html += '</optgroup>';
      }
      if (cachedLeads.length) {
        html += '<optgroup label="Lead-uri CRM">';
        cachedLeads.slice(0, 60).forEach(l => {
          html += `<option value="lead:${esc(l.id)}">${esc(l.numeFirma)} · ${esc(l.localitate || l.judet || '')}</option>`;
        });
        html += '</optgroup>';
      }
      sel.innerHTML = html;
      const uniSel = document.getElementById('unUniClientPick');
      if (uniSel) uniSel.innerHTML = html;
    } catch {}
  }

  document.getElementById('unLegalClientPick')?.addEventListener('change', (e) => {
    const v = e.target.value;
    if (!v) return;
    const [kind, id] = v.split(':');
    const rec = kind === 'client' ? cachedClients.find(x => x.id === id) : cachedLeads.find(x => x.id === id);
    if (!rec) return;
    const setV = (idEl, val) => { const el = document.getElementById(idEl); if (el && val) el.value = val; };
    setV('unLegName', rec.numeFirma);
    setV('unLegCui', rec.cui || '');
    setV('unLegAddr', rec.adresa || [rec.localitate, rec.judet].filter(Boolean).join(', '));
    toast(`Date încărcate: ${rec.numeFirma}`, 'success');
  });

  function renderLegalToolOutput(title, text) {
    lastGeneratedLetter = { title, text };
    const out = document.getElementById('unLegalOutput');
    if (out) {
      out.innerHTML = `<div class="micro-eyebrow" style="margin-bottom:6px">${esc(title)}</div><pre class="kit-pre" style="max-height:360px;overflow:auto">${esc(text)}</pre>`;
    }
  }

  // 4A. Cerere Dobândă ANAF Art. 182 (corectat legal la 0,02%/zi!)
  document.getElementById('btnGenAnafInterest')?.addEventListener('click', () => {
    const name = document.getElementById('unLegName')?.value.trim() || 'SC EXEMPLU SRL';
    const cui = document.getElementById('unLegCui')?.value.trim() || 'RO12345678';
    const iban = document.getElementById('unLegIban')?.value.trim() || 'RO00 XXXX XXXX XXXX XXXX XXXX';
    const suma = Math.max(0, Number(document.getElementById('unAnafSum')?.value) || 25000);
    const zile = Math.max(1, Number(document.getElementById('unAnafDays')?.value) || 30);
    const dob = suma * 0.0002 * zile; // Art. 182 + Art. 174 alin. (5) Cod Procedură Fiscală = 0,02% / zi!
    const azi = new Date().toLocaleDateString('ro-RO');

    const txt = `CĂTRE: ADMINISTRAȚIA JUDEȚEANĂ A FINANȚELOR PUBLICE (ANAF)
CERERE DE ACORDARE A DOBÂNZILOR PENALIZATOARE (Art. 182 din Legea nr. 207/2015 — Codul de Procedură Fiscală)
Data: ${azi}

Subscrisa / Subsemnatul ${name}, CUI/CNP ${cui}, vă solicit respectuos calcularea și plata dobânzii legale în cuantum estimat de ${fmtDec(dob)} LEI, aferentă sumei de ${fmtDec(suma)} LEI pentru o perioadă de întârziere / indisponibilizare de ${zile} zile (cota legală de 0,02% pe zi de întârziere, conform Art. 182 alin. (1) raportat la Art. 174 alin. (5) din Legea nr. 207/2015).

Temei de drept:
- Art. 182 alin. (1) Cod Procedură Fiscală: „Pentru sumele de restituit sau de rambursat de la buget, contribuabilul/plătitorul are dreptul la dobândă din ziua următoare expirării termenului legal până la data stingerii prin oricare dintre modalitățile prevăzute de lege.”
- Nivelul dobânzii este de 0,02% pentru fiecare zi de întârziere (Art. 174 alin. 5 CPF).

Vă rog ca suma rezultată să fie virată în contul IBAN: ${iban}.

Cu stimă,
${name} (CUI/CNP ${cui})
Semnătura: ..............................`;
    renderLegalToolOutput(`CERERE DOBÂNDĂ ANAF (ART. 182) — ESTIMATE: ${fmtDec(dob)} LEI`, txt);
  });

  // 4B. Somație Legea 9/2023 („Fără dosar cu șină” — din stratul_0)
  document.getElementById('btnGenLegea9')?.addEventListener('click', () => {
    const name = document.getElementById('unLegName')?.value.trim() || 'SC EXEMPLU SRL';
    const cui = document.getElementById('unLegCui')?.value.trim() || 'RO12345678';
    const inst = document.getElementById('unInstName')?.value.trim() || 'Primăria / DSP / ONRC';
    const dosar = document.getElementById('unDosarNr')?.value.trim() || 'Dosar nr. ...';
    const azi = new Date().toLocaleDateString('ro-RO');

    const txt = `CĂTRE: ${inst.toUpperCase()}
În atenția Conducătorului Instituției
NOTIFICARE DE SOLUȚIONARE ÎN TERMEN LEGAL & PLÂNGERE PREALABILĂ
Temei: Legea nr. 9/2023 („fără dosar cu șină”), OUG nr. 38/2015, Legea nr. 554/2004
Data: ${azi}

Subscrisa ${name}, CUI ${cui}, referitor la solicitarea / dosarul ${dosar}, vă solicit soluționarea în termenul legal și confirmarea stadiului electronic, având în vedere:

1. Legea nr. 9/2023 interzice instituțiilor publice să solicite cetățenilor și firmelor copii pe hârtie după acte emise de alte instituții publice sau dosare cu șină, precum și refuzul documentelor transmise electronic.
2. OUG nr. 38/2015 obligă instituțiile publice să primească și să proceseze cererile depuse în format electronic.
3. Conform Legii nr. 554/2004 a contenciosului administrativ (Art. 7, Art. 18 și Art. 24), refuzul nejustificat sau depășirea termenului legal de 30 de zile dă dreptul solicitantului să se adreseze instanței de contencios administrativ, inclusiv pentru plata de penalități/daune.

Vă rog să ne comunicați răspunsul oficial în format electronic în termen de 5 zile lucrătoare.

Cu stimă,
${name} (CUI ${cui})
Semnătura: ..............................`;
    renderLegalToolOutput('NOTIFICARE LEGEA 9/2023 („FĂRĂ DOSAR CU ȘINĂ”) & LEGEA 554/2004', txt);
  });

  // 4C. Somație Civilă Curată Recuperare Garanție Chirie (Cod Civil — fără amenințare penală riscantă)
  document.getElementById('btnGenChirieCivil')?.addEventListener('click', () => {
    const name = document.getElementById('unLegName')?.value.trim() || 'Nume Chiriaș / Firmă';
    const addr = document.getElementById('unLegAddr')?.value.trim() || 'Adresa imobilului închiriat';
    const iban = document.getElementById('unLegIban')?.value.trim() || 'RO00 XXXX XXXX XXXX XXXX XXXX';
    const suma = Math.max(0, Number(document.getElementById('unAnafSum')?.value) || 2500);
    const azi = new Date().toLocaleDateString('ro-RO');

    const txt = `NOTIFICARE CIVILĂ DE PUNERE ÎN ÎNTÂRZIERE — RESTITUIRE GARANȚIE CHIRIE
Temei: Art. 1.522 și Art. 1.796–1.822 din Codul Civil
Data: ${azi}

Subsemnatul / Subscrisa ${name}, fost locatar al spațiului situat în ${addr}, vă solicit restituirea sumei de ${fmtDec(suma)} LEI (sau echivalentul convenit contractual), reprezentând garanția de bună execuție achitată la semnarea contractului de locațiune.

Întrucât spațiul a fost predat conform și nu există facturi restante sau devize justificative de reparații comunicate în scris, vă rog să dispuneți transferul sumei în contul IBAN ${iban} în termen de 5 zile calendaristice de la primirea prezentei notificări.

În lipsa restituirii amiabile în termenul indicat, îmi rezerv dreptul de a recupera suma pe cale civilă (procedura cererii de valoare redusă — Art. 1.026 și urm. Cod Procedură Civilă), cu solicitarea cheltuielilor de judecată și a dobânzii legale penalizatoare.

Semnătura: ..............................`;
    renderLegalToolOutput('SOMAȚIE CIVILĂ RECUPERARE GARANȚIE CHIRIE (COD CIVIL)', txt);
  });

  document.getElementById('btnCopyUnLegal')?.addEventListener('click', () => {
    if (!lastGeneratedLetter.text) { toast('Generează mai întâi una dintre cereri.', 'info'); return; }
    copyText(lastGeneratedLetter.text, 'Documentul juridic a fost copiat!');
  });

  document.getElementById('btnPrintUnLegal')?.addEventListener('click', () => {
    if (!lastGeneratedLetter.text) { toast('Generează mai întâi una dintre cereri.', 'info'); return; }
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html lang="ro"><head><meta charset="UTF-8"><title>${esc(lastGeneratedLetter.title)}</title>
      <style>body{font-family:Inter,Segoe UI,Arial,sans-serif;max-width:740px;margin:40px auto;color:#111;line-height:1.6;font-size:13.5px;white-space:pre-wrap}@media print{body{margin:15mm}}</style>
      </head><body>${esc(lastGeneratedLetter.text)}</body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 200);
  });

  // =========================================================================
  // 5. GENERATOR WIDGET LEAD MAGNET („MINI-SCANNER GRATUIT ANPC / RECLAME”)
  // =========================================================================
  document.getElementById('btnCopyLeadMagnetWidget')?.addEventListener('click', () => {
    const origin = location.origin;
    const html = `<!-- Widget Lead Magnet: Solicită Audit Gratuit Site + Reclame ANPC (Atelier Web) -->
<form id="aw-lead-audit" style="max-width:460px;border:1.5px solid #141414;padding:22px;background:#fff;font-family:Inter,sans-serif">
  <div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#666">VERIFICARE GRATUITĂ ÎN 24H · ANPC / GDPR / CYBER</div>
  <h3 style="margin:6px 0 8px;font-size:21px">Verifică gratuit dacă site-ul tău riscă amenzi ANPC</h3>
  <p style="font-size:13px;color:#555;margin:0 0 12px">Primești scorul complet (SAL/SOL, GDPR, Cookie, Reclame Legea 363/2007, Securitate OWASP).</p>
  <input name="numeFirma" required placeholder="Site-ul sau Numele Firmei (ex: firma.ro)" style="width:100%;padding:9px;margin-bottom:8px;border:1px solid #ccc;box-sizing:border-box">
  <input name="nume" required placeholder="Nume și Prenume" style="width:100%;padding:9px;margin-bottom:8px;border:1px solid #ccc;box-sizing:border-box">
  <input name="telefon" required placeholder="Telefon / WhatsApp (ex: 07xx xxx xxx)" style="width:100%;padding:9px;margin-bottom:10px;border:1px solid #ccc;box-sizing:border-box">
  <button type="submit" style="width:100%;padding:11px;background:#141414;color:#fff;border:none;font-weight:600;cursor:pointer">TRIMITE PENTRU AUDIT GRATUIT →</button>
  <div id="awLeadMsg" style="font-size:12.5px;margin-top:8px"></div>
</form>
<script>document.getElementById('aw-lead-audit').onsubmit=async function(e){e.preventDefault();var f=new FormData(this),p={nume:f.get('nume'),prenume:'Audit',telefon:f.get('telefon'),numeFirma:f.get('numeFirma')};var r=await fetch('${origin}/api/client-lead',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)});var d=await r.json().catch(function(){return{};});awLeadMsg.textContent=d.success?'✓ Cerere trimisă! Revenim cu raportul complet pe WhatsApp.':'Eroare la trimitere.';};</script>`;
    copyText(html, 'Widget-ul Lead Magnet a fost copiat! Trimite lead-urile direct în CRM-ul tău.');
  });

  // =========================================================================
  // 6. MOTOARE FISCALE & RECUPERĂRI LEGALE B2B (ROMÂNIA — AI SUPERIOR)
  //    A) Diagnostic Unificat „Bani Pierduți” (All-in-One Multi-Lege)
  //    B) Scanner Batch Furnizori Inactivi ANAF v9 (Art. 11 Cod Fiscal)
  //    C) Recuperare Facturi B2B Restante (Legea 72/2013 — 40€ + BNR+8%)
  //    D) Concedii Medicale FNUASS (90z) · Fond Handicap (Art. 78) · Acciză
  // =========================================================================
  function openPrintableTextDoc(title, bodyText) {
    const win = window.open('', '_blank');
    if (!win) {
      toast('Browserul a blocat fereastra de printare — permite pop-up-urile pentru PDF.', 'info');
      return;
    }
    win.document.write(`<!DOCTYPE html><html lang="ro"><head><meta charset="UTF-8"><title>${esc(title)}</title>
      <style>
        body{font-family:Inter,Segoe UI,Arial,sans-serif;max-width:780px;margin:36px auto;color:#111;line-height:1.65;font-size:13.2px}
        .doc-head{border-bottom:2px solid #141414;padding-bottom:10px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:flex-end}
        .doc-head h1{margin:0;font-size:18px;letter-spacing:.04em;text-transform:uppercase}
        .doc-body{white-space:pre-wrap}
        @media print{body{margin:14mm}}
      </style>
      </head><body>
      <div class="doc-head"><h1>${esc(title)}</h1><small>${esc(new Date().toLocaleDateString('ro-RO'))}</small></div>
      <div class="doc-body">${esc(bodyText)}</div>
      </body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 200);
  }

  // --- A) DIAGNOSTIC UNIFICAT BANI PIERDUȚI (7 PÂRGHII LEGALE) ---
  let lastUnifiedReport = null;

  document.getElementById('unUniClientPick')?.addEventListener('change', (e) => {
    const v = e.target.value;
    if (!v) return;
    const [kind, id] = v.split(':');
    const rec = kind === 'client' ? cachedClients.find(x => x.id === id) : cachedLeads.find(x => x.id === id);
    if (!rec) return;
    const setV = (elId, val) => { const el = document.getElementById(elId); if (el && val) el.value = val; };
    setV('unUniName', rec.numeFirma);
    setV('unUniCui', rec.cui || '');
    setV('unUniCounty', rec.localitate || rec.judet || 'Vrancea');
    toast(`Firmă încărcată în Diagnostic: ${rec.numeFirma}`, 'success');
    runUnifiedDiagnostic();
  });

  async function runUnifiedDiagnostic() {
    const out = document.getElementById('unUnifiedResult');
    if (!out) return;
    const payload = {
      firmName: document.getElementById('unUniName')?.value.trim() || 'Firma Analizată',
      cui: document.getElementById('unUniCui')?.value.trim() || '',
      county: document.getElementById('unUniCounty')?.value.trim() || 'România',
      buildingValLei: Number(document.getElementById('unUniBuilding')?.value) || 0,
      employees: Number(document.getElementById('unUniEmployees')?.value) || 0,
      overdueB2bTotal: Number(document.getElementById('unUniB2bTotal')?.value) || 0,
      overdueInvoicesCount: Number(document.getElementById('unUniB2bCount')?.value) || 0,
      fnuassAmount: Number(document.getElementById('unUniFnuass')?.value) || 0,
      fleetVehicles: Number(document.getElementById('unUniFleet')?.value) || 0,
      anafBlockedAmount: Number(document.getElementById('unUniAnafBlocked')?.value) || 0,
      riskySuppliersInvoiceBase: Number(document.getElementById('unUniRiskySup')?.value) || 0
    };
    try {
      const res = await fetch('/api/unused/unified-diagnostic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Eroare diagnostic');
      const r = data.report;
      lastUnifiedReport = r;
      const top = r.levers[0];
      out.innerHTML = `
        <div class="unused-kpi-row">
          <div class="unused-kpi"><span>IMPACT FINANCIAR TOTAL</span><strong style="color:#166534">${fmt(r.totalImpactLei)} LEI</strong><small>Economii + recuperări legale identificate</small></div>
          <div class="unused-kpi"><span>Pârghii Legale Active</span><strong>${r.leversCount} / 7</strong><small>Ordonate după impactul în LEI</small></div>
          <div class="unused-kpi"><span>Cea mai mare oportunitate</span><strong style="font-size:17px">${top ? fmt(top.amountLei) + ' LEI' : '0 LEI'}</strong><small>${top ? esc(top.law) : '—'}</small></div>
          <div class="unused-kpi"><span>Beneficiar Analizat</span><strong style="font-size:16px">${esc(r.firmName)}</strong><small>${esc(r.cui || r.county)}</small></div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px">
          ${r.levers.length ? r.levers.map((l, idx) => `
            <div class="unused-lever-card">
              <div style="flex:1;min-width:240px">
                <div class="micro-eyebrow">${idx + 1}. ${esc(l.category)} · ${esc(l.law)}</div>
                <strong style="font-size:14px">${esc(l.title)}</strong>
                <div class="hint" style="margin-top:4px">${esc(l.detail)}</div>
                <div class="hint" style="margin-top:3px">⏱️ ${esc(l.horizon)} · ⚙️ ${esc(l.effort)}</div>
              </div>
              <div class="unused-lever-amt">+${fmt(l.amountLei)} LEI</div>
            </div>
          `).join('') : '<div class="hint">Completează cel puțin o valoare > 0 pentru a vedea pârghiile legale.</div>'}
        </div>
        <div class="unused-subcard" style="margin-top:12px">
          <div class="micro-eyebrow" style="margin-bottom:4px">MESAJ NATURAL DE DESCHIDERE WHATSAPP (ZERO PREȚURI, ZERO PRESIUNE)</div>
          <div style="font-size:13px">${esc(r.naturalWhatsappOpener)}</div>
        </div>
      `;
    } catch (err) {
      out.innerHTML = `<div class="hint" style="color:#991b1b">${esc(err.message)}</div>`;
    }
  }

  document.getElementById('btnRunUnifiedDiag')?.addEventListener('click', runUnifiedDiagnostic);
  document.getElementById('btnCopyUnifiedWa')?.addEventListener('click', () => {
    if (!lastUnifiedReport?.naturalWhatsappOpener) { toast('Rulează mai întâi diagnosticul.', 'info'); return; }
    copyText(lastUnifiedReport.naturalWhatsappOpener, 'Mesajul WhatsApp pentru Diagnostic Unificat a fost copiat!');
  });
  document.getElementById('btnPrintUnifiedPdf')?.addEventListener('click', () => {
    if (!lastUnifiedReport?.executiveReportText) { toast('Rulează mai întâi diagnosticul.', 'info'); return; }
    openPrintableTextDoc(`Diagnostic Economii & Recuperări Legale — ${lastUnifiedReport.firmName}`, lastUnifiedReport.executiveReportText);
  });

  // --- B) SCANNER BATCH FURNIZORI INACTIVI ANAF v9 (ART. 11 COD FISCAL) ---
  let lastSuppliersAudit = null;

  document.getElementById('btnSuppliersDemo')?.addEventListener('click', () => {
    const ta = document.getElementById('unSuppliersInput');
    if (ta) {
      ta.value = [
        'RO14399840; Dedeman SRL; 65000',
        'RO1590082; OMV Petrom SA; 42000',
        'RO9010105; Orange Romania SA; 18500',
        'RO18762141; eMAG / Dante International; 24000'
      ].join('\n');
      toast('Exemplu de CUI-uri reale încărcat — apasă „Scanează Live în ANAF v9”.', 'info');
    }
  });

  document.getElementById('btnScanSuppliersAnaf')?.addEventListener('click', async () => {
    const btn = document.getElementById('btnScanSuppliersAnaf');
    const out = document.getElementById('unSuppliersResult');
    const rawText = document.getElementById('unSuppliersInput')?.value.trim() || '';
    if (!rawText) { toast('Lipește cel puțin un CUI în casetă.', 'info'); return; }
    btn.disabled = true;
    btn.textContent = 'Interoghez ANAF v9...';
    out.innerHTML = '<div class="hint">Se interoghează registrul oficial ANAF v9 (batch până la 100 CUI-uri într-un singur apel)...</div>';
    try {
      const res = await fetch('/api/unused/anaf-batch-suppliers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Eroare scanare ANAF');
      lastSuppliersAudit = data;
      const s = data.summary;
      const badge = (lvl) => {
        if (lvl === 'CRITICAL') return '<span class="unused-badge-crit">CRITIC ART. 11</span>';
        if (lvl === 'WARN') return '<span class="unused-badge-warn">ATENȚIE</span>';
        if (lvl === 'INFO') return '<span class="unused-badge-warn">TVA ÎNCASARE</span>';
        return '<span class="unused-badge-ok">ACTIV OK</span>';
      };
      out.innerHTML = `
        <div class="unused-kpi-row">
          <div class="unused-kpi"><span>Furnizori Verificați</span><strong>${s.totalChecked}</strong><small>Interogare live ANAF v9</small></div>
          <div class="unused-kpi"><span>Critici (Inactivi / Radiați)</span><strong style="color:${s.criticalCount ? '#991b1b' : '#166534'}">${s.criticalCount}</strong><small>Atenționări: ${s.warnCount} · OK: ${s.okCount}</small></div>
          <div class="unused-kpi"><span>Risc TVA (19%)</span><strong style="color:${s.totalVatAtRiskLei ? '#991b1b' : '#166534'}">${fmt(s.totalVatAtRiskLei)} LEI</strong><small>Art. 11 alin. (6)–(9) Cod Fiscal</small></div>
          <div class="unused-kpi"><span>EXPUNERE TOTALĂ ANAF</span><strong style="color:${s.totalRiskLei ? '#991b1b' : '#166534'}">${fmt(s.totalRiskLei)} LEI</strong><small>TVA 19% + Profit 16% (${fmt(s.totalProfitTaxAtRiskLei)} LEI)</small></div>
        </div>
        <div class="unused-table-wrap" style="margin-top:12px">
          <table class="unused-mini-table">
            <thead>
              <tr>
                <th>Status</th>
                <th>CUI</th>
                <th>Furnizor (ANAF)</th>
                <th>TVA / e-Factura</th>
                <th>Bază Facturi (LEI)</th>
                <th>Risc Fiscal (LEI)</th>
                <th>Constatare Art. 11</th>
              </tr>
            </thead>
            <tbody>
              ${(data.rows || []).map(r => `
                <tr>
                  <td>${badge(r.riskLevel)}</td>
                  <td><strong>${esc(r.cui)}</strong></td>
                  <td><strong>${esc(r.name)}</strong><div class="hint">${esc(r.county || r.registrationState || '')}</div></td>
                  <td>${r.foundInAnaf ? `${r.vatPayer ? 'Plătitor TVA' : 'Neplătitor'} · ${r.eFactura ? 'e-Factura ✓' : 'fără e-Fact.'}` : '—'}</td>
                  <td>${r.invoiceBaseLei ? fmt(r.invoiceBaseLei) + ' LEI' : '—'}</td>
                  <td style="color:${r.totalRiskLei ? '#991b1b' : '#166534'};font-weight:700">${r.totalRiskLei ? fmt(r.totalRiskLei) + ' LEI' : '0 LEI'}</td>
                  <td style="font-size:12px">${esc(r.riskReason)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <div class="unused-subcard" style="margin-top:12px">
          <div class="micro-eyebrow" style="margin-bottom:4px">MESAJ ALERTĂ WHATSAPP PENTRU CLIENT / CONTABIL</div>
          <div style="font-size:13px">${esc(data.whatsappAlert)}</div>
        </div>
      `;
    } catch (err) {
      out.innerHTML = `<div class="hint" style="color:#991b1b">${esc(err.message)}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = '🔎 Scanează Live în ANAF v9 →';
    }
  });

  document.getElementById('btnCopySuppliersWa')?.addEventListener('click', () => {
    if (!lastSuppliersAudit?.whatsappAlert) { toast('Rulează mai întâi scanarea ANAF.', 'info'); return; }
    copyText(lastSuppliersAudit.whatsappAlert, 'Alerta WhatsApp ANAF a fost copiată!');
  });

  document.getElementById('btnExportSuppliersCsv')?.addEventListener('click', () => {
    if (!lastSuppliersAudit?.rows?.length) { toast('Rulează mai întâi scanarea ANAF.', 'info'); return; }
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = ['Status', 'CUI', 'Furnizor', 'Judet', 'Inactiv', 'Radiat', 'Platitor_TVA', 'TVA_Incasare', 'eFactura', 'Baza_Facturi_LEI', 'Risc_TVA_19', 'Risc_Profit_16', 'Risc_Total_LEI', 'Constatare'];
    const lines = [head.join(','), ...lastSuppliersAudit.rows.map(r => [
      r.riskLevel, r.cui, r.name, r.county || '', r.inactive ? 'DA' : 'NU', r.isRadiat ? 'DA' : 'NU',
      r.vatPayer ? 'DA' : 'NU', r.vatOnCollection ? 'DA' : 'NU', r.eFactura ? 'DA' : 'NU',
      r.invoiceBaseLei || 0, r.vatAtRiskLei || 0, r.profitTaxAtRiskLei || 0, r.totalRiskLei || 0, r.riskReason || ''
    ].map(q).join(','))];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `audit-furnizori-anaf-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    toast('Fișierul CSV Audit Furnizori ANAF a fost descărcat!', 'success');
  });

  document.getElementById('btnPrintSuppliersPdf')?.addEventListener('click', () => {
    if (!lastSuppliersAudit?.rows?.length) { toast('Rulează mai întâi scanarea ANAF.', 'info'); return; }
    const s = lastSuppliersAudit.summary;
    const lines = [
      `RAPORT AUDIT FURNIZORI ANAF v9 (ART. 11 COD FISCAL)`,
      `Verificat la: ${new Date(lastSuppliersAudit.checkedAt).toLocaleString('ro-RO')}`,
      `Total furnizori: ${s.totalChecked} | Critici (Inactivi/Radiați): ${s.criticalCount} | Atenționări: ${s.warnCount} | OK: ${s.okCount}`,
      `Expunere fiscală totală estimată: ${fmt(s.totalRiskLei)} LEI (TVA 19%: ${fmt(s.totalVatAtRiskLei)} LEI + Impozit Profit 16%: ${fmt(s.totalProfitTaxAtRiskLei)} LEI)`,
      `--------------------------------------------------------------------`,
      ...lastSuppliersAudit.rows.map((r, i) => `${i + 1}. [${r.riskLevel}] ${r.name} (CUI ${r.cui}) | Bază: ${fmt(r.invoiceBaseLei)} LEI | Risc: ${fmt(r.totalRiskLei)} LEI\n   → ${r.riskReason}`)
    ].join('\n');
    openPrintableTextDoc('Audit Furnizori Inactivi ANAF (Art. 11 Cod Fiscal)', lines);
  });

  // --- C) MOTOR RECUPERARE FACTURI B2B RESTANTE — LEGEA 72/2013 ---
  let lastLegea72 = null;
  const l72Body = document.getElementById('l72InvoicesBody');

  function isoDaysAgo(days) {
    return new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  }

  function addL72Row(inv = {}) {
    if (!l72Body) return;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input type="text" class="l72-no" value="${esc(inv.invoiceNo || '')}" placeholder="Ex: FAC-2026-104" /></td>
      <td><input type="date" class="l72-due" value="${esc(inv.dueDate || isoDaysAgo(45))}" /></td>
      <td><input type="number" class="l72-amt" value="${esc(inv.amountLei ?? 12500)}" min="0" step="100" /></td>
      <td><input type="number" class="l72-days" value="${esc(inv.daysOverdue ?? '')}" placeholder="Auto din dată" min="0" /></td>
      <td><button type="button" class="btn btn-ghost btn-sm l72-del" title="Șterge">&times;</button></td>
    `;
    tr.querySelector('.l72-del')?.addEventListener('click', () => tr.remove());
    l72Body.appendChild(tr);
  }

  if (l72Body && !l72Body.children.length) {
    addL72Row({ invoiceNo: 'AW-2026-014', dueDate: isoDaysAgo(62), amountLei: 18500 });
    addL72Row({ invoiceNo: 'AW-2026-029', dueDate: isoDaysAgo(34), amountLei: 14200 });
    addL72Row({ invoiceNo: 'AW-2026-041', dueDate: isoDaysAgo(19), amountLei: 9800 });
  }

  document.getElementById('btnL72AddRow')?.addEventListener('click', () => addL72Row({ invoiceNo: `FAC-${l72Body.children.length + 1}`, dueDate: isoDaysAgo(30), amountLei: 5000 }));

  async function runLegea72Calc() {
    const out = document.getElementById('unL72Result');
    if (!out || !l72Body) return;
    const invoices = Array.from(l72Body.querySelectorAll('tr')).map(tr => {
      const daysVal = tr.querySelector('.l72-days')?.value.trim();
      return {
        invoiceNo: tr.querySelector('.l72-no')?.value.trim() || 'Factură',
        dueDate: tr.querySelector('.l72-due')?.value || '',
        amountLei: Number(tr.querySelector('.l72-amt')?.value) || 0,
        daysOverdue: daysVal === '' ? undefined : Number(daysVal)
      };
    });
    try {
      const res = await fetch('/api/unused/legea72', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bnrRate: Number(document.getElementById('l72Bnr')?.value) || 6.5,
          eurRon: Number(document.getElementById('l72Eur')?.value) || 4.977,
          creditor: {
            name: document.getElementById('l72CredName')?.value.trim(),
            cui: document.getElementById('l72CredCui')?.value.trim(),
            iban: document.getElementById('l72CredIban')?.value.trim()
          },
          debtor: {
            name: document.getElementById('l72DebtName')?.value.trim(),
            cui: document.getElementById('l72DebtCui')?.value.trim(),
            address: document.getElementById('l72DebtAddr')?.value.trim()
          },
          invoices
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Eroare calcul Legea 72/2013');
      lastLegea72 = data;
      const s = data.summary;
      out.innerHTML = `
        <div class="unused-kpi-row">
          <div class="unused-kpi"><span>Debit Principal Restant</span><strong>${fmtDec(s.totalPrincipalLei)} LEI</strong><small>${s.overdueCount} facturi scadente</small></div>
          <div class="unused-kpi"><span>Daune Minime Art. 10 (40€×${s.overdueCount})</span><strong style="color:#166534">+${fmtDec(s.totalFixed40EurLei)} LEI</strong><small>Automate, fără dovedire prejudiciu</small></div>
          <div class="unused-kpi"><span>Dobândă Penalizatoare (${data.params.statutoryAnnualPct}%/an)</span><strong style="color:#166534">+${fmtDec(s.totalInterestLei)} LEI</strong><small>BNR ${data.params.bnrRate}% + 8% (OG 13/2011)</small></div>
          <div class="unused-kpi"><span>TOTAL DE RECUPERAT</span><strong style="color:#166534">${fmtDec(s.grandTotalLei)} LEI</strong><small>Bonus legal peste facturi: +${fmtDec(s.extraLegalRecoveryLei)} LEI</small></div>
        </div>
        <div class="unused-subcard" style="margin-top:12px">
          <div class="micro-eyebrow" style="margin-bottom:6px">SOMAȚIE COMERCIALĂ OFICIALĂ (LEGEA 72/2013 &amp; ORDONANȚĂ DE PLATĂ)</div>
          <pre class="kit-pre" style="max-height:320px;overflow:auto">${esc(data.noticeText)}</pre>
        </div>
      `;
    } catch (err) {
      out.innerHTML = `<div class="hint" style="color:#991b1b">${esc(err.message)}</div>`;
    }
  }

  document.getElementById('btnCalcLegea72')?.addEventListener('click', runLegea72Calc);
  document.getElementById('btnCopyL72Wa')?.addEventListener('click', () => {
    if (!lastLegea72?.whatsappText) { toast('Calculează mai întâi somația.', 'info'); return; }
    copyText(lastLegea72.whatsappText, 'Mesajul amiabil WhatsApp (Legea 72/2013) a fost copiat!');
  });
  document.getElementById('btnCopyL72Notice')?.addEventListener('click', () => {
    if (!lastLegea72?.noticeText) { toast('Calculează mai întâi somația.', 'info'); return; }
    copyText(lastLegea72.noticeText, 'Somația oficială Legea 72/2013 a fost copiată!');
  });
  document.getElementById('btnPrintL72Notice')?.addEventListener('click', () => {
    if (!lastLegea72?.noticeText) { toast('Calculează mai întâi somația.', 'info'); return; }
    openPrintableTextDoc(`Somație Plată Legea 72/2013 — ${lastLegea72.debtor.name}`, lastLegea72.noticeText);
  });

  // --- D1) TRACKER CONCEDII MEDICALE FNUASS (OUG 158/2005 — PRAG 90 ZILE) ---
  let lastFnuass = null;
  const fnBody = document.getElementById('fnLeavesBody');

  function addFnuassRow(row = {}) {
    if (!fnBody) return;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input type="text" class="fn-ref" value="${esc(row.ref || '')}" placeholder="Ex: CCM-2026-01" /></td>
      <td><input type="text" class="fn-emp" value="${esc(row.employeeInitials || '')}" placeholder="Ex: I.P." /></td>
      <td><input type="date" class="fn-elig" value="${esc(row.eligibleDate || isoDaysAgo(78))}" /></td>
      <td><input type="date" class="fn-sub" value="${esc(row.submittedDate || '')}" /></td>
      <td><input type="number" class="fn-amt" value="${esc(row.amountLei ?? 4200)}" min="0" step="100" /></td>
      <td><button type="button" class="btn btn-ghost btn-sm fn-del" title="Șterge">&times;</button></td>
    `;
    tr.querySelector('.fn-del')?.addEventListener('click', () => tr.remove());
    fnBody.appendChild(tr);
  }

  if (fnBody && !fnBody.children.length) {
    addFnuassRow({ ref: 'CCM-2026-081', employeeInitials: 'M.D.', eligibleDate: isoDaysAgo(81), submittedDate: '', amountLei: 6850 });
    addFnuassRow({ ref: 'CCM-2026-044', employeeInitials: 'A.V.', eligibleDate: isoDaysAgo(110), submittedDate: isoDaysAgo(74), amountLei: 9400 });
  }

  document.getElementById('btnFnuassAddRow')?.addEventListener('click', () => addFnuassRow({ ref: `CCM-${fnBody.children.length + 1}`, employeeInitials: 'A.B.', eligibleDate: isoDaysAgo(40), submittedDate: '', amountLei: 3500 }));

  async function runFnuassCalc() {
    const out = document.getElementById('unFnuassResult');
    if (!out || !fnBody) return;
    const leaves = Array.from(fnBody.querySelectorAll('tr')).map(tr => ({
      ref: tr.querySelector('.fn-ref')?.value.trim() || 'CM',
      employeeInitials: tr.querySelector('.fn-emp')?.value.trim() || 'Angajat',
      eligibleDate: tr.querySelector('.fn-elig')?.value || '',
      submittedDate: tr.querySelector('.fn-sub')?.value || '',
      amountLei: Number(tr.querySelector('.fn-amt')?.value) || 0
    }));
    try {
      const res = await fetch('/api/unused/fnuass', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company: {
            name: document.getElementById('fnCompName')?.value.trim(),
            cui: document.getElementById('fnCompCui')?.value.trim(),
            iban: document.getElementById('fnCompIban')?.value.trim(),
            casCounty: document.getElementById('fnCasCounty')?.value.trim()
          },
          leaves
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Eroare analiză FNUASS');
      lastFnuass = data;
      const s = data.summary;
      const sevBadge = (sev, st) => {
        if (sev === 'CRITICAL' || sev === 'EXPIRED') return `<span class="unused-badge-crit">${esc(st)}</span>`;
        if (sev === 'WARN') return `<span class="unused-badge-warn">${esc(st)}</span>`;
        return `<span class="unused-badge-ok">${esc(st)}</span>`;
      };
      out.innerHTML = `
        <div class="unused-kpi-row">
          <div class="unused-kpi"><span>Total Recuperabil FNUASS</span><strong style="color:#166534">${fmtDec(s.totalRecoverableLei)} LEI</strong><small>${s.totalCount} dosare analizate</small></div>
          <div class="unused-kpi"><span>Risc Pierdere (&le;15z din 90)</span><strong style="color:${s.atRisk90DaysLei ? '#991b1b' : '#166534'}">${fmtDec(s.atRisk90DaysLei)} LEI</strong><small>Depuneți urgent la CAS!</small></div>
          <div class="unused-kpi"><span>Restant la CAS (&gt;60 zile)</span><strong style="color:${s.overdueCas60DaysLei ? '#991b1b' : '#166534'}">${fmtDec(s.overdueCas60DaysLei)} LEI</strong><small>De somat pentru plată</small></div>
          <div class="unused-kpi"><span>Depășit 90 zile</span><strong style="color:${s.expiredLei ? '#991b1b' : '#666'}">${fmtDec(s.expiredLei)} LEI</strong><small>Prag OUG 158/2005</small></div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;margin-top:10px">
          ${(data.items || []).map(it => `
            <div class="unused-lever-card" style="padding:10px 12px">
              <div>
                ${sevBadge(it.severity, it.status)} <strong>${esc(it.ref)} (${esc(it.employeeInitials)})</strong>
                <div class="hint" style="margin-top:4px">${esc(it.action)}</div>
              </div>
              <div class="unused-lever-amt" style="font-size:18px">${fmtDec(it.amountLei)} LEI</div>
            </div>
          `).join('')}
        </div>
        <div style="margin-top:10px">
          <pre class="kit-pre" style="max-height:240px;overflow:auto">${esc(data.claimText)}</pre>
        </div>
      `;
    } catch (err) {
      out.innerHTML = `<div class="hint" style="color:#991b1b">${esc(err.message)}</div>`;
    }
  }

  document.getElementById('btnCalcFnuass')?.addEventListener('click', runFnuassCalc);
  document.getElementById('btnCopyFnuassClaim')?.addEventListener('click', () => {
    if (!lastFnuass?.claimText) { toast('Rulează mai întâi verificarea FNUASS.', 'info'); return; }
    copyText(lastFnuass.claimText, 'Cererea/Somația CAS FNUASS a fost copiată!');
  });
  document.getElementById('btnPrintFnuassClaim')?.addEventListener('click', () => {
    if (!lastFnuass?.claimText) { toast('Rulează mai întâi verificarea FNUASS.', 'info'); return; }
    openPrintableTextDoc(`Cerere Recuperare FNUASS — CAS ${lastFnuass.company.casCounty}`, lastFnuass.claimText);
  });

  // --- D2) FOND HANDICAP (LEGEA 448/2006 ART. 78) & D3) ACCIZĂ MOTORINĂ ---
  let lastArt78Wa = '';
  let lastFuelWa = '';

  function recalcArt78AndFuel() {
    // Art. 78 (≥50 angajați)
    const emp = Math.max(0, Math.floor(Number(document.getElementById('art78Emp')?.value) || 0));
    const hired = Math.max(0, Number(document.getElementById('art78Hired')?.value) || 0);
    const minW = Math.max(2000, Number(document.getElementById('art78MinWage')?.value) || 4050);
    const applies = emp >= 50;
    const reqPos = applies ? Math.round(emp * 0.04 * 100) / 100 : 0;
    const uncov = applies ? Math.max(0, Math.round((reqPos - hired) * 100) / 100) : 0;
    const mTax = applies ? Math.round(uncov * minW) : 0;
    const yTax = mTax * 12;
    const mUpa = Math.round(mTax * 0.5);
    const yUpa = mUpa * 12;

    lastArt78Wa = applies && yUpa > 0
      ? `Bună ziua! O întrebare scurtă — având ${emp} angajați, folosiți opțiunea din Legea 448/2006 (Art. 78 alin. 3 lit. b) pentru Fondul de Handicap? Din cele ~${fmt(yTax)} LEI/an plătite la stat, exact 50% (~${fmt(yUpa)} LEI/an) pot merge legal către achiziții utile pentru firmă (papetărie, tipărituri, echipamente, servicii) prin Unități Protejate Autorizate, fără niciun leu în plus din buget.`
      : `Sub 50 de angajați (${emp}), obligația din Art. 78 Legea 448/2006 nu se aplică (0 LEI).`;

    const out78 = document.getElementById('unArt78Result');
    if (out78) {
      out78.innerHTML = applies ? `
        <div class="unused-kpi-row">
          <div class="unused-kpi"><span>Cotă 4% Neacoperită</span><strong>${uncov} posturi</strong><small>Necesar ${reqPos} − angajați ${hired}</small></div>
          <div class="unused-kpi"><span>Taxă 100% la Stat / An</span><strong style="color:#991b1b">${fmt(yTax)} LEI / an</strong><small>${fmt(mTax)} LEI / lună</small></div>
          <div class="unused-kpi"><span>50% REDIRECȚIONABIL UPA / AN</span><strong style="color:#166534">+${fmt(yUpa)} LEI / an</strong><small>${fmt(mUpa)} LEI / lună în produse utile</small></div>
          <div class="unused-kpi"><span>Cost Extra pt. Firmă</span><strong style="color:#166534">0 LEI</strong><small>Art. 78 alin. (3) lit. b) Legea 448/2006</small></div>
        </div>
        <div class="hint" style="margin-top:8px">${esc(lastArt78Wa)}</div>
      ` : `<div class="hint" style="color:#166534"><strong>0 LEI taxă</strong> — Sub pragul de 50 de angajați (${emp}), firma este scutită de contribuția pentru Fondul de Handicap (Art. 78).</div>`;
    }

    // Acciză Motorină Transportatori
    const veh = Math.max(0, Math.floor(Number(document.getElementById('fuelVehicles')?.value) || 0));
    const lit = Math.max(0, Number(document.getElementById('fuelLiters')?.value) || 0);
    const rate = Math.max(0, Number(document.getElementById('fuelRate')?.value) || 0);
    const mLit = Math.round(veh * lit);
    const qRef = Math.round(mLit * 3 * rate);
    const yRef = Math.round(mLit * 12 * rate);

    lastFuelWa = veh > 0
      ? `Bună ziua! Pentru flota dvs. de ${veh} vehicule eligibile (≥7,5t), depuneți trimestrial dosarul de restituire acciză motorină la ARR? La ~${fmt(lit)} L/vehicul/lună și cota de ${fmtDec(rate)} LEI/L, recuperații sunt de ordinul a ${fmt(qRef)} LEI/trimestru (${fmt(yRef)} LEI/an) direct în contul firmei.`
      : 'Introduceți cel puțin 1 vehicul eligibil (≥7,5t / transport persoane).';

    const outFuel = document.getElementById('unFuelResult');
    if (outFuel) {
      outFuel.innerHTML = `
        <div class="unused-kpi-row">
          <div class="unused-kpi"><span>Consum Eligibil / Lună</span><strong>${fmt(mLit)} litri</strong><small>${veh} vehicule × ${fmt(lit)} L</small></div>
          <div class="unused-kpi"><span>Restituire / Trimestru</span><strong style="color:#166534">+${fmt(qRef)} LEI</strong><small>Cerere trimestrială ARR</small></div>
          <div class="unused-kpi"><span>RESTITUIRE ESTIMATĂ / AN</span><strong style="color:#166534">+${fmt(yRef)} LEI / an</strong><small>La cota de ${fmtDec(rate)} LEI/litru</small></div>
          <div class="unused-kpi"><span>Acte Cheie Dosar ARR</span><strong style="font-size:14px">4 documente</strong><small>Licență · Facturi cu nr. auto · Plăți · Fără datorii ANAF</small></div>
        </div>
        <div class="hint" style="margin-top:8px">${esc(lastFuelWa)}</div>
      `;
    }
  }

  ['art78Emp', 'art78Hired', 'art78MinWage', 'fuelVehicles', 'fuelLiters', 'fuelRate'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', recalcArt78AndFuel);
  });
  document.getElementById('btnCopyArt78Wa')?.addEventListener('click', () => copyText(lastArt78Wa, 'Mesajul WhatsApp Fond Handicap (Art. 78) a fost copiat!'));
  document.getElementById('btnCopyFuelWa')?.addEventListener('click', () => copyText(lastFuelWa, 'Mesajul WhatsApp Acciză Motorină a fost copiat!'));

  // Inițializare calcule la pornire
  recalcFiscal2026();
  recalcStaffVsAuto();
  recalcBuildingTax460();
  recalcArt78AndFuel();
  loadBuildingCounties();
  runUnifiedDiagnostic();
  runLegea72Calc();
  runFnuassCalc();

  window.addEventListener('atelier:module-changed', (e) => {
    if (e.detail && e.detail.module === 'unused') {
      loadUnusedClientPicker();
      loadBuildingCounties();
    }
  });
});
