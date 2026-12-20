'use strict';

/**
 * Atelier Web v5.1 — Lifecycle & Automation Chains Engine
 * Implementează:
 * - Deduplicare (telefon / CUI / domeniu) & Carantină lead-uri toxice
 * - Radarul de Tăcere (filtru WhatsApp/FB/antivirus bot) + Scor de Intenție + De-escaladare din Scroll
 * - Mașina de stări Anti-Fricțiune (INTEREST_HIGH -> SIGNED_UNPAID -> PAID_ONBOARDING)
 * - Scut de Livrare & SLA (Nivel 1: +48h, Nivel 2: +5z BLOCKED_BY_CLIENT, Nivel 3: +10z escaladare)
 * - Semafor Plată/Facturare (verde/galben/portocaliu/roșu) & Arbitru Anti-Suprapunere (max 1 ofertă / 14z)
 * - Radar de Churn & Salvare MRR + Fabrica de Dovezi (studii de caz anonimizate)
 * - Lanțul „Oferta Vie” & Reactivare „Frigider” (30/60/90 zile) cu respectare manual_override
 * - KPI-uri Executive (Speed-to-Lead, Accept->Plătit %, Client-Wait Time)
 */

const HIGH_TICKET_CHAINS = [
  {
    id: 'chain_missed_calls',
    name: 'Recuperare Apeluri Ratate',
    trigger: 'Apel nepreluat >15s sau în afara programului',
    flow: 'Centrală VoIP/Telefon → Webhook → SMS/WhatsApp instant cu link programare + task prioritar dimineața',
    kpi: '% apeluri recuperate în <30 min',
    setupLei: 1100,
    mrrLei: 350
  },
  {
    id: 'chain_anti_noshow',
    name: 'Anti No-Show (Programări Protejate)',
    trigger: 'Programare creată sau modificată în calendar',
    flow: 'Calendar → Reminder -24h & -2h cu confirmare 1-click → la anulare, notificare automată listă așteptare',
    kpi: 'Scădere neprezentări la <10%',
    setupLei: 1350,
    mrrLei: 350
  },
  {
    id: 'chain_invoice_chase',
    name: 'Colectare Automată Facturi (Cash-Flow)',
    trigger: 'Factură neîncasată la scadență (-2z, +3z, +7z, +14z)',
    flow: 'Program facturare → Email/WA politicos cu link plată → escaladare automată → alertă internă doar la restanțe critice',
    kpi: 'Reducere zile medii de încasare (DSO)',
    setupLei: 1200,
    mrrLei: 400
  },
  {
    id: 'chain_lead_prequal',
    name: 'Pre-Calificare Inteligentă Lead-uri',
    trigger: 'Formular web sau mesaj nou (buget, urgență, oraș)',
    flow: 'Formular → Scorare reguli → Auto-răspuns FAQ / interval estimativ → alocare prioritară doar pentru cererile profitabile',
    kpi: 'Ore economisite / săptămână per agent',
    setupLei: 1100,
    mrrLei: 300
  },
  {
    id: 'chain_uptime_legal',
    name: 'Monitorizare 24/7, Cyber & Conformitate Legală',
    trigger: 'Verificare la 5 min (uptime) + zilnic (SSL, fișiere, GDPR/ANPC)',
    flow: 'Probe HTTP/SSL → Hash fișiere critice + verificare ANPC/GDPR → Snapshot backup + Alertă instant',
    kpi: 'Timp detecție incident <5 min',
    setupLei: 900,
    mrrLei: 450
  }
];

function cleanPhone(p) {
  const d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('40') && d.length === 11) return '0' + d.slice(2);
  return d;
}

function cleanDomain(u) {
  return String(u || '')
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '')
    .trim();
}

function cleanCui(c) {
  return String(c || '').toUpperCase().replace(/[^0-9]/g, '');
}

/**
 * Deduplicare inteligentă după telefon, CUI, domeniu sau nume+localitate.
 */
