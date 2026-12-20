'use strict';

/**
 * Atelier Web v5.3 — AUTOPILOT ZILNIC & GENERATOR KIT AUTOMATIZARE (n8n + Meta WhatsApp + Proformă)
 * Elimină munca repetitivă și punctele unde echipa „dă cu nasul”:
 *  1. Coada zilnică automată cu mesaje WhatsApp pre-scrise (Oferte Fierbinți, Avansuri Neîncasate,
 *     Scadențe MRR/Domeniu/SSL, Clienți blocați în SLA, Follow-up Azi, Reactivare Frigider 30/60/90z).
 *  2. Generator 1-Click Kit Bot WhatsApp pentru orice client: fișier n8n JSON gata de import (cu EU AI Act Art. 50
 *     și protecție Art. 9 GDPR pt. clinici), 2 template-uri Meta WhatsApp, Proformă Avans & Plan Livrare 4 zile.
 */

function toWaNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('40')) return digits;
  if (digits.startsWith('0')) return '4' + digits;
  return digits;
}

function buildWaUrl(phone, text) {
  const num = toWaNumber(phone);
  if (!num) return '';
  return `https://wa.me/${num}?text=${encodeURIComponent(String(text || ''))}`;
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const t = new Date(dateStr).getTime();
  if (!Number.isFinite(t)) return null;
  return Math.ceil((t - Date.now()) / 86400000);
}

function daysSince(dateStr) {
  if (!dateStr) return 0;
  const t = new Date(dateStr).getTime();
  if (!Number.isFinite(t)) return 0;
  return Math.floor((Date.now() - t) / 86400000);
}

/**
 * Generează Centrul de Comandă Zilnic: exact ce trebuie făcut AZI ca să nu pierzi niciun ban și niciun termen.
 */
