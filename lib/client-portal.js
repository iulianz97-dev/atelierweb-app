'use strict';
/**
 * lib/client-portal.js
 * Portal Client Complet (SaaS Minimalist Editorial) — /portal/<token>
 *
 * Meniu Client (fără Vânzări / Gestionare):
 *  - Acasă (Window rotativ Noutăți, Alerte & Automatizări + Progres & Materiale)
 *  - Servicii (Servicii active + Catalog activare 1-click)
 *  - Marketing (Site-ul tău + Editor Live Direct + Cumpără Site Nou + WhatsApp)
 *  - Studio (Photo Editor PNG + Product Placement PNG + Video Renderer .WEBM)
 *  - Apps Lab (Acte Tip PDF, ANAF v9, Legea 72/2013, Art. 460 5%->1%, TVA & Adaos, FNUASS/Art.78)
 *  - Contul Meu (Dropdown: Informații cont, Asociază email, Schimbă parola, Șterge contul, Ieșire)
 */

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatLei(v) {
  return `${Math.round(Number(v) || 0).toLocaleString('ro-RO')} LEI`;
}

function getNicheAutomations(client) {
  const h = `${client.domeniu || ''} ${client.numeFirma || ''} ${client.pachet || ''}`
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/salon|beauty|coafor|frizer|clinic|stomat|dent|medic/.test(h)) {
    return [
      { title: 'Bot WhatsApp Programări 24/7 + Reminder 24h', desc: 'Confirmă automat programările și reduce neprezentările cu până la 65%.' },
      { title: 'Solicitare Automată Recenzii Google', desc: 'Trimite mesaj prietenos la 2 ore după vizită pentru creșterea pe Google Maps.' }
    ];
  }
  if (/auto|service|itp|vulcaniz|asig|broker/.test(h)) {
    return [
      { title: 'Alerte Automate Expirare ITP / RCA / Revizie', desc: 'Anunță clienții cu 14 zile înainte pe WhatsApp ca să revină direct la tine.' },
      { title: 'Formular Rapid Cerere Deviz / Ofertă', desc: 'Colectează talonul și detaliile direct pe WhatsApp fără apeluri pierdute.' }
    ];
  }
  if (/contab|avocat|notar|juridic|imob/.test(h)) {
    return [
      { title: 'Colector Automat Acte & Facturi pe 1 și 4 ale lunii', desc: 'Primești actele clienților organizat pe link securizat, fără alergat după poze.' },
      { title: 'Notificări Automate Termene & Scadențe', desc: 'Alerte recurente pe WhatsApp/Email pentru clienții din portofoliu.' }
    ];
  }
  return [
    { title: 'Asistent WhatsApp 24/7 & Preluare Cereri', desc: 'Răspunde instant seara și în weekend și salvează cererile clienților automat.' },
    { title: 'Facturare Automată & Remindere Plată', desc: 'Elimină copy-paste-ul zilnic și recuperează mai rapid facturile scadente.' }
  ];
}

