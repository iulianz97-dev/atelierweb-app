'use strict';

/**
 * Atelier Web — Growth Weapons Engine (v5.0)
 * 1. Interactive Revenue-Leak Calculator + Self-Signing Offer Block + Live View Telemetry Radar
 * 2. Self-Service Client Portal (/portal/<token>) — livrare transparentă, încărcare materiale & upsell 1-click
 * 3. Upsell & MRR Opportunity Analyzer pentru portofoliul de clienți activi
 */

function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatLei(n) {
  return `${Math.round(Number(n) || 0).toLocaleString('ro-RO')} LEI`;
}

/**
 * Generează blocul interactiv (Calculator pierderi LEI + Configurator + Acceptare Online 1-Click + Radar Telemetrie)
 * care se injectează direct în pagina de ofertă /oferte/<slug>/index.html.
 */
function buildInteractiveOfferAddons({ offerSlug, lead = {}, allServices = [], selectedIds = [], totalOneTime = 1900, totalMrr = 350 }) {
  const firmName = lead.numeFirma || 'firma dvs.';
  const d = String(lead.domeniu || '').toLowerCase();
  const avgTicket = /construct|mobil|instal|clinic|stomat|auto/.test(d) ? 450 : /salon|coafor|beauty|estet|restaurant/.test(d) ? 180 : 300;
  const lostLeadsMonth = /salon|beauty|restaurant|clinic/.test(d) ? 14 : 9;

  const selectedSet = new Set(selectedIds);
  const catalogJson = JSON.stringify(allServices.map(s => ({
    id: s.id,
    name: s.name,
    category: s.category,
    oneTime: Number(s.oneTime) || 0,
    mrr: Number(s.mrr) || 0,
    checked: selectedSet.has(s.id)
  }))).replace(/</g, '\\u003c');

  return `
    <!-- CALCULATOR INTERACTIV PIERDERI & AMORTIZARE (ROI) -->
    <section class="section no-print" id="roiSection">
      <div class="sec-head">
        <span class="sec-num">ROI</span>
        <h2>CÂT PIERDE ${esc(firmName.toUpperCase())} FĂRĂ SISTEM (ESTIMARE LIVE)</h2>
      </div>
      <div class="roi-calc-box">
        <div class="roi-sliders">
          <div class="roi-slider-row">
            <div class="roi-slider-head"><span>Clienți locali/lună care aleg concurența pe Google</span><strong id="roiValLeads">${lostLeadsMonth} clienți</strong></div>
            <input type="range" id="roiRangeLeads" min="3" max="40" value="${lostLeadsMonth}" />
          </div>
          <div class="roi-slider-row">
            <div class="roi-slider-head"><span>Valoarea medie a unui client / lucrare</span><strong id="roiValTicket">${avgTicket} LEI</strong></div>
            <input type="range" id="roiRangeTicket" min="80" max="2500" step="20" value="${avgTicket}" />
          </div>
          <div class="roi-slider-row">
            <div class="roi-slider-head"><span>Ore/lună pierdute cu programări, oferte manuale &amp; mesaje</span><strong id="roiValHours">14 ore</strong></div>
            <input type="range" id="roiRangeHours" min="4" max="60" value="14" />
          </div>
        </div>
        <div class="roi-result-panel">
          <span class="micro-label">VENIT NEÎNCASAT ESTIMAT</span>
          <div class="roi-big-num" id="roiMonthlyLoss">${formatLei(lostLeadsMonth * avgTicket)} / lună</div>
          <div class="roi-sub-line" id="roiPayback">Investiția se amortizează în aprox. <strong>18 zile</strong></div>
          <div class="roi-sub-line" id="roiTimeSaved">Timp câștigat: <strong>~14 ore/lună</strong> (≈ 2 zile de muncă)</div>
        </div>
      </div>
    </section>

    <!-- CONFIGURATOR LIVE + ACCEPTARE ONLINE 1-CLICK -->
    <section class="section no-print" id="acceptSection">
      <div class="sec-head">
        <span class="sec-num">START</span>
        <h2>PERSONALIZEAZĂ PACHETUL &amp; PORNEȘTE PROIECTUL ONLINE</h2>
      </div>
      <p class="sec-intro">Poți bifa sau debifa opțiunile dorite — totalul se actualizează instant. După confirmare primești automat acces la <strong>Portalul tău privat de client</strong> unde urmărești livrarea pas cu pas.</p>
      <div class="cfg-grid" id="liveCfgGrid"></div>
      <div class="accept-box" id="acceptFormWrap">
        <div class="accept-summary">
          <div><span class="micro-label">TOTAL CONFIGURAT</span><strong id="cfgTotalOne">${formatLei(totalOneTime)}</strong> <span id="cfgTotalMrr" style="color:var(--muted);font-size:13px">${totalMrr ? `+ ${formatLei(totalMrr)} / lună` : ''}</span></div>
          <div style="font-size:12px;color:var(--muted)">Fără plată online acum · Confirmare contractuală &amp; acces portal</div>
        </div>
        <form id="offerAcceptForm" class="accept-form">
          <input type="text" id="accName" required placeholder="Nume și prenume reprezentant *" value="${esc(lead.persoanaContact || '')}" />
          <input type="tel" id="accPhone" required placeholder="Telefon confirmare *" value="${esc(lead.telefon || '')}" />
          <input type="text" id="accCui" placeholder="CUI firmă (opțional)" value="${esc(lead.cui || '')}" />
          <button type="submit" class="btn-outline btn-solid" id="accSubmitBtn">ACCEPT PROPUNEREA &amp; DESCHIDE PORTALUL →</button>
        </form>
        <div id="accStatusMsg" style="margin-top:12px;font-size:13px"></div>
      </div>
    </section>

    <style>
      .roi-calc-box { display:grid; grid-template-columns: 1.25fr 0.75fr; gap:20px; border:1px solid var(--hair); padding:22px; background:var(--soft); }
      .roi-sliders { display:flex; flex-direction:column; gap:14px; }
      .roi-slider-head { display:flex; justify-content:space-between; font-size:12.5px; margin-bottom:5px; }
      .roi-slider-row input[type=range] { width:100%; accent-color: var(--ink); cursor:pointer; }
      .roi-result-panel { background:var(--paper); border:1px solid var(--ink); padding:20px; display:flex; flex-direction:column; justify-content:center; gap:6px; }
      .roi-big-num { font-family:'Barlow Condensed',sans-serif; font-size:34px; font-weight:600; color:var(--brand); line-height:1.05; }
      .roi-sub-line { font-size:12.5px; color:var(--muted); }
      .cfg-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(260px,1fr)); gap:8px; margin-bottom:18px; }
      .cfg-item { display:flex; gap:10px; align-items:flex-start; padding:11px 12px; border:1px solid var(--hair); background:var(--paper); cursor:pointer; font-size:12.5px; }
      .cfg-item.on { border-color:var(--ink); background:var(--soft); }
      .cfg-item strong { display:block; font-size:12.5px; }
      .cfg-item small { color:var(--muted); font-family:monospace; font-size:11.5px; }
      .accept-box { border:1px solid var(--ink); padding:22px; background:var(--soft); }
      .accept-summary { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; padding-bottom:14px; border-bottom:1px solid var(--hair); margin-bottom:16px; }
      .accept-summary strong { font-family:'Barlow Condensed',sans-serif; font-size:26px; letter-spacing:0.04em; }
      .accept-form { display:grid; grid-template-columns:1fr 1fr 0.8fr auto; gap:10px; }
      .accept-form input { height:42px; padding:0 12px; border:1px solid var(--hair); background:#fff; font:inherit; font-size:13px; }
      .accept-form input:focus { outline:none; border-color:var(--ink); }
      @media (max-width:780px) { .roi-calc-box, .accept-form { grid-template-columns:1fr; } }
    </style>

    <script>
      (function(){
        var SLUG = ${JSON.stringify(offerSlug || '')};
        var SERVICES = ${catalogJson};
        var currentOneTime = ${Number(totalOneTime) || 1900};
        var currentMrr = ${Number(totalMrr) || 0};

        // 1. Telemetrie LIVE (Radar Vizualizări, Intenție Reală & De-escaladare din Scroll)
        function sendBeaconEvent(ev, meta) {
          if (!SLUG) return;
          try {
            fetch('/api/public/offer-event', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              keepalive: true,
              body: JSON.stringify({ slug: SLUG, event: ev, meta: meta || {} })
            }).catch(function(){});
          } catch(e){}
        }
        sendBeaconEvent('open', { referrer: document.referrer || '' });
        setTimeout(function(){ sendBeaconEvent('engaged_25s'); }, 25000);
        document.querySelectorAll('a[href*="/sites/"]').forEach(function(a){
          a.addEventListener('click', function(){ sendBeaconEvent('demo_click'); });
        });
        var roiSent = false;
        var lastSecSent = '';
        if ('IntersectionObserver' in window) {
          var obs = new IntersectionObserver(function(entries){
            entries.forEach(function(en){
              if (en.isIntersecting) {
                var secName = en.target.getAttribute('data-track-sec');
                if (secName && secName !== lastSecSent) {
                  lastSecSent = secName;
                  sendBeaconEvent('scroll_section', { section: secName });
                }
              }
            });
          }, { threshold: 0.45 });
          var accEl = document.getElementById('acceptSection');
          var roiEl = document.getElementById('roiSection');
          if (accEl) { accEl.setAttribute('data-track-sec', 'pricing'); obs.observe(accEl); }
          if (roiEl) { roiEl.setAttribute('data-track-sec', 'roi'); obs.observe(roiEl); }
        }

        // 2. Calculator ROI Pierderi
        var rL = document.getElementById('roiRangeLeads');
        var rT = document.getElementById('roiRangeTicket');
        var rH = document.getElementById('roiRangeHours');
        function calcRoi(fromUser) {
          if (!rL || !rT || !rH) return;
          if (fromUser && !roiSent) { roiSent = true; sendBeaconEvent('roi_slider'); }
          var leads = Number(rL.value), ticket = Number(rT.value), hrs = Number(rH.value);
          var monthly = leads * ticket;
          var baseCost = Math.max(900, currentOneTime);
          var days = Math.max(4, Math.min(90, Math.round((baseCost / Math.max(1, monthly)) * 30)));
          document.getElementById('roiValLeads').textContent = leads + ' clienți';
          document.getElementById('roiValTicket').textContent = ticket.toLocaleString('ro-RO') + ' LEI';
          document.getElementById('roiValHours').textContent = hrs + ' ore';
          document.getElementById('roiMonthlyLoss').textContent = monthly.toLocaleString('ro-RO') + ' LEI / lună';
          document.getElementById('roiPayback').innerHTML = 'Investiția se amortizează în aprox. <strong>' + days + ' zile</strong>';
          document.getElementById('roiTimeSaved').innerHTML = 'Timp câștigat: <strong>~' + hrs + ' ore/lună</strong> (≈ ' + Math.max(1, Math.round(hrs / 8)) + ' zile de muncă)';
        }
        if (rL) { [rL, rT, rH].forEach(function(el){ el.addEventListener('input', function(){ calcRoi(true); }); }); calcRoi(false); }

        // 3. Configurator live pachet
        var cfgGrid = document.getElementById('liveCfgGrid');
        function renderCfg() {
          if (!cfgGrid) return;
          currentOneTime = 0; currentMrr = 0;
          cfgGrid.innerHTML = SERVICES.map(function(s, i){
            if (s.checked) { currentOneTime += s.oneTime; currentMrr += s.mrr; }
            return '<label class="cfg-item ' + (s.checked ? 'on' : '') + '">' +
              '<input type="checkbox" data-i="' + i + '" ' + (s.checked ? 'checked' : '') + ' />' +
              '<div><strong>' + s.name.replace(/</g,'&lt;') + '</strong>' +
              '<small>' + (s.oneTime ? s.oneTime.toLocaleString('ro-RO') + ' LEI' : s.mrr + ' LEI / lună') + '</small></div></label>';
          }).join('');
          document.getElementById('cfgTotalOne').textContent = currentOneTime.toLocaleString('ro-RO') + ' LEI';
          document.getElementById('cfgTotalMrr').textContent = currentMrr ? '+ ' + currentMrr.toLocaleString('ro-RO') + ' LEI / lună' : '';
          calcRoi();
          cfgGrid.querySelectorAll('input[type=checkbox]').forEach(function(chk){
            chk.addEventListener('change', function(){
              SERVICES[Number(chk.dataset.i)].checked = chk.checked;
              sendBeaconEvent('config_change', { oneTime: currentOneTime, mrr: currentMrr });
              renderCfg();
            });
          });
        }
        renderCfg();

        // 4. Acceptare online 1-click -> Conversie automată în Client Activ + Portal Client
        var form = document.getElementById('offerAcceptForm');
        if (form) {
          form.addEventListener('submit', async function(e){
            e.preventDefault();
            var btn = document.getElementById('accSubmitBtn');
            var msg = document.getElementById('accStatusMsg');
            btn.disabled = true; btn.textContent = 'Se confirmă...';
            try {
              var chosen = SERVICES.filter(function(s){ return s.checked; });
              var res = await fetch('/api/public/offer-accept', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  slug: SLUG,
                  contactName: document.getElementById('accName').value.trim(),
                  phone: document.getElementById('accPhone').value.trim(),
                  cui: document.getElementById('accCui').value.trim(),
                  services: chosen,
                  oneTimeValue: currentOneTime,
                  mrrValue: currentMrr
                })
              });
              var data = await res.json();
              if (!res.ok || !data.success) throw new Error(data.error || 'Eroare confirmare');
              msg.style.color = '#166534';
              msg.innerHTML = '<strong>Propunere acceptată cu succes!</strong> Cod confirmare: <code>' + (data.receiptHash || '').slice(0, 12) + '</code>. ' +
                (data.portalUrl ? '<br/><a href="' + data.portalUrl + '" class="btn-outline btn-solid" style="margin-top:10px">Deschide Portalul Tău de Client →</a>' : '');
              btn.textContent = '✓ PROPUNERE ACCEPTATĂ';
            } catch (err) {
              msg.style.color = '#991B1B';
              msg.textContent = err.message || 'Eroare la trimitere.';
              btn.disabled = false; btn.textContent = 'ACCEPT PROPUNEREA & DESCHIDE PORTALUL →';
            }
          });
        }
      })();
    </script>
  `;
}