function buildDailyAutopilot({ leads = [], clients = [], offers = [], baseUrl = '', agency = {} } = {}) {
  const items = [];
  const todayIso = new Date().toISOString().slice(0, 10);
  const agencyName = agency.denumire || 'Atelier Web';
  const agencyIban = agency.iban || '[IBAN AGENȚIE — setează în Acte Tip]';

  // 1. OFERTE FIERBINȚI (clientul a deschis oferta și încă nu a semnat)
  for (const o of offers) {
    if (o.accepted) continue;
    const views = Number(o.views) || 0;
    if (views <= 0) continue;
    const ageDays = daysSince(o.lastViewedAt || o.createdAt);
    if (ageDays > 14) continue;
    const absOffer = o.offerUrl ? `${baseUrl}${o.offerUrl}` : '';
    const msg = `Bună ziua! Sunt de la ${agencyName}. Am văzut că ați aruncat o privire pe propunerea pregătită pentru ${o.numeFirma}${absOffer ? ` (${absOffer})` : ''}. Aveți 2 minute să vă răspund la orice întrebare sau să ajustăm pachetul exact pe bugetul dvs.?`;
    items.push({
      id: `hot_${o.id || o.slug}`,
      priority: 100 + Math.min(20, views * 3),
      bucket: 'HOT_OFFER',
      bucketLabel: '🔥 OFERTĂ DESCHISĂ',
      title: `${o.numeFirma} — a văzut oferta de ${views}x`,
      detail: `Valoare: ${(Number(o.oneTime) || 0).toLocaleString('ro-RO')} LEI + ${(Number(o.mrr) || 0).toLocaleString('ro-RO')} LEI/l · Ultima vizualizare acum ${ageDays === 0 ? 'azi' : ageDays + ' zile'}`,
      phone: o.telefon || '',
      whatsappText: msg,
      whatsappUrl: buildWaUrl(o.telefon, msg),
      actionType: 'call_or_wa',
      entityType: 'offer',
      entityId: o.leadId || o.id
    });
  }

  // 2. AVANSURI NEÎNCASATE (SIGNED_UNPAID — bani pe masă care așteaptă plata!)
  for (const c of clients) {
    if (c.paymentState !== 'SIGNED_UNPAID') continue;
    const avans = Math.round((Number(c.oneTimeValue) || 0) * 0.5) || Number(c.oneTimeValue) || 0;
    const portalLink = c.portalToken ? `${baseUrl}/portal/${c.portalToken}` : '';
    const msg = `Bună ziua, ${c.persoanaContact || c.numeFirma}! Vă mulțumim pentru acceptarea propunerii! Pentru a debloca Portalul Clientului și a porni implementarea imediat, avansul (50%) este de ${avans.toLocaleString('ro-RO')} LEI în contul ${agencyIban} (${agencyName}, ref: ${c.numeFirma}). Imediat după confirmare se activează automat portalul dvs.${portalLink ? `: ${portalLink}` : ''}.`;
    items.push({
      id: `unpaid_${c.id}`,
      priority: 95,
      bucket: 'UNPAID_ADVANCE',
      bucketLabel: '💳 AVANS NEÎNCASAT',
      title: `${c.numeFirma} — semnat, așteaptă avans ${avans.toLocaleString('ro-RO')} LEI`,
      detail: `Stare: SIGNED_UNPAID (Portal blocat până la confirmare plată) · Total: ${(Number(c.oneTimeValue) || 0).toLocaleString('ro-RO')} LEI`,
      phone: c.telefon || '',
      whatsappText: msg,
      whatsappUrl: buildWaUrl(c.telefon, msg),
      actionType: 'confirm_payment',
      entityType: 'client',
      entityId: c.id
    });
  }

  // 3. SCADENȚE MRR / DOMENIU / SSL (restante sau în următoarele 7 zile)
  for (const c of clients) {
    if (c.statusClient === 'Pauză') continue;
    const r = c.renewals || {};
    const mrrDays = daysUntil(r.nextBillingDate);
    if (mrrDays !== null && mrrDays <= 7 && (Number(c.mrrValue) || 0) > 0) {
      const overdue = mrrDays < 0;
      const msg = `Bună ziua! Reamintire prietenoasă de la ${agencyName}: abonamentul lunar de mentenanță & automatizări pentru ${c.numeFirma} (${Number(c.mrrValue).toLocaleString('ro-RO')} LEI) ${overdue ? `a avut scadența pe ${r.nextBillingDate}` : `are scadența pe ${r.nextBillingDate}`}. Cont: ${agencyIban}. Mulțumim!`;
      items.push({
        id: `mrr_${c.id}`,
        priority: overdue ? 92 : 80,
        bucket: 'BILLING_DUE',
        bucketLabel: overdue ? '🚨 MRR RESTANT' : '💰 MRR SCADENT',
        title: `${c.numeFirma} — ${Number(c.mrrValue).toLocaleString('ro-RO')} LEI (${overdue ? `întârziat ${Math.abs(mrrDays)}z` : `în ${mrrDays}z`})`,
        detail: `Scadență factură MRR: ${r.nextBillingDate}`,
        phone: c.telefon || '',
        whatsappText: msg,
        whatsappUrl: buildWaUrl(c.telefon, msg),
        actionType: 'mark_mrr_paid',
        entityType: 'client',
        entityId: c.id
      });
    }

    for (const [field, label] of [['domainExpiry', 'Domeniu web'], ['sslExpiry', 'Certificat SSL'], ['hostingExpiry', 'Găzduire']]) {
      const d = daysUntil(r[field]);
      if (d !== null && d <= 14) {
        const msg = `Bună ziua! Vă anunțăm din timp de la ${agencyName} că ${label} pentru ${c.numeFirma} expiră pe ${r[field]} (în ${d <= 0 ? '0' : d} zile). Ne ocupăm noi de reînnoire fără nicio întrerupere — confirmați-ne doar cu un „OK”.`;
        items.push({
          id: `ren_${field}_${c.id}`,
          priority: d <= 3 ? 88 : 72,
          bucket: 'RENEWAL_ALERT',
          bucketLabel: '🛡️ REÎNNOIRE INFRA',
          title: `${c.numeFirma} — ${label} expiră ${d <= 0 ? 'AZI/EXPIRAT' : `în ${d} zile`}`,
          detail: `Data expirare: ${r[field]} · Website: ${c.websiteUrl || '—'}`,
          phone: c.telefon || '',
          whatsappText: msg,
          whatsappUrl: buildWaUrl(c.telefon, msg),
          actionType: 'open_client',
          entityType: 'client',
          entityId: c.id
        });
      }
    }
  }

  // 4. ONBOARDING / SCUT SLA (clienți care n-au trimis încă materialele după >2 zile)
  for (const c of clients) {
    if (c.paymentState === 'SIGNED_UNPAID') continue;
    const matDone = Boolean(c.checklist && c.checklist.materialePrimite);
    if (c.statusClient === 'Onboarding' && !matDone) {
      const age = daysSince(c.paidAt || c.createdAt);
      if (age >= 2) {
        const portalLink = c.portalToken ? `${baseUrl}/portal/${c.portalToken}` : '';
        const msg = `Bună ziua! Pentru a finaliza rapid proiectul ${c.numeFirma} în termenul promis, mai avem nevoie doar de pozele/programul firmei direct din Portalul dvs. (durează 3 minute)${portalLink ? `: ${portalLink}` : ''}. Mulțumim!`;
        items.push({
          id: `sla_${c.id}`,
          priority: 78,
          bucket: 'SLA_CLIENT_BLOCKED',
          bucketLabel: '⏳ MATERIALE LIPSĂ (SLA)',
          title: `${c.numeFirma} — materiale netrimise de ${age} zile`,
          detail: `SLA protejat: trimite link-ul portalului pentru a debloca livrarea.`,
          phone: c.telefon || '',
          whatsappText: msg,
          whatsappUrl: buildWaUrl(c.telefon, msg),
          actionType: 'open_client',
          entityType: 'client',
          entityId: c.id
        });
      }
    }
  }

  // 5. FOLLOW-UP AZI PE LEAD-URI ACTIVE
  for (const l of leads) {
    if (l.statusLead === 'Client' || l.statusLead === 'Refuzat') continue;
    if (l.nextFollowUp && l.nextFollowUp <= todayIso) {
      const absOffer = l.offerUrl ? `${baseUrl}${l.offerUrl}` : '';
      const msg = `Bună ziua! Revin scurt din partea ${agencyName} pentru ${l.numeFirma}${absOffer ? ` (propunerea noastră: ${absOffer})` : ''}. Cum vi se pare varianta pregătită — stabilim un apel scurt azi sau mâine?`;
      items.push({
        id: `fu_${l.id}`,
        priority: 70,
        bucket: 'FOLLOWUP_TODAY',
        bucketLabel: '📞 FOLLOW-UP AZI',
        title: `${l.numeFirma} (${l.localitate || l.judet || 'RO'}) — ${l.statusLead}`,
        detail: `Follow-up programat: ${l.nextFollowUp} · Estimat: ${(Number(l.estimatedOneTime) || 1900).toLocaleString('ro-RO')} LEI`,
        phone: l.telefon || '',
        whatsappText: msg,
        whatsappUrl: buildWaUrl(l.telefon, msg),
        actionType: 'call_or_wa',
        entityType: 'lead',
        entityId: l.id
      });
    }
  }

  // 6. REACTIVARE FRIGIDER (lead-uri fără activitate de >= 30 zile)
  let fridgeAdded = 0;
  for (const l of leads) {
    if (fridgeAdded >= 5) break;
    if (l.statusLead === 'Client' || l.statusLead === 'Refuzat') continue;
    const idle = daysSince(l.updatedAt || l.createdAt);
    if (idle >= 30) {
      fridgeAdded++;
      const msg = `Bună ziua! Sper că merge bine treaba la ${l.numeFirma}! Am lansat luna aceasta și pachetul de programări automate pe WhatsApp + reclame video scurte pentru firme din ${l.localitate || l.judet || 'zonă'}. Vă trimit un exemplu de 30 secunde?`;
      items.push({
        id: `fridge_${l.id}`,
        priority: 40,
        bucket: 'FRIDGE_REACTIVATION',
        bucketLabel: `🧊 REACTIVARE (${idle}z)`,
        title: `${l.numeFirma} — inactiv de ${idle} zile`,
        detail: `Mesaj scurt non-invaziv pentru a readuce prospectul în discuție.`,
        phone: l.telefon || '',
        whatsappText: msg,
        whatsappUrl: buildWaUrl(l.telefon, msg),
        actionType: 'call_or_wa',
        entityType: 'lead',
        entityId: l.id
      });
    }
  }

  items.sort((a, b) => b.priority - a.priority);

  const summary = {
    totalActions: items.length,
    hotOffers: items.filter(i => i.bucket === 'HOT_OFFER').length,
    unpaidAdvances: items.filter(i => i.bucket === 'UNPAID_ADVANCE').length,
    billingDue: items.filter(i => i.bucket === 'BILLING_DUE').length,
    slaBlocked: items.filter(i => i.bucket === 'SLA_CLIENT_BLOCKED').length,
    followupsToday: items.filter(i => i.bucket === 'FOLLOWUP_TODAY').length,
    mrrDueLei: clients
      .filter(c => c.statusClient !== 'Pauză' && c.renewals && daysUntil(c.renewals.nextBillingDate) !== null && daysUntil(c.renewals.nextBillingDate) <= 7)
      .reduce((s, c) => s + (Number(c.mrrValue) || 0), 0)
  };

  return { generatedAt: new Date().toISOString(), summary, items };
}