function renderClientPortalPage(client, catalogServices = [], agency = {}, extra = {}) {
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
  const upsellCandidates = catalogServices.filter(s => !ownedIds.has(s.id)).slice(0, 8);
  const r = client.renewals || {};
  const mat = client.clientMaterials || {};
  const siteCfg = client.clientSiteConfig || {};
  const paymentLocked = Boolean(extra.paymentGateEnabled && client.paymentState === 'SIGNED_UNPAID');
  const isGuest = Boolean(extra.isGuest);
  const isInsuranceClient = /asig|broker|rca|casco/i.test(`${client.domeniu || ''} ${client.numeFirma || ''}`);
  const insuranceLinkParams = new URLSearchParams();
  if (client.persoanaContact || client.numeFirma) insuranceLinkParams.set('agent', client.persoanaContact || client.numeFirma);
  if (client.telefon) insuranceLinkParams.set('tel', client.telefon);
  if (client.localitate || client.judet) insuranceLinkParams.set('oras', client.localitate || client.judet);
  const personalInsuranceUrl = `/asigurari?${insuranceLinkParams.toString()}`;
  const slaBlocked = extra.sla && extra.sla.slaStatus === 'BLOCKED_BY_CLIENT';
  const contracts = Array.isArray(extra.contracts) ? extra.contracts : [];
  const nicheAutos = getNicheAutomations(client);

  // Date sigure pasate către public/client-portal.js (fără parole/hash-uri interne)
  const bootstrapData = {
    token: client.portalToken || '',
    isGuest,
    username: client.username || '',
    numeFirma: client.numeFirma || '',
    cui: mat.cui || client.cui || '',
    domeniu: client.domeniu || '',
    adresa: client.adresa || [client.localitate, client.judet].filter(Boolean).join(', '),
    localitate: client.localitate || '',
    judet: client.judet || '',
    telefon: client.telefon || '',
    email: client.email || '',
    persoanaContact: client.persoanaContact || '',
    websiteUrl: client.websiteUrl || '',
    demoUrl: client.demoUrl || '',
    paymentLocked,
    siteConfig: {
      heroTitle: siteCfg.heroTitle || client.numeFirma || 'Afacerea Ta Online',
      heroSubtitle: siteCfg.heroSubtitle || `Servicii profesionale de ${client.domeniu || 'calitate'} în ${client.localitate || client.judet || 'România'}.`,
      ctaText: siteCfg.ctaText || 'Programează-te / Cere ofertă',
      accentColor: siteCfg.accentColor || '#141414',
      phone: siteCfg.phone || client.telefon || '',
      schedule: siteCfg.schedule || mat.schedule || 'Luni–Vineri: 09:00–18:00',
      address: siteCfg.address || client.adresa || '',
      servicesText: siteCfg.servicesText || mat.servicesText || 'Serviciu Principal — 150 LEI\nPachet Complet — 350 LEI\nConsultanță Personalizată — Gratuit'
    }
  };

  // Slide-uri pentru Window-ul Rotativ din ACASĂ (Noutăți, Alerte, Automatizări, Studio & Apps)
  const slides = [
    {
      badge: 'NOUTATE PROIECT · LIVE',
      tone: 'dark',
      title: `Proiectul tău este la ${pct}% livrat (${doneCount}/${CHECK_LABELS.length} etape gata)`,
      text: paymentLocked
        ? `Propunerea a fost înregistrată (${formatLei(client.oneTimeValue)}). Imediat ce avansul de 50% (${formatLei(Math.round((Number(client.oneTimeValue) || 0) * 0.5))}) este confirmat, deblocăm automat încărcarea materialelor și livrarea.`
        : `Echipa lucrează activ la livrarea pachetului ${client.pachet || 'tău digital'}. Poți urmări progresul live și trimite oricând actualizări direct din acest portal.`,
      ctaLabel: paymentLocked ? 'Vezi detalii Proformă ↓' : 'Vezi progresul complet ↓',
      ctaAction: 'scroll:homeProgress'
    },
    {
      badge: slaBlocked || paymentLocked ? 'ALERTĂ IMPORTANTĂ' : 'ALERTE & SCADENȚE',
      tone: slaBlocked || paymentLocked ? 'warn' : 'soft',
      title: slaBlocked
        ? 'Așteptăm materialele tale pentru a reporni livrarea'
        : `Domeniu: ${r.domainExpiry || 'Activ'} · SSL: ${r.sslExpiry || 'Activ'} · Abonament: ${client.mrrValue ? formatLei(client.mrrValue) + '/lună' : 'Neactivat'}`,
      text: slaBlocked
        ? 'Trimite programul, serviciile și link-ul de poze în secțiunea de mai jos și cronometrul de livrare repornește automat.'
        : 'Monitorizăm automat certificatul SSL, hosting-ul și scadențele tale ca site-ul și automatizările să rămână 100% online.',
      ctaLabel: 'Deschide Serviciile Mele →',
      ctaAction: 'nav:servicii'
    },
    {
      badge: `AUTOMATIZĂRI PT. ${String(client.domeniu || 'AFACEREA TA').toUpperCase()}`,
      tone: 'soft',
      title: nicheAutos[0].title,
      text: `${nicheAutos[0].desc} De asemenea recomandat: ${nicheAutos[1].title} — ${nicheAutos[1].desc}`,
      ctaLabel: 'Explorează Automatizări →',
      ctaAction: 'nav:servicii'
    },
    {
      badge: 'NOU ÎN CONTUL TĂU · STUDIO & APPS LAB',
      tone: 'dark',
      title: 'Editează poze, creează video, site-ul și scoate acte PDF 1-Click',
      text: 'Ai inclus direct în contul tău: Editor Foto & Product Placement PNG, Video Creator .WEBM, Editor Site Live, Generator 9 Acte Tip PDF și Verificare Parteneri ANAF v9.',
      ctaLabel: 'Deschide Studio Creativ →',
      ctaAction: 'nav:studio'
    }
  ];

  return `<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Cont Client — ${esc(client.numeFirma)} | Atelier Web</title>
  <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;500;600&family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --stone:#E8E5E0; --paper:#FFFFFF; --soft:#F6F5F2; --ink:#141414;
      --muted:#6F6A63; --hair:#DCD8D1; --ok:#166534; --warn:#92400E; --danger:#991B1B;
    }
    * { box-sizing:border-box; margin:0; padding:0; }
    body { background:var(--stone); color:var(--ink); font-family:'Inter',system-ui,sans-serif; font-size:14px; line-height:1.55; min-height:100vh; }
    .cp-shell { max-width:1180px; margin:0 auto; padding:18px 16px 64px; }

    /* NAVBAR CLIENT (Acasă · Servicii · Marketing · Studio · Apps Lab · Contul Meu Dropdown) */
    .cp-nav {
      background:var(--paper); border:1px solid var(--ink); padding:10px 18px;
      display:flex; align-items:center; justify-content:space-between; gap:12px;
      position:sticky; top:10px; z-index:40; box-shadow:0 12px 30px rgba(20,20,20,0.08);
      flex-wrap:wrap;
    }
    .cp-brand { display:flex; align-items:center; gap:10px; }
    .cp-mark {
      width:30px; height:30px; background:var(--ink); color:#fff;
      display:grid; place-items:center; font-family:'Barlow Condensed',sans-serif;
      font-size:15px; letter-spacing:0.1em; font-weight:600;
    }
    .cp-brand-info strong { display:block; font-family:'Barlow Condensed',sans-serif; font-size:17px; letter-spacing:0.08em; text-transform:uppercase; line-height:1.05; }
    .cp-brand-info span { display:block; font-size:11px; color:var(--muted); }

    .cp-menu { display:flex; align-items:center; gap:4px; flex-wrap:wrap; }
    .cp-nav-btn {
      padding:8px 13px; border:1px solid transparent; background:transparent; color:var(--ink);
      font-family:'Barlow Condensed',sans-serif; font-size:13.5px; letter-spacing:0.12em;
      text-transform:uppercase; cursor:pointer; transition:all .15s;
    }
    .cp-nav-btn:hover { background:var(--soft); border-color:var(--hair); }
    .cp-nav-btn.active { background:var(--ink); color:#fff; border-color:var(--ink); }
    .cp-nav-btn.locked { opacity:0.42; cursor:not-allowed; }
    .cp-nav-btn.locked:hover { background:transparent; border-color:transparent; }

    /* DROPDOWN CONTUL MEU */
    .cp-acct-wrap { position:relative; }
    .cp-acct-btn {
      padding:8px 13px; border:1px solid var(--ink); background:var(--soft); color:var(--ink);
      font-family:'Barlow Condensed',sans-serif; font-size:13px; letter-spacing:0.11em;
      text-transform:uppercase; cursor:pointer; display:inline-flex; align-items:center; gap:6px;
    }
    .cp-acct-btn:hover, .cp-acct-btn.open { background:var(--ink); color:#fff; }
    .cp-dropdown {
      position:absolute; right:0; top:calc(100% + 6px); width:240px; background:var(--paper);
      border:1px solid var(--ink); box-shadow:0 18px 40px rgba(0,0,0,0.14); z-index:60;
      display:none; flex-direction:column;
    }
    .cp-dropdown.open { display:flex; }
    .cp-dd-head { padding:10px 12px; background:var(--soft); border-bottom:1px solid var(--hair); font-size:11.5px; color:var(--muted); }
    .cp-dd-head strong { display:block; color:var(--ink); font-size:12.5px; }
    .cp-dd-item {
      padding:10px 12px; border:none; border-bottom:1px solid var(--hair); background:#fff;
      text-align:left; font:inherit; font-size:13px; color:var(--ink); cursor:pointer; text-decoration:none; display:block;
    }
    .cp-dd-item:hover { background:var(--soft); }
    .cp-dd-item.danger { color:var(--danger); font-weight:600; }
    .cp-dd-item:last-child { border-bottom:none; }

    /* CONȚINUT TAB-URI */
    .cp-main { margin-top:18px; }
    .cp-page { display:none; }
    .cp-page.active { display:block; }

    .card { background:var(--paper); border:1px solid var(--hair); padding:24px 26px; margin-bottom:18px; box-shadow:0 12px 30px rgba(20,20,20,0.04); }
    .card-ink { border-color:var(--ink); }
    .micro { display:block; font-family:'Barlow Condensed',sans-serif; font-size:11.5px; letter-spacing:0.16em; color:var(--muted); text-transform:uppercase; margin-bottom:4px; }
    h1 { font-family:'Barlow Condensed',sans-serif; font-size:32px; font-weight:500; letter-spacing:0.07em; text-transform:uppercase; line-height:1.08; }
    h2 { font-family:'Barlow Condensed',sans-serif; font-size:19px; font-weight:500; letter-spacing:0.12em; text-transform:uppercase; margin-bottom:12px; padding-bottom:8px; border-bottom:1px solid var(--hair); }
    h3 { font-family:'Barlow Condensed',sans-serif; font-size:16px; font-weight:600; letter-spacing:0.08em; text-transform:uppercase; margin-bottom:8px; }

    /* WINDOW ROTATIV PE ACASĂ */
    .rotator {
      position:relative; border:1px solid var(--ink); background:var(--paper);
      overflow:hidden; margin-bottom:18px; box-shadow:0 16px 40px rgba(20,20,20,0.07);
    }
    .rot-slide { display:none; padding:28px 32px; min-height:205px; flex-direction:column; justify-content:space-between; gap:14px; }
    .rot-slide.active { display:flex; }
    .rot-slide.tone-dark { background:#141414; color:#fff; }
    .rot-slide.tone-dark .rot-badge { background:#fff; color:#141414; }
    .rot-slide.tone-dark p { color:#d4d4d8; }
    .rot-slide.tone-warn { background:#FFFBEB; color:#141414; border-left:5px solid #92400E; }
    .rot-slide.tone-soft { background:var(--paper); color:var(--ink); }
    .rot-badge {
      display:inline-block; align-self:flex-start; padding:3px 9px; background:var(--ink); color:#fff;
      font-family:'Barlow Condensed',sans-serif; font-size:11.5px; letter-spacing:0.15em; text-transform:uppercase;
    }
    .rot-slide h2 { border:none; padding:0; margin:4px 0; font-size:28px; letter-spacing:0.05em; }
    .rot-slide p { font-size:14px; max-width:760px; color:#52525b; }
    .rot-controls {
      display:flex; justify-content:space-between; align-items:center; padding:10px 18px;
      background:var(--soft); border-top:1px solid var(--hair); gap:10px; flex-wrap:wrap;
    }
    .rot-dots { display:flex; gap:6px; align-items:center; }
    .rot-dot { width:26px; height:5px; border:none; background:#cfcac2; cursor:pointer; }
    .rot-dot.active { background:var(--ink); }

    .grid-2 { display:grid; grid-template-columns:1fr 1fr; gap:18px; }
    .grid-3 { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; }
    .kv { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
    .kv div { background:var(--soft); border:1px solid var(--hair); padding:10px 12px; }
    .kv span { display:block; font-size:10.5px; text-transform:uppercase; color:var(--muted); }
    .step-list { list-style:none; display:flex; flex-direction:column; gap:7px; }
    .step-list li { display:flex; justify-content:space-between; padding:8px 11px; background:var(--soft); border:1px solid var(--hair); font-size:13px; }
    .step-list li.done { border-left:3px solid var(--ok); background:#fff; }
    .prog-bar { height:6px; background:var(--soft); border:1px solid var(--hair); margin:10px 0 14px; }
    .prog-fill { height:100%; background:var(--ink); width:${pct}%; }

    .field { display:flex; flex-direction:column; gap:5px; margin-bottom:11px; }
    label { font-size:12px; font-weight:600; }
    input, textarea, select { width:100%; padding:9px 11px; border:1px solid var(--hair); background:#fff; font:inherit; font-size:13px; }
    input:focus, textarea:focus, select:focus { outline:none; border-color:var(--ink); }
    .btn {
      display:inline-flex; align-items:center; justify-content:center; gap:6px;
      padding:9px 16px; border:1px solid var(--ink); background:var(--ink); color:#fff;
      font-family:'Barlow Condensed',sans-serif; font-size:13px; letter-spacing:0.14em;
      text-transform:uppercase; cursor:pointer; text-decoration:none;
    }
    .btn:hover { background:#333; }
    .btn-out { background:#fff; color:var(--ink); }
    .btn-out:hover { background:var(--ink); color:#fff; }
    .btn-danger { background:var(--danger); border-color:var(--danger); color:#fff; }
    .btn-sm { padding:6px 11px; font-size:12px; }
    .sub-tabs { display:flex; flex-wrap:wrap; gap:6px; margin-bottom:14px; }
    .sub-tab { padding:7px 12px; border:1px solid var(--hair); background:var(--soft); color:var(--ink); font-family:'Barlow Condensed',sans-serif; font-size:12.5px; letter-spacing:0.1em; text-transform:uppercase; cursor:pointer; }
    .sub-tab.active { background:var(--ink); color:#fff; border-color:var(--ink); }
    .sub-panel { display:none; }
    .sub-panel.active { display:block; }

    .up-card { border:1px solid var(--hair); background:var(--soft); padding:16px; display:flex; flex-direction:column; gap:8px; justify-content:space-between; }
    .up-card strong { font-size:14px; }
    .up-card p { font-size:12.5px; color:var(--muted); }
    .up-price { font-family:monospace; font-size:13px; font-weight:700; }
    .doc-preview { background:var(--soft); border:1px solid var(--hair); padding:14px; font-family:ui-monospace,Consolas,monospace; font-size:12.5px; white-space:pre-wrap; max-height:320px; overflow:auto; margin-top:12px; }
    .msg { font-size:13px; margin-top:10px; min-height:18px; }
    .pill-ok { display:inline-block; padding:2px 8px; background:#dcfce7; color:#166534; font-size:11px; font-weight:700; text-transform:uppercase; }
    .pill-bad { display:inline-block; padding:2px 8px; background:#fee2e2; color:#991b1b; font-size:11px; font-weight:700; text-transform:uppercase; }
    .pill-warn { display:inline-block; padding:2px 8px; background:#fef3c7; color:#92400e; font-size:11px; font-weight:700; text-transform:uppercase; }

    /* STUDIO CANVAS STAGE */
    .studio-grid { display:grid; grid-template-columns:340px 1fr; gap:18px; align-items:start; }
    .canvas-stage {
      background:#1c1c1e; border:1px solid var(--ink); padding:16px;
      display:flex; flex-direction:column; align-items:center; justify-content:center; gap:12px; min-height:420px;
    }
    .canvas-stage canvas { max-width:100%; max-height:500px; height:auto; background:#fff; box-shadow:0 16px 40px rgba(0,0,0,0.45); }
    .site-iframe { width:100%; height:460px; border:1px solid var(--ink); background:#fff; }

    @media (max-width:860px) {
      .grid-2, .grid-3, .studio-grid { grid-template-columns:1fr; }
      .cp-nav { padding:10px 12px; }
      .rot-slide { padding:20px 18px; }
      .rot-slide h2 { font-size:22px; }
      .card { padding:18px 16px; }
    }
  </style>
</head>
<body>
  <div class="cp-shell">
    <!-- BARĂ DE NAVIGARE CLIENT (FĂRĂ VÂNZĂRI / GESTIONARE) -->
    <header class="cp-nav">
      <div class="cp-brand">
        <div class="cp-mark">AW</div>
        <div class="cp-brand-info">
          <strong id="cpTopFirmName">${esc(client.numeFirma)}</strong>
          <span>Cont Client · ${esc(client.pachet || 'Atelier Web')}</span>
        </div>
      </div>

      <nav class="cp-menu" aria-label="Meniu Cont Client">
        <button type="button" class="cp-nav-btn active" data-cp-nav="home">Acasă</button>
        <button type="button" class="cp-nav-btn ${isGuest ? 'locked' : ''}" data-cp-nav="servicii" ${isGuest ? 'disabled title="Creează cont pentru acces"' : ''}>${isGuest ? '🔒 ' : ''}Servicii</button>
        <button type="button" class="cp-nav-btn ${isGuest ? 'locked' : ''}" data-cp-nav="marketing" ${isGuest ? 'disabled title="Creează cont pentru acces"' : ''}>${isGuest ? '🔒 ' : ''}Marketing</button>
        <button type="button" class="cp-nav-btn ${isGuest ? 'locked' : ''}" data-cp-nav="studio" ${isGuest ? 'disabled title="Creează cont pentru acces"' : ''}>${isGuest ? '🔒 ' : ''}Studio</button>
        <button type="button" class="cp-nav-btn ${isGuest ? 'locked' : ''}" data-cp-nav="apps" ${isGuest ? 'disabled title="Creează cont pentru acces"' : ''}>${isGuest ? '🔒 ' : ''}Apps Lab</button>
      </nav>

      <!-- DROPDOWN CONTUL MEU (sau Creează Cont pentru Guest) -->
      ${isGuest ? `
      <div style="display:flex;gap:6px;align-items:center">
        <a href="/client" class="btn btn-out btn-sm">Intră în cont</a>
        <a href="/client?mode=register" class="btn btn-sm">Creează Cont →</a>
      </div>` : `
      <div class="cp-acct-wrap">
        <button type="button" class="cp-acct-btn" id="btnAcctMenu">👤 Contul Meu ▾</button>
        <div class="cp-dropdown" id="acctDropdown">
          <div class="cp-dd-head">
            <strong>${esc(client.numeFirma)}</strong>
            <span id="cpDdEmail">${esc(client.email || (client.username ? '@' + client.username : 'Fără email asociat'))}</span>
          </div>
          <button type="button" class="cp-dd-item" data-acct-sec="info">📋 Informații cont</button>
          <button type="button" class="cp-dd-item" data-acct-sec="email">✉️ Asociază adresa de mail</button>
          <button type="button" class="cp-dd-item" data-acct-sec="password">🔑 Schimbă parola</button>
          <button type="button" class="cp-dd-item danger" data-acct-sec="delete">🗑️ Șterge contul</button>
          <a href="/client/logout" class="cp-dd-item">← Ieșire din cont</a>
        </div>
      </div>`}
    </header>

    <main class="cp-main">
      <!-- ================================================================ -->
      <!-- 1. ACASĂ — WINDOW ROTATIV (NOUTĂȚI, ALERTE, AUTOMATIZĂRI)        -->
      <!-- ================================================================ -->
      <section class="cp-page active" data-cp-page="home">
        ${isGuest ? `
        <div class="card" style="border-color:var(--ink);border-left:5px solid var(--ink);background:#fff;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap">
          <div>
            <span class="micro">MOD VIZITATOR (GUEST) · DOAR TAB-UL ACASĂ ACTIV</span>
            <strong style="font-size:16px">Creează un cont gratuit ca să deblochezi Servicii, Marketing (Editor Site), Studio Foto/Video, Apps Lab și Contul Meu.</strong>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <a href="/client?mode=register" class="btn">Creează Cont Acum →</a>
            <a href="/client" class="btn btn-out">Am deja cont</a>
          </div>
        </div>` : ''}

        ${!isGuest && !client.cui ? `
        <div class="card" style="padding:14px 18px;border-left:4px solid #92400E;background:#FFFBEB;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <span style="font-size:13px"><strong>CUI necompletat:</strong> Poți adăuga CUI-ul firmei oricând mai târziu din <em>Contul Meu → Informații cont</em> ca să se completeze automat pe actele PDF.</span>
          <button type="button" class="btn btn-out btn-sm" data-acct-sec="info">Adaugă CUI acum →</button>
        </div>` : ''}

        ${!isGuest && isInsuranceClient ? `
        <div class="card card-ink" style="background:#f0fdf4;border-color:#166534">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap">
            <div>
              <span class="micro" style="color:#166534">🛡️ BOOST ACTIV PENTRU VÂNZARE ASIGURĂRI · ALERTĂ WHATSAPP (${esc(client.telefon || '—')})</span>
              <strong style="font-size:17px">Pagina ta personalizată de captare lead-uri RCA / CASCO / PAD / Flote + Reminder T-14 zile este live!</strong>
              <div style="font-size:12.5px;color:#3f3f46;margin-top:3px">Când un client completează formularul, primește buton direct WhatsApp către <strong>${esc(client.telefon || 'numărul tău')}</strong> cu <strong>toate datele completate</strong> + intră automat în lista ta de mai jos.</div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <a href="${esc(personalInsuranceUrl)}" target="_blank" rel="noopener" class="btn btn-sm" style="background:#166534;border-color:#166534">↗ Deschide Pagina Mea de Asigurări</a>
              <button type="button" class="btn btn-out btn-sm" id="btnCopyMyInsLink" data-ins-url="${esc(personalInsuranceUrl)}">Copiază Link</button>
            </div>
          </div>
          <div id="cpMyInsLeadsBox" style="margin-top:14px;padding-top:12px;border-top:1px solid #bbf7d0">
            <div style="font-size:12px;color:#166534;font-weight:700;text-transform:uppercase;margin-bottom:6px">📥 Cereri &amp; Alerte Lead-uri Asigurări Primite</div>
            <div id="cpMyInsLeadsList" style="font-size:13px;color:#3f3f46">Se verifică cererile primite...</div>
          </div>
        </div>` : ''}

        <div class="rotator" id="homeRotator">
          ${slides.map((s, idx) => `
            <div class="rot-slide tone-${s.tone} ${idx === 0 ? 'active' : ''}" data-rot-slide="${idx}">
              <div>
                <span class="rot-badge">${esc(s.badge)}</span>
                <h2>${esc(s.title)}</h2>
                <p>${esc(s.text)}</p>
              </div>
              <div>
                <button type="button" class="btn ${s.tone === 'dark' ? 'btn-out' : ''}" data-rot-act="${esc(s.ctaAction)}">${esc(s.ctaLabel)}</button>
              </div>
            </div>
          `).join('')}
          <div class="rot-controls">
            <div class="rot-dots" id="rotDots">
              ${slides.map((_, idx) => `<button type="button" class="rot-dot ${idx === 0 ? 'active' : ''}" data-rot-go="${idx}" aria-label="Slide ${idx + 1}"></button>`).join('')}
            </div>
            <div style="display:flex;gap:6px;align-items:center">
              <span style="font-size:11.5px;color:var(--muted)" id="rotCounter">1 / ${slides.length} · Rotire automată</span>
              <button type="button" class="btn btn-out btn-sm" id="btnRotPrev">←</button>
              <button type="button" class="btn btn-out btn-sm" id="btnRotNext">→</button>
            </div>
          </div>
        </div>

        ${paymentLocked ? `
        <div class="card" style="border-color:#92400E;border-left:5px solid #92400E;background:#FFFBEB">
          <h2 style="border-color:#fde68a;color:#92400E">PROFORMĂ AVANS 50% — CONT ÎN MOD PREVIZUALIZARE</h2>
          <p style="font-size:13.5px;margin-bottom:12px">Propunerea ta a fost acceptată (amprentă <code>${esc((client.receiptHash || '').slice(0, 14))}</code>). După confirmarea avansului, se deblochează încărcarea materialelor și livrarea live.</p>
          <div class="kv">
            <div><span>Avans de plată (50%)</span><strong>${formatLei(Math.round((Number(client.oneTimeValue) || 0) * 0.5) || Number(client.oneTimeValue) || 0)}</strong></div>
            <div><span>Total pachet</span><strong>${formatLei(client.oneTimeValue)}${client.mrrValue ? ' + ' + formatLei(client.mrrValue) + '/l' : ''}</strong></div>
            <div><span>Referință plată</span><strong>Avans ${esc(client.numeFirma)}</strong></div>
            <div><span>Beneficiar / Contact</span><strong>${esc(agency.denumire || 'Atelier Web')}</strong></div>
          </div>
        </div>` : ''}

        <div class="grid-2" id="homeProgress">
          <div class="card">
            <h2>Progres Livrare Live (${doneCount}/${CHECK_LABELS.length} · ${pct}%)</h2>
            <div class="prog-bar"><div class="prog-fill"></div></div>
            <ul class="step-list">
              ${CHECK_LABELS.map(([k, lbl]) => `
                <li class="${ch[k] ? 'done' : ''}">
                  <span>${esc(lbl)}</span>
                  <strong>${ch[k] ? '✓ Gata' : 'În curs'}</strong>
                </li>
              `).join('')}
            </ul>
          </div>

          <div class="card">
            <h2>Status Tehnic, Alerte &amp; Acces Rapid</h2>
            <div class="kv" style="margin-bottom:14px">
              <div><span>Domeniu</span><strong>${esc(r.domainExpiry || 'Activ')}</strong></div>
              <div><span>Certificat SSL</span><strong>${esc(r.sslExpiry || 'Activ')}</strong></div>
              <div><span>Hosting / Server</span><strong>${esc(r.hostingExpiry || 'Activ')}</strong></div>
              <div><span>Abonament Lunar</span><strong>${client.mrrValue ? formatLei(client.mrrValue) + '/lună' : 'Neactivat'}</strong></div>
            </div>
            <h3>Automatizări recomandate pentru ${esc(client.domeniu || 'firma ta')}</h3>
            <ul class="step-list" style="margin-bottom:14px">
              ${nicheAutos.map(a => `<li class="done"><span><strong>${esc(a.title)}</strong><br/><small style="color:var(--muted)">${esc(a.desc)}</small></span></li>`).join('')}
            </ul>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              ${isGuest
                ? `<a href="/client?mode=register" class="btn btn-sm">Creează Cont pentru a debloca toate modulele →</a>`
                : `<button type="button" class="btn btn-sm" data-jump-nav="marketing">🌐 Editează Site-ul</button>
                   <button type="button" class="btn btn-out btn-sm" data-jump-nav="studio">🎬 Studio Foto &amp; Video</button>
                   <button type="button" class="btn btn-out btn-sm" data-jump-nav="apps">🧪 Apps Lab</button>`}
            </div>
          </div>
        </div>

        ${!isGuest ? `
        <div class="card">
          <h2>Trimite Materiale, Poze sau Cereri de Modificare către Echipă</h2>
          ${paymentLocked ? `<p style="font-size:13px;color:#92400E;margin-bottom:10px"><em>Se deblochează automat după confirmarea avansului.</em></p>` : `<p style="font-size:13px;color:var(--muted);margin-bottom:12px">Trimite oricând programul, servicii noi sau link-uri cu poze — intră direct ca tichet în fișa ta.</p>`}
          <form id="portalMatForm">
            <div class="grid-2">
              <div class="field"><label>CUI / Date facturare</label><input type="text" id="pmCui" value="${esc(mat.cui || client.cui || '')}" ${paymentLocked ? 'disabled' : ''} /></div>
              <div class="field"><label>Program de lucru</label><input type="text" id="pmSchedule" value="${esc(mat.schedule || '')}" placeholder="Luni–Vineri 09:00–18:00" ${paymentLocked ? 'disabled' : ''} /></div>
              <div class="field"><label>Număr dedicat Bot WhatsApp</label><input type="text" id="pmWaDedicated" value="${esc(mat.whatsappDedicated || '')}" placeholder="07xx xxx xxx" ${paymentLocked ? 'disabled' : ''} /></div>
              <div class="field"><label>Email Google Calendar / Facturare</label><input type="text" id="pmCalEmail" value="${esc(mat.calendarEmail || '')}" placeholder="programari@firma.ro" ${paymentLocked ? 'disabled' : ''} /></div>
            </div>
            <div class="field"><label>Servicii &amp; prețuri</label><textarea id="pmServices" rows="2" ${paymentLocked ? 'disabled' : ''}>${esc(mat.servicesText || '')}</textarea></div>
            <div class="field"><label>Link poze / logo / detalii modificare</label><textarea id="pmNotes" rows="2" ${paymentLocked ? 'disabled' : ''}>${esc(mat.notes || '')}</textarea></div>
            <button type="submit" class="btn" id="pmSubmitBtn" ${paymentLocked ? 'disabled' : ''}>${paymentLocked ? 'Blocat până la confirmarea avansului' : 'Trimite în Studio →'}</button>
            <div class="msg" id="pmMsg"></div>
          </form>
        </div>

        <div class="card">
          <h2>Feedback Rapid Colaborare</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${[5, 4, 3, 2, 1].map(n => `<button type="button" class="btn btn-out btn-sm" data-rate-stars="${n}">${'★'.repeat(n)} (${n})</button>`).join('')}
          </div>
          <div class="msg" id="rateMsg"></div>
        </div>` : ''}
      </section>

      <!-- ================================================================ -->
      <!-- 2. SERVICII — ACTIVE + ACTIVARE 1-CLICK & AUTOMATIZĂRI           -->
      <!-- ================================================================ -->
      <section class="cp-page" data-cp-page="servicii">
        <div class="card">
          <span class="micro">PORTOFOLIUL TĂU ACTIV</span>
          <h1>Serviciile Tale Contractate</h1>
          <div class="grid-2" style="margin-top:14px">
            ${(client.services || []).length ? (client.services || []).map(s => `
              <div class="up-card" style="border-left:3px solid var(--ok);background:#fff">
                <div>
                  <span class="pill-ok">${esc(s.status || 'Activ')}</span>
                  <strong style="display:block;margin-top:6px">${esc(s.name)}</strong>
                  <p>${esc(s.category || 'Serviciu digital')}</p>
                </div>
                <div class="up-price">${s.oneTime ? formatLei(s.oneTime) : ''}${s.mrr ? (s.oneTime ? ' + ' : '') + formatLei(s.mrr) + '/lună' : ''}</div>
              </div>
            `).join('') : '<p style="color:var(--muted)">Nu ai servicii listate încă — alege unul din catalogul de mai jos.</p>'}
          </div>
          ${contracts.length ? `
            <h3 style="margin-top:18px">Dovadă Imutabilă SHA-256 &amp; Acte Adiționale (${contracts.length})</h3>
            <ul class="step-list">
              ${contracts.map(sn => `<li class="done"><span><strong>${esc(sn.type || 'CONTRACT')}</strong> · ${new Date(sn.acceptedAt).toLocaleDateString('ro-RO')} · ${formatLei(sn.oneTimeValue)}</span><code>SHA: ${esc((sn.sha256 || '').slice(0, 12))}</code></li>`).join('')}
            </ul>
          ` : ''}
        </div>

        <div class="card">
          <span class="micro">CATALOG EXTINDERI &amp; AUTOMATIZĂRI 1-CLICK</span>
          <h2>Activează Servicii &amp; Automatizări Noi</h2>
          <div class="grid-3">
            ${upsellCandidates.map(s => `
              <div class="up-card">
                <div>
                  <strong>${esc(s.name)}</strong>
                  <p style="margin-top:4px">${esc(s.desc)}</p>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:10px">
                  <span class="up-price">${s.oneTime ? formatLei(s.oneTime) : formatLei(s.mrr) + '/lună'}</span>
                  <button type="button" class="btn btn-out btn-sm" data-req-upsell="${esc(s.id)}" data-req-name="${esc(s.name)}">Solicită →</button>
                </div>
              </div>
            `).join('')}
          </div>
          <div class="msg" id="upMsg"></div>
        </div>
      </section>

      <!-- ================================================================ -->
      <!-- 3. MARKETING — SITE-UL TĂU, EDITOR DIRECT & CUMPĂRĂ SITE         -->
      <!-- ================================================================ -->
      <section class="cp-page" data-cp-page="marketing">
        <div class="card card-ink">
          <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px;margin-bottom:14px">
            <div>
              <span class="micro">MARKETING &amp; PREZENȚĂ WEB</span>
              <h1>Site-ul Tău — Editează Direct în Aplicație</h1>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              ${client.websiteUrl ? `<a class="btn btn-out btn-sm" href="${esc(client.websiteUrl)}" target="_blank" rel="noopener">↗ Vezi Site Live</a>` : ''}
              ${client.demoUrl ? `<a class="btn btn-out btn-sm" href="${esc(client.demoUrl)}" target="_blank" rel="noopener">↗ Vezi Demo</a>` : ''}
              <button type="button" class="btn btn-sm" id="btnSiteSaveDirect">✓ Salvează &amp; Publică Site-ul</button>
            </div>
          </div>

          <div class="grid-2">
            <div>
              <div class="field"><label>Titlu principal (Hero)</label><input type="text" id="msHeroTitle" value="${esc(bootstrapData.siteConfig.heroTitle)}" /></div>
              <div class="field"><label>Descriere scurtă</label><textarea id="msHeroSub" rows="2">${esc(bootstrapData.siteConfig.heroSubtitle)}</textarea></div>
              <div class="grid-2" style="gap:10px">
                <div class="field"><label>Text buton principal</label><input type="text" id="msCta" value="${esc(bootstrapData.siteConfig.ctaText)}" /></div>
                <div class="field"><label>Culoare accent site</label><input type="color" id="msColor" value="${esc(bootstrapData.siteConfig.accentColor)}" style="height:38px;padding:3px" /></div>
              </div>
              <div class="grid-2" style="gap:10px">
                <div class="field"><label>Telefon afișat</label><input type="text" id="msPhone" value="${esc(bootstrapData.siteConfig.phone)}" /></div>
                <div class="field"><label>Program</label><input type="text" id="msSchedule" value="${esc(bootstrapData.siteConfig.schedule)}" /></div>
              </div>
              <div class="field"><label>Adresă</label><input type="text" id="msAddress" value="${esc(bootstrapData.siteConfig.address)}" /></div>
              <div class="field"><label>Servicii &amp; Prețuri (câte unul pe linie: <code>Nume — Preț</code>)</label><textarea id="msServices" rows="4">${esc(bootstrapData.siteConfig.servicesText)}</textarea></div>
              <div class="msg" id="msSaveMsg"></div>
            </div>
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
                <span class="micro" style="margin:0">PREVIZUALIZARE LIVE SITE-UL TĂU</span>
                <span style="font-size:11.5px;color:var(--muted)">Se actualizează în timp real</span>
              </div>
              <iframe id="msPreviewFrame" class="site-iframe" title="Previzualizare Live Site Client"></iframe>
            </div>
          </div>
        </div>

        <div class="card">
          <span class="micro">VREI UN SITE NOU SAU UPGRADE COMPLET?</span>
          <h2>Cumpără / Comandă Site Nou (1-Click)</h2>
          <div class="grid-3">
            <div class="up-card">
              <div>
                <strong>Landing Page Minimalist</strong>
                <p style="margin-top:4px">1 pagină ultra-rapidă, formular lead-uri, buton WhatsApp, GDPR/ANPC &amp; mobil perfect.</p>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px">
                <span class="up-price">1.100 LEI</span>
                <button type="button" class="btn btn-sm" data-req-upsell="site_landing" data-req-name="Comandă Site — Landing Page Minimalist (1.100 LEI)">Cumpără →</button>
              </div>
            </div>
            <div class="up-card" style="border-color:var(--ink);background:#fff">
              <div>
                <strong>Site Prezentare Start Local</strong>
                <p style="margin-top:4px">4–6 secțiuni complete, SEO Local 10/10, GDPR + ANPC SAL/SOL, Cyber 10/10 &amp; editare directă.</p>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px">
                <span class="up-price">1.900 LEI</span>
                <button type="button" class="btn btn-sm" data-req-upsell="site_start_local" data-req-name="Comandă Site — Start Local (1.900 LEI)">Cumpără →</button>
              </div>
            </div>
            <div class="up-card">
              <div>
                <strong>Site + Programări &amp; Bot WhatsApp</strong>
                <p style="margin-top:4px">Site complet + preluare programări online 24/7 + reminder WhatsApp 24h + recenzii Google.</p>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px">
                <span class="up-price">2.950 LEI</span>
                <button type="button" class="btn btn-sm" data-req-upsell="site_crestere_imm" data-req-name="Comandă Site — Pachet Creștere IMM (2.950 LEI)">Cumpără →</button>
              </div>
            </div>
          </div>
          <div class="msg" id="mktBuyMsg"></div>
        </div>

        <div class="card">
          <h2>Link Direct WhatsApp &amp; Mesaje Rapide pentru Clienții Tăi</h2>
          <div class="grid-2">
            <div class="field"><label>Telefon WhatsApp firmă</label><input type="text" id="cdWaPhone" value="${esc(client.telefon || '')}" /></div>
            <div class="field"><label>Mesaj pre-completat</label><input type="text" id="cdWaText" value="Bună ziua! Doresc o programare / ofertă la ${esc(client.numeFirma)}." /></div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px">
            <input type="text" id="cdWaLinkOut" readonly style="flex:1;min-width:220px;font-family:monospace;font-size:12px" />
            <button type="button" class="btn btn-out btn-sm" id="btnCdCopyWaLink">Copiază Link</button>
            <a class="btn btn-sm" id="btnCdTestWaLink" href="#" target="_blank" rel="noopener">Testează ↗</a>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px" id="cdQuickMsgs"></div>
        </div>
      </section>

      <!-- ================================================================ -->
      <!-- 4. STUDIO — PHOTO EDITOR, PRODUCT PLACEMENT & VIDEO RENDERER     -->
      <!-- ================================================================ -->
      <section class="cp-page" data-cp-page="studio">
        <div class="card card-ink">
          <span class="micro">STUDIO CREATIV ÎN BROWSER · RANDARE DIRECTĂ HD (PNG &amp; WEBM)</span>
          <h1>Studio Foto, Product Placement &amp; Video</h1>
          <div class="sub-tabs" style="margin-top:12px">
            <button type="button" class="sub-tab active" data-st-tab="photo">1. 📸 Photo Editor (Randare PNG)</button>
            <button type="button" class="sub-tab" data-st-tab="placement">2. 🛍️ Product Placement (Randare PNG)</button>
            <button type="button" class="sub-tab" data-st-tab="video">3. 🎥 Video Renderer (Randare .WEBM)</button>
          </div>

          <!-- 4A. PHOTO EDITOR -->
          <div class="sub-panel active" data-st-panel="photo">
            <div class="studio-grid">
              <div>
                <div class="field">
                  <label>1. Încarcă o poză (JPG / PNG / WEBP)</label>
                  <input type="file" id="peFile" accept="image/*" />
                </div>
                <div class="field">
                  <label>Format export Social Media</label>
                  <select id="peFormat">
                    <option value="1080x1080">1:1 Instagram / Facebook (1080×1080)</option>
                    <option value="1080x1920">9:16 Reels / Story / TikTok (1080×1920)</option>
                    <option value="1280x720">16:9 Banner Site / YouTube (1280×720)</option>
                  </select>
                </div>
                <div class="field">
                  <label>Filtru rapid</label>
                  <select id="pePreset">
                    <option value="none">Original Curat</option>
                    <option value="editorial">Editorial Minimalist</option>
                    <option value="bw">Alb-Negru Luxury</option>
                    <option value="warm">Cald / Cinematic</option>
                    <option value="vivid">Contrast Puternic</option>
                  </select>
                </div>
                <div class="grid-2" style="gap:8px">
                  <div class="field"><label>Luminozitate (<span id="peBrVal">100</span>%)</label><input type="range" id="peBright" min="50" max="150" value="100" /></div>
                  <div class="field"><label>Contrast (<span id="peCoVal">100</span>%)</label><input type="range" id="peContrast" min="50" max="160" value="100" /></div>
                </div>
                <div class="field"><label>Saturație (<span id="peSatVal">100</span>%)</label><input type="range" id="peSat" min="0" max="180" value="100" /></div>
                <div class="field"><label>Titlu peste poză (opțional)</label><input type="text" id="peTitle" value="${esc(client.numeFirma)}" placeholder="Ex: Ofertă de sezon" /></div>
                <div class="field"><label>Subtitlu / Preț / Telefon</label><input type="text" id="peSub" value="${esc(client.telefon || '')}" placeholder="Ex: Programează-te acum" /></div>
                <div class="grid-2" style="gap:8px">
                  <div class="field"><label>Poziție text</label><select id="pePos"><option value="bottom">Jos</option><option value="top">Sus</option><option value="center">Centru</option></select></div>
                  <div class="field"><label>Banda overlay</label><select id="peOverlay"><option value="dark">Întunecată</option><option value="light">Deschisă</option><option value="none">Fără bandă</option></select></div>
                </div>
                <button type="button" class="btn" id="btnPeDownload" style="width:100%">⬇️ Randează &amp; Descarcă PNG HD</button>
              </div>
              <div class="canvas-stage">
                <canvas id="peCanvas" width="1080" height="1080"></canvas>
                <span style="font-size:11.5px;color:#a1a1aa">Previzualizare randare live · 100% în browser</span>
              </div>
            </div>
          </div>

          <!-- 4B. PRODUCT PLACEMENT STUDIO -->
          <div class="sub-panel" data-st-panel="placement">
            <div class="studio-grid">
              <div>
                <div class="field">
                  <label>1. Scenă / Fundal Editorial</label>
                  <select id="ppScene">
                    <option value="stone">Studio Piatră &amp; Lumină Naturală</option>
                    <option value="marble">Marmură Caldă &amp; Podium</option>
                    <option value="dark">Studio Negru Mat Luxury</option>
                    <option value="beige">Arhitectural Bej Minimalist</option>
                    <option value="custom">Încarcă poza ta de fundal ↓</option>
                  </select>
                </div>
                <div class="field"><label>Fundal propriu (opțional)</label><input type="file" id="ppBgFile" accept="image/*" /></div>
                <div class="field"><label>2. Încarcă Poza Produsului / Logo-ului *</label><input type="file" id="ppProdFile" accept="image/*" /></div>
                <div class="field" style="flex-direction:row;align-items:center;gap:8px">
                  <input type="checkbox" id="ppRemoveWhite" style="width:auto" />
                  <label for="ppRemoveWhite" style="margin:0;cursor:pointer">Elimină automat fundalul alb al produsului</label>
                </div>
                <div class="grid-2" style="gap:8px">
                  <div class="field"><label>Poziție X (<span id="ppXVal">50</span>%)</label><input type="range" id="ppX" min="10" max="90" value="50" /></div>
                  <div class="field"><label>Poziție Y (<span id="ppYVal">54</span>%)</label><input type="range" id="ppY" min="15" max="85" value="54" /></div>
                </div>
                <div class="grid-2" style="gap:8px">
                  <div class="field"><label>Dimensiune (<span id="ppScaleVal">52</span>%)</label><input type="range" id="ppScale" min="15" max="95" value="52" /></div>
                  <div class="field"><label>Umbră 3D (<span id="ppShVal">35</span>)</label><input type="range" id="ppShadow" min="0" max="70" value="35" /></div>
                </div>
                <div class="field"><label>Etichetă produs / Preț</label><input type="text" id="ppLabel" placeholder="Ex: NOU · 190 LEI" /></div>
                <button type="button" class="btn" id="btnPpDownload" style="width:100%">⬇️ Randează Product Placement PNG HD</button>
              </div>
              <div class="canvas-stage">
                <canvas id="ppCanvas" width="1080" height="1080"></canvas>
                <span style="font-size:11.5px;color:#a1a1aa">Product Placement Live · Poziționează produsul și descarcă PNG</span>
              </div>
            </div>
          </div>

          <!-- 4C. VIDEO CREATOR & RENDERER (.WEBM) -->
          <div class="sub-panel" data-st-panel="video">
            <div class="studio-grid">
              <div>
                <div class="field"><label>1. Încarcă 1–5 poze pentru scenele video</label><input type="file" id="vdFiles" accept="image/*" multiple /></div>
                <div class="field">
                  <label>Format Video</label>
                  <select id="vdFormat">
                    <option value="720x1280">9:16 Reels / TikTok / Story (720×1280)</option>
                    <option value="1280x720">16:9 Landscape / Facebook / Site (1280×720)</option>
                  </select>
                </div>
                <div class="field"><label>Scena 1 — Titlu Hook</label><input type="text" id="vdHook" value="${esc(client.numeFirma)}" /></div>
                <div class="field"><label>Scena 2 — Beneficiu / Ofertă</label><input type="text" id="vdBody" value="Calitate și servicii rapide în ${esc(client.localitate || client.judet || 'orașul tău')}" /></div>
                <div class="field"><label>Scena 3 — Îndemn final (CTA)</label><input type="text" id="vdCta" value="Sună / WhatsApp: ${esc(client.telefon || 'Programează-te acum')}" /></div>
                <div class="grid-2" style="gap:8px">
                  <div class="field"><label>Durată / scenă (sec)</label><input type="number" id="vdSec" value="3" min="2" max="6" /></div>
                  <div class="field"><label>Culoare accent</label><input type="color" id="vdAccent" value="#141414" style="height:38px;padding:3px" /></div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <button type="button" class="btn btn-out" id="btnVdPreview" style="flex:1">▶ Previzualizare</button>
                  <button type="button" class="btn" id="btnVdRender" style="flex:1">🎬 Randează .WEBM</button>
                </div>
                <div class="msg" id="vdMsg"></div>
              </div>
              <div class="canvas-stage">
                <canvas id="vdCanvas" width="720" height="1280" style="max-height:480px"></canvas>
                <span style="font-size:11.5px;color:#a1a1aa">Randare video 30 FPS direct în aplicație · Export .WEBM 0€</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ================================================================ -->
      <!-- 5. APPS LAB — TOATE UNELTELE APLICABILE CLIENTULUI               -->
      <!-- ================================================================ -->
      <section class="cp-page" data-cp-page="apps">
        <div class="card card-ink">
          <span class="micro">APPS LAB · UNELTE REPETITIVE &amp; FISCALE PENTRU ${esc(client.numeFirma)}</span>
          <h1>Apps Lab — Biroul Tău Digital</h1>
          <div class="sub-tabs" style="margin-top:12px">
            <button type="button" class="sub-tab active" data-app-tab="docs">1. 📄 Acte Tip PDF (9 acte)</button>
            <button type="button" class="sub-tab" data-app-tab="anaf">2. 🔍 Verificare ANAF (CUI)</button>
            <button type="button" class="sub-tab" data-app-tab="legea72">3. ⚖️ Facturi Restante (Legea 72)</button>
            <button type="button" class="sub-tab" data-app-tab="art460">4. 🏢 Impozit Clădiri 5%→1%</button>
            <button type="button" class="sub-tab" data-app-tab="tva">5. 🧮 TVA, Adaos &amp; Depozite 10%</button>
            <button type="button" class="sub-tab" data-app-tab="hr">6. 🏥 FNUASS 90z &amp; Handicap Art. 78</button>
          </div>

          <!-- APP 1: ACTE TIP -->
          <div class="sub-panel active" data-app-panel="docs">
            <div class="grid-2" style="margin-bottom:8px">
              <div class="field">
                <label>Alege actul de generat (datele firmei tale intră automat)</label>
                <select id="cdDocKey">
                  <option value="imputernicire">Împuternicire / Delegație (Primărie, ANAF, Bancă)</option>
                  <option value="adeverinta-salariat">Adeverință de Salariat (Bancă, Medic, Grădiniță)</option>
                  <option value="cerere-concediu">Cerere de Concediu de Odihnă</option>
                  <option value="pv-predare-primire">Proces-Verbal Predare-Primire</option>
                  <option value="oferta-comerciala">Ofertă Comercială / Deviz Rapid</option>
                  <option value="notificare-plata">Notificare / Somație Plată Factură Restantă</option>
                  <option value="notificare-legea-9">Notificare Instituție Publică — Legea 9/2023 („Fără dosar cu șină”)</option>
                  <option value="ordin-deplasare">Ordin de Deplasare (Delegație)</option>
                  <option value="acord-marketing">Acord GDPR Marketing Clienți</option>
                  <option value="nota-informare-gdpr">Notă de Informare GDPR Clienți</option>
                </select>
              </div>
              <div class="field"><label>Reprezentant firmă (semnatar)</label><input type="text" id="cdFirmRep" value="${esc(client.persoanaContact || '')}" /></div>
            </div>
            <div id="cdDynamicFields" class="grid-2" style="margin-bottom:8px"></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" class="btn btn-sm" id="btnCdGenerate">Generează Act →</button>
              <button type="button" class="btn btn-out btn-sm" id="btnCdCopy">Copiază Text</button>
              <button type="button" class="btn btn-out btn-sm" id="btnCdPrint">Printează / PDF</button>
            </div>
            <div id="cdOutputWrap" style="display:none"><div class="doc-preview" id="cdOutputText"></div></div>
            <div class="msg" id="cdMsg"></div>
          </div>

          <!-- APP 2: VERIFICARE ANAF -->
          <div class="sub-panel" data-app-panel="anaf">
            <p style="font-size:13px;color:var(--muted);margin-bottom:10px">Verifică orice furnizor sau client în registrul oficial <strong>ANAF v9</strong> (Plătitor TVA, TVA la încasare, RO e-Factura, risc Inactiv Fiscal Art. 11).</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end">
              <div class="field" style="flex:1;min-width:220px;margin-bottom:0"><label>CUI partener / furnizor</label><input type="text" id="cdAnafCui" placeholder="Ex: RO14399840" /></div>
              <button type="button" class="btn btn-sm" id="btnCdAnafCheck">Verifică în ANAF →</button>
            </div>
            <div id="cdAnafOut" style="margin-top:12px"></div>
          </div>

          <!-- APP 3: RECUPERARE FACTURI RESTANTE LEGEA 72/2013 -->
          <div class="sub-panel" data-app-panel="legea72">
            <p style="font-size:13px;color:var(--muted);margin-bottom:10px">Pe Legea nr. 72/2013 (B2B), fiecare factură restantă îți dă dreptul automat la <strong>40 EUR daune minime (Art. 10)</strong> + <strong>dobândă legală BNR + 8% (~14,5%/an)</strong>.</p>
            <div class="grid-3">
              <div class="field"><label>Debitor (Firmă restantă)</label><input type="text" id="cl72Debt" placeholder="SC Client Restant SRL" /></div>
              <div class="field"><label>CUI Debitor</label><input type="text" id="cl72DebtCui" placeholder="RO87654321" /></div>
              <div class="field"><label>Nr. &amp; Data Facturii</label><input type="text" id="cl72InvNo" placeholder="FAC-2026-108" /></div>
              <div class="field"><label>Sumă restantă (LEI)</label><input type="number" id="cl72Sum" value="10000" /></div>
              <div class="field"><label>Zile întârziere</label><input type="number" id="cl72Days" value="45" /></div>
              <div class="field"><label>IBAN încasare al firmei tale</label><input type="text" id="cl72Iban" placeholder="RO00 BTRL ..." /></div>
            </div>
            <div class="kv" id="cl72Out" style="margin-top:8px"></div>
            <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
              <button type="button" class="btn btn-sm" id="btnCl72Gen">Generează Somația →</button>
              <button type="button" class="btn btn-out btn-sm" id="btnCl72Copy">Copiază Somația</button>
              <button type="button" class="btn btn-out btn-sm" id="btnCl72Print">Printează / Salvează PDF</button>
            </div>
            <div id="cl72PreviewWrap" style="display:none"><div class="doc-preview" id="cl72Preview"></div></div>
            <div class="msg" id="cl72Msg"></div>
          </div>

          <!-- APP 4: IMPOZIT CLĂDIRI 5% -> 1% (ART. 460) -->
          <div class="sub-panel" data-app-panel="art460">
            <p style="font-size:13px;color:var(--muted);margin-bottom:10px">Dacă firma deține o clădire/hală fără raport de evaluare ANEVAR depus în ultimii 5 ani, primăria aplică <strong>5% impozit</strong> în loc de ~1,3% (Art. 460 alin. 8 Cod Fiscal).</p>
            <div class="grid-3">
              <div class="field"><label>Valoare clădire / hală (LEI)</label><input type="number" id="cl460Val" value="800000" step="50000" /></div>
              <div class="field"><label>Cotă normală cu ANEVAR (%)</label><input type="number" id="cl460Norm" value="1.3" step="0.1" /></div>
              <div class="field"><label>Cotă penalizată (%)</label><input type="number" id="cl460Pen" value="5.0" step="0.1" /></div>
            </div>
            <div class="kv" id="cl460Out" style="margin-top:8px"></div>
          </div>

          <!-- APP 5: TVA, ADAOS & DEPOZITE 10% -->
          <div class="sub-panel" data-app-panel="tva">
            <div class="grid-2">
              <div class="field"><label>Sumă (LEI)</label><input type="number" id="cdTvaSum" value="1000" step="10" /></div>
              <div class="field"><label>Cotă TVA (%)</label><select id="cdTvaRate"><option value="19" selected>19%</option><option value="9">9%</option><option value="5">5%</option><option value="0">0%</option></select></div>
              <div class="field"><label>Direcție</label><select id="cdTvaDir"><option value="add" selected>Fără TVA → Cu TVA</option><option value="extract">Cu TVA → Extrage TVA</option></select></div>
              <div class="field"><label>Adaos comercial (%)</label><input type="number" id="cdMarkup" value="30" /></div>
            </div>
            <div class="kv" id="cdTvaOut"></div>
          </div>

          <!-- APP 6: FNUASS 90 ZILE & HANDICAP ART. 78 -->
          <div class="sub-panel" data-app-panel="hr">
            <div class="grid-2">
              <div class="up-card" style="background:#fff">
                <h3>🏥 Prag Fatal 90 Zile Concedii Medicale (FNUASS)</h3>
                <div class="field"><label>Data dreptului de cerere (D112)</label><input type="date" id="clFnDate" /></div>
                <div class="field"><label>Sumă de recuperat de la CAS (LEI)</label><input type="number" id="clFnSum" value="4500" /></div>
                <div id="clFnOut" style="font-size:13px"></div>
              </div>
              <div class="up-card" style="background:#fff">
                <h3>♿ Fond de Handicap (Art. 78 — Firme ≥50 angajați)</h3>
                <div class="field"><label>Număr angajați firmă</label><input type="number" id="cl78Emp" value="55" min="1" /></div>
                <div class="field"><label>Salariu minim referință (LEI)</label><input type="number" id="cl78Wage" value="4050" /></div>
                <div id="cl78Out" style="font-size:13px"></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ================================================================ -->
      <!-- 6. CONTUL MEU — INFORMAȚII, ASOCIAZĂ EMAIL, PAROLĂ, ȘTERGE CONT  -->
      <!-- ================================================================ -->
      <section class="cp-page" data-cp-page="account">
        <div class="card card-ink">
          <span class="micro">SETĂRI CONT CLIENT</span>
          <h1 id="acctPageTitle">Contul Meu</h1>

          <!-- 6A. INFORMAȚII CONT -->
          <div class="sub-panel active" data-acct-panel="info" style="margin-top:14px">
            <h2>Informații Cont &amp; Firmă</h2>
            <form id="acctInfoForm">
              <div class="grid-2">
                <div class="field"><label>Nume Firmă</label><input type="text" id="acFirm" value="${esc(client.numeFirma)}" required /></div>
                <div class="field"><label>CUI</label><input type="text" id="acCui" value="${esc(client.cui || '')}" /></div>
                <div class="field"><label>Persoană de contact</label><input type="text" id="acContact" value="${esc(client.persoanaContact || '')}" /></div>
                <div class="field"><label>Telefon</label><input type="text" id="acPhone" value="${esc(client.telefon || '')}" /></div>
                <div class="field"><label>Domeniu activitate</label><input type="text" id="acDomain" value="${esc(client.domeniu || '')}" /></div>
                <div class="field"><label>Adresă</label><input type="text" id="acAddr" value="${esc(client.adresa || '')}" /></div>
              </div>
              <button type="submit" class="btn btn-sm">Salvează Informațiile →</button>
              <div class="msg" id="acInfoMsg"></div>
            </form>
          </div>

          <!-- 6B. ASOCIAZĂ ADRESĂ DE MAIL -->
          <div class="sub-panel" data-acct-panel="email" style="margin-top:14px">
            <h2>Asociază / Actualizează Adresa de Email</h2>
            <p style="font-size:13px;color:var(--muted);margin-bottom:12px">Adresa de email asociată poate fi folosită pentru autentificare în <code>/client</code>, facturare și notificări importante.</p>
            <form id="acctEmailForm" style="max-width:460px">
              <div class="field"><label>Adresă de email</label><input type="email" id="acEmail" value="${esc(client.email || '')}" required placeholder="office@firma.ro" /></div>
              <button type="submit" class="btn btn-sm">Asociază Email →</button>
              <div class="msg" id="acEmailMsg"></div>
            </form>
          </div>

          <!-- 6C. SCHIMBĂ PAROLA (COD ACCES) -->
          <div class="sub-panel" data-acct-panel="password" style="margin-top:14px">
            <h2>Schimbă Parola / Codul de Acces</h2>
            <form id="acctPassForm" style="max-width:460px">
              <div class="field"><label>Parola / Codul actual</label><input type="password" id="acOldPass" required /></div>
              <div class="field"><label>Parola nouă (minim 6 caractere)</label><input type="password" id="acNewPass" required minlength="6" /></div>
              <div class="field"><label>Confirmă parola nouă</label><input type="password" id="acNewPass2" required minlength="6" /></div>
              <button type="submit" class="btn btn-sm">Actualizează Parola →</button>
              <div class="msg" id="acPassMsg"></div>
            </form>
          </div>

          <!-- 6D. ȘTERGE CONTUL -->
          <div class="sub-panel" data-acct-panel="delete" style="margin-top:14px">
            <h2 style="color:var(--danger);border-color:#fca5a5">Șterge Contul Permanent (GDPR Art. 17)</h2>
            <p style="font-size:13px;color:#52525b;margin-bottom:14px">Această acțiune șterge permanent contul tău de acces din portalul clienților și nu poate fi anulată. Pentru confirmare, introdu parola actuală și scrie <code>STERGE</code>.</p>
            <form id="acctDeleteForm" style="max-width:460px">
              <div class="field"><label>Parola / Codul actual</label><input type="password" id="acDelPass" required /></div>
              <div class="field"><label>Scrie <code>STERGE</code> pentru confirmare</label><input type="text" id="acDelConfirm" required placeholder="STERGE" /></div>
              <button type="submit" class="btn btn-danger btn-sm">🗑️ Șterge Contul Definitiv</button>
              <div class="msg" id="acDelMsg"></div>
            </form>
          </div>
        </div>
      </section>
    </main>
  </div>

  <script>window.__CP_BOOT__ = ${JSON.stringify(bootstrapData).replace(/</g, '\\u003c')};</script>
  <script src="/client-portal.js"></script>
</body>
</html>`;
}

module.exports = { renderClientPortalPage };
