'use strict';
/**
 * lib/insurance-boost.js
 * Motor de Boost Lead-uri & Automatizare Reînnoiri pentru Asigurări (România)
 *
 * 1. Pagină publică de captare & white-label (/asigurari?agent=...&tel=...)
 *    — Ofertă RCA / CASCO / PAD / Flote + Reminder Gratuit Expirare Poliță (T-14 zile)
 * 2. Radar Expirări Polițe (RCA / CASCO / PAD / ITP) cu sortare urgență & 1-click WhatsApp + Reînnoire +12 luni
 * 3. Campanii & Scripturi Boost (Facebook/TikTok/Grupuri Locale) 100% conforme ANPC/ASF (fără promisiuni false)
 * 4. Kit Automatizare n8n JSON (Cron zilnic 09:00 -> alerte automate WhatsApp la T-14 zile & T-3 zile)
 */

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeWaPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length >= 10) return '4' + digits;
  return digits;
}

function daysUntilDate(isoDate) {
  if (!isoDate) return null;
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  const a = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const b = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

function computeReminderDate(expiryIso, daysBefore = 14) {
  if (!expiryIso) return new Date().toISOString().slice(0, 10);
  const d = new Date(expiryIso);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  const rem = new Date(d.getTime() - daysBefore * 86400000);
  const today = new Date();
  return (rem < today ? today : rem).toISOString().slice(0, 10);
}

function addMonthsIso(isoDate, months = 12) {
  const base = isoDate && !Number.isNaN(new Date(isoDate).getTime()) ? new Date(isoDate) : new Date();
  base.setMonth(base.getMonth() + months);
  return base.toISOString().slice(0, 10);
}

function enrichInsuranceLead(item) {
  const daysLeft = daysUntilDate(item.expiryDate);
  let urgency = 'NEW';
  let urgencyLabel = 'CERERE NOUĂ (DE CONTACTAT AZI)';
  if (daysLeft !== null) {
    if (daysLeft < 0) {
      urgency = 'EXPIRED';
      urgencyLabel = `EXPIRAT DE ${Math.abs(daysLeft)} ZILE`;
    } else if (daysLeft <= 7) {
      urgency = 'CRITICAL';
      urgencyLabel = `EXPIRĂ ÎN ${daysLeft} ZILE (URGENT)`;
    } else if (daysLeft <= 30) {
      urgency = 'SOON';
      urgencyLabel = `EXPIRĂ ÎN ${daysLeft} ZILE (DE OFERTAT)`;
    } else {
      urgency = 'FUTURE';
      urgencyLabel = `ÎN ${daysLeft} ZILE (REMINDER SETAT)`;
    }
  }

  const platePart = item.plateOrAsset ? ` pentru ${item.plateOrAsset}` : '';
  const expPart = item.expiryDate ? ` (expiră pe ${item.expiryDate})` : '';
  const waMsg = daysLeft !== null && daysLeft <= 30
    ? `Bună ziua, ${item.nume || ''}! Un scurt reminder de la echipa de asigurări: polița ${item.policyType || 'RCA'}${platePart}${expPart} se apropie de scadență. Dacă doriți, vă trimit acum 2–3 variante comparative actualizate pe WhatsApp ca să alegeți liniștit(ă) fără drumuri.`
    : `Bună ziua, ${item.nume || ''}! Mulțumim pentru solicitarea de ${item.policyType || 'asigurare'}${platePart}. Ca să vă calculez oferta exactă în câteva minute, îmi puteți trimite aici poza talonului / CI (sau detaliile de bază)?`;

  const waNum = normalizeWaPhone(item.telefon);
  return {
    ...item,
    daysLeft,
    urgency,
    urgencyLabel,
    reminderDate: item.reminderDate || computeReminderDate(item.expiryDate, 14),
    whatsappMessage: waMsg,
    whatsappUrl: waNum.length >= 10 ? `https://wa.me/${waNum}?text=${encodeURIComponent(waMsg)}` : ''
  };
}

function sortInsuranceLeads(list = []) {
  const rank = { EXPIRED: 0, CRITICAL: 1, NEW: 2, SOON: 3, FUTURE: 4 };
  return list
    .map(enrichInsuranceLead)
    .sort((a, b) => {
      const ra = rank[a.urgency] ?? 9;
      const rb = rank[b.urgency] ?? 9;
      if (ra !== rb) return ra - rb;
      if (a.daysLeft !== null && b.daysLeft !== null) return a.daysLeft - b.daysLeft;
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
}

function summarizeInsuranceLeads(list = []) {
  const enriched = sortInsuranceLeads(list);
  const due14 = enriched.filter(x => x.daysLeft !== null && x.daysLeft <= 14).length;
  const due30 = enriched.filter(x => x.daysLeft !== null && x.daysLeft > 14 && x.daysLeft <= 30).length;
  const freshNew = enriched.filter(x => x.daysLeft === null).length;
  const futurePipeline = enriched.filter(x => x.daysLeft !== null && x.daysLeft > 30).length;
  return {
    total: enriched.length,
    due14,
    due30,
    freshNew,
    futurePipeline,
    leads: enriched
  };
}

/**
 * Campanii & Postări Boost 100% conforme ANPC / Legea 363/2007 / ASF
 * (fără „cel mai ieftin garantat”, cu cârlig real: Reminder Gratuit Expirare + Ofertă Comparativă pe WhatsApp)
 */
function buildInsuranceBoostCampaigns({ city = 'Focșani', county = 'Vrancea', landingUrl = 'https://atelierul-web.onrender.com/asigurari', agentName = 'Echipa de Asigurări' }) {
  return [
    {
      id: 'rca_reminder_hook',
      title: '1. Cârligul cu cea mai mare conversie: Reminder Gratuit Expirare RCA + ITP + Rovinietă',
      channel: 'Facebook Grupuri Locale / Meta Ads / TikTok',
      whyItWorks: '85% dintre șoferi nu au RCA-ul expirat azi, dar își lasă data de expirare ca să nu ia amendă — așa îți umpli agenda de reînnoiri pe 12 luni cu cost mic per lead.',
      copy:
        `Șoferi din ${city} / ${county} — știți exact în ce zi vă expiră RCA-ul, ITP-ul sau Rovinieta?\n\n` +
        `Am pus la punct un sistem simplu și gratuit: lași data expirării în 20 de secunde și primești automat un reminder pe WhatsApp cu 14 zile înainte, împreună cu variante comparative actualizate de la asigurători autorizați — fără telefoane insistente și fără drumuri la birou.\n\n` +
        `👉 Activează gratuit reminder-ul sau cere ofertă rapidă aici: ${landingUrl}`
    },
    {
      id: 'fleet_b2b_hook',
      title: '2. B2B Flote Auto & Transportatori (RCA Flotă + CASCO + CMR)',
      channel: 'LinkedIn / WhatsApp B2B / Email Firme',
      whyItWorks: 'O singură firmă cu 5–15 autoutilitare sau camioane îți aduce cât 20 de polițe individuale și se reînnoiește anual.',
      copy:
        `Bună ziua! Pentru firmele din ${county} care au 3+ autoutilitare, dube sau camioane, gestionarea scadențelor RCA, CASCO, CMR și ITP pe foi sau Excel duce ușor la zile neasigurate sau oferte luate pe ultima sută de metri.\n\n` +
        `Putem centraliza gratuit calendarul de expirări pentru flota dvs. și să vă pregătim oferte comparative cu 14 zile înainte de fiecare scadență.\n\n` +
        `👉 Trimiteți aici numărul de vehicule și primiți centralizatorul: ${landingUrl}`
    },
    {
      id: 'pad_home_hook',
      title: '3. Locuință (PAD Obligatoriu + Asigurare Facultativă)',
      channel: 'Facebook Local / Proprietari Apartamente & Case',
      whyItWorks: 'Polița PAD este obligatorie prin lege, iar combinată cu facultativa (inundație vecini, incendiu, furtună) are comision excelent și retenție mare.',
      copy:
        `Ai apartament sau casă în ${city} / ${county}? Nu uita că polița PAD este obligatorie, dar acoperă doar dezastrele majore — nu și o țeavă spartă la vecin sau o avarie electrică.\n\n` +
        `În 2 minute îți putem pregăti pe WhatsApp varianta PAD + facultativă adaptată suprafeței locuinței tale, cu emitere 100% online.\n\n` +
        `👉 Cere calcul rapid aici: ${landingUrl}`
    },
    {
      id: 'whatsapp_status_fast',
      title: '4. Postare Scurtă WhatsApp Status / Instagram Story (10 secunde)',
      channel: 'WhatsApp Status / IG & FB Stories',
      whyItWorks: 'Activează instant cereri din lista ta de contacte existente și prieteni (0 LEI buget reclame).',
      copy:
        `Îți expiră RCA-ul, CASCO sau asigurarea de locuință luna asta sau luna viitoare?\n` +
        `Lasă data aici și primești direct pe WhatsApp variante comparative + reminder automat ca să nu uiți:\n` +
        `${landingUrl}\n— ${agentName}`
    }
  ];
}

/**
 * Generează Workflow n8n JSON 100% gata de importat pentru Remindere Automate Expirare RCA/CASCO/PAD
 */
function buildInsuranceN8nWorkflow({ baseUrl = 'https://atelierul-web.onrender.com', cronSecret = 'SCHIMBA_CRON_SECRET' }) {
  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  return {
    name: 'Atelier Web — Autopilot Remindere Expirări Asigurări (T-14z & T-3z)',
    nodes: [
      {
        id: 'cron-daily-09',
        name: 'Cron Zilnic 09:00 (Luni-Sâmbătă)',
        type: 'n8n-nodes-base.scheduleTrigger',
        typeVersion: 1.1,
        position: [220, 260],
        parameters: {
          rule: { interval: [{ field: 'cronExpression', expression: '0 9 * * 1-6' }] }
        }
      },
      {
        id: 'fetch-due-policies',
        name: 'Preia Polițe ce Expiră (≤14 zile)',
        type: 'n8n-nodes-base.httpRequest',
        typeVersion: 4.1,
        position: [460, 260],
        parameters: {
          method: 'GET',
          url: `${cleanBase}/api/public/insurance/due-renewals?days=14&secret=${cronSecret}`,
          responseFormat: 'json'
        }
      },
      {
        id: 'split-items',
        name: 'Parcurge Fiecare Client',
        type: 'n8n-nodes-base.splitOut',
        typeVersion: 1,
        position: [700, 260],
        parameters: { fieldToSplitOut: 'due' }
      },
      {
        id: 'send-whatsapp-cloud',
        name: 'Trimite Reminder WhatsApp Cloud API',
        type: 'n8n-nodes-base.httpRequest',
        typeVersion: 4.1,
        position: [960, 260],
        parameters: {
          method: 'POST',
          url: 'https://graph.facebook.com/v20.0/YOUR_PHONE_NUMBER_ID/messages',
          sendHeaders: true,
          headerParameters: {
            parameters: [{ name: 'Authorization', value: 'Bearer YOUR_META_WHATSAPP_TOKEN' }]
          },
          sendBody: true,
          specifyBody: 'json',
          jsonBody: '={{ JSON.stringify({ messaging_product: "whatsapp", to: $json.waPhone, type: "text", text: { body: $json.whatsappMessage } }) }}'
        }
      }
    ],
    connections: {
      'Cron Zilnic 09:00 (Luni-Sâmbătă)': { main: [[{ node: 'Preia Polițe ce Expiră (≤14 zile)', type: 'main', index: 0 }]] },
      'Preia Polițe ce Expiră (≤14 zile)': { main: [[{ node: 'Parcurge Fiecare Client', type: 'main', index: 0 }]] },
      'Parcurge Fiecare Client': { main: [[{ node: 'Trimite Reminder WhatsApp Cloud API', type: 'main', index: 0 }]] }
    },
    settings: { timezone: 'Europe/Bucharest' }
  };
}

/**
 * Pagină Publică Minimalistă de Captare Lead-uri Asigurări (White-Label: /asigurari?agent=...&tel=...)
 */
function renderInsuranceLandingHtml({ agentName = 'Atelier Web · Asigurări', agentPhone = '', city = '', baseUrl = '' } = {}) {
  const cleanAgent = String(agentName || 'Atelier Web · Asigurări').trim().slice(0, 80);
  const waNum = normalizeWaPhone(agentPhone);
  const cityLabel = String(city || '').trim().slice(0, 50);

  return `<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Ofertă Rapidă RCA, CASCO &amp; Locuință + Reminder Expirare | ${esc(cleanAgent)}</title>
  <meta name="description" content="Primește variante comparative RCA, CASCO, PAD, Locuință sau Flotă direct pe WhatsApp + reminder gratuit cu 14 zile înainte de expirarea poliței." />
  <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root { --stone:#E8E5E0; --paper:#FFFFFF; --soft:#F6F5F2; --ink:#141414; --muted:#6F6A63; --hair:#DCD8D1; --ok:#166534; }
    * { box-sizing:border-box; margin:0; padding:0; }
    body { background:var(--stone); color:var(--ink); font-family:'Inter',system-ui,sans-serif; font-size:14.5px; line-height:1.55; padding:24px 14px 56px; }
    .shell { max-width:960px; margin:0 auto; background:var(--paper); border:1px solid var(--hair); box-shadow:0 24px 60px rgba(20,20,20,0.08); }
    .topbar { display:flex; justify-content:space-between; align-items:center; padding:18px 34px; border-bottom:1px solid var(--hair); flex-wrap:wrap; gap:10px; }
    .brand { font-family:'Barlow Condensed',sans-serif; font-size:19px; letter-spacing:0.14em; text-transform:uppercase; font-weight:600; }
    .tag { font-size:12px; color:var(--muted); }
    .grid { display:grid; grid-template-columns:1.05fr 1fr; }
    .left { padding:38px 34px; border-right:1px solid var(--hair); background:var(--soft); display:flex; flex-direction:column; justify-content:space-between; gap:24px; }
    .right { padding:38px 34px; }
    .eyebrow { display:block; font-family:'Barlow Condensed',sans-serif; font-size:12px; letter-spacing:0.18em; text-transform:uppercase; color:var(--muted); margin-bottom:8px; }
    h1 { font-family:'Barlow Condensed',sans-serif; font-size:40px; font-weight:500; letter-spacing:0.05em; text-transform:uppercase; line-height:1.04; margin-bottom:14px; }
    .sub { color:#3f3f46; font-size:14.5px; margin-bottom:22px; }
    .benefits { list-style:none; display:flex; flex-direction:column; gap:11px; }
    .benefits li { background:#fff; border:1px solid var(--hair); border-left:3px solid var(--ink); padding:11px 14px; font-size:13.5px; }
    .benefits strong { display:block; font-size:13.5px; margin-bottom:2px; }
    .benefits span { color:var(--muted); font-size:12.5px; }
    .type-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:7px; margin-bottom:14px; }
    .type-btn { padding:9px 8px; border:1px solid var(--hair); background:var(--soft); color:var(--ink); font-size:12.5px; font-weight:600; cursor:pointer; text-align:center; }
    .type-btn.active { background:var(--ink); color:#fff; border-color:var(--ink); }
    .row2 { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
    .field { display:flex; flex-direction:column; gap:4px; margin-bottom:11px; }
    label { font-size:12px; font-weight:600; }
    input, select, textarea { width:100%; padding:10px 11px; border:1px solid var(--hair); background:#fff; font:inherit; font-size:13.5px; }
    input:focus, select:focus, textarea:focus { outline:none; border-color:var(--ink); }
    .consent { display:flex; gap:8px; align-items:flex-start; font-size:12px; color:var(--muted); margin:8px 0 14px; }
    .consent input { width:auto; margin-top:2px; }
    .btn { width:100%; padding:13px 18px; background:var(--ink); color:#fff; border:1px solid var(--ink); font-family:'Barlow Condensed',sans-serif; font-size:16px; letter-spacing:0.16em; text-transform:uppercase; cursor:pointer; text-decoration:none; display:inline-block; text-align:center; }
    .btn:hover { background:#333; }
    .btn-wa { background:#166534; border-color:#166534; margin-top:10px; }
    .btn-wa:hover { background:#14532d; }
    .msg { font-size:13px; margin-top:10px; min-height:20px; }
    .done-box { display:none; padding:20px; border:1px solid var(--ok); background:#f0fdf4; }
    .done-box h2 { font-family:'Barlow Condensed',sans-serif; font-size:24px; letter-spacing:0.08em; text-transform:uppercase; color:var(--ok); margin-bottom:8px; }
    .hp { position:absolute; left:-9999px; opacity:0; pointer-events:none; }
    .foot { padding:14px 34px; border-top:1px solid var(--hair); font-size:11.5px; color:var(--muted); display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; }
    @media (max-width:780px) { .grid { grid-template-columns:1fr; } .left { border-right:none; border-bottom:1px solid var(--hair); padding:26px 20px; } .right { padding:26px 20px; } .topbar, .foot { padding:14px 20px; } .type-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } .row2 { grid-template-columns:1fr; } }
  </style>
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <div class="brand">${esc(cleanAgent)}</div>
      <div class="tag">${cityLabel ? esc(cityLabel) + ' · ' : ''}Emitere 100% online · Fără drumuri la birou</div>
    </header>

    <div class="grid">
      <section class="left">
        <div>
          <span class="eyebrow">OFERTĂ COMPARATIVĂ + ALERTĂ GRATUITĂ EXPIRARE</span>
          <h1>NU MAI PLĂTI ÎN PLUS ȘI NU MAI UITA CÂND EXPIRĂ POLIȚA</h1>
          <p class="sub">Completează în 25 de secunde tipul de asigurare sau data când îți expiră polița actuală. Primești variante comparative direct pe WhatsApp și un reminder gratuit cu 14 zile înainte de scadență.</p>
          <ul class="benefits">
            <li>
              <strong>1. Ofertă comparativă în câteva minute pe WhatsApp</strong>
              <span>Primești 2–3 variante clare de la asigurători autorizați ASF, fără telefoane insistente.</span>
            </li>
            <li>
              <strong>2. Reminder automat gratuit cu 14 zile înainte</strong>
              <span>Chiar dacă polița îți expiră peste 3–8 luni, o salvăm și te anunțăm la timp ca să eviți amenzile.</span>
            </li>
            <li>
              <strong>3. Valabil pentru persoane fizice &amp; flote firme</strong>
              <span>RCA, CASCO, Locuință (PAD + Facultativă), Flote auto, CMR, Călătorie sau Viață.</span>
            </li>
          </ul>
        </div>
        <div style="font-size:12px;color:var(--muted)">Datele tale sunt folosite strict pentru calculul ofertei și alertarea la scadență, conform GDPR (UE 2016/679).</div>
      </section>

      <section class="right">
        <form id="insForm">
          <div class="field">
            <label>1. Ce tip de asigurare te interesează?</label>
            <div class="type-grid" id="insTypeGrid">
              <button type="button" class="type-btn active" data-itype="RCA Auto">RCA Auto</button>
              <button type="button" class="type-btn" data-itype="CASCO">CASCO</button>
              <button type="button" class="type-btn" data-itype="Locuință (PAD + Fac.)">Locuință / PAD</button>
              <button type="button" class="type-btn" data-itype="Flotă Auto Firmă">Flotă Firmă</button>
              <button type="button" class="type-btn" data-itype="Călătorie">Călătorie</button>
              <button type="button" class="type-btn" data-itype="Viață / Sănătate">Viață / Sănătate</button>
            </div>
            <input type="hidden" id="insType" value="RCA Auto" />
          </div>

          <div class="row2">
            <div class="field">
              <label for="insName">Nume și prenume *</label>
              <input type="text" id="insName" required placeholder="Ex: Popescu Andrei" />
            </div>
            <div class="field">
              <label for="insPhone">Telefon / WhatsApp *</label>
              <input type="tel" id="insPhone" required placeholder="07xx xxx xxx" />
            </div>
          </div>

          <div class="row2">
            <div class="field">
              <label for="insExpiry">Când expiră polița actuală? (pt. reminder gratuit)</label>
              <input type="date" id="insExpiry" />
            </div>
            <div class="field">
              <label for="insAsset" id="insAssetLabel">Nr. înmatriculare / Model auto (opțional)</label>
              <input type="text" id="insAsset" placeholder="Ex: VN-12-ABC / VW Passat 2018" />
            </div>
          </div>

          <div class="row2">
            <div class="field">
              <label for="insCounty">Județ / Oraș</label>
              <input type="text" id="insCounty" value="${esc(cityLabel)}" placeholder="Ex: Vrancea / Focșani" />
            </div>
            <div class="field">
              <label for="insNotes">Detalii opționale (ex. fără daune, nr. mașini)</label>
              <input type="text" id="insNotes" placeholder="Ex: B8 fără daune / 6 luni sau 12 luni" />
            </div>
          </div>

          <input type="text" class="hp" id="insHp" tabindex="-1" autocomplete="off" />

          <label class="consent">
            <input type="checkbox" id="insGdpr" required checked />
            <span>Sunt de acord ca <strong>${esc(cleanAgent)}</strong> să mă contacteze pe WhatsApp/telefon pentru ofertarea și notificarea expirării poliței selectate (GDPR).</span>
          </label>

          <button type="submit" class="btn" id="insSubmitBtn">Primește Ofertă / Activează Reminder →</button>
          <div class="msg" id="insMsg"></div>
        </form>

        <div class="done-box" id="insDoneBox">
          <h2>✓ Solicitare înregistrată!</h2>
          <p id="insDoneText" style="font-size:13.5px;margin-bottom:12px"></p>
          <a href="#" id="insWaDirectBtn" class="btn btn-wa" target="_blank" rel="noopener" style="display:none">↗ Trimite poză Talon / CI pe WhatsApp (Ofertă în 5 min)</a>
        </div>
      </section>
    </div>

    <footer class="foot">
      <span>${esc(cleanAgent)} · Sistem automat ofertare &amp; remindere scadențe</span>
      <span>GDPR · Fără spam · Dezabonare oricând</span>
    </footer>
  </div>

  <script>
    var AGENT_NAME = ${JSON.stringify(cleanAgent)};
    var AGENT_WA = ${JSON.stringify(waNum)};
    var ASSET_HINTS = {
      'RCA Auto': ['Nr. înmatriculare / Model auto (opțional)', 'Ex: VN-12-ABC / Skoda Octavia'],
      'CASCO': ['Model auto, an & nr. înmatriculare', 'Ex: BMW X3 2021 · VN-99-XYZ'],
      'Locuință (PAD + Fac.)': ['Tip locuință, oraș & suprafață', 'Ex: Apartament 3 cam., Focșani, 72 mp'],
      'Flotă Auto Firmă': ['Nume firmă / CUI & număr vehicule', 'Ex: SC Trans SRL · 7 autoutilitare'],
      'Călătorie': ['Țară destinație & perioadă', 'Ex: Grecia · 7 zile · 2 persoane'],
      'Viață / Sănătate': ['Vârstă & scop orientativ', 'Ex: 34 ani · protecție familie / credit']
    };

    document.querySelectorAll('[data-itype]').forEach(function(btn){
      btn.addEventListener('click', function(){
        var val = btn.dataset.itype;
        document.getElementById('insType').value = val;
        document.querySelectorAll('[data-itype]').forEach(function(b){ b.classList.toggle('active', b === btn); });
        var h = ASSET_HINTS[val];
        if (h) {
          document.getElementById('insAssetLabel').textContent = h[0];
          document.getElementById('insAsset').placeholder = h[1];
        }
      });
    });

    document.getElementById('insForm').addEventListener('submit', async function(e){
      e.preventDefault();
      var btn = document.getElementById('insSubmitBtn'), msg = document.getElementById('insMsg');
      btn.disabled = true; btn.textContent = 'Se înregistrează...'; msg.textContent = '';
      var payload = {
        policyType: document.getElementById('insType').value,
        nume: document.getElementById('insName').value.trim(),
        telefon: document.getElementById('insPhone').value.trim(),
        expiryDate: document.getElementById('insExpiry').value,
        plateOrAsset: document.getElementById('insAsset').value.trim(),
        county: document.getElementById('insCounty').value.trim(),
        notes: document.getElementById('insNotes').value.trim(),
        agentName: AGENT_NAME,
        agentPhone: AGENT_WA,
        website_url: document.getElementById('insHp').value
      };
      try {
        var r = await fetch('/api/public/insurance-lead', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        var d = await r.json().catch(function(){ return {}; });
        if (!r.ok || !d.success) throw new Error(d.error || 'Eroare la trimitere.');
        document.getElementById('insForm').style.display = 'none';
        var done = document.getElementById('insDoneBox');
        done.style.display = 'block';
        document.getElementById('insDoneText').textContent = payload.expiryDate
          ? 'Am salvat cererea de ' + payload.policyType + ' și am activat reminder-ul gratuit înainte de ' + payload.expiryDate + '. Apasă butonul verde de mai jos pentru a trimite direct toate datele completate (și poza talonului) pe WhatsApp!'
          : 'Am primit cererea ta pentru ' + payload.policyType + '. Apasă butonul verde de mai jos pentru a trimite direct toate datele completate pe WhatsApp!';
        var waBtn = document.getElementById('insWaDirectBtn');
        var targetWa = AGENT_WA || d.agentWhatsapp;
        if (targetWa && waBtn) {
          var waLines = [
            '🛡️ CERERE NOUĂ ASIGURARE — ' + payload.policyType,
            '• Nume: ' + payload.nume,
            '• Telefon: ' + payload.telefon,
            payload.plateOrAsset ? ('• Auto / Bun: ' + payload.plateOrAsset) : '',
            payload.expiryDate ? ('• Expiră polița: ' + payload.expiryDate + ' (Reminder T-14z)') : '',
            payload.county ? ('• Oraș / Județ: ' + payload.county) : '',
            payload.notes ? ('• Detalii: ' + payload.notes) : '',
            'Bună ziua! Atașez și poza talonului / CI pentru calculul rapid al ofertei.'
          ].filter(Boolean).join('\\n');
          waBtn.href = 'https://wa.me/' + targetWa + '?text=' + encodeURIComponent(waLines);
          waBtn.textContent = '↗ Trimite datele completate pe WhatsApp (' + AGENT_NAME + ')';
          waBtn.style.display = 'inline-block';
        }
      } catch (err) {
        msg.style.color = '#991B1B';
        msg.textContent = err.message;
        btn.disabled = false; btn.textContent = 'Primește Ofertă / Activează Reminder →';
      }
    });
  </script>
</body>
</html>`;
}

module.exports = {
  normalizeWaPhone,
  daysUntilDate,
  computeReminderDate,
  addMonthsIso,
  enrichInsuranceLead,
  sortInsuranceLeads,
  summarizeInsuranceLeads,
  buildInsuranceBoostCampaigns,
  buildInsuranceN8nWorkflow,
  renderInsuranceLandingHtml
};