/**
 * Generează task-urile standard de livrare pe 4 zile pentru un client imediat după confirmarea plății.
 */
function buildDeliveryTasksForClient(client) {
  const now = Date.now();
  const plusD = (d) => new Date(now + d * 86400000).toISOString().slice(0, 10);
  const serviceNames = (client.services || []).map(s => String(s.name || s).toLowerCase()).join(' ');
  const hasBot = /bot|whatsapp|program|automat/i.test(serviceNames) || /bot|whatsapp|automat/i.test(String(client.pachet || ''));
  const hasVideo = /video|reclam|ads/i.test(serviceNames);

  const tasks = [
    { id: 't1', day: 'Ziua 1', due: plusD(1), title: `Trimite link Portal Client & colectează materiale + CUI/ONRC (${client.numeFirma})`, done: false },
    { id: 't2', day: 'Ziua 1', due: plusD(1), title: 'Generează și trimite Dosarul Legal complet (Contract + DPA Art. 28 + Transparență AI)', done: false },
    { id: 't3', day: 'Ziua 2', due: plusD(2), title: 'Publică site-ul cu conformitate ANPC/GDPR, SEO Local & Cybersecurity 10/10', done: false }
  ];
  if (hasBot) {
    tasks.push({ id: 't4', day: 'Ziua 2-3', due: plusD(3), title: 'Importă kitul n8n JSON al clientului + conectează Meta WhatsApp Cloud API & Google Calendar', done: false });
    tasks.push({ id: 't5', day: 'Ziua 3', due: plusD(3), title: 'Trimite spre aprobare cele 2 template-uri Meta (confirmare_programare & reminder_24h)', done: false });
  }
  if (hasVideo) {
    tasks.push({ id: 't6', day: 'Ziua 3', due: plusD(3), title: 'Randează 3 variante Reclame Video Minimaliste (verificate 100% ANPC)', done: false });
  }
  tasks.push({ id: 't7', day: 'Ziua 4', due: plusD(4), title: 'Test live pe telefonul clientului + Semnare PV Predare-Primire + Activare MRR', done: false });
  return tasks;
}