function findDuplicateLead(leads = [], candidate = {}) {
  const cPhone = cleanPhone(candidate.telefon);
  const cCui = cleanCui(candidate.cui);
  const cDom = cleanDomain(candidate.websiteUrl);
  const cName = String(candidate.numeFirma || '').toLowerCase().trim();
  const cLoc = String(candidate.localitate || '').toLowerCase().trim();

  for (const l of leads) {
    if (cPhone.length >= 9 && cleanPhone(l.telefon) === cPhone) return { duplicate: true, reason: 'telefon', match: l };
    if (cCui.length >= 4 && cleanCui(l.cui) === cCui) return { duplicate: true, reason: 'CUI', match: l };
    if (cDom.length >= 4 && cleanDomain(l.websiteUrl) === cDom) return { duplicate: true, reason: 'domeniu', match: l };
    if (cName && l.numeFirma && l.numeFirma.toLowerCase().trim() === cName && (!cLoc || String(l.localitate || '').toLowerCase().trim() === cLoc)) {
      return { duplicate: true, reason: 'nume firmă', match: l };
    }
  }
  return { duplicate: false, reason: null, match: null };
}

/**
 * Carantina Lead-urilor Toxice (scoate din Sprint Batch firmele cu semnale de risc).
 */
function assessLeadQuarantine(lead = {}, anafData = null) {
  const reasons = [];
  const digits = cleanPhone(lead.telefon);
  if (lead.telefon && digits.length > 0 && digits.length < 9) reasons.push('Număr de telefon invalid');
  if (/^0{7,}|1234567|9999999/.test(digits)) reasons.push('Telefon de test / fals');
  if (anafData && anafData.inactive) reasons.push('Firmă INACTIVĂ fiscal în ANAF');
  const textAll = `${lead.note || ''} ${lead.numeFirma || ''}`.toLowerCase();
  if (/nu mai sunati|spam|avocat|reclamatie|radiat|insolvent/.test(textAll)) {
    reasons.push('Semnal ostil / firmă radiată sau în insolvență');
  }
  return {
    quarantined: reasons.length > 0,
    reasons,
    policy: reasons.length > 0 ? 'Exclus din Sprint Batch — fără demo gratuit, necesită avans 100%.' : 'Eligibil'
  };
}

/**
 * Radarul de Tăcere: separă preview crawler-ele (WhatsApp, Messenger, Facebook, Telegram, antiviruși) de sesiunile reale.
 */
function isPreviewBot(userAgent = '') {
  const ua = String(userAgent || '').toLowerCase();
  if (!ua) return false;
  return /(whatsapp|facebookexternalhit|facebot|telegrambot|slackbot|discordbot|linkedinbot|twitterbot|bot\b|crawler|spider|preview|curl|wget|headless|antivirus|proofpoint|mimecast|barracuda|safelinks)/.test(ua);
}

/**
 * Evaluează telemetria pe /oferte/<slug>/ → Scor de Intenție Reală + De-escaladare din Scroll + Semnal Discuție Internă.
 */