/**
 * Portal privat Auto-Servire Client (/portal/<token>)
 * Elimină 80% din telefoanele "când e gata?" și colectarea manuală de poze/texte + generează Upsell-uri automate!
 */
function renderClientPortalHtml(client, catalogServices = [], agency = {}, extra = {}) {
  const CHECK_LABELS = [
    ['contractSemnat', 'Contract & confirmare'],
    ['avansIncasat', 'Avans / activare proiect'],
    ['materialePrimite', 'Logo, poze & texte primite'],
    ['sitePublicat', 'Site publicat pe domeniu'],
    ['gdprAnpcVerificat', 'Conformitate GDPR & ANPC SAL'],
    ['cyber10Activat', 'Cybersecurity 10/10 & Backup'],
    ['seoLocalSetat', 'SEO Tehnic & Google Maps'],
    ['automatizariTestate', 'Automatizări testate live']
  ];
  const ch = client.checklist || {};
  const doneCount = CHECK_LABELS.filter(([k]) => Boolean(ch[k])).length;
  const pct = Math.round((doneCount / CHECK_LABELS.length) * 100);

  const ownedIds = new Set((client.services || []).map(s => s.id));
  const upsellCandidates = catalogServices.filter(s => !ownedIds.has(s.id)).slice(0, 6);
  const r = client.renewals || {};
  const mat = client.clientMaterials || {};
  const paymentLocked = Boolean(extra.paymentGateEnabled && client.paymentState === 'SIGNED_UNPAID');
  const slaBlocked = extra.sla && extra.sla.slaStatus === 'BLOCKED_BY_CLIENT';
  const contracts = Array.isArray(extra.contracts) ? extra.contracts : [];

  return `<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Portal Client — ${esc(client.numeFirma)} | Atelier Web</title>
  <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;500;600&family=Inter:wght@300;400;500;600&display=swap" rel="stylesheet" />
  <style>
    :root { --stone:#E8E5E0; --paper:#FFFFFF; --soft:#F6F5F2; --ink:#141414; --muted:#6F6A63; --hair:#DCD8D1; --ok:#166534; }
    * { box-sizing:border-box; margin:0; padding:0; }
    body { background:var(--stone); color:var(--ink); font-family:'Inter',system-ui,sans-serif; font-size:14px; line-height:1.55; padding:28px 16px 56px; }
    .wrap { max-width:980px; margin:0 auto; background:var(--paper); border:1px solid var(--hair); padding:40px 44px; box-shadow:0 20px 50px rgba(20,20,20,0.07); }
    .top { display:flex; justify-content:space-between; align-items:flex-end; border-bottom:1px solid var(--ink); padding-bottom:20px; margin-bottom:28px; flex-wrap:wrap; gap:14px; }
    .micro { display:block; font-family:'Barlow Condensed',sans-serif; font-size:11px; letter-spacing:0.18em; color:var(--muted); text-transform:uppercase; }
    h1 { font-family:'Barlow Condensed',sans-serif; font-size:36px; font-weight:500; letter-spacing:0.08em; text-transform:uppercase; line-height:1.06; }
    h2 { font-family:'Barlow Condensed',sans-serif; font-size:18px; font-weight:500; letter-spacing:0.14em; text-transform:uppercase; margin-bottom:12px; padding-bottom:8px; border-bottom:1px solid var(--hair); }
    .status-pill { font-family:'Barlow Condensed',sans-serif; letter-spacing:0.14em; text-transform:uppercase; padding:6px 14px; border:1px solid var(--ink); background:var(--ink); color:#fff; font-size:13px; }
    .prog-bar { height:6px; background:var(--soft); border:1px solid var(--hair); margin:10px 0 18px; }
    .prog-fill { height:100%; background:var(--ink); width:${pct}%; }
    .grid-2 { display:grid; grid-template-columns:1fr 1fr; gap:20px; margin-bottom:26px; }
    .box { border:1px solid var(--hair); padding:20px; background:var(--soft); }
    .step-list { list-style:none; display:flex; flex-direction:column; gap:7px; }
    .step-list li { display:flex; justify-content:space-between; padding:7px 10px; background:#fff; border:1px solid var(--hair); font-size:13px; }
    .step-list li.done { border-left:3px solid var(--ok); }
    .kv { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
    .kv div { background:#fff; border:1px solid var(--hair); padding:10px 12px; }
    .kv span { display:block; font-size:10.5px; text-transform:uppercase; color:var(--muted); }
    .field { display:flex; flex-direction:column; gap:5px; margin-bottom:11px; }
    label { font-size:12px; font-weight:500; }
    input, textarea { width:100%; padding:9px 11px; border:1px solid var(--hair); background:#fff; font:inherit; font-size:13px; }
    input:focus, textarea:focus { outline:none; border-color:var(--ink); }
    .btn { display:inline-flex; align-items:center; justify-content:center; padding:10px 18px; border:1px solid var(--ink); background:var(--ink); color:#fff; font-family:'Barlow Condensed',sans-serif; font-size:13px; letter-spacing:0.15em; text-transform:uppercase; cursor:pointer; text-decoration:none; }
    .btn:hover { background:#333; }
    .btn-out { background:#fff; color:var(--ink); }
    .btn-out:hover { background:var(--ink); color:#fff; }
    .upsell-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(260px,1fr)); gap:12px; }
    .up-card { border:1px solid var(--hair); background:#fff; padding:16px; display:flex; flex-direction:column; gap:8px; justify-content:space-between; }
    .up-card strong { font-size:13.5px; }
    .up-card p { font-size:12px; color:var(--muted); }
    .up-price { font-family:monospace; font-size:12.5px; font-weight:600; }
    .msg { font-size:13px; margin-top:10px; min-height:18px; }
    .tool-tabs { display:flex; flex-wrap:wrap; gap:6px; margin-bottom:14px; }
    .tool-tab { padding:7px 12px; border:1px solid var(--hair); background:#fff; color:var(--ink); font-family:'Barlow Condensed',sans-serif; font-size:12.5px; letter-spacing:0.1em; text-transform:uppercase; cursor:pointer; }
    .tool-tab.active { background:var(--ink); color:#fff; border-color:var(--ink); }
    .tool-panel { display:none; }
    .tool-panel.active { display:block; }
    .doc-preview { background:#fff; border:1px solid var(--hair); padding:16px; font-family:ui-monospace,Consolas,monospace; font-size:12.5px; white-space:pre-wrap; max-height:340px; overflow:auto; margin-top:12px; line-height:1.55; }
    .pill-ok { display:inline-block; padding:2px 8px; background:#dcfce7; color:#166534; font-size:11px; font-weight:700; text-transform:uppercase; }
    .pill-bad { display:inline-block; padding:2px 8px; background:#fee2e2; color:#991b1b; font-size:11px; font-weight:700; text-transform:uppercase; }
    .pill-warn { display:inline-block; padding:2px 8px; background:#fef3c7; color:#92400e; font-size:11px; font-weight:700; text-transform:uppercase; }
    select { width:100%; padding:9px 11px; border:1px solid var(--hair); background:#fff; font:inherit; font-size:13px; }
    @media (max-width:740px) { .wrap { padding:24px 18px; } .grid-2 { grid-template-columns:1fr; } }
  </style>
</head>
<body>
  <main class="wrap">
    <header class="top">
      <div>
        <span class="micro">PORTAL PRIVAT CLIENT · ${esc(agency.denumire || 'ATELIER WEB')}</span>
        <h1>${esc(client.numeFirma)}</h1>
        <div style="color:var(--muted);font-size:13px;margin-top:4px">${esc(client.pachet || 'Servicii digitale')} ${client.websiteUrl ? `· <a href="${esc(client.websiteUrl)}" target="_blank" style="color:var(--ink)">${esc(client.websiteUrl)}</a>` : ''}</div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
        <div class="status-pill">${esc(client.statusClient || 'Activ')} · ${pct}% LIVRAT</div>
        <a href="/client/logout" style="font-size:11.5px;color:var(--muted);text-decoration:none;border-bottom:1px solid var(--hair)">Ieșire / Schimbă cont</a>
      </div>
    </header>

    <div class="prog-bar"><div class="prog-fill"></div></div>

    ${paymentLocked ? `
    <div class="box" style="margin-bottom:22px;border-color:#92400E;border-left:4px solid #92400E;background:#FFFBEB">
      <strong style="display:block;font-size:14px;margin-bottom:6px">PORTAL ÎN MOD PREVIZUALIZARE — DATE PLATĂ AVANS (PROFORMĂ 50%)</strong>
      <p style="font-size:13px;color:#52525b;margin-bottom:10px">Propunerea a fost acceptată cu amprentă imutabilă <code>${esc((client.receiptHash || '').slice(0, 14))}</code> (Total: <strong>${formatLei(client.oneTimeValue)}</strong>${client.mrrValue ? ' + ' + formatLei(client.mrrValue) + '/lună' : ''}). Imediat ce avansul este confirmat, portalul se deblochează automat și pornește livrarea.</p>
      <div class="kv">
        <div><span>Avans de plată (50%)</span><strong>${formatLei(Math.round((Number(client.oneTimeValue) || 0) * 0.5) || Number(client.oneTimeValue) || 0)}</strong></div>
        <div><span>Referință plată</span><strong>Avans ${esc(client.numeFirma)}</strong></div>
        <div><span>Beneficiar</span><strong>${esc(agency.denumire || 'Atelier Web')}</strong></div>
        <div><span>IBAN / Contact confirmare</span><strong>${esc(agency.iban || agency.telefon || agency.email || 'Confirmă pe WhatsApp cu echipa')}</strong></div>
      </div>
    </div>` : ''}

    ${slaBlocked ? `
    <div class="box" style="margin-bottom:22px;border-color:#991B1B;border-left:4px solid #991B1B;background:#FEF2F2">
      <strong style="display:block;font-size:14px;margin-bottom:4px">PROIECT ÎN AȘTEPTARE MATERIALE (SLA ÎNGHEȚAT)</strong>
      <p style="font-size:13px;color:#52525b">Cronometrul de livrare este în pauză până primim datele lipsă (CUI, program, servicii/poze) mai jos. Imediat ce le trimiți, livrarea repornește automat.</p>
    </div>` : ''}

    <div class="grid-2">
      <section class="box">
        <h2>01 / PROGRES LIVRARE LIVE (${doneCount}/${CHECK_LABELS.length})</h2>
        <ul class="step-list">
          ${CHECK_LABELS.map(([k, lbl]) => `
            <li class="${ch[k] ? 'done' : ''}">
              <span>${esc(lbl)}</span>
              <strong>${ch[k] ? '✓ Gata' : 'În curs'}</strong>
            </li>
          `).join('')}
        </ul>
      </section>

      <section class="box">
        <h2>02 / STATUS TEHNIC &amp; SCADENȚE</h2>
        <div class="kv" style="margin-bottom:14px">
          <div><span>Expirare Domeniu</span><strong>${esc(r.domainExpiry || '—')}</strong></div>
          <div><span>Certificat SSL</span><strong>${esc(r.sslExpiry || 'Activ')}</strong></div>
          <div><span>Hosting / Server</span><strong>${esc(r.hostingExpiry || '—')}</strong></div>
          <div><span>Abonament Lunar</span><strong>${client.mrrValue ? formatLei(client.mrrValue) + '/lună' : 'Neactivat'}</strong></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${client.demoUrl ? `<a class="btn btn-out" href="${esc(client.demoUrl)}" target="_blank">Vezi Demo Site →</a>` : ''}
          ${client.offerUrl ? `<a class="btn btn-out" href="${esc(client.offerUrl)}" target="_blank">Vezi Oferta Semnată</a>` : ''}
        </div>
      </section>
    </div>

    <section class="box" style="margin-bottom:26px">
      <h2>03 / TRIMITE MATERIALE &amp; MODIFICĂRI DIRECT ÎN STUDIO</h2>
      ${paymentLocked ? `<p style="font-size:13px;color:#92400E;margin-bottom:10px"><em>Formularul de upload se deblochează automat la confirmarea avansului (status actual: SIGNED_UNPAID).</em></p>` : `<p style="font-size:13px;color:var(--muted);margin-bottom:14px">Trimite aici programul, lista actualizată de servicii/prețuri, link-uri cu poze (Google Drive / Facebook) sau orice cerere de modificare — intră direct în fișa proiectului tău fără mesaje pierdute.</p>`}
      <form id="portalMatForm">
        <div class="grid-2" style="margin-bottom:0">
          <div class="field"><label>CUI / Date facturare</label><input type="text" id="pmCui" value="${esc(mat.cui || client.cui || '')}" placeholder="RO12345678" ${paymentLocked ? 'disabled' : ''} /></div>
          <div class="field"><label>Program de lucru</label><input type="text" id="pmSchedule" value="${esc(mat.schedule || '')}" placeholder="Luni–Vineri 09:00–18:00" ${paymentLocked ? 'disabled' : ''} /></div>
        </div>
        <div class="grid-2" style="margin-bottom:0">
          <div class="field"><label>Număr dedicat Bot WhatsApp (SIM/eSIM programări)</label><input type="text" id="pmWaDedicated" value="${esc(mat.whatsappDedicated || '')}" placeholder="Ex: 07xx xxx xxx (cartelă separată pt. bot)" ${paymentLocked ? 'disabled' : ''} /></div>
          <div class="field"><label>Email Google Calendar / Cont Facturare (SmartBill/Oblio)</label><input type="text" id="pmCalEmail" value="${esc(mat.calendarEmail || '')}" placeholder="Ex: programari@firma.ro / SmartBill" ${paymentLocked ? 'disabled' : ''} /></div>
        </div>
        <div class="field"><label>Servicii &amp; prețuri de afișat pe site / bot</label><textarea id="pmServices" rows="3" placeholder="Ex: Tuns damă 90 LEI, Vopsit 220 LEI..." ${paymentLocked ? 'disabled' : ''}>${esc(mat.servicesText || '')}</textarea></div>
        <div class="field"><label>Link poze / logo / Certificat ONRC (pt. verificare Meta Business)</label><textarea id="pmNotes" rows="2" placeholder="Link Google Drive / Facebook cu poze sau detalii modificare..." ${paymentLocked ? 'disabled' : ''}>${esc(mat.notes || '')}</textarea></div>
        <button type="submit" class="btn" id="pmSubmitBtn" ${paymentLocked ? 'disabled' : ''}>${paymentLocked ? 'Blocat până la confirmarea plății' : 'Trimite în Studio →'}</button>
        <div class="msg" id="pmMsg"></div>
      </form>
    </section>

    ${contracts.length ? `
    <section class="box" style="margin-bottom:26px">
      <h2>03B / DOVADĂ IMUTABILĂ SHA-256 &amp; ACTE ADIȚIONALE (${contracts.length})</h2>
      <ul class="step-list">
        ${contracts.map(sn => `
          <li class="done">
            <span><strong>${esc(sn.type || 'CONTRACT')}</strong> · ${new Date(sn.acceptedAt).toLocaleDateString('ro-RO')} · ${formatLei(sn.oneTimeValue)}${sn.mrrValue ? ' + ' + formatLei(sn.mrrValue) + '/l' : ''}</span>
            <code style="font-size:11px">SHA: ${esc((sn.sha256 || '').slice(0, 12))}${sn.parentHash ? ' ← ' + esc(sn.parentHash.slice(0, 8)) : ''}</code>
          </li>
        `).join('')}
      </ul>
    </section>` : ''}

    <section class="box" style="margin-bottom:26px;border-color:var(--ink)">
      <h2>04 / BIROUL TĂU DIGITAL — ACTE TIP &amp; UNELTE ZILNICE (1-CLICK)</h2>
      <p style="font-size:13px;color:var(--muted);margin-bottom:14px">Unelte simple și repetitive pre-completate automat cu datele firmei <strong>${esc(client.numeFirma)}</strong> (${esc(client.cui || 'CUI')}) — ca să nu mai refaci aceleași acte în Word de fiecare dată.</p>

      <div class="tool-tabs" role="tablist">
        <button type="button" class="tool-tab active" data-ptab="docs">1. 📄 Acte Tip (PDF 1-Click)</button>
        <button type="button" class="tool-tab" data-ptab="anaf">2. 🔍 Verificare Partener ANAF</button>
        <button type="button" class="tool-tab" data-ptab="tva">3. 🧮 Calculator TVA &amp; Adaos</button>
        <button type="button" class="tool-tab" data-ptab="wa">4. 💬 Link WhatsApp &amp; Mesaje Rapide</button>
      </div>

      <!-- TAB 1: GENERATOR ACTE TIP PRE-COMPLETATE -->
      <div class="tool-panel active" data-ppanel="docs">
        <div class="grid-2" style="margin-bottom:8px">
          <div class="field">
            <label>Alege actul de generat (datele firmei tale intră automat)</label>
            <select id="cdDocKey">
              <option value="imputernicire">Împuternicire / Delegație (Primărie, ANAF, Bancă, Curier)</option>
              <option value="adeverinta-salariat">Adeverință de Salariat (Bancă, Medic, Grădiniță)</option>
              <option value="cerere-concediu">Cerere de Concediu de Odihnă (Angajați)</option>
              <option value="pv-predare-primire">Proces-Verbal Predare-Primire (Echipamente / Lucrări)</option>
              <option value="oferta-comerciala">Ofertă Comercială / Deviz Rapid către Client</option>
              <option value="notificare-plata">Notificare / Somație Plată Factură Restantă</option>
              <option value="ordin-deplasare">Ordin de Deplasare (Delegație Contabilitate)</option>
              <option value="acord-marketing">Acord GDPR Marketing Clienți (de printat la recepție)</option>
              <option value="nota-informare-gdpr">Notă de Informare GDPR Clienți</option>
            </select>
          </div>
          <div class="field">
            <label>Reprezentant firmă (semnatar)</label>
            <input type="text" id="cdFirmRep" value="${esc(client.persoanaContact || '')}" placeholder="Nume administrator" />
          </div>
        </div>
        <div id="cdDynamicFields" class="grid-2" style="margin-bottom:8px"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <button type="button" class="btn" id="btnCdGenerate">Generează Act →</button>
          <button type="button" class="btn btn-out" id="btnCdCopy">Copiază Text</button>
          <button type="button" class="btn btn-out" id="btnCdPrint">Printează / Salvează PDF</button>
        </div>
        <div id="cdOutputWrap" style="display:none">
          <div class="doc-preview" id="cdOutputText"></div>
        </div>
        <div class="msg" id="cdMsg"></div>
      </div>

      <!-- TAB 2: VERIFICARE RAPIDĂ PARTENER / FURNIZOR ÎN ANAF v9 -->
      <div class="tool-panel" data-ppanel="anaf">
        <p style="font-size:13px;color:var(--muted);margin-bottom:10px">Verifică în 1 secundă orice furnizor sau client nou în registrul oficial <strong>ANAF v9</strong> (Plătitor TVA, TVA la încasare, e-Factura, risc Inactiv Fiscal Art. 11).</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end">
          <div class="field" style="flex:1;min-width:220px;margin-bottom:0">
            <label>CUI partener / furnizor</label>
            <input type="text" id="cdAnafCui" placeholder="Ex: RO14399840 sau 14399840" />
          </div>
          <button type="button" class="btn" id="btnCdAnafCheck">Verifică în ANAF →</button>
        </div>
        <div id="cdAnafOut" style="margin-top:12px"></div>
      </div>

      <!-- TAB 3: CALCULATOR TVA & ADAOS COMERCIAL -->
      <div class="tool-panel" data-ppanel="tva">
        <div class="grid-2" style="margin-bottom:10px">
          <div class="field"><label>Sumă introdusă (LEI)</label><input type="number" id="cdTvaSum" value="1000" step="10" min="0" /></div>
          <div class="field"><label>Cotă TVA (%)</label>
            <select id="cdTvaRate">
              <option value="19" selected>19% (Standard)</option>
              <option value="9">9% (HoReCa / Alimente / Locuințe)</option>
              <option value="5">5% (Cărți / Cultură)</option>
              <option value="0">0% (Neplătitor TVA)</option>
            </select>
          </div>
          <div class="field"><label>Direcție calcul</label>
            <select id="cdTvaDir">
              <option value="add" selected>Sumă FĂRĂ TVA → adaugă TVA</option>
              <option value="extract">Sumă CU TVA inclus → extrage TVA</option>
            </select>
          </div>
          <div class="field"><label>Adaos comercial dorit (% — opțional)</label><input type="number" id="cdMarkup" value="30" min="0" /></div>
        </div>
        <div class="kv" id="cdTvaOut"></div>
      </div>

      <!-- TAB 4: GENERATOR LINK WHATSAPP & MESAJE RAPIDE -->
      <div class="tool-panel" data-ppanel="wa">
        <div class="grid-2" style="margin-bottom:10px">
          <div class="field"><label>Telefon WhatsApp firmă</label><input type="text" id="cdWaPhone" value="${esc(client.telefon || '')}" placeholder="07xx xxx xxx" /></div>
          <div class="field"><label>Mesaj pre-completat pentru clienții tăi</label><input type="text" id="cdWaText" value="Bună ziua! Doresc o programare / ofertă la ${esc(client.numeFirma)}." /></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px">
          <input type="text" id="cdWaLinkOut" readonly style="flex:1;min-width:220px;background:#fff;font-family:monospace;font-size:12px" />
          <button type="button" class="btn btn-out" id="btnCdCopyWaLink">Copiază Link</button>
          <a class="btn" id="btnCdTestWaLink" href="#" target="_blank" rel="noopener">Testează ↗</a>
        </div>
        <div style="font-size:12px;font-weight:600;margin-bottom:6px;text-transform:uppercase;color:var(--muted)">Mesaje repetitive gata de copiat pe WhatsApp (personalizate pe firma ta)</div>
        <div style="display:flex;flex-direction:column;gap:8px" id="cdQuickMsgs"></div>
      </div>
    </section>

    <section class="box" style="margin-bottom:26px">
      <h2>05 / FEEDBACK &amp; RECENZIE RAPIDĂ</h2>
      <p style="font-size:13px;color:var(--muted);margin-bottom:10px">Cum evaluați colaborarea cu echipa noastră până acum?</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${[5, 4, 3, 2, 1].map(n => `<button type="button" class="btn btn-out" style="padding:7px 12px" data-rate-stars="${n}">${'★'.repeat(n)} (${n})</button>`).join('')}
      </div>
      <div class="msg" id="rateMsg"></div>
    </section>

    ${upsellCandidates.length ? `
    <section class="box">
      <h2>06 / ACTIVEAZĂ SERVICII &amp; AUTOMATIZĂRI NOI (1-CLICK)</h2>
      <div class="upsell-grid">
        ${upsellCandidates.map(s => `
          <div class="up-card">
            <div>
              <strong>${esc(s.name)}</strong>
              <p>${esc(s.desc)}</p>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:8px">
              <span class="up-price">${s.oneTime ? formatLei(s.oneTime) : formatLei(s.mrr) + '/lună'}</span>
              <button type="button" class="btn btn-out" style="padding:6px 12px;font-size:11.5px" data-req-upsell="${esc(s.id)}" data-req-name="${esc(s.name)}">Solicită →</button>
            </div>
          </div>
        `).join('')}
      </div>
      <div class="msg" id="upMsg"></div>
    </section>` : ''}
  </main>
  <script>
    var TOKEN = ${JSON.stringify(client.portalToken || '')};
    document.getElementById('portalMatForm')?.addEventListener('submit', async function(e){
      e.preventDefault();
      var btn = document.getElementById('pmSubmitBtn'), msg = document.getElementById('pmMsg');
      btn.disabled = true; btn.textContent = 'Se trimite...';
      try {
        var r = await fetch('/api/public/portal/' + encodeURIComponent(TOKEN) + '/materials', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            cui: document.getElementById('pmCui').value.trim(),
            schedule: document.getElementById('pmSchedule').value.trim(),
            whatsappDedicated: document.getElementById('pmWaDedicated').value.trim(),
            calendarEmail: document.getElementById('pmCalEmail').value.trim(),
            servicesText: document.getElementById('pmServices').value.trim(),
            notes: document.getElementById('pmNotes').value.trim()
          })
        });
        var d = await r.json();
        if (!r.ok || !d.success) throw new Error(d.error || 'Eroare');
        msg.style.color = '#166534';
        msg.textContent = 'Materialele au fost salvate și echipa Atelier Web a fost notificată instant!';
      } catch(err) {
        msg.style.color = '#991B1B'; msg.textContent = err.message;
      }
      btn.disabled = false; btn.textContent = 'Trimite în Studio →';
    });

    document.querySelectorAll('[data-rate-stars]').forEach(function(b){
      b.addEventListener('click', async function(){
        var stars = Number(b.dataset.rateStars);
        var msg = document.getElementById('rateMsg');
        try {
          var r = await fetch('/api/public/portal/' + encodeURIComponent(TOKEN) + '/feedback', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ stars: stars })
          });
          var d = await r.json();
          if (r.ok && d.success && msg) {
            msg.style.color = '#166534';
            msg.innerHTML = stars >= 4
              ? 'Mulțumim mult pentru cele ' + stars + '★! Ne ajută enorm o recenzie scurtă pe Google Maps.'
              : 'Îți mulțumim sincer pentru feedback! Administratorul a primit alerta internă și te contactează azi să remediem imediat.';
          }
        } catch(e){}
      });
    });

    document.querySelectorAll('[data-req-upsell]').forEach(function(b){
      b.addEventListener('click', async function(){
        b.disabled = true; b.textContent = 'Trimis ✓';
        var msg = document.getElementById('upMsg');
        try {
          var r = await fetch('/api/public/portal/' + encodeURIComponent(TOKEN) + '/upsell', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ serviceId: b.dataset.reqUpsell, serviceName: b.dataset.reqName })
          });
          var d = await r.json();
          if (r.ok && d.success && msg) {
            msg.style.color = '#166534';
            msg.textContent = 'Solicitarea pentru „' + b.dataset.reqName + '” a fost trimisă! Te contactăm azi.';
          }
        } catch(e){}
      });
    });

    // ====== 04 / BIROUL TĂU DIGITAL CLIENT (ACTE TIP, ANAF, TVA, WHATSAPP) ======
    var CLIENT_NAME = ${JSON.stringify(client.numeFirma || '')};
    var DOC_FIELDS = {
      'imputernicire': [
        { k:'nume', l:'Nume persoană împuternicită', p:'Ex: Popescu Andrei' },
        { k:'act_identitate', l:'CI / Serie & Număr', p:'Ex: CI seria VN nr. 123456' },
        { k:'institutie', l:'Instituție / Partener', p:'Ex: Primăria / ANAF / Bancă / Curier' },
        { k:'obiect', l:'Pentru ce este împuternicit', p:'Ex: depunere și ridicare documente' }
      ],
      'adeverinta-salariat': [
        { k:'nume', l:'Nume salariat', p:'Ex: Ionescu Maria' },
        { k:'act_identitate', l:'CI / CNP', p:'Ex: CI seria VN nr. 654321' },
        { k:'functie', l:'Funcția', p:'Ex: Tehnician / Consilier vânzări' },
        { k:'data_angajare', l:'Data angajării', p:'Ex: 01.03.2024' },
        { k:'durata_cim', l:'Durată CIM', p:'nedeterminată' },
        { k:'scop', l:'Îi servește la', p:'Ex: medicul de familie / bancă / grădiniță' }
      ],
      'cerere-concediu': [
        { k:'nume', l:'Nume angajat', p:'Ex: Ionescu Maria' },
        { k:'functie', l:'Funcția', p:'Ex: Operator / Recepționer' },
        { k:'nr_zile', l:'Număr zile lucrătoare', p:'Ex: 5' },
        { k:'perioada', l:'Perioada', p:'Ex: 10.01.2027 – 14.01.2027' },
        { k:'inlocuitor', l:'Înlocuitor pe durata concediului', p:'Ex: Popescu Elena' }
      ],
      'pv-predare-primire': [
        { k:'nume', l:'Nume / Firmă primitor', p:'Ex: SC Client SRL / Popescu Ion' },
        { k:'cui', l:'CUI / CNP primitor', p:'Ex: RO12345678' },
        { k:'ce_se_preda', l:'Ce se predă (bunuri / acte / lucrare)', p:'Ex: 1× Laptop Dell + chei spațiu + facturi' },
        { k:'stare', l:'Starea la predare', p:'Bună, fără defecte vizibile' }
      ],
      'oferta-comerciala': [
        { k:'nume', l:'Nume client / firmă', p:'Ex: SC Beneficiar SRL' },
        { k:'descriere', l:'Descriere servicii / produse ofertate', p:'Ex: Pachet revizie completă + piese incluse' },
        { k:'pret', l:'Preț total', p:'Ex: 1.450 LEI' },
        { k:'termen_livrare', l:'Termen execuție / livrare', p:'Ex: 3 zile lucrătoare' }
      ],
      'notificare-plata': [
        { k:'nume', l:'Firmă / Client restant', p:'Ex: SC Debitor SRL' },
        { k:'cui', l:'CUI debitor', p:'Ex: RO87654321' },
        { k:'factura_nr', l:'Număr și dată factură', p:'Ex: FAC-2026-108 din 15.10.2026' },
        { k:'suma', l:'Sumă restantă', p:'Ex: 3.400 LEI' },
        { k:'termen_zile', l:'Termen limită plată (zile)', p:'5' }
      ],
      'ordin-deplasare': [
        { k:'nume', l:'Nume persoană delegată', p:'Ex: Marinescu Vlad' },
        { k:'functie', l:'Funcția', p:'Ex: Manager / Șofer / Tehnician' },
        { k:'destinatie', l:'Localitate destinație', p:'Ex: București' },
        { k:'perioada', l:'Perioada', p:'Ex: 24.12.2026 – 25.12.2026' },
        { k:'scop', l:'Scopul deplasării', p:'Ex: Întâlnire furnizori / livrare comandă' },
        { k:'transport', l:'Mijloc de transport', p:'Ex: Auto firmă VN-01-ABC' }
      ],
      'acord-marketing': [
        { k:'nume', l:'Nume client', p:'Ex: Georgescu Ana' },
        { k:'telefon', l:'Telefon client', p:'Ex: 07xx xxx xxx' },
        { k:'email', l:'Email client', p:'Ex: ana@email.ro' }
      ],
      'nota-informare-gdpr': [
        { k:'nume', l:'Nume client / pacient', p:'Ex: Georgescu Ana' },
        { k:'ani_pastrare', l:'Durată păstrare date (ani)', p:'5' }
      ]
    };

    document.querySelectorAll('[data-ptab]').forEach(function(tab){
      tab.addEventListener('click', function(){
        var id = tab.dataset.ptab;
        document.querySelectorAll('[data-ptab]').forEach(function(t){ t.classList.toggle('active', t === tab); });
        document.querySelectorAll('[data-ppanel]').forEach(function(p){ p.classList.toggle('active', p.dataset.ppanel === id); });
      });
    });

    function renderDocFields() {
      var key = document.getElementById('cdDocKey').value;
      var box = document.getElementById('cdDynamicFields');
      var fields = DOC_FIELDS[key] || [];
      box.innerHTML = fields.map(function(f){
        return '<div class="field"><label>' + f.l + '</label><input type="text" data-cd-field="' + f.k + '" placeholder="' + f.p + '" /></div>';
      }).join('');
    }
    document.getElementById('cdDocKey')?.addEventListener('change', renderDocFields);
    renderDocFields();

    var lastClientDoc = { name: '', text: '' };
    document.getElementById('btnCdGenerate')?.addEventListener('click', async function(){
      var btn = this, msg = document.getElementById('cdMsg');
      var key = document.getElementById('cdDocKey').value;
      var values = {};
      document.querySelectorAll('[data-cd-field]').forEach(function(inp){ values[inp.dataset.cdField] = inp.value.trim(); });
      btn.disabled = true; btn.textContent = 'Se generează...'; msg.textContent = '';
      try {
        var r = await fetch('/api/public/portal/' + encodeURIComponent(TOKEN) + '/render-doc', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: key, reprezentantFirma: document.getElementById('cdFirmRep').value.trim(), values: values })
        });
        var d = await r.json();
        if (!r.ok || !d.success) throw new Error(d.error || 'Eroare generare');
        lastClientDoc = { name: d.name, text: d.text };
        document.getElementById('cdOutputText').textContent = d.text;
        document.getElementById('cdOutputWrap').style.display = 'block';
        msg.style.color = '#166534'; msg.textContent = '✓ Act generat (Nr. ' + d.nr + ') — gata de copiat sau printat PDF!';
      } catch(err) {
        msg.style.color = '#991B1B'; msg.textContent = err.message;
      }
      btn.disabled = false; btn.textContent = 'Generează Act →';
    });

    document.getElementById('btnCdCopy')?.addEventListener('click', async function(){
      if (!lastClientDoc.text) return;
      try { await navigator.clipboard.writeText(lastClientDoc.text); document.getElementById('cdMsg').textContent = '✓ Textul actului a fost copiat!'; } catch(e){}
    });

    document.getElementById('btnCdPrint')?.addEventListener('click', function(){
      if (!lastClientDoc.text) return;
      var w = window.open('', '_blank');
      if (!w) return;
      var safe = lastClientDoc.text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
      w.document.write('<!DOCTYPE html><html lang="ro"><head><meta charset="UTF-8"><title>' + lastClientDoc.name + '</title><style>body{font-family:Inter,Arial,sans-serif;max-width:740px;margin:36px auto;line-height:1.65;font-size:13.5px;color:#111;white-space:pre-wrap}@media print{body{margin:15mm}}</style></head><body>' + safe + '</body></html>');
      w.document.close(); w.focus(); setTimeout(function(){ w.print(); }, 200);
    });

    // TAB 2: ANAF CHECK
    document.getElementById('btnCdAnafCheck')?.addEventListener('click', async function(){
      var btn = this, out = document.getElementById('cdAnafOut');
      var cui = document.getElementById('cdAnafCui').value.trim();
      if (!cui) return;
      btn.disabled = true; btn.textContent = 'Verific...';
      out.innerHTML = '<div style="font-size:13px;color:var(--muted)">Se interoghează registrul oficial ANAF v9...</div>';
      try {
        var r = await fetch('/api/public/portal/' + encodeURIComponent(TOKEN) + '/anaf-check', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cui: cui })
        });
        var d = await r.json();
        if (!r.ok || !d.success) throw new Error(d.error || 'Eroare ANAF');
        var c = d.company;
        var stBadge = (c.inactive || c.isRadiat)
          ? '<span class="pill-bad">ATENȚIE: INACTIV / RADIAT (ART. 11 COD FISCAL!)</span>'
          : '<span class="pill-ok">ACTIV FISCAL</span>';
        out.innerHTML = '<div style="background:#fff;border:1px solid var(--hair);padding:14px">' +
          '<div style="margin-bottom:8px">' + stBadge + ' <strong style="margin-left:8px">' + (c.name || '') + '</strong> (CUI ' + c.cui + ')</div>' +
          '<div class="kv">' +
          '<div><span>Plătitor TVA</span><strong>' + (c.vatPayer ? 'DA (Plătitor TVA)' : 'NU (Neplătitor)') + '</strong></div>' +
          '<div><span>TVA la încasare</span><strong>' + (c.vatOnCollection ? 'DA (deductibil la plată)' : 'NU') + '</strong></div>' +
          '<div><span>RO e-Factura</span><strong>' + (c.eFactura ? 'Înscris ✓' : 'Neînscris') + '</strong></div>' +
          '<div><span>Sediu / Reg. Com.</span><strong>' + (c.regCom || '') + ' · ' + (c.county || '') + '</strong></div>' +
          '</div>' +
          '<div style="font-size:12px;color:var(--muted);margin-top:8px">' + (c.address || '') + '</div></div>';
      } catch(err) {
        out.innerHTML = '<div style="color:#991B1B;font-size:13px">' + err.message + '</div>';
      }
      btn.disabled = false; btn.textContent = 'Verifică în ANAF →';
    });

    // TAB 3: CALCULATOR TVA & ADAOS
    function recalcClientTva() {
      var sum = Math.max(0, Number(document.getElementById('cdTvaSum').value) || 0);
      var rate = Math.max(0, Number(document.getElementById('cdTvaRate').value) || 0);
      var dir = document.getElementById('cdTvaDir').value;
      var mk = Math.max(0, Number(document.getElementById('cdMarkup').value) || 0);
      var fara = dir === 'add' ? sum : (sum / (1 + rate / 100));
      var cu = dir === 'add' ? (sum * (1 + rate / 100)) : sum;
      var tva = cu - fara;
      var cuAdaos = fara * (1 + mk / 100);
      var cuAdaosTva = cuAdaos * (1 + rate / 100);
      var f2 = function(x){ return x.toLocaleString('ro-RO', { minimumFractionDigits:2, maximumFractionDigits:2 }); };
      document.getElementById('cdTvaOut').innerHTML =
        '<div><span>Valoare FĂRĂ TVA</span><strong>' + f2(fara) + ' LEI</strong></div>' +
        '<div><span>TVA (' + rate + '%)</span><strong>' + f2(tva) + ' LEI</strong></div>' +
        '<div><span>Total CU TVA</span><strong>' + f2(cu) + ' LEI</strong></div>' +
        '<div><span>Preț vânzare (+' + mk + '% adaos, cu TVA)</span><strong style="color:#166534">' + f2(cuAdaosTva) + ' LEI</strong></div>';
    }
    ['cdTvaSum','cdTvaRate','cdTvaDir','cdMarkup'].forEach(function(id){
      document.getElementById(id)?.addEventListener('input', recalcClientTva);
      document.getElementById(id)?.addEventListener('change', recalcClientTva);
    });
    recalcClientTva();

    // TAB 4: LINK WHATSAPP & MESAJE REPETITIVE
    function recalcClientWa() {
      var digits = (document.getElementById('cdWaPhone').value || '').replace(/\D/g, '');
      if (digits.startsWith('0')) digits = '4' + digits;
      var txt = document.getElementById('cdWaText').value.trim();
      var url = digits.length >= 10 ? ('https://wa.me/' + digits + (txt ? '?text=' + encodeURIComponent(txt) : '')) : 'Introdu un număr valid de telefon';
      document.getElementById('cdWaLinkOut').value = url;
      var a = document.getElementById('btnCdTestWaLink');
      if (a) a.href = digits.length >= 10 ? url : '#';
    }
    ['cdWaPhone','cdWaText'].forEach(function(id){ document.getElementById(id)?.addEventListener('input', recalcClientWa); });
    recalcClientWa();
    document.getElementById('btnCdCopyWaLink')?.addEventListener('click', function(){
      var v = document.getElementById('cdWaLinkOut').value;
      if (v.startsWith('http')) navigator.clipboard?.writeText(v);
    });
    var quickMsgs = [
      { t: 'Confirmare programare / comandă', m: 'Bună ziua! Vă confirmăm programarea / comanda la ' + CLIENT_NAME + '. Dacă intervine ceva, vă rugăm să ne anunțați din timp. Vă așteptăm cu drag!' },
      { t: 'Solicitare recenzie Google (după finalizare)', m: 'Bună ziua! Vă mulțumim că ați ales ' + CLIENT_NAME + '! Dacă ați fost mulțumit(ă), ne-ar ajuta enorm o recenzie scurtă de 10 secunde pe Google Maps.' },
      { t: 'Reminder prietenos factură scadentă', m: 'Bună ziua! Un scurt reminder din partea ' + CLIENT_NAME + ' privind factura scadentă. Ne puteți confirma când estimați plata? Mulțumim!' }
    ];
    var qBox = document.getElementById('cdQuickMsgs');
    if (qBox) {
      qBox.innerHTML = quickMsgs.map(function(q, i){
        return '<div style="background:#fff;border:1px solid var(--hair);padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><strong style="font-size:12.5px">' + q.t + '</strong><div style="font-size:12px;color:var(--muted);margin-top:2px">' + q.m + '</div></div><button type="button" class="btn btn-out" style="padding:5px 10px;font-size:11px" data-copy-qm="' + i + '">Copiază</button></div>';
      }).join('');
      qBox.querySelectorAll('[data-copy-qm]').forEach(function(b){
        b.addEventListener('click', function(){
          navigator.clipboard?.writeText(quickMsgs[Number(b.dataset.copyQm)].m);
          b.textContent = 'Copiat ✓';
          setTimeout(function(){ b.textContent = 'Copiază'; }, 1500);
        });
      });
    }
  </script>
</body>
</html>`;
}

