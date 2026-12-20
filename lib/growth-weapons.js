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
      <div class="status-pill">${esc(client.statusClient || 'Activ')} · ${pct}% LIVRAT</div>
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

    <section class="box" style="margin-bottom:26px">
      <h2>03C / FEEDBACK &amp; RECENZIE RAPIDĂ</h2>
      <p style="font-size:13px;color:var(--muted);margin-bottom:10px">Cum evaluați colaborarea cu echipa noastră până acum?</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${[5, 4, 3, 2, 1].map(n => `<button type="button" class="btn btn-out" style="padding:7px 12px" data-rate-stars="${n}">${'★'.repeat(n)} (${n})</button>`).join('')}
      </div>
      <div class="msg" id="rateMsg"></div>
    </section>

    ${upsellCandidates.length ? `
    <section class="box">
      <h2>04 / ACTIVEAZĂ SERVICII &amp; AUTOMATIZĂRI NOI (1-CLICK)</h2>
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