function evaluateOfferTelemetry(offer, { event = 'open', meta = {}, ip = '', userAgent = '', filterBots = true } = {}) {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const botHit = filterBots && isPreviewBot(userAgent);

  offer.telemetry = offer.telemetry || {
    botPreviewHits: 0,
    humanViews: 0,
    roiInteractions: 0,
    configChanges: 0,
    demoClicks: 0,
    engaged25s: false,
    lastScrollSection: '',
    recentDevices: [],
    intentScore: 0,
    internalDiscussionDetected: false,
    surgicalHint: ''
  };
  const t = offer.telemetry;

  if (botHit) {
    t.botPreviewHits = (Number(t.botPreviewHits) || 0) + 1;
    t.lastBotPreviewAt = nowIso;
    return {
      isBot: true,
      shouldAlert: false,
      state: offer.salesState || 'SENT',
      intentScore: t.intentScore || 0,
      surgicalHint: 'Doar preview WhatsApp/bot (necitit încă de om).'
    };
  }

  // Interacțiune umană reală
  if (event === 'open') {
    offer.views = (Number(offer.views) || 0) + 1;
    t.humanViews = (Number(t.humanViews) || 0) + 1;
  } else if (event === 'demo_click') {
    offer.demoClicks = (Number(offer.demoClicks) || 0) + 1;
    t.demoClicks = (Number(t.demoClicks) || 0) + 1;
  } else if (event === 'roi_slider') {
    t.roiInteractions = (Number(t.roiInteractions) || 0) + 1;
  } else if (event === 'config_change') {
    t.configChanges = (Number(t.configChanges) || 0) + 1;
  } else if (event === 'engaged_25s') {
    offer.engaged = true;
    t.engaged25s = true;
  } else if (event === 'scroll_section' && meta && meta.section) {
    t.lastScrollSection = String(meta.section).slice(0, 40);
  }

  // Detectare 2 device-uri diferite din aceeași rețea în ≤10 min = „discutat intern în firmă”
  const devSig = `${ip}|${String(userAgent || '').slice(0, 48)}`;
  t.recentDevices = (t.recentDevices || []).filter(d => now - new Date(d.at).getTime() <= 10 * 60 * 1000);
  if (!t.recentDevices.some(d => d.sig === devSig)) {
    t.recentDevices.push({ sig: devSig, ip, at: nowIso });
  }
  const sameIpDevices = t.recentDevices.filter(d => d.ip === ip);
  if (sameIpDevices.length >= 2) {
    t.internalDiscussionDetected = true;
  }

  // Calcul Scor de Intenție pe Sesiune (0–100)
  let score = 0;
  if (t.humanViews >= 1) score += 20;
  if (t.humanViews >= 2) score += 20;
  if (t.engaged25s) score += 25;
  if (t.roiInteractions > 0) score += 20;
  if (t.configChanges > 0) score += 25;
  if (t.demoClicks > 0) score += 20;
  if (t.internalDiscussionDetected) score += 15;
  t.intentScore = Math.min(100, score);

  // Propoziție chirurgicală bazată pe de-escaladarea din scroll / modulul atins
  if (t.internalDiscussionDetected) {
    t.surgicalHint = 'Discutat intern pe 2 dispozitive! Întreabă: „Am văzut că ați analizat cu echipa — ce întrebare practică v-ar ajuta să decideți azi?”';
  } else if (t.configChanges > 0) {
    t.surgicalHint = 'A modificat pachetul în configurator! Întreabă: „Putem porni doar cu modulele bifate de dvs. și restul le adăugăm luna viitoare.”';
  } else if (t.roiInteractions > 0) {
    t.surgicalHint = 'A testat calculatorul ROI! Întreabă: „Din calculul dvs., pachetul se amortizează sub o lună — vreți să blocăm slotul de livrare?”';
  } else if (t.lastScrollSection === 'pricing') {
    t.surgicalHint = 'S-a oprit la preț! De-escaladare: „Putem împărți în 2 tranșe (50% start / 50% la predare) sau pornim cu varianta Start.”';
  } else if (t.lastScrollSection === 'steps') {
    t.surgicalHint = 'A verificat pașii de predare! De-escaladare: „Livrăm în 5 zile fără să vă ocupăm timpul — prin portal trimiteți totul în 5 minute.”';
  } else if (t.demoClicks > 0) {
    t.surgicalHint = 'A deschis Demo Site-ul! Întreabă: „Cum vi s-a părut schița pe telefon? Putem schimba culorile/pozele în 10 minute.”';
  } else {
    t.surgicalHint = 'A deschis oferta — așteaptă semnal de implicare (>25s) sau sună politicos cu întrebarea de 30s.';
  }

  // Mașina de stări: INTEREST_HIGH la >=2 deschideri reale sau ROI/config/engaged >=45%
  if (!offer.accepted && (t.humanViews >= 2 || t.intentScore >= 45)) {
    offer.salesState = 'INTEREST_HIGH';
  } else if (!offer.accepted && !offer.salesState) {
    offer.salesState = 'SENT';
  }

  // Alertă DOAR la interacțiune reală (nu pe simplu open de 1s fără engaged) + cooldown 2h după Power Dialer
  const lastDialerAt = offer.lastDialerActionAt ? new Date(offer.lastDialerActionAt).getTime() : 0;
  const inDialerCooldown = lastDialerAt && (now - lastDialerAt < 2 * 3600 * 1000);
  const lastAlertAt = offer.lastAlertAt ? new Date(offer.lastAlertAt).getTime() : 0;
  const inAlertCooldown = lastAlertAt && (now - lastAlertAt < 20 * 60 * 1000);

  const highSignalEvent = ['engaged_25s', 'roi_slider', 'config_change', 'demo_click'].includes(event) || t.humanViews >= 2;
  const shouldAlert = !inDialerCooldown && !inAlertCooldown && highSignalEvent;
  if (shouldAlert) offer.lastAlertAt = nowIso;

  offer.lastEvent = event;
  offer.lastViewedAt = nowIso;

  return {
    isBot: false,
    shouldAlert,
    state: offer.salesState,
    intentScore: t.intentScore,
    surgicalHint: t.surgicalHint,
    internalDiscussionDetected: t.internalDiscussionDetected
  };
}