/**
 * Generează Kit-ul COMPLET de Bot WhatsApp (n8n JSON personalizat + Meta Templates + Proformă + Bun-Venit)
 * pentru clientul selectat — zero muncă de la zero la instalare!
 */
function generateClientAutomationKit({ client, agency = {}, baseUrl = '' }) {
  const firm = client.numeFirma || 'Client Atelier Web';
  const phone = client.telefon || '07xx xxx xxx';
  const email = client.email || 'contact@firma.ro';
  const city = client.localitate || client.judet || 'România';
  const domainText = `${client.domeniu || ''} ${client.numeFirma || ''} ${client.pachet || ''}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const isMedical = /medic|clinic|stomat|dent|sanat|kineto|vet|cabinet\s*(medic|stomat|dent|vet|psih)/i.test(domainText);
  const isAuto = /auto|service|vulcaniz|mecanic|itp|anvelop/i.test(domainText);
  const isWarehouse = /depozit|distribu|magazin|retail|materiale|comert/i.test(domainText);
  const isConstruct = /construct|instal|termop|\bmobil|amenaj|electric/i.test(domainText);
  const isHoreca = /restaurant|bistro|pizza|cafe|cofet|pensiun|hotel|horeca|catering/i.test(domainText);
  const isAccountant = /contab|expert\s*contab|audit\s*fin|fiscal|ceccar/i.test(domainText);
  const isLegal = /avocat|notar|executor|juridic|mediator|insolvent/i.test(domainText);
  const isBroker = /broker|asigurar|rca|casco|credit|ipotec|finant/i.test(domainText);
  const isRep = /imobiliar|fonduri|consult|administrat|asociat/i.test(domainText);
  const nicheFlowLabel = isAccountant
    ? 'Cabinet Contabil 24/7 (Colector Acte pe 1 & 4 → Google Drive + Alerte SPV)'
    : (isLegal
      ? 'Cabinet Juridic & Notarial (Alerte Termene Dosare 48h + Secret Profesional Legea 51/1995)'
      : (isBroker
        ? 'Broker Autopilot (Alerte Automate Expirare RCA/CASCO/PAD la 21 & 7 zile)'
        : (isRep
          ? 'Reprezentare Clienți (Calificare WhatsApp + Colectare Dosare + Raport Stadiu)'
          : (isAuto
            ? 'Motor Revenire Auto (Alerte ITP / RCA / Revizii 14 zile + WhatsApp)'
            : (isWarehouse
              ? 'Auto-AWB Curier + e-Factura SmartBill/Oblio + Alertă Stoc Minim'
              : (isConstruct
                ? 'Deviz Rapid PDF + Semnare Telefon + Follow-up 3 Zile'
                : (isHoreca
                  ? 'HoReCa 24/7: Rezervări WhatsApp + Recenzii Google'
                  : (isMedical
                    ? 'Anti-Scaun Gol Medical (Art. 9 GDPR + Programări + Listă Așteptare)'
                    : 'Anti-Scaun Gol (Programări WhatsApp + Listă Așteptare + Reminder 24h)'))))))));
  const schedule = (client.clientMaterials && client.clientMaterials.schedule) || 'Luni–Vineri 09:00–18:00';
  const waDedicated = (client.clientMaterials && client.clientMaterials.whatsappDedicated) || phone;
  const calendarEmail = (client.clientMaterials && client.clientMaterials.calendarEmail) || email;

  const aiWelcomeMessage =
    `Bună! Sunt asistentul automat al ${firm} (${city}). ` +
    `Te pot ajuta rapid cu o programare sau informații despre servicii (Program: ${schedule}). ` +
    (isMedical ? `⚠️ Pentru confidențialitatea datelor medicale (Art. 9 GDPR), te rugăm să NU trimiți analize, rețete sau diagnostice aici — stabilim doar data și ora programării. ` : '') +
    `Scrie oricând OPERATOR pentru a vorbi cu un coleg (${phone}) sau STOP pentru dezabonare.`;

  // Workflow n8n valid, adaptat automat pe nișa clientului (gata de Import from JSON în n8n!)
  const n8nWorkflow = {
    name: `AtelierWeb — ${nicheFlowLabel} (${firm})`,
    nodes: [
      {
        id: '1',
        name: 'Webhook Meta WhatsApp',
        type: 'n8n-nodes-base.webhook',
        typeVersion: 2,
        position: [200, 300],
        parameters: {
          httpMethod: 'POST',
          path: `wa-${String(client.id || 'client').replace(/[^a-z0-9_-]/gi, '')}`,
          responseMode: 'onReceived'
        }
      },
      {
        id: '2',
        name: 'Extrage Mesaj & Verifică STOP / OPERATOR',
        type: 'n8n-nodes-base.code',
        typeVersion: 2,
        position: [440, 300],
        parameters: {
          jsCode: [
            `const entry = $json.body?.entry?.[0]?.changes?.[0]?.value;`,
            `const msg = entry?.messages?.[0];`,
            `if (!msg) return [];`,
            `const from = msg.from || '';`,
            `const text = (msg.text?.body || msg.interactive?.button_reply?.title || '').trim();`,
            `const upper = text.toUpperCase();`,
            `let intent = 'BOOKING';`,
            `if (/\\b(STOP|DEZABONARE|UNSUBSCRIBE)\\b/.test(upper)) intent = 'OPT_OUT';`,
            `else if (/\\b(OPERATOR|OM|UMAN|SUN[AĂ])\\b/.test(upper)) intent = 'HUMAN_HANDOFF';`,
            `return [{ json: { from, text, intent, firm: ${JSON.stringify(firm)}, calendarEmail: ${JSON.stringify(calendarEmail)}, welcomeMsg: ${JSON.stringify(aiWelcomeMessage)} } }];`
          ].join('\n')
        }
      },
      {
        id: '3',
        name: 'Router Intenție (STOP / OPERATOR / PROGRAMARE)',
        type: 'n8n-nodes-base.switch',
        typeVersion: 3,
        position: [690, 300],
        parameters: {
          rules: {
            values: [
              { outputKey: 'OPT_OUT', conditions: { conditions: [{ leftValue: '={{ $json.intent }}', rightValue: 'OPT_OUT', operator: { type: 'string', operation: 'equals' } }] } },
              { outputKey: 'HUMAN_HANDOFF', conditions: { conditions: [{ leftValue: '={{ $json.intent }}', rightValue: 'HUMAN_HANDOFF', operator: { type: 'string', operation: 'equals' } }] } },
              { outputKey: 'BOOKING', conditions: { conditions: [{ leftValue: '={{ $json.intent }}', rightValue: 'BOOKING', operator: { type: 'string', operation: 'equals' } }] } }
            ]
          }
        }
      },
      {
        id: '4',
        name: 'Verifică Sloturi Google Calendar',
        type: 'n8n-nodes-base.googleCalendar',
        typeVersion: 1.2,
        position: [950, 380],
        parameters: {
          operation: 'getAll',
          calendar: { mode: 'id', value: calendarEmail },
          options: { singleEvents: true }
        }
      },
      {
        id: '5',
        name: 'Trimite Răspuns WhatsApp Cloud API (EU AI Act Compliant)',
        type: 'n8n-nodes-base.httpRequest',
        typeVersion: 4.2,
        position: [1200, 300],
        parameters: {
          method: 'POST',
          url: 'https://graph.facebook.com/v21.0/{{$env.META_PHONE_NUMBER_ID}}/messages',
          authentication: 'genericCredentialType',
          sendHeaders: true,
          headerParameters: {
            parameters: [{ name: 'Authorization', value: 'Bearer {{$env.META_WHATSAPP_TOKEN}}' }]
          },
          sendBody: true,
          specifyBody: 'json',
          jsonBody: `={"messaging_product":"whatsapp","to":"{{ $json.from }}","type":"text","text":{"body":"{{ $json.intent === 'OPT_OUT' ? 'Ai fost dezabonat imediat de la mesajele automate ${firm}.' : ($json.intent === 'HUMAN_HANDOFF' ? 'Un coleg de la ${firm} va prelua conversația în curând (Tel: ${phone}).' : $json.welcomeMsg) }}"}}`
        }
      }
    ],
    connections: {
      'Webhook Meta WhatsApp': { main: [[{ node: 'Extrage Mesaj & Verifică STOP / OPERATOR', type: 'main', index: 0 }]] },
      'Extrage Mesaj & Verifică STOP / OPERATOR': { main: [[{ node: 'Router Intenție (STOP / OPERATOR / PROGRAMARE)', type: 'main', index: 0 }]] },
      'Router Intenție (STOP / OPERATOR / PROGRAMARE)': {
        main: [
          [{ node: 'Trimite Răspuns WhatsApp Cloud API (EU AI Act Compliant)', type: 'main', index: 0 }],
          [{ node: 'Trimite Răspuns WhatsApp Cloud API (EU AI Act Compliant)', type: 'main', index: 0 }],
          [{ node: 'Verifică Sloturi Google Calendar', type: 'main', index: 0 }]
        ]
      },
      'Verifică Sloturi Google Calendar': { main: [[{ node: 'Trimite Răspuns WhatsApp Cloud API (EU AI Act Compliant)', type: 'main', index: 0 }]] }
    },
    meta: {
      generatedBy: 'Atelier Web Studio v5.3',
      clientName: firm,
      clientCui: client.cui || '',
      dedicatedWhatsapp: waDedicated,
      euAiActCompliant: true,
      medicalArt9Guard: isMedical
    }
  };

  const metaTemplates = [
    {
      name: 'confirmare_programare',
      category: 'UTILITY',
      language: 'ro',
      body: `Bună ziua, {{1}}! Programarea dvs. la ${firm} (${city}) a fost confirmată pentru {{2}}, ora {{3}}. Pentru reprogramare răspundeți direct la acest mesaj sau sunați la ${phone}.`
    },
    {
      name: 'reminder_24h',
      category: 'UTILITY',
      language: 'ro',
      body: `Reamintire prietenoasă de la ${firm}: vă așteptăm mâine, {{1}}, la ora {{2}}. Răspundeți cu DA pentru confirmare sau REPROGRAMEZ dacă a intervenit ceva. (Scrieți STOP pentru dezabonare.)`
    }
  ];

  const avans = Math.round((Number(client.oneTimeValue) || 0) * 0.5) || Number(client.oneTimeValue) || 0;
  const agencyName = agency.denumire || 'Atelier Web';
  const agencyIban = agency.iban || '[Completează IBAN în Acte Tip]';
  const portalUrl = client.portalToken ? `${baseUrl}/portal/${client.portalToken}` : '';

  const proformaText = [
    `PROFORMĂ AVANS / DATE PLATĂ — ${agencyName}`,
    `Client: ${firm}${client.cui ? ` (CUI: ${client.cui})` : ''}`,
    `Pachet: ${client.pachet || 'Site Web & Automatizări'}`,
    `Valoare totală proiect: ${(Number(client.oneTimeValue) || 0).toLocaleString('ro-RO')} LEI | Mentenanță: ${(Number(client.mrrValue) || 0).toLocaleString('ro-RO')} LEI/lună`,
    `Sumă de plată acum (Avans 50%): ${avans.toLocaleString('ro-RO')} LEI`,
    `Beneficiar: ${agencyName} | IBAN: ${agencyIban}`,
    `Referință plată: Avans ${firm}`
  ].join('\n');

  const welcomeMsg =
    `Bună ziua, ${client.persoanaContact || firm}! 🎉 Plata a fost confirmată și am pornit proiectul dvs. la ${agencyName}.\n` +
    (portalUrl ? `Portalul dvs. privat este acum DEBLOCAT — vă rugăm să completați în 3 minute materialele și programul firmei aici: ${portalUrl}\n` : '') +
    `Vă ținem la curent la fiecare pas!`;

  return {
    clientName: firm,
    nicheFlowLabel,
    isMedical,
    aiWelcomeMessage,
    n8nWorkflow,
    metaTemplates: [
      ...metaTemplates,
      ...(isAuto ? [{
        name: 'alerta_itp_revizie_14z',
        category: 'UTILITY',
        language: 'ro',
        body: `Bună ziua, {{1}}! De la ${firm} (${city}): vă reamintim că ITP-ul / revizia pentru {{2}} expiră pe {{3}}. Răspundeți cu DA pentru programare rapidă (sau sunați la ${phone}).`
      }] : []),
      ...(isMedical || /salon|coafor|beauty|frizer/i.test(domainText) ? [{
        name: 'lista_asteptare_loc_liber',
        category: 'UTILITY',
        language: 'ro',
        body: `Vești bune de la ${firm}! S-a eliberat un loc azi/mâine la ora {{1}}. Răspundeți cu REZERV dacă doriți să îl ocupați!`
      }] : []),
      ...(isAccountant ? [{
        name: 'memento_acte_contabilitate',
        category: 'UTILITY',
        language: 'ro',
        body: `Bună ziua, {{1}}! De la cabinetul ${firm}: vă reamintim să încărcați facturile și extrasele pentru luna {{2}} până pe data de 5 pe link-ul dvs. securizat. Mulțumim!`
      }] : []),
      ...(isLegal ? [{
        name: 'alerta_termen_dosar_48h',
        category: 'UTILITY',
        language: 'ro',
        body: `Informare ${firm}: dosarul nr. {{1}} are termen / acțiune programată pe data de {{2}}. Pentru detalii confidențiale sunați direct la cabinet (${phone}).`
      }] : []),
      ...(isBroker ? [{
        name: 'alerta_reinnoire_polita_21z',
        category: 'UTILITY',
        language: 'ro',
        body: `Bună ziua, {{1}}! De la ${firm}: polița dvs. {{2}} expiră pe data de {{3}}. Răspundeți cu OFERTA dacă doriți simularea de reînnoire fără întrerupere!`
      }] : [])
    ],
    proformaText,
    welcomeMessage: welcomeMsg,
    welcomeWhatsappUrl: buildWaUrl(phone, welcomeMsg),
    deliveryTasks: Array.isArray(client.deliveryTasks) && client.deliveryTasks.length
      ? client.deliveryTasks
      : buildDeliveryTasksForClient(client)
  };
}

module.exports = {
  buildDailyAutopilot,
  buildDeliveryTasksForClient,
  generateClientAutomationKit,
  buildWaUrl
};
