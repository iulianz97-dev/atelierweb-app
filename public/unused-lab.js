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
  // 2. CALCULATOR COST ANGAJAT (BRUT->NET + CAM 2.25%) VS. AUTOMATIZARE
  // =========================================================================
  let lastRoiPitchText = '';
  function recalcStaffVsAuto() {
    const brut = Math.max(0, Number(document.getElementById('unStaffBrut')?.value) || 0);
    const count = Math.max(1, Number(document.getElementById('unStaffCount')?.value) || 1);
    const autoSetup = Math.max(0, Number(document.getElementById('unAutoSetup')?.value) || 0);
    const autoMrr = Math.max(0, Number(document.getElementById('unAutoMrr')?.value) || 0);

    const cas = Math.round(brut * 0.25);
    const cass = Math.round(brut * 0.10);
    const imp = Math.round(Math.max(0, brut - cas - cass) * 0.10);
    const net = Math.max(0, brut - cas - cass - imp);
    const cam = Math.round(brut * 0.0225);
    const costTotalAngajatLuna = (brut + cam) * count;
    const costTotalAn = costTotalAngajatLuna * 12;
    const costAutoAn = autoSetup + autoMrr * 12;
    const economieAn = Math.max(0, costTotalAn - costAutoAn);
    const paybackDays = costTotalAngajatLuna > autoMrr
      ? Math.max(1, Math.ceil((autoSetup / ((costTotalAngajatLuna - autoMrr) / 30))))
      : 0;

    lastRoiPitchText =
      `Ca idee rapidă de calcul: ${count} post(uri) de recepție/operator la salariul brut de ${fmt(brut)} LEI vă costă firma ${fmt(costTotalAngajatLuna)} LEI/lună (≈ ${fmt(costTotalAn)} LEI/an, cu taxe și CAM 2,25%). ` +
      `Automatizarea completă (Bot WhatsApp + programări + notificări 24/7) este ${fmt(autoSetup)} LEI setup + ${fmt(autoMrr)} LEI/lună → investiția se amortizează în aprox. ${paybackDays} zile și vă eliberează ~${fmt(economieAn)} LEI/an!`;

    const out = document.getElementById('unStaffResult');
    if (out) {
      out.innerHTML = `
        <div class="unused-kpi-row">
          <div class="unused-kpi"><span>Cost real firmă / lună</span><strong>${fmt(costTotalAngajatLuna)} LEI</strong><small>Net angajat: ${fmt(net)} LEI + CAM ${fmt(cam)} LEI</small></div>
          <div class="unused-kpi"><span>Cost automatizare / an</span><strong>${fmt(costAutoAn)} LEI</strong><small>Setup ${fmt(autoSetup)} + 12×${fmt(autoMrr)} LEI</small></div>
          <div class="unused-kpi"><span>Economie estimată / an</span><strong style="color:#166534">+${fmt(economieAn)} LEI</strong><small>Fără concedii, 24/7, 0 mesaje pierdute</small></div>
          <div class="unused-kpi"><span>Amortizare investiție</span><strong>${paybackDays ? paybackDays + ' zile' : '—'}</strong><small>Argument direct în ofertă/apel</small></div>
        </div>
        <div class="unused-subcard" style="margin-top:12px">
          <div class="micro-eyebrow" style="margin-bottom:4px">ARGUMENT GATA DE TRIMIS PE WHATSAPP</div>
          <div style="font-size:13px">${esc(lastRoiPitchText)}</div>
        </div>
      `;
    }
  }

  ['unStaffBrut', 'unStaffCount', 'unAutoSetup', 'unAutoMrr'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', recalcStaffVsAuto);
  });
  document.getElementById('btnCopyStaffPitch')?.addEventListener('click', () => {
    copyText(lastRoiPitchText, 'Argumentul ROI (Angajat vs. Automatizare) a fost copiat!');
  });

  // =========================================================================
  // 3. CALCULATOR DEPOZIT, IMPOZIT CLĂDIRE NEREZIDENȚIALĂ & STOC MINIM SMART
  // =========================================================================
  function recalcWarehouse() {
    const valCladire = Math.max(0, Number(document.getElementById('unWhVal')?.value) || 0);
    const cotaImp = Math.max(0, Number(document.getElementById('unWhImpRate')?.value) || 1.3);
    const mp = Math.max(1, Number(document.getElementById('unWhMp')?.value) || 200);
    const chirieUtil = Math.max(0, Number(document.getElementById('unWhOps')?.value) || 0);
    const paleti = Math.max(1, Number(document.getElementById('unWhPallets')?.value) || 80);
    const vanzZi = Math.max(0, Number(document.getElementById('unWhDailySales')?.value) || 0);
    const leadTime = Math.max(1, Number(document.getElementById('unWhLeadDays')?.value) || 7);

    const impAn = Math.round(valCladire * (cotaImp / 100));
    const costLunaTotal = Math.round(impAn / 12) + chirieUtil;
    const costPerMp = costLunaTotal / mp;
    const costPerPalet = costLunaTotal / paleti;
    const stocSiguranta = Math.ceil(vanzZi * leadTime * 0.35);
    const pragReorder = Math.ceil(vanzZi * leadTime) + stocSiguranta;

    const out = document.getElementById('unWarehouseResult');
    if (out) {
      out.innerHTML = `
        <div class="unused-kpi-row">
          <div class="unused-kpi"><span>Impozit clădire depozit / an</span><strong>${fmt(impAn)} LEI</strong><small>Cota ${cotaImp}% (nerezidențial PJ)</small></div>
          <div class="unused-kpi"><span>Cost depozitare / palet / lună</span><strong>${fmtDec(costPerPalet)} LEI</strong><small>${fmtDec(costPerMp)} LEI / mp / lună</small></div>
          <div class="unused-kpi"><span>Prag Alertă Stoc Minim</span><strong>${fmt(pragReorder)} buc</strong><small>Include stoc siguranță ${fmt(stocSiguranta)} buc</small></div>
          <div class="unused-kpi"><span>Potențial Upsell Client</span><strong>InvenTree + QR</strong><small>2.500–5.000 LEI + 350 LEI/l MRR</small></div>
        </div>
      `;
    }
  }

  ['unWhVal', 'unWhImpRate', 'unWhMp', 'unWhOps', 'unWhPallets', 'unWhDailySales', 'unWhLeadDays'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', recalcWarehouse);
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

  // Inițializare calcule la pornire
  recalcFiscal2026();
  recalcStaffVsAuto();
  recalcWarehouse();

  window.addEventListener('atelier:module-changed', (e) => {
    if (e.detail && e.detail.module === 'unused') {
      loadUnusedClientPicker();
    }
  });
});