/**
 * Scut de Livrare & SLA (3 niveluri de escaladare automată).
 */
function evaluateClientSla(client = {}) {
  const ch = client.checklist || {};
  const paymentState = client.paymentState || (ch.avansIncasat ? 'PAID_ONBOARDING' : (client.acceptedOfferSlug ? 'SIGNED_UNPAID' : 'PAID_ONBOARDING'));

  if (paymentState === 'SIGNED_UNPAID') {
    const signedAt = new Date(client.createdAt || Date.now()).getTime();
    const hoursUnpaid = Math.round((Date.now() - signedAt) / 3600000);
    return {
      paymentState,
      slaStatus: 'WAITING_PAYMENT',
      slaFrozen: true,
      level: hoursUnpaid >= 72 ? 2 : hoursUnpaid >= 24 ? 1 : 0,
      daysBlocked: Math.floor(hoursUnpaid / 24),
      actionHint: hoursUnpaid >= 168
        ? 'Expirare rezervare slot (>7 zile fără plată).'
        : hoursUnpaid >= 24
          ? `Reminder proformă (${hoursUnpaid}h de la acceptare). Portalul rămâne read-only până la confirmarea plății.`
          : 'Așteaptă confirmarea avansului pentru deblocarea portalului.'
    };
  }

  // Client plătit — verificăm materialele critice
  const hasMaterials = Boolean(ch.materialePrimite || (client.clientMaterials && client.clientMaterials.updatedAt));
  const isDelivered = Boolean(ch.sitePublicat && ch.gdprAnpcVerificat);
  const startRef = new Date(client.paidAt || client.createdAt || Date.now()).getTime();
  const hoursSincePaid = Math.max(0, Math.round((Date.now() - startRef) / 3600000));
  const daysSincePaid = Math.floor(hoursSincePaid / 24);

  if (isDelivered) {
    return {
      paymentState: 'PAID_ONBOARDING',
      slaStatus: 'DELIVERED',
      slaFrozen: false,
      level: 0,
      daysBlocked: 0,
      actionHint: 'Proiect livrat — activat în monitorizare & retenție.'
    };
  }

  if (!hasMaterials) {
    if (daysSincePaid >= 10) {
      return {
        paymentState: 'PAID_ONBOARDING',
        slaStatus: 'BLOCKED_BY_CLIENT',
        slaFrozen: true,
        level: 3,
        daysBlocked: daysSincePaid,
        actionHint: 'Nivel 3 (+10z blocat): Escaladare Admin — apel 2 min sau opțiunea „Lansăm cu datele publice + completăm ulterior”.'
      };
    }
    if (daysSincePaid >= 5) {
      return {
        paymentState: 'PAID_ONBOARDING',
        slaStatus: 'BLOCKED_BY_CLIENT',
        slaFrozen: true,
        level: 2,
        daysBlocked: daysSincePaid,
        actionHint: 'Nivel 2 (+5z fără materiale): Status automat BLOCKED_BY_CLIENT — SLA intern înghețat până la upload în portal.'
      };
    }
    if (hoursSincePaid >= 48) {
      return {
        paymentState: 'PAID_ONBOARDING',
        slaStatus: 'REMINDER_DUE',
        slaFrozen: false,
        level: 1,
        daysBlocked: daysSincePaid,
        actionHint: 'Nivel 1 (+48h fără CUI/poze): Trimite reminder prietenos cu link direct către portal.'
      };
    }
  }

  return {
    paymentState: 'PAID_ONBOARDING',
    slaStatus: 'IN_PROGRESS',
    slaFrozen: false,
    level: 0,
    daysBlocked: 0,
    actionHint: 'În execuție internă normală (SLA activ).'
  };
}