/**
 * Calculează automat banii lăsați pe masă (Upsell & MRR neactivat) pe portofoliul de clienți activi.
 */
function analyzeClientUpsells(clients = [], catalogServices = []) {
  const opportunities = [];
  let untappedMrr = 0;
  let untappedOneTime = 0;

  const detectNicheUpsell = (c) => {
    const h = `${c.domeniu || ''} ${c.numeFirma || ''} ${c.pachet || ''}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (/salon|coafor|beauty|estetic|frizer|barber|clinic|medic|stomat|dent|kineto|psiholog|vet|cabinet\s*(medic|stomat|dent|vet|psih)/.test(h)) {
      return ['anti_scaun_gol', '„Anti-Scaun Gol” — Bot WhatsApp + Listă Așteptare Automată', 1900];
    }
    if (/auto|service|vulcaniz|mecanic|itp|anvelop|pies/.test(h)) {
      return ['alerte_itp_revizii', '„Motor Revenire Auto” — Alerte Automate ITP / RCA / Revizii', 1600];
    }
    if (/depozit|distribu|magazin|retail|materiale|comert/.test(h)) {
      return ['auto_awb_efactura', '„Auto-AWB Curier + e-Factura + Alertă Stoc Minim”', 2400];
    }
    if (/construct|instal|termop|\bmobil|amenaj|electric|tamplar/.test(h)) {
      return ['deviz_rapid_constructii', '„Deviz & Ofertă PDF de pe Telefon” + Follow-up 3 Zile', 1800];
    }
    if (/restaurant|bistro|pizza|cafe|cofet|pensiun|hotel|horeca|catering/.test(h)) {
      return ['horeca_rezervari_qr', '„HoReCa 24/7” — Rezervări WhatsApp + Meniu QR + Recenzii', 1600];
    }
    if (/contab|expert\s*contab|audit\s*fin|fiscal|ceccar/.test(h)) {
      return ['colector_acte_contabil', '„Cabinet Contabil 24/7” — Colector Acte pe 1 & 4 + Alerte SPV', 1800];
    }
    if (/avocat|notar|executor|juridic|mediator|insolvent/.test(h)) {
      return ['dosar_justitie_termene', '„Cabinet Juridic & Notarial” — Termene Dosare + Portal Acte', 2200];
    }
    if (/broker|asigurar|rca|casco|credit|ipotec|finant/.test(h)) {
      return ['broker_reinnoiri_rate', '„Broker Autopilot” — Alerte Reînnoire RCA / CASCO / PAD', 1900];
    }
    if (/imobiliar|fonduri|consult|administrat|asociat/.test(h)) {
      return ['reprezentare_imob_fonduri', '„Reprezentare Clienți” — Imobiliare, Fonduri UE & Administratori', 2100];
    }
    return ['colector_acte_contabil', '„Cabinet Contabil 24/7” — Colector Acte & Facturi pt. Contabil', 1800];
  };

  for (const c of clients) {
    if (c.statusClient === 'Pauză') continue;
    const owned = new Set((c.services || []).map(s => s.id));
    if (!Number(c.mrrValue)) {
      untappedMrr += 550;
      opportunities.push({
        clientId: c.id,
        numeFirma: c.numeFirma,
        type: 'MRR',
        serviceId: 'mentenanta_partner',
        label: 'Fără abonament lunar (Mentenanță + Uptime 24/7 + SEO)',
        valueLei: 550,
        unit: '/lună'
      });
    }
    const nicheTarget = detectNicheUpsell(c);
    const checkList = [
      nicheTarget,
      ['auto_recenzii', 'Solicitare Automată Recenzii Google Maps', 850],
      ['cyber_10', 'Cybersecurity 10/10 + SPF/DKIM/DMARC', 900],
      ['seo_local', 'SEO Tehnic 10/10 + Google Business', 1100]
    ];
    for (const [id, label, val] of checkList) {
      if (!owned.has(id)) {
        untappedOneTime += val;
        opportunities.push({
          clientId: c.id,
          numeFirma: c.numeFirma,
          type: 'UPSELL',
          serviceId: id,
          label,
          valueLei: val,
          unit: 'unic'
        });
        break; // Top 1 upsell personalizat pe nișă per client
      }
    }
  }
  return { untappedMrr, untappedOneTime, opportunities: opportunities.slice(0, 15) };
}

module.exports = {
  buildInteractiveOfferAddons,
  renderClientPortalHtml,
  analyzeClientUpsells
};