/**
 * Semafor Plată / Facturare (verde / galben / portocaliu / roșu).
 */
function computeBillingSemaphore(client = {}) {
  if (client.legalHold) {
    return { color: 'rosu', label: 'LEGAL HOLD', action: 'Toate automatizările oprite — gestionare exclusiv Admin.' };
  }
  const billDate = client.renewals && client.renewals.nextBillingDate;
  if (!billDate || !Number(client.mrrValue)) {
    return { color: 'verde', label: 'Fără restanțe', action: 'Activ normal.' };
  }
  const overdueDays = Math.floor((Date.now() - new Date(billDate).getTime()) / 86400000);
  if (overdueDays >= 14) return { color: 'rosu', label: `Restanță +${overdueDays}z`, action: 'Escaladare decident + suspendare modificări.' };
  if (overdueDays >= 7) return { color: 'portocaliu', label: `Restanță +${overdueDays}z`, action: 'Înghețare modificări neurgente + link plată.' };
  if (overdueDays >= 1) return { color: 'galben', label: `Grație +${overdueDays}z`, action: 'Notificare neutră de plată.' };
  return { color: 'verde', label: 'La zi', action: 'Activ normal.' };
}

/**
 * Radar de Churn & Salvare MRR (0–100 Risk Score).
 */
function analyzeChurnRisk(clients = []) {
  const results = [];
  let mrrAtRisk = 0;

  for (const c of clients) {
    if (c.statusClient === 'Pauză') continue;
    let risk = 10;
    const signals = [];
    const sla = evaluateClientSla(c);
    const sem = computeBillingSemaphore(c);

    if (sem.color === 'rosu') { risk += 45; signals.push(`Factură restantă critic (${sem.label})`); }
    else if (sem.color === 'portocaliu') { risk += 30; signals.push(`Întârziere factură (${sem.label})`); }
    else if (sem.color === 'galben') { risk += 15; signals.push(`Factură în grație (${sem.label})`); }

    if (sla.slaStatus === 'BLOCKED_BY_CLIENT') { risk += 25; signals.push(`Blocat de client (${sla.daysBlocked}z fără materiale)`); }

    const lastTouch = new Date(c.updatedAt || c.createdAt || Date.now()).getTime();
    const inactiveDays = Math.floor((Date.now() - lastTouch) / 86400000);
    if (inactiveDays >= 30) { risk += 20; signals.push(`Inactivitate ${inactiveDays} zile`); }

    const checks = Object.values(c.checklist || {});
    const donePct = checks.length ? Math.round((checks.filter(Boolean).length / checks.length) * 100) : 0;
    if (donePct < 50 && inactiveDays >= 14) { risk += 15; signals.push(`Livrare stagnantă (${donePct}%)`); }

    risk = Math.min(98, risk);
    if (risk >= 40) {
      mrrAtRisk += Number(c.mrrValue) || 0;
      results.push({
        clientId: c.id,
        numeFirma: c.numeFirma,
        mrrValue: Number(c.mrrValue) || 0,
        riskScore: risk,
        level: risk >= 70 ? 'CRITIC' : 'ATENȚIE',
        signals,
        rescuePlan: `Audit de salvare 90 zile + 1 îmbunătățire rapidă gratuită + apel scurt de retenție (${c.telefon || 'verifică telefon'}).`
      });
    }
  }

  results.sort((a, b) => b.riskScore - a.riskScore);
  return { mrrAtRisk, count: results.length, alerts: results };
}

/**
 * Arbitru de Prioritate Mesaje (max 1 propunere comercială la 14 zile: Factură/Blocaj -> Scadență -> Upsell).
 */
function decideNextClientMessage(client = {}) {
  const sem = computeBillingSemaphore(client);
  const sla = evaluateClientSla(client);
  if (sem.color === 'rosu' || sem.color === 'portocaliu' || sem.color === 'galben') {
    return { priority: 1, type: 'FACTURA', allowUpsell: false, message: `Prioritate Facturare (${sem.label}): ${sem.action}` };
  }
  if (sla.slaStatus === 'BLOCKED_BY_CLIENT' || sla.slaStatus === 'WAITING_PAYMENT') {
    return { priority: 1, type: 'BLOCAJ_SLA', allowUpsell: false, message: `Prioritate Blocaj (${sla.slaStatus}): ${sla.actionHint}` };
  }
  const r = client.renewals || {};
  const minRenewalDays = Math.min(
    ...[r.domainExpiry, r.sslExpiry, r.hostingExpiry].filter(Boolean).map(d => Math.ceil((new Date(d).getTime() - Date.now()) / 86400000)),
    999
  );
  if (minRenewalDays <= 30) {
    return { priority: 2, type: 'SCADENTA', allowUpsell: false, message: `Scadență Domeniu/SSL/Hosting în ${minRenewalDays} zile — trimite mini-ofertă prelungire + Cyber 10/10.` };
  }
  const lastUpsell = client.lastCommercialMessageAt ? (Date.now() - new Date(client.lastCommercialMessageAt).getTime()) / 86400000 : 99;
  if (lastUpsell < 14) {
    return { priority: 4, type: 'COOLDOWN', allowUpsell: false, message: `Cooldown anti-spam activ (${Math.ceil(14 - lastUpsell)}z rămase până la următoarea propunere).` };
  }
  return { priority: 3, type: 'UPSELL', allowUpsell: true, message: 'Eligibil pentru propunere Upsell / Recenzie Google.' };
}

/**
 * Fabrica de Dovezi: generează carduri anonimizate de studiu de caz (județ + nișă) din clienții livrați & audituri.
 */
function buildProofCards(clients = [], audits = []) {
  const cards = [];
  for (const c of clients) {
    const ch = c.checklist || {};
    const done = Object.values(ch).filter(Boolean).length;
    if (done >= 4 || c.statusClient === 'Activ' || c.statusClient === 'Mentenanță') {
      cards.push({
        id: `proof_${c.id}`,
        title: `${c.domeniu || 'IMM Local'} — ${c.judet || 'România'}`,
        before: c.websiteUrl ? 'Site neconform GDPR/ANPC, fără automatizare lead-uri' : 'Fără site propriu, doar mesaje manuale pe telefon/Facebook',
        after: `Livrare ${Math.round((done / 8) * 100)}%: ${c.pachet || 'Site + Conformitate 10/10'}${c.mrrValue ? ` + Monitorizare 24/7` : ''}`,
        metric: c.mrrValue ? `Client recurent activ · Protecție GDPR/Cyber 10/10` : 'Lansat în 5–7 zile · Conformitate 100%',
        snippet: `„Pentru un client din ${c.judet || 'zonă'} (${c.domeniu || 'servicii'}) am trecut de la zero prezență Google la site rapid + conformitate 10/10 în sub o săptămână.”`
      });
    }
  }
  // Completăm din auditurile reale cu scor slab (dacă nu sunt încă destui clienți livrați)
  if (cards.length < 3) {
    for (const a of (audits || []).slice(0, 3)) {
      if (typeof a.score === 'number') {
        cards.push({
          id: `proof_aud_${a.id}`,
          title: `Audit Tehnic & Legal (Anonimizat)`,
          before: `Scor inițial ${a.score}/100 (${a.failCount || 0} neconformități critice ANPC/GDPR/OWASP)`,
          after: 'Plan complet de remediere în 48h → Scor țintă 100/100 + protecție amenzi 5.000+ LEI',
          metric: `Audit real executat (${new Date(a.auditedAt || Date.now()).toLocaleDateString('ro-RO')})`,
          snippet: `„Pe un site auditat recent am găsit ${a.failCount || 3} riscuri imediate ANPC/GDPR — remediabile complet în 48 de ore.”`
        });
      }
    }
  }
  return cards.slice(0, 8);
}

/**
 * Lanțul „Oferta Vie” & Reactivare „Frigider” (30/60/90 zile) + KPI-uri Executive Săptămânale.
 */
function runDailySweep({ leads = [], clients = [], offers = [] }) {
  const now = Date.now();
  const ofertaVieCandidates = [];
  const fridgeBuckets = { d30: [], d60: [], d90: [] };
  const slaEscalations = [];

  for (const l of leads) {
    if (l.statusLead === 'Client' || l.statusLead === 'Refuzat') continue;
    const ageDays = Math.floor((now - new Date(l.updatedAt || l.createdAt || now).getTime()) / 86400000);
    if (l.offerUrl && ageDays >= 14 && !l.manual_override) {
      ofertaVieCandidates.push({
        leadId: l.id,
        numeFirma: l.numeFirma,
        ageDays,
        reason: 'Ofertă nesemnată >14 zile — eligibil pentru anexă de urgență & urcare în Power Dialer',
        manualOverrideProtected: Boolean(l.manual_override)
      });
    }
    if (ageDays >= 90) fridgeBuckets.d90.push({ id: l.id, numeFirma: l.numeFirma, ageDays });
    else if (ageDays >= 60) fridgeBuckets.d60.push({ id: l.id, numeFirma: l.numeFirma, ageDays });
    else if (ageDays >= 30) fridgeBuckets.d30.push({ id: l.id, numeFirma: l.numeFirma, ageDays });
  }

  for (const c of clients) {
    const sla = evaluateClientSla(c);
    if (sla.level >= 1) {
      slaEscalations.push({ clientId: c.id, numeFirma: c.numeFirma, ...sla });
    }
  }

  // KPI-uri Executive (Sec. 6.5 din PDF)
  const acceptedOffers = offers.filter(o => o.accepted);
  const paidAccepted = clients.filter(c => c.acceptedOfferSlug && (c.paymentState === 'PAID_ONBOARDING' || (c.checklist && c.checklist.avansIncasat)));
  const acceptToPaidRate = acceptedOffers.length ? Math.round((paidAccepted.length / acceptedOffers.length) * 100) : 0;

  const blockedClients = clients.filter(c => evaluateClientSla(c).slaStatus === 'BLOCKED_BY_CLIENT');
  const avgClientWaitDays = blockedClients.length
    ? Math.round(blockedClients.reduce((s, c) => s + evaluateClientSla(c).daysBlocked, 0) / blockedClients.length)
    : 0;

  const viewedOffers = offers.filter(o => (Number(o.views) || 0) > 0);
  const highIntentCount = offers.filter(o => o.salesState === 'INTEREST_HIGH' || (o.telemetry && o.telemetry.intentScore >= 45)).length;

  return {
    ranAt: new Date().toISOString(),
    ofertaVieCount: ofertaVieCandidates.length,
    ofertaVieCandidates: ofertaVieCandidates.slice(0, 15),
    fridge: {
      d30: fridgeBuckets.d30.length,
      d60: fridgeBuckets.d60.length,
      d90: fridgeBuckets.d90.length,
      samples: [...fridgeBuckets.d30, ...fridgeBuckets.d60, ...fridgeBuckets.d90].slice(0, 10)
    },
    slaEscalations,
    churn: analyzeChurnRisk(clients),
    executiveKpis: {
      totalOffers: offers.length,
      viewedOffers: viewedOffers.length,
      highIntentCount,
      acceptedCount: acceptedOffers.length,
      acceptToPaidRate,
      avgClientWaitDays,
      blockedProjectsCount: blockedClients.length
    }
  };
}

module.exports = {
  HIGH_TICKET_CHAINS,
  findDuplicateLead,
  assessLeadQuarantine,
  isPreviewBot,
  evaluateOfferTelemetry,
  evaluateClientSla,
  computeBillingSemaphore,
  analyzeChurnRisk,
  decideNextClientMessage,
  buildProofCards,
  runDailySweep
};
