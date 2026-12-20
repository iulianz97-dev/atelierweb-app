'use strict';

/**
 * Atelier Web — Motor de Vânzare & Ofertare Automată Țintită (RO 2026)
 * 1. Diagnoză inteligentă a nevoilor firmei + scoring probabilitate de câștig (0-100)
 * 2. Extractor Brand / Culori / Poze / Contacte + Audit Conformitate din site-ul existent
 * 3. Generator Ofertă Personalizată Minimalist-Editorială (/oferte/<slug>/) + Print PDF
 * 4. Kit Outreach Multi-Canal (WhatsApp, Email, Script Apel 60s, Obiecții, Follow-up Z2/Z5/Z10)
 */

const dns = require('dns').promises;
const net = require('net');
const growthWeapons = require('./growth-weapons');

const SERVICE_CATALOG = [
  { id: 'landing', category: 'Site Web', name: 'Landing Page Minimalist', desc: '1 pagină rapidă mobil/desktop, formular lead-uri, WhatsApp, GDPR/ANPC', oneTime: 1100, mrr: 0 },
  { id: 'site_prezentare', category: 'Site Web', name: 'Site de Prezentare Complet (4–6 pagini)', desc: 'Design personalizat pe identitatea firmei, mobil, SEO tehnic, formulare, GDPR/ANPC', oneTime: 1900, mrr: 0 },
  { id: 'conformitate_gdpr', category: 'Conformitate', name: 'Conformitate Web RO (GDPR, Cookie v2, ANPC SAL)', desc: 'Banner cookie Accept/Refuz egal, Politică Confidențialitate, Termeni, CUI, ANPC SAL', oneTime: 950, mrr: 0 },
  { id: 'auto_lead_wa', category: 'Automatizări', name: 'Automatizare Lead-uri → Tabel + Alertă WhatsApp', desc: 'Cererile din site/reclame intră automat în tabel cu alertă instant pe telefon (0 pierderi)', oneTime: 950, mrr: 0 },
  { id: 'auto_programari', category: 'Automatizări', name: 'Programări Online + Reminder Automat WhatsApp/SMS', desc: 'Clienții se programează din telefon și primesc memento la 24h & 2h (−70% absențe)', oneTime: 1350, mrr: 0 },
  { id: 'auto_oferte_anaf', category: 'Automatizări', name: 'Auto-Completare CUI ANAF + Oferte/Contracte PDF', desc: 'Introduci doar CUI-ul și generezi oferta sau contractul PDF în 30 secunde', oneTime: 1200, mrr: 0 },
  { id: 'auto_recenzii', category: 'Automatizări', name: 'Solicitare Automată Recenzii Google Maps', desc: 'Mesaj politicos la 2h după lucrare cu link direct 1-click spre recenzii Google', oneTime: 850, mrr: 0 },
  { id: 'seo_local', category: 'SEO & Ads', name: 'SEO Tehnic 10/10 + Optimizare Google Business', desc: 'Schema.org LocalBusiness, Canonical, Open Graph, Google Maps, cuvinte cheie locale', oneTime: 1100, mrr: 0 },
  { id: 'cyber_10', category: 'Cybersecurity', name: 'Securizare Site 10/10 + Email Firmă (SPF/DKIM/DMARC)', desc: 'SSL/HSTS, antete OWASP, anti-brute-force, backup 3-2-1, livrabilitate Inbox', oneTime: 900, mrr: 0 },
  { id: 'anti_scaun_gol', category: 'Automatizări Nișă', name: '„Anti-Scaun Gol” — Bot WhatsApp Programări + Listă Așteptare', desc: 'Programări 24/7 + remindere 24h/2h + listă de așteptare automată când cineva anulează (−70% pauze goale)', oneTime: 1900, mrr: 350 },
  { id: 'alerte_itp_revizii', category: 'Automatizări Nișă', name: '„Motor Revenire Auto” — Alerte Automate ITP / RCA / Revizii', desc: 'Trimite automat WhatsApp cu 14 zile înainte de expirare ITP/revizie/anvelope — clienții revin singuri an de an', oneTime: 1600, mrr: 300 },
  { id: 'colector_acte_contabil', category: 'Automatizări Nișă', name: '„Cabinet Contabil 24/7” — Colector Acte pe 1 & 4 + Alerte SPV', desc: 'Memento automat pe 1 & 4 ale lunii → facturile/extrasele clienților intră singure în Google Drive pe firmă/lună + tabel cine nu a trimis + alerte D112/D300/e-Factura', oneTime: 1800, mrr: 350 },
  { id: 'dosar_justitie_termene', category: 'Automatizări Nișă', name: '„Cabinet Juridic & Notarial” — Termene Dosare + Portal Acte', desc: 'Notificări automate clienți cu 48h înainte de termen, colectare securizată acte, programări consultanță cu plată — respectând strict secretul profesional (Legea 51/1995)', oneTime: 2200, mrr: 350 },
  { id: 'broker_reinnoiri_rate', category: 'Automatizări Nișă', name: '„Broker Autopilot” — Alerte Reînnoire RCA / CASCO / PAD & Dosare', desc: 'Trimite automat WhatsApp cu 21 și 7 zile înainte de expirare poliță/rată + upload rapid talon/CI — 0 clienți pierduți la reînnoire', oneTime: 1900, mrr: 350 },
  { id: 'reprezentare_imob_fonduri', category: 'Automatizări Nișă', name: '„Reprezentare Clienți” — Imobiliare, Fonduri UE & Administratori', desc: 'Calificare automată lead-uri pe WhatsApp, colectare dosar/vizionări, fișă electronică și raport automat de stadiu pentru proprietari/beneficiari', oneTime: 2100, mrr: 350 },
  { id: 'deviz_rapid_constructii', category: 'Automatizări Nișă', name: '„Deviz & Ofertă PDF de pe Telefon” + Follow-up 3 Zile', desc: 'Generezi deviz/ofertă PDF și contract din 4 câmpuri pe telefon + semnare online + follow-up automat la 3 zile', oneTime: 1800, mrr: 250 },
  { id: 'auto_awb_efactura', category: 'Automatizări Nișă', name: '„Auto-AWB Curier + e-Factura + Alertă Stoc Minim”', desc: 'Comandă nouă → AWB FAN/Sameday + factură SmartBill/Oblio + alertă pe telefon când scade stocul minim', oneTime: 2400, mrr: 350 },
  { id: 'horeca_rezervari_qr', category: 'Automatizări Nișă', name: '„HoReCa 24/7” — Rezervări WhatsApp + Meniu QR + Recenzii', desc: 'Rezervări masă/cameră non-stop pe WhatsApp + meniu QR editabil instant + cerere recenzie Google după vizită', oneTime: 1600, mrr: 250 },
  { id: 'mentenanta_partner', category: 'Abonament', name: 'Abonament Partener (Mentenanță, Uptime 24/7 & SEO Local)', desc: 'Backup zilnic, monitorizare SSL/uptime, modificări lunare incluse, suport fluxuri', oneTime: 0, mrr: 550 }
];

const NICHE_AUTOMATIONS = [
  {
    id: 'anti_scaun_gol',
    name: '„Anti-Scaun Gol” — Programări WhatsApp + Listă Așteptare',
    targetLabel: 'Saloane, Frizerii, Estetică, Clinici & Stomatologie',
    pain: 'Pauze goale când anulează cineva cu 2h înainte + recepție blocată la telefon',
    roi: 'Se plătește singur din 2 programări salvate pe lună (−70% absențe)',
    oneTime: 1900,
    mrr: 350,
    docPackId: 'bot-whatsapp-programari',
    matcher: /salon|coafor|beauty|estetic|cosmetic|manichiur|frizer|barber|spa|clinic|medic|stomat|dent|kineto|psiholog|vet|optica|cabinet\s*(medic|stomat|dent|vet|psih)/i,
    pitch: (f, city) => `Bună ziua! Sunt de la Atelier Web. Pentru ${f}${city ? ' (' + city + ')' : ''} am pregătit sistemul „Anti-Scaun Gol”: clienții primesc reminder automat WhatsApp cu 24h înainte, iar dacă cineva anulează, botul anunță automat următorul client de pe lista de așteptare. Vă trimit un demo de 30 de secunde?`
  },
  {
    id: 'alerte_itp_revizii',
    name: '„Motor Revenire Auto” — Alerte Automate ITP / RCA / Revizii',
    targetLabel: 'Service Auto, Vulcanizare, ITP, Piese Auto & Asigurări',
    pain: 'Clienții uită când le expiră ITP/RCA/revizia și merg la alt service din drum',
    roi: 'Aduce clienții vechi înapoi an de an cu 0 LEI buget de reclame',
    oneTime: 1600,
    mrr: 300,
    docPackId: 'bot-whatsapp-programari',
    matcher: /auto|service|vulcaniz|mecanic|itp|tinichig|tractar|pies|anvelop/i,
    pitch: (f, city) => `Bună ziua! Sunt de la Atelier Web. Pentru ${f}${city ? ' (' + city + ')' : ''} instalăm „Motorul de Revenire Auto”: introduceți doar nr. mașinii și data ITP/reviziei, iar sistemul trimite automat WhatsApp cu 14 zile înainte ca șoferul să revină direct la dvs. fără reclame plătite. Aveți 2 minute să vă arăt cum merge?`
  },
  {
    id: 'auto_awb_efactura',
    name: '„Auto-AWB Curier + e-Factura + Alertă Stoc Minim”',
    targetLabel: 'Depozite, Distribuție, Magazine Locale, Retail & Comerț',
    pain: 'Copiere manuală adrese în FAN/Sameday, facturi manuale și marfă epuizată pe nepusă masă',
    roi: 'Economie 1–2 ore/zi pe comenzi + 0 greșeli de adresă/CUI',
    oneTime: 2400,
    mrr: 350,
    docPackId: 'automatizare-facturare-local',
    matcher: /depozit|distribu|magazin|retail|comert|materiale|florar|bijuter|feronerie|electro|shop|market/i,
    pitch: (f, city) => `Bună ziua! Sunt de la Atelier Web. Pentru ${f}${city ? ' (' + city + ')' : ''} automatizăm fluxul comandă → AWB curier (FAN/Sameday) + factură SmartBill/Oblio e-Factura + alertă pe telefon când un produs scade sub stocul minim. Vă trimit o schemă scurtă de 1 minut?`
  },
  {
    id: 'deviz_rapid_constructii',
    name: '„Deviz & Ofertă PDF de pe Telefon” + Follow-up 3 Zile',
    targetLabel: 'Construcții, Mobilă la Comandă, Tâmplărie PVC, Instalații & Amenajări',
    pain: 'Ore pierdute seara în Excel/Word pentru devize + clienți uitați pe WhatsApp',
    roi: 'Un singur contract câștigat prin răspuns rapid acoperă de 3–5× sistemul',
    oneTime: 1800,
    mrr: 250,
    docPackId: 'ai-chatbot-site',
    matcher: /construct|instal|termop|\bpvc\b|\bmobil|amenaj|design|arhitect|electric|acoperis|tamplar|ferestr|pavaj|foraj/i,
    pitch: (f, city) => `Bună ziua! Sunt de la Atelier Web. Pentru ${f}${city ? ' (' + city + ')' : ''} am pregătit un generator rapid de Deviz + Ofertă PDF direct de pe telefon în 2 minute (cu semnare de pe telefon și follow-up automat la 3 zile). Nu mai stați seara în Excel. Vă arăt un exemplu?`
  },
  {
    id: 'horeca_rezervari_qr',
    name: '„HoReCa 24/7” — Rezervări WhatsApp + Meniu QR + Recenzii Google',
    targetLabel: 'Restaurante, Cafenele, Cofetării, Pensiuni, Hoteluri & Catering',
    pain: 'Aceleași întrebări zilnice la telefon + comisioane mari pe platforme + puține recenzii noi',
    roi: 'Rezervări directe 24/7 fără comisioane + creștere constantă pe Google Maps',
    oneTime: 1600,
    mrr: 250,
    docPackId: 'bot-whatsapp-programari',
    matcher: /restaurant|bistro|pizza|cafe|cofet|patiser|catering|pensiun|hotel|horeca|pub|bar|grill/i,
    pitch: (f, city) => `Bună ziua! Sunt de la Atelier Web. Pentru ${f}${city ? ' (' + city + ')' : ''} instalăm pachetul HoReCa 24/7: rezervări automate pe WhatsApp + meniu QR editabil în 10 secunde + mesaj automat de recenzie Google după vizită. Vă trimit un demo scurt pe WhatsApp?`
  },
  {
    id: 'colector_acte_contabil',
    name: '„Cabinet Contabil 24/7” — Colector Acte pe 1 & 4 + Alerte SPV',
    targetLabel: 'Firme de Contabilitate, Experți Contabili & Audit Financiar (30–300 clienți)',
    pain: 'Sute de mesaje lunar după facturi/extrase lipsă + poze strâmbe pe WhatsApp + clienți care trimit actele pe 24 ale lunii',
    roi: 'Economie 2–3 zile de muncă/lună pe cabinet — vezi instant cine n-a încărcat actele și le ai sortate pe firmă/lună în Drive',
    oneTime: 1800,
    mrr: 350,
    docPackId: 'reprezentare-clienti-b2b',
    matcher: /contab|expert\s*contab|audit\s*fin|fiscal|ceccar|salari|hr\b/i,
    pitch: (f, city) => `Bună ziua! Sunt de la Atelier Web. Pentru cabinetul ${f}${city ? ' (' + city + ')' : ''} instalăm „Cabinet Contabil 24/7”: clienții primesc automat memento pe 1 și 4 ale lunii, încarcă facturile/extrasele cu 1 click și intră direct sortate pe firmă/lună în Google Drive, iar dvs. vedeți într-un tabel cine mai lipsește. Vă arăt un demo de 2 minute?`
  },
  {
    id: 'dosar_justitie_termene',
    name: '„Cabinet Juridic & Notarial” — Termene Dosare + Portal Acte',
    targetLabel: 'Cabinete Avocatură, Notariate, Executori & Mediatori',
    pain: 'Zeci de apeluri „ce se mai aude cu dosarul?” + colectare manuală acte/împuterniciri + programări consultanță neconfirmate',
    roi: 'Elimină 70% din apelurile de status + protecție strictă Secret Profesional (Legea 51/1995, zero acte trimise la AI extern)',
    oneTime: 2200,
    mrr: 350,
    docPackId: 'reprezentare-clienti-b2b',
    matcher: /avocat|notar|executor|juridic|mediator|drept|insolvent|lichidator/i,
    pitch: (f, city) => `Bună ziua! Sunt de la Atelier Web. Pentru ${f}${city ? ' (' + city + ')' : ''} implementăm un sistem de notificări automate termene dosare (cu 48h înainte) + portal privat de colectare acte și programări consultanță — fără AI extern pe dosare, cu respectarea strictă a secretului profesional (Legea 51/1995). Aveți 2 minute să vă trimit schema?`
  },
  {
    id: 'broker_reinnoiri_rate',
    name: '„Broker Autopilot” — Alerte Reînnoire RCA / CASCO / PAD & Dosare',
    targetLabel: 'Brokeri de Asigurări, Brokeri de Credite & Consultanți Financiari',
    pain: 'Polițe și dosare pierdute la scadență pentru că nu apuci să suni 300+ clienți la timp + alergat după talon/CI',
    roi: 'Recuperează 15–30% din reînnoirile pierdute automat — se plătește din primele 5–8 polițe reînnoite',
    oneTime: 1900,
    mrr: 350,
    docPackId: 'reprezentare-clienti-b2b',
    matcher: /broker|asigurar|rca|casco|credit|ipotec|finant|leasing|ifn/i,
    pitch: (f, city) => `Bună ziua! Sunt de la Atelier Web. Pentru ${f}${city ? ' (' + city + ')' : ''} am creat „Broker Autopilot”: sistemul verifică zilnic portofoliul de polițe/dosare și trimite automat WhatsApp cu 21 și 7 zile înainte de expirare + colectează talonul/CI-ul într-un singur loc. Vă arăt în 60 de secunde cum salvează reînnoirile?`
  },
  {
    id: 'reprezentare_imob_fonduri',
    name: '„Reprezentare Clienți” — Imobiliare, Fonduri UE & Administratori',
    targetLabel: 'Agenții Imobiliare, Consultanți Fonduri UE, Administratori Imobile & Birouri Servicii',
    pain: 'Apeluri necalificate („mai e valabil?”), trimiterea manuală a actelor/fișelor de vizionare și lipsa rapoartelor către proprietari',
    roi: 'Filtrează automat cumpărătorii/beneficiarii reali 24/7 + colectare acte dosare + raport automat de progres',
    oneTime: 2100,
    mrr: 350,
    docPackId: 'reprezentare-clienti-b2b',
    matcher: /imobiliar|fonduri|europe|consult|administrat|asociat|proprietar|birou|agentie|servicii|srl|pfa/i,
    pitch: (f, city) => `Bună ziua! Sunt de la Atelier Web. Pentru ${f}${city ? ' (' + city + ')' : ''} automatizăm calificarea clienților pe WhatsApp 24/7, colectarea actelor/fișelor de vizionare și rapoartele automate de stadiu pentru proprietari/beneficiari. Vă trimit un exemplu concret pe WhatsApp?`
  }
];

function matchNicheAutomation(entity = {}) {
  const hay = norm(`${entity.domeniu || ''} ${entity.numeFirma || ''} ${entity.pachet || ''}`);
  for (const auto of NICHE_AUTOMATIONS) {
    if (auto.matcher.test(hay)) return auto;
  }
  return NICHE_AUTOMATIONS[NICHE_AUTOMATIONS.length - 1]; // fallback universal: Colector Acte Contabil
}

function buildNicheAutomationMatches(leads = [], clients = []) {
  return NICHE_AUTOMATIONS.map(auto => {
    const matchedClients = [];
    const matchedLeads = [];

    for (const c of clients) {
      if (c.statusClient === 'Pauză') continue;
      const owned = new Set((c.services || []).map(s => s.id));
      if (owned.has(auto.id)) continue; // deja are pachetul
      const best = matchNicheAutomation(c);
      if (best.id === auto.id) {
        const msg = auto.pitch(c.numeFirma, c.localitate || c.judet || '');
        const wa = cleanWaPhone(c.telefon);
        matchedClients.push({
          id: c.id,
          numeFirma: c.numeFirma,
          domeniu: c.domeniu || '',
          localitate: c.localitate || c.judet || '',
          telefon: c.telefon || '',
          statusClient: c.statusClient || 'Activ',
          whatsappText: msg,
          whatsappUrl: wa ? `https://wa.me/${wa}?text=${encodeURIComponent(msg)}` : ''
        });
      }
    }

    for (const l of leads) {
      if (l.statusLead === 'Client' || l.statusLead === 'Refuzat') continue;
      const best = matchNicheAutomation(l);
      if (best.id === auto.id) {
        const msg = auto.pitch(l.numeFirma, l.localitate || l.judet || '');
        const wa = cleanWaPhone(l.telefon);
        matchedLeads.push({
          id: l.id,
          numeFirma: l.numeFirma,
          domeniu: l.domeniu || '',
          localitate: l.localitate || l.judet || '',
          telefon: l.telefon || '',
          statusLead: l.statusLead || 'De sunat',
          whatsappText: msg,
          whatsappUrl: wa ? `https://wa.me/${wa}?text=${encodeURIComponent(msg)}` : ''
        });
      }
    }

    return {
      id: auto.id,
      name: auto.name,
      targetLabel: auto.targetLabel,
      pain: auto.pain,
      roi: auto.roi,
      oneTime: auto.oneTime,
      mrr: auto.mrr,
      docPackId: auto.docPackId,
      matchedClientsCount: matchedClients.length,
      matchedLeadsCount: matchedLeads.length,
      potentialOneTime: (matchedClients.length + matchedLeads.length) * auto.oneTime,
      potentialMrr: (matchedClients.length + matchedLeads.length) * auto.mrr,
      matchedClients: matchedClients.slice(0, 10),
      matchedLeads: matchedLeads.slice(0, 12)
    };
  });
}

const PACKAGES = [
  {
    id: 'start_local',
    name: 'Pachet Start Local — Prezență & Conformitate',
    oneTime: 1900,
    mrr: 350,
    services: ['site_prezentare', 'conformitate_gdpr', 'seo_local'],
    headline: 'Site profesionist + conformitate legală RO 100% + vizibilitate locală în 5 zile'
  },
  {
    id: 'crestere_programari',
    name: 'Pachet Creștere IMM — Site + Programări & WhatsApp',
    oneTime: 2950,
    mrr: 550,
    services: ['site_prezentare', 'conformitate_gdpr', 'auto_programari', 'auto_recenzii', 'seo_local'],
    headline: 'Site + programări automate din telefon + −70% absențe + recenzii Google constante'
  },
  {
    id: 'crestere_complet',
    name: 'Pachet Creștere IMM — Site + Automatizări + Cyber 10/10',
    oneTime: 3400,
    mrr: 650,
    services: ['site_prezentare', 'conformitate_gdpr', 'auto_lead_wa', 'auto_oferte_anaf', 'seo_local', 'cyber_10'],
    headline: 'Sistem complet: site rapid, 0 lead-uri pierdute, oferte automate CUI și securitate 10/10'
  },
  {
    id: 'audit_remediere',
    name: 'Pachet Remediere Conformitate, Cyber 10/10 & Conversie',
    oneTime: 1650,
    mrr: 450,
    services: ['conformitate_gdpr', 'cyber_10', 'auto_lead_wa', 'seo_local'],
    headline: 'Elimină riscul de amendă ANPC/GDPR (5.000+ LEI) și dublează cererile din site-ul existent'
  },
  {
    id: 'pachet_cabinet_contabil',
    name: 'Pachet Cabinet Contabil 24/7 — Colector Acte, Alerte SPV & Cyber 10/10',
    oneTime: 2600,
    mrr: 350,
    services: ['colector_acte_contabil', 'conformitate_gdpr', 'cyber_10', 'seo_local'],
    headline: 'Clienții încarcă actele automat pe 1 & 4 ale lunii direct în Google Drive pe firmă/lună — economie 2–3 zile/lună pe cabinet'
  },
  {
    id: 'pachet_cabinet_juridic',
    name: 'Pachet Cabinet Avocatură / Notariat — Termene Dosare & Portal Acte (Legea 51/1995)',
    oneTime: 2950,
    mrr: 350,
    services: ['dosar_justitie_termene', 'conformitate_gdpr', 'cyber_10', 'seo_local'],
    headline: 'Alerte automate clienți cu 48h înainte de termen + portal securizat acte + zero AI extern pe dosare (Secret Profesional)'
  },
  {
    id: 'pachet_broker_autopilot',
    name: 'Pachet Broker Asigurări & Credite — Alerte Reînnoiri 21z/7z & Colector Dosare',
    oneTime: 2700,
    mrr: 350,
    services: ['broker_reinnoiri_rate', 'landing', 'conformitate_gdpr', 'cyber_10'],
    headline: 'Recuperează automat 15–30% din polițele RCA/CASCO/PAD și dosarele de credit la scadență prin WhatsApp automat'
  },
  {
    id: 'pachet_reprezentare_b2b',
    name: 'Pachet Reprezentare Clienți — Imobiliare, Fonduri UE & Administratori Imobile',
    oneTime: 2850,
    mrr: 350,
    services: ['reprezentare_imob_fonduri', 'site_prezentare', 'conformitate_gdpr', 'seo_local'],
    headline: 'Calificare automată lead-uri 24/7 + colectare dosare/vizionări + raport automat de stadiu pentru proprietari/beneficiari'
  }
];

function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function norm(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function formatLei(n) {
  return `${Math.round(Number(n) || 0).toLocaleString('ro-RO')} LEI`;
}

function cleanWaPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 10) return '4' + digits;
  if (digits.startsWith('40')) return digits;
  return digits;
}

function guessIndustryProfile(domeniu = '') {
  const d = norm(domeniu);
  if (/salon|coafor|beauty|estetic|cosmetic|manichiur|frizer|barber|spa/.test(d)) {
    return {
      presetId: 'salon',
      themeId: 'editorial-minimalist',
      accent: '#8B7355',
      needsBookings: true,
      painPoints: [
        'Programările prin mesaje și apeluri manuale mănâncă 1–2 ore/zi și generează anulări neanunțate',
        'Lipsa unui site cu listă clară de prețuri și galerie foto scade încrederea clientelor noi din Google',
        'Fără solicitare automată de recenzii, salonul pierde poziții în Google Maps față de concurență'
      ],
      roiHeadline: '+6–12 programări noi/lună din Google Maps & −70% absențe prin remindere automate WhatsApp'
    };
  }
  if (/auto|service|vulcaniz|mecanic|itp|tinichig|tractar/.test(d)) {
    return {
      presetId: 'service',
      themeId: 'energie-urbana',
      accent: '#1E293B',
      needsBookings: true,
      painPoints: [
        'Șoferii caută pe Google „service auto / vulcanizare + oraș” direct de pe telefon — fără site, sună la concurență',
        'Preluarea manuală a programărilor și urmărirea scadențelor ITP/revizie se pierde pe bilețele',
        'Fără formular rapid cu datele mașinii, se pierd cereri în afara programului'
      ],
      roiHeadline: 'Investiția se amortizează din primele 4–6 lucrări aduse din Google Local + zero cereri ratate'
    };
  }
  if (/clinic|medic|stomat|dent|kineto|psiholog|vet|farmac|optica/.test(d)) {
    return {
      presetId: 'clinica',
      themeId: 'nordic-curat',
      accent: '#1E3A5F',
      needsBookings: true,
      painPoints: [
        'Pacienții verifică online medicii, tarifele și recenziile înainte să sune pentru o programare',
        'Datele medicale și formularele necesită conformitate GDPR strictă și conexiune securizată',
        'Reminderele automate înainte de consultație reduc golurile neacoperite din calendar'
      ],
      roiHeadline: '−65% programări uitate + imagine medicală impecabilă și conformitate GDPR 100%'
    };
  }
  if (/restaurant|bistro|pizza|cafe|cofet|catering|pensiun|hotel|horeca/.test(d)) {
    return {
      presetId: 'restaurant',
      themeId: 'pamant-cald',
      accent: '#9A4B26',
      needsBookings: true,
      painPoints: [
        'Clienții vor să vadă meniul actualizat, pozele locației și să rezerve o masă direct de pe telefon',
        'Dependența 100% de Facebook ascunde locația de turiștii și clienții care caută pe Google Maps',
        'Evenimentele și comenzile directe fără comision de platformă cresc marja de profit'
      ],
      roiHeadline: 'Rezervări directe fără comisioane și creștere vizibilă a traficului din Google Maps'
    };
  }
  if (/contab|expert\s*contab|audit\s*fin|fiscal|ceccar/.test(d)) {
    return {
      presetId: 'servicii',
      themeId: 'nordic-curat',
      accent: '#1E3A5F',
      needsBookings: false,
      recommendedPackageId: 'pachet_cabinet_contabil',
      painPoints: [
        'Sute de mesaje lunare pe WhatsApp și email după facturi, extrase bancare și bonuri lipsă de la clienți',
        '1–2 zile pierdute în fiecare lună sortând poze strâmbe și verificând cine nu a trimis actele până pe data de 5',
        'Clienții cer constant confirmări de termene SPV / RO e-Factura / D112 / D300 și întrerup munca contabililor'
      ],
      roiHeadline: 'Economie 2–3 zile de muncă / lună pe cabinet + 100% acte sortate automat pe firmă/lună în Google Drive (pe contul cabinetului)'
    };
  }
  if (/avocat|notar|executor|juridic|mediator|insolvent|lichidator/.test(d)) {
    return {
      presetId: 'servicii',
      themeId: 'editorial-minimalist',
      accent: '#181818',
      needsBookings: true,
      recommendedPackageId: 'pachet_cabinet_juridic',
      painPoints: [
        'Zeci de telefoane săptămânal „ce se mai aude cu dosarul meu?” care întrerup pregătirea cauzelor',
        'Colectarea actelor de identitate, împuternicirilor și probelor prin conversații WhatsApp dezorganizate',
        'Nevoia de protecție strictă a secretului profesional (Legea 51/1995 & Legea 36/1995) — zero documente trimise la AI extern'
      ],
      roiHeadline: '−70% apeluri de status dosar + notificări automate 48h înainte de termen + secret profesional 100% protejat'
    };
  }
  if (/broker|asigurar|rca|casco|credit|ipotec|finant|leasing/.test(d)) {
    return {
      presetId: 'servicii',
      themeId: 'nordic-curat',
      accent: '#1E293B',
      needsBookings: false,
      recommendedPackageId: 'pachet_broker_autopilot',
      painPoints: [
        'Polițele RCA/CASCO/PAD și ratele clienților expiră fără follow-up la timp și clienții pleacă la primul site online',
        'Colectarea manuală a taloanelor, CI-urilor și adeverințelor de venit încetinește emiterea ofertelor',
        'Lipsa unui sistem automat de reînnoire la 21 și 7 zile lasă 15–30% din comisioanele recurente pe masă'
      ],
      roiHeadline: '+15–30% polițe și dosare reînnoite automat pe WhatsApp — sistemul se amortizează din primele 5–8 reînnoiri'
    };
  }
  if (/imobiliar|fonduri|europe|consult|administrat|asociat|proprietar/.test(d)) {
    return {
      presetId: 'servicii',
      themeId: 'editorial-minimalist',
      accent: '#2B2B2B',
      needsBookings: true,
      recommendedPackageId: 'pachet_reprezentare_b2b',
      painPoints: [
        'Zeci de apeluri necalificate („mai e valabil?”) care mănâncă ore întregi fără să producă tranzacții',
        'Trimiterea manuală a fișelor de vizionare, listelor de acte sau rapoartelor lunare către proprietari/beneficiari',
        'Lipsa unui portal unic unde clientul vede progresul dosarului și încarcă documentele lipsă'
      ],
      roiHeadline: 'Calificare automată 24/7 pe WhatsApp + colectare rapidă acte + rapoarte automate de stadiu'
    };
  }
  if (/construct|instal|termop|\bmobil|amenaj|design|arhitect|electric|acoperis/.test(d)) {
    return {
      presetId: 'constructii',
      themeId: 'editorial-minimalist',
      accent: '#2B2B2B',
      needsBookings: false,
      painPoints: [
        'Clienții pentru lucrări mari compară portofolii online înainte de a cere un deviz',
        'Întocmirea manuală a ofertelor și contractelor consumă ore seara și întârzie răspunsul',
        'Cererile de ofertă neînregistrate într-un CRM se uită în conversații WhatsApp'
      ],
      roiHeadline: 'Un singur contract câștigat prin site și ofertare rapidă acoperă de 3–5x investiția'
    };
  }
  return {
    presetId: 'servicii',
    themeId: 'editorial-minimalist',
    accent: '#181818',
    needsBookings: false,
    painPoints: [
      'Clienții locali caută pe Google înainte de a suna — fără o prezență clară, aleg prima firmă afișată',
      'Cererile primite prin telefon/mesaje fără CRM centralizat se pierd ușor în zilele aglomerate',
      'Respectarea normelor ANPC/GDPR și securizarea site-ului protejează firma de amenzi evitabile'
    ],
    roiHeadline: 'Economie de 8–12 ore/lună din muncă administrativă + flux constant de cereri calificate'
  };
}

/**
 * Calculează scorul de oportunitate, pachetul optim și serviciile recomandate pentru un lead.
 */
function diagnoseLead(lead = {}, auditReport = null) {
  const statusTxt = norm(lead.statusSite || '');
  const hasWebsite = Boolean((lead.websiteUrl || '').trim()) || (statusTxt && !statusTxt.includes('fara site'));
  const profile = guessIndustryProfile(lead.domeniu || lead.numeFirma || '');

  let score = 55;
  const reasons = [];

  if (!hasWebsite) {
    score += 22;
    reasons.push('Fără site propriu (nevoie imediată și vizibilă)');
  } else if (auditReport && typeof auditReport.score === 'number') {
    if (auditReport.score < 60) {
      score += 24;
      reasons.push(`Site existent neconform (scor ${auditReport.score}/100 — risc ANPC/GDPR)`);
    } else if (auditReport.score < 85) {
      score += 12;
      reasons.push(`Site existent cu lacune tehnice/legale (scor ${auditReport.score}/100)`);
    }
  }

  if ((lead.telefon || '').replace(/\D/g, '').length >= 9) {
    score += 10;
    reasons.push('Telefon direct verificat (contactabil imediat pe apel/WhatsApp)');
  }
  if (lead.statusLead === 'Interesat' || lead.statusLead === 'Site Trimis' || lead.statusLead === 'Ofertă Trimisă' || lead.judet === 'Cerere Online') {
    score += 15;
    reasons.push('Interes activ sau cerere inbound');
  }
  if (profile.needsBookings) {
    score += 6;
    reasons.push('Nișă cu programări recurente (ROI rapid pe automatizări)');
  }

  score = Math.max(25, Math.min(98, score));
  const priority = score >= 80 ? 'Fierbinte' : score >= 65 ? 'Ridicat' : 'Mediu';

  let pkg;
  if (profile.recommendedPackageId) {
    pkg = PACKAGES.find(p => p.id === profile.recommendedPackageId);
  }
  if (!pkg && hasWebsite && auditReport && auditReport.score < 78) {
    pkg = PACKAGES.find(p => p.id === 'audit_remediere');
  } else if (!pkg && !hasWebsite && profile.needsBookings) {
    pkg = PACKAGES.find(p => p.id === 'crestere_programari');
  } else if (!pkg && !hasWebsite) {
    pkg = PACKAGES.find(p => p.id === 'start_local');
  } else if (!pkg) {
    pkg = PACKAGES.find(p => p.id === 'crestere_complet');
  }

  const services = pkg.services
    .map(id => SERVICE_CATALOG.find(s => s.id === id))
    .filter(Boolean);

  // Adaugă automat pachetul de automatizare potrivit nișei firmei!
  const nicheAuto = matchNicheAutomation(lead);
  const nicheSrv = nicheAuto ? SERVICE_CATALOG.find(s => s.id === nicheAuto.id) : null;
  if (nicheSrv && !services.some(s => s.id === nicheSrv.id)) {
    services.push(nicheSrv);
    reasons.push(`Automatizare potrivită nișei: ${nicheAuto.name}`);
  }

  const painPoints = [...profile.painPoints];
  if (nicheAuto && nicheAuto.pain) painPoints.unshift(nicheAuto.pain);
  if (auditReport && Array.isArray(auditReport.checks)) {
    const fails = auditReport.checks.filter(c => c.status === 'fail').slice(0, 3);
    fails.forEach(f => {
      painPoints.unshift(`Audit live: ${f.title} — ${f.details || 'necesită remediere urgentă'}`);
    });
  }

  return {
    score,
    priority,
    hasWebsite,
    reasons,
    recommendedPackageId: pkg.id,
    recommendedPackage: pkg.name,
    packageHeadline: pkg.headline,
    recommendedNicheAutomation: nicheAuto ? { id: nicheAuto.id, name: nicheAuto.name, oneTime: nicheAuto.oneTime, mrr: nicheAuto.mrr, roi: nicheAuto.roi, docPackId: nicheAuto.docPackId } : null,
    recommendedServices: services,
    estimatedOneTime: pkg.oneTime,
    estimatedMrr: pkg.mrr,
    painPoints: painPoints.slice(0, 4),
    roiHeadline: profile.roiHeadline,
    recommendedThemeId: profile.themeId,
    recommendedPresetId: profile.presetId,
    recommendedAccent: profile.accent
  };
}

function isPrivateIp(ip) {
  if (!ip) return true;
  if (ip === '::1' || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) return true;
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some(Number.isNaN)) return false;
  if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
  if (parts[0] === 169 && parts[1] === 254) return true;
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  if (parts[0] === 192 && parts[1] === 168) return true;
  return false;
}

function normalizeUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  return 'https://' + s;
}

function resolveAbsUrl(src, baseUrl) {
  try {
    const u = new URL(src, baseUrl);
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
  } catch {}
  return '';
}

function isUsefulBrandHex(hex) {
  const h = hex.toLowerCase();
  const skip = new Set(['#fff', '#ffffff', '#000', '#000000', '#f8f9fa', '#f5f5f5', '#eeeeee', '#eee', '#dddddd', '#ddd', '#cccccc', '#ccc', '#333333', '#333', '#666666', '#666', '#999999', '#999', '#222222', '#111111', '#fafafa', '#e5e5e5', '#d4d4d8']);
  if (skip.has(h)) return false;
  let full = h.slice(1);
  if (full.length === 3) full = full.split('').map(c => c + c).join('');
  if (full.length !== 6) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  // Exclude near-pure-white or near-gray noise
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max > 240 && min > 230) return false;
  if (max - min < 16 && max > 180) return false;
  return true;
}

function expandHex(hex) {
  let h = String(hex || '').trim().toLowerCase();
  if (!h.startsWith('#')) return '';
  if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
  return /^#[0-9a-f]{6}$/.test(h) ? h.toUpperCase() : '';
}

/**
 * Extrage automat culorile, logo-ul, pozele locației/produselor, titlul, telefonul și scorul de conformitate dintr-un URL real.
 */
async function extractBrandFromUrl(rawUrl, complianceAuditor = null) {
  const targetUrl = normalizeUrl(rawUrl);
  if (!targetUrl) throw new Error('Introdu un URL valid al site-ului firmei.');

  let parsed;
  try {
    parsed = new URL(targetUrl);
  } catch {
    throw new Error('Format URL invalid.');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Sunt permise doar adrese http:// sau https://.');
  }
  if (net.isIP(parsed.hostname) && isPrivateIp(parsed.hostname)) {
    throw new Error('Adresa IP privată nu poate fi scanată.');
  }
  try {
    const resolved = await dns.lookup(parsed.hostname);
    if (isPrivateIp(resolved.address)) {
      throw new Error('Domeniul rezolvă spre o adresă privată.');
    }
  } catch (e) {
    if (e.message && e.message.includes('privată')) throw e;
  }

  const res = await fetch(targetUrl, {
    method: 'GET',
    redirect: 'follow',
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; AtelierWebBrandScanner/2.0; +https://atelierulweb.ro)',
      'Accept': 'text/html,application/xhtml+xml'
    },
    signal: AbortSignal.timeout(10000)
  });

  if (!res.ok) throw new Error(`Site-ul a răspuns cu HTTP ${res.status}`);
  const finalUrl = res.url || targetUrl;
  const html = (await res.text()).slice(0, 450000);

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';

  const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)
    || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
  const description = descMatch ? descMatch[1].trim() : '';

  // Culori: theme-color, variabile CSS, hex frecvente
  const colorCounts = new Map();
  const addColor = (raw, weight = 1) => {
    const c = expandHex(raw);
    if (!c || !isUsefulBrandHex(c)) return;
    colorCounts.set(c, (colorCounts.get(c) || 0) + weight);
  };

  const themeColorMatch = html.match(/<meta[^>]+name=["']theme-color["'][^>]+content=["'](#[0-9a-f]{3,6})["']/i);
  if (themeColorMatch) addColor(themeColorMatch[1], 12);

  const cssVarMatches = html.matchAll(/--(?:primary|accent|brand|main|theme)[a-z0-9_-]*\s*:\s*(#[0-9a-f]{3,6})/gi);
  for (const m of cssVarMatches) addColor(m[1], 8);

  const hexMatches = html.matchAll(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi);
  let countScanned = 0;
  for (const m of hexMatches) {
    addColor(m[0], 1);
    if (++countScanned > 600) break;
  }

  const colors = [...colorCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([hex]) => hex)
    .slice(0, 5);

  // Imagini: og:image, logo, și <img> relevante
  const imageSet = new Set();
  let logoUrl = '';

  const ogImgMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
    || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  if (ogImgMatch) {
    const abs = resolveAbsUrl(ogImgMatch[1], finalUrl);
    if (abs) imageSet.add(abs);
  }

  const imgRegex = /<img\b[^>]*>/gi;
  let m;
  while ((m = imgRegex.exec(html)) !== null && imageSet.size < 8) {
    const tag = m[0];
    const srcM = tag.match(/\b(?:src|data-src)=["']([^"']+)["']/i);
    if (!srcM) continue;
    const rawSrc = srcM[1].trim();
    if (!rawSrc || rawSrc.startsWith('data:') || /pixel|spacer|1x1|facebook\.com\/tr|google-analytics|gravatar|emoji|icon-16/i.test(rawSrc)) continue;
    const abs = resolveAbsUrl(rawSrc, finalUrl);
    if (!abs) continue;
    if (!logoUrl && /logo|brand/i.test(tag)) {
      logoUrl = abs;
    } else if (!/\.svg(\?|$)/i.test(abs)) {
      imageSet.add(abs);
    }
  }

  // Contacte din HTML (telefon RO + email)
  const phoneMatch = html.match(/(?:\+40|0040|0)[\s.-]?7\d{2}[\s.-]?\d{3}[\s.-]?\d{3}|(?:\+40|0)[\s.-]?2\d{2}[\s.-]?\d{3}[\s.-]?\d{3}/);
  const emailMatch = html.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const emailFound = emailMatch && !/example\.com|wixpress|sentry|cloudflare/i.test(emailMatch[0]) ? emailMatch[0] : '';

  let audit = null;
  if (complianceAuditor && typeof complianceAuditor.runChecksOnHtml === 'function') {
    try {
      audit = complianceAuditor.runChecksOnHtml(html, {
        target: finalUrl,
        isHttps: finalUrl.startsWith('https://'),
        headers: Object.fromEntries(res.headers.entries())
      });
    } catch {}
  }

  return {
    url: finalUrl,
    title,
    description,
    primaryColor: colors[0] || '#181818',
    palette: colors,
    logoUrl,
    photos: [...imageSet].slice(0, 6),
    phoneFound: phoneMatch ? phoneMatch[0].trim() : '',
    emailFound,
    audit
  };
}

/**
 * Generează pagina de Ofertă Personalizată Țintită (Minimalist Architectural Editorial, printabilă PDF).
 */
function generateOfferHtml({
  offerSlug = '',
  lead = {},
  diagnosis = null,
  brand = null,
  demoUrl = '',
  agency = {},
  photos = [],
  accentColor = '',
  selectedServices = null,
  customNote = ''
}) {
  const diag = diagnosis || diagnoseLead(lead, brand && brand.audit);
  const accent = /^#[0-9a-f]{6}$/i.test(accentColor || '')
    ? accentColor
    : (brand && brand.primaryColor && brand.primaryColor !== '#181818' ? brand.primaryColor : diag.recommendedAccent || '#181818');

  const services = Array.isArray(selectedServices) && selectedServices.length
    ? selectedServices
    : diag.recommendedServices;

  const totalOneTime = services.reduce((s, x) => s + (Number(x.oneTime) || 0), 0);
  const totalMrr = services.reduce((s, x) => s + (Number(x.mrr) || 0), 0);

  const validPhotos = (Array.isArray(photos) ? photos : [])
    .concat(brand && Array.isArray(brand.photos) ? brand.photos : [])
    .filter(p => typeof p === 'string' && (/^https?:\/\//i.test(p) || p.startsWith('data:image/')))
    .filter((v, i, a) => a.indexOf(v) === i)
    .slice(0, 4);

  const heroPhoto = validPhotos[0] || '';
  const secondaryPhotos = validPhotos.slice(1, 4);

  const firmName = lead.numeFirma || 'Compania Dumneavoastră';
  const city = [lead.localitate, lead.judet].filter(Boolean).join(', ') || 'România';
  const today = new Date().toLocaleDateString('ro-RO', { day: '2-digit', month: 'long', year: 'numeric' });
  const validUntil = new Date(Date.now() + 14 * 86400000).toLocaleDateString('ro-RO', { day: '2-digit', month: 'long', year: 'numeric' });

  const agName = agency.denumire || 'ATELIER WEB';
  const agPhone = agency.telefon || '0700 000 000';
  const agEmail = agency.email || 'contact@atelierulweb.ro';
  const agRep = agency.reprezentant || 'Echipa Atelier Web';
  const waDigits = cleanWaPhone(agPhone);
  const waConfirmHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(`Bună ziua! Am văzut propunerea pentru ${firmName} și doresc să discutăm detaliile.`)}`
    : `mailto:${agEmail}?subject=${encodeURIComponent(`Confirmare propunere — ${firmName}`)}`;

  const auditScoreHtml = brand && brand.audit && typeof brand.audit.score === 'number'
    ? `
      <div class="audit-strip">
        <div>
          <span class="micro-label">DIAGNOSTIC SITE EXISTENT</span>
          <div class="audit-score-line">
            <strong>Scor conformitate &amp; tehnic: ${brand.audit.score}/100</strong>
            <span>${esc(brand.audit.verdict || '')}</span>
          </div>
        </div>
        <div class="audit-url">${esc(brand.url || lead.websiteUrl || '')}</div>
      </div>
    `
    : `
      <div class="audit-strip">
        <div>
          <span class="micro-label">DIAGNOSTIC PREZENȚĂ DIGITALĂ</span>
          <div class="audit-score-line">
            <strong>${esc(lead.statusSite || 'Fără site propriu identificat')}</strong>
            <span>Oportunitate imediată de poziționare în ${esc(city)}</span>
          </div>
        </div>
      </div>
    `;

  const photoStageHtml = heroPhoto
    ? `
      <div class="hero-visual">
        <div class="frame-outline"></div>
        <div class="hero-photo-box">
          <img src="${esc(heroPhoto)}" alt="${esc(firmName)}" />
        </div>
        <div class="photo-caption">IDENTITATE &amp; LOCAȚIE — ${esc(firmName.toUpperCase())}</div>
      </div>
    `
    : `
      <div class="hero-visual">
        <div class="frame-outline"></div>
        <div class="hero-monogram-card">
          <span class="micro-label">PROPUNERE DEDICATĂ</span>
          <div class="mono-big">${esc(firmName)}</div>
          <div class="mono-meta">${esc(lead.domeniu || 'Dezvoltare Digitală')} · ${esc(city)}</div>
          <div class="swatch-row">
            <span class="swatch-dot" style="background:${esc(accent)}"></span>
            <span>Paletă brand adaptată (${esc(accent)})</span>
          </div>
        </div>
      </div>
    `;

  const galleryHtml = secondaryPhotos.length
    ? `
      <section class="section">
        <div class="sec-head">
          <span class="sec-num">02</span>
          <h2>IDENTITATE VIZUALĂ &amp; IMAGINI INTEGRATE</h2>
        </div>
        <p class="sec-intro">Am pregătit direcția vizuală pornind direct de la imaginile și identitatea <strong>${esc(firmName)}</strong>, astfel încât site-ul și materialele să reflecte fidel calitatea reală a firmei.</p>
        <div class="photo-grid">
          ${secondaryPhotos.map(p => `<div class="photo-tile"><img src="${esc(p)}" alt="${esc(firmName)}" /></div>`).join('')}
        </div>
      </section>
    `
    : '';

  return `<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Propunere Personalizată — ${esc(firmName)} | ${esc(agName)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;500;600&family=Inter:wght@300;400;500;600&display=swap" rel="stylesheet" />
  <style>
    :root {
      --stone: #E8E5E0;
      --paper: #FFFFFF;
      --soft: #F6F5F2;
      --ink: #141414;
      --muted: #66615B;
      --hair: #DCD8D1;
      --brand: ${esc(accent)};
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: var(--stone);
      color: var(--ink);
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 14px;
      line-height: 1.6;
      padding: 32px 18px 56px;
      -webkit-font-smoothing: antialiased;
    }
    .sheet {
      max-width: 980px;
      margin: 0 auto;
      background: var(--paper);
      box-shadow: 0 24px 60px rgba(20, 20, 20, 0.08);
      padding: 48px 56px 56px;
    }
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid var(--hair);
      padding-bottom: 20px;
      margin-bottom: 44px;
      gap: 16px;
      flex-wrap: wrap;
    }
    .brand-mark {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .geo-logo {
      width: 34px;
      height: 34px;
      border: 1px solid var(--ink);
      display: grid;
      place-items: center;
      font-family: 'Barlow Condensed', sans-serif;
      font-size: 14px;
      letter-spacing: 0.12em;
      font-weight: 600;
    }
    .brand-title {
      font-family: 'Barlow Condensed', sans-serif;
      font-size: 16px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
    }
    .top-meta {
      display: flex;
      align-items: center;
      gap: 20px;
      font-size: 11px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--muted);
    }
    .btn-outline {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 10px 20px;
      border: 1px solid var(--ink);
      background: transparent;
      color: var(--ink);
      font-family: 'Barlow Condensed', sans-serif;
      font-size: 13px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      text-decoration: none;
      cursor: pointer;
      transition: background 0.18s, color 0.18s;
    }
    .btn-outline:hover { background: var(--ink); color: #fff; }
    .btn-solid {
      background: var(--ink);
      color: #fff;
      border: 1px solid var(--ink);
    }
    .btn-solid:hover { background: var(--brand); border-color: var(--brand); }
    .micro-label {
      display: block;
      font-size: 10.5px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: var(--muted);
      margin-bottom: 8px;
    }
    .hero {
      display: grid;
      grid-template-columns: 1.05fr 0.95fr;
      gap: 44px;
      align-items: center;
      margin-bottom: 44px;
    }
    h1 {
      font-family: 'Barlow Condensed', sans-serif;
      font-size: clamp(34px, 5vw, 48px);
      font-weight: 500;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      line-height: 1.06;
      margin-bottom: 16px;
    }
    .hero-accent-bar {
      width: 42px;
      height: 2px;
      background: var(--brand);
      margin-bottom: 18px;
    }
    .hero-desc {
      color: var(--muted);
      font-size: 14.5px;
      margin-bottom: 24px;
      max-width: 44ch;
    }
    .hero-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;
    }
    .hero-visual {
      position: relative;
      padding: 22px 0 10px 22px;
    }
    .frame-outline {
      position: absolute;
      top: 0;
      left: 0;
      right: 22px;
      bottom: 24px;
      border: 1px solid var(--ink);
      pointer-events: none;
    }
    .hero-photo-box {
      position: relative;
      z-index: 1;
      aspect-ratio: 4 / 3;
      overflow: hidden;
      background: var(--soft);
    }
    .hero-photo-box img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .photo-caption {
      position: relative;
      z-index: 1;
      margin-top: 10px;
      font-size: 10.5px;
      letter-spacing: 0.16em;
      color: var(--muted);
      text-align: right;
    }
    .hero-monogram-card {
      position: relative;
      z-index: 1;
      background: var(--soft);
      padding: 36px 28px;
      min-height: 240px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      border-left: 3px solid var(--brand);
    }
    .mono-big {
      font-family: 'Barlow Condensed', sans-serif;
      font-size: 30px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin-bottom: 6px;
    }
    .mono-meta { color: var(--muted); font-size: 13px; margin-bottom: 18px; }
    .swatch-row { display: flex; align-items: center; gap: 10px; font-size: 12px; color: var(--muted); }
    .swatch-dot { width: 14px; height: 14px; display: inline-block; border: 1px solid rgba(0,0,0,0.2); }

    .audit-strip {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
      background: var(--soft);
      border: 1px solid var(--hair);
      border-left: 3px solid var(--brand);
      padding: 18px 22px;
      margin-bottom: 42px;
    }
    .audit-score-line { display: flex; gap: 12px; align-items: baseline; flex-wrap: wrap; }
    .audit-score-line strong { font-size: 15px; }
    .audit-score-line span { font-size: 13px; color: var(--muted); }
    .audit-url { font-size: 12px; color: var(--muted); font-family: monospace; }

    .section { margin-bottom: 42px; }
    .sec-head {
      display: flex;
      align-items: baseline;
      gap: 14px;
      border-bottom: 1px solid var(--hair);
      padding-bottom: 10px;
      margin-bottom: 18px;
    }
    .sec-num {
      font-family: 'Barlow Condensed', sans-serif;
      font-size: 14px;
      letter-spacing: 0.14em;
      color: var(--brand);
      font-weight: 600;
    }
    h2 {
      font-family: 'Barlow Condensed', sans-serif;
      font-size: 20px;
      font-weight: 500;
      letter-spacing: 0.14em;
      text-transform: uppercase;
    }
    .sec-intro { color: var(--muted); margin-bottom: 18px; }
    .pain-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 16px;
    }
    .pain-card {
      border: 1px solid var(--hair);
      padding: 18px 20px;
      background: var(--paper);
    }
    .pain-card strong {
      display: block;
      font-family: 'Barlow Condensed', sans-serif;
      letter-spacing: 0.12em;
      font-size: 13px;
      margin-bottom: 6px;
      color: var(--brand);
    }
    .roi-banner {
      margin-top: 16px;
      padding: 16px 20px;
      border: 1px solid var(--ink);
      background: var(--soft);
      font-size: 14px;
    }
    .photo-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 14px;
    }
    .photo-tile { aspect-ratio: 4/3; overflow: hidden; border: 1px solid var(--hair); background: var(--soft); }
    .photo-tile img { width: 100%; height: 100%; object-fit: cover; display: block; }

    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 6px;
    }
    th {
      text-align: left;
      font-family: 'Barlow Condensed', sans-serif;
      font-size: 12px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--muted);
      border-bottom: 1px solid var(--ink);
      padding: 10px 8px;
    }
    th:last-child, td:last-child { text-align: right; }
    td {
      padding: 14px 8px;
      border-bottom: 1px solid var(--hair);
      vertical-align: top;
    }
    .srv-title { font-weight: 500; color: var(--ink); margin-bottom: 2px; }
    .srv-desc { font-size: 12.5px; color: var(--muted); }
    .price-cell { font-weight: 600; white-space: nowrap; }
    .totals-box {
      margin-top: 20px;
      margin-left: auto;
      width: min(360px, 100%);
      border: 1px solid var(--ink);
      padding: 18px 22px;
      background: var(--soft);
    }
    .tot-row {
      display: flex;
      justify-content: space-between;
      padding: 5px 0;
      font-size: 14px;
    }
    .tot-row.big {
      border-top: 1px solid var(--hair);
      margin-top: 8px;
      padding-top: 10px;
      font-size: 17px;
      font-weight: 600;
    }
    .steps-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
    }
    .step-box { border: 1px solid var(--hair); padding: 18px; }
    .step-box .num { font-family: 'Barlow Condensed', sans-serif; font-size: 22px; color: var(--brand); margin-bottom: 4px; }
    .step-box h4 { font-size: 14px; margin-bottom: 4px; }
    .step-box p { font-size: 12.5px; color: var(--muted); }
    .footer {
      border-top: 1px solid var(--ink);
      padding-top: 22px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
      font-size: 12.5px;
      color: var(--muted);
    }
    @media (max-width: 760px) {
      .sheet { padding: 28px 20px; }
      .hero, .steps-grid, .photo-grid { grid-template-columns: 1fr; }
    }
    @media print {
      body { background: #fff; padding: 0; }
      .sheet { box-shadow: none; padding: 20px 24px; max-width: 100%; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <article class="sheet">
    <header class="topbar">
      <div class="brand-mark">
        <div class="geo-logo">AW</div>
        <div>
          <div class="brand-title">${esc(agName)}</div>
          <div style="font-size:11px;color:var(--muted)">Propunere personalizată · ${esc(today)}</div>
        </div>
      </div>
      <div class="top-meta">
        <span>Valabilă până la ${esc(validUntil)}</span>
        <button type="button" class="btn-outline no-print" onclick="window.print()">Descarcă PDF</button>
      </div>
    </header>

    <section class="hero">
      <div>
        <span class="micro-label">PROPUNERE DIGITALĂ DEDICATĂ PENTRU</span>
        <h1>${esc(firmName)}</h1>
        <div class="hero-accent-bar"></div>
        <p class="hero-desc">${esc(diag.packageHeadline)}. Pregătită specific pentru activitatea <strong>${esc(lead.domeniu || 'dumneavoastră')}</strong> din <strong>${esc(city)}</strong>${lead.cui ? ` (CUI ${esc(lead.cui)})` : ''}.</p>
        <div class="hero-actions no-print">
          ${demoUrl ? `<a class="btn-outline btn-solid" href="${esc(demoUrl)}" target="_blank" rel="noopener">Vezi Demo Site Pregătit →</a>` : ''}
          <a class="btn-outline" href="${esc(waConfirmHref)}" target="_blank" rel="noopener">Confirmă / Solicită Apel</a>
        </div>
      </div>
      ${photoStageHtml}
    </section>

    ${auditScoreHtml}

    <section class="section">
      <div class="sec-head">
        <span class="sec-num">01</span>
        <h2>CE AM OBSERVAT &amp; CE REZOLVĂM CONCRET</h2>
      </div>
      <div class="pain-grid">
        ${diag.painPoints.map((p, idx) => `
          <div class="pain-card">
            <strong>OBSERVAȚIA 0${idx + 1}</strong>
            <p>${esc(p)}</p>
          </div>
        `).join('')}
      </div>
      <div class="roi-banner">
        <strong>Impact estimat pentru ${esc(firmName)}:</strong> ${esc(diag.roiHeadline)}.
      </div>
    </section>

    ${galleryHtml}

    <section class="section">
      <div class="sec-head">
        <span class="sec-num">${secondaryPhotos.length ? '03' : '02'}</span>
        <h2>SOLUȚIA RECOMANDATĂ &amp; INVESTIȚIE</h2>
      </div>
      <p class="sec-intro"><strong>${esc(diag.recommendedPackage)}</strong> — tarif clar, fără costuri ascunse (prețuri fără TVA).${customNote ? ` ${esc(customNote)}` : ''}</p>
      <table>
        <thead>
          <tr>
            <th>Serviciu &amp; Livrabile</th>
            <th>Categorie</th>
            <th>Investiție</th>
          </tr>
        </thead>
        <tbody>
          ${services.map(s => `
            <tr>
              <td>
                <div class="srv-title">${esc(s.name)}</div>
                <div class="srv-desc">${esc(s.desc)}</div>
              </td>
              <td style="color:var(--muted);font-size:12px">${esc(s.category)}</td>
              <td class="price-cell">${s.oneTime ? formatLei(s.oneTime) : `${formatLei(s.mrr)} / lună`}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      <div class="totals-box">
        <div class="tot-row"><span>Implementare la cheie (plată unică)</span><strong>${formatLei(totalOneTime)}</strong></div>
        ${totalMrr > 0 ? `<div class="tot-row"><span>Abonament mentenanță &amp; suport (opțional)</span><strong>${formatLei(totalMrr)} / lună</strong></div>` : ''}
        <div class="tot-row big"><span>Total Start Proiect</span><span>${formatLei(totalOneTime)}</span></div>
      </div>
    </section>

    <section class="section">
      <div class="sec-head">
        <span class="sec-num">${secondaryPhotos.length ? '04' : '03'}</span>
        <h2>IMPLEMENTARE ÎN 3 PAȘI SIMPLI (5–7 ZILE)</h2>
      </div>
      <div class="steps-grid">
        <div class="step-box"><div class="num">01</div><h4>Confirmare &amp; Materiale (Ziua 1)</h4><p>Aprobăm demo-ul, pozele locației și lista finală de servicii/prețuri.</p></div>
        <div class="step-box"><div class="num">02</div><h4>Lansare &amp; Conformitate (Zilele 2–5)</h4><p>Publicăm site-ul pe domeniul firmei, activăm SSL, GDPR/ANPC, SEO și automatizările.</p></div>
        <div class="step-box"><div class="num">03</div><h4>Predare &amp; Suport (Ziua 6+)</h4><p>Testăm totul împreună pe telefon și activăm monitorizarea 24/7 + backup automat.</p></div>
      </div>
    </section>

    ${growthWeapons.buildInteractiveOfferAddons({
      offerSlug,
      lead,
      allServices: SERVICE_CATALOG,
      selectedIds: services.map(s => s.id),
      totalOneTime,
      totalMrr
    })}

    <footer class="footer">
      <div>
        <strong>${esc(agName)}</strong> · ${esc(agRep)}<br/>
        Tel: ${esc(agPhone)} · Email: ${esc(agEmail)}
      </div>
      <div>Propunere generată personalizat pentru ${esc(firmName)}</div>
    </footer>
  </article>
</body>
</html>`;
}

/**
 * Generează kit-ul complet de outreach (WhatsApp, Email, Script apel 60s, Obiecții, Follow-up Z2/Z5/Z10).
 */
function generateOutreachKit({ lead = {}, diagnosis = null, demoUrl = '', offerUrl = '', agency = {} }) {
  const diag = diagnosis || diagnoseLead(lead);
  const firm = lead.numeFirma || 'firma dumneavoastră';
  const city = lead.localitate || lead.judet || 'zonă';
  const rep = agency.reprezentant || 'Echipa Atelier Web';
  const waDigits = cleanWaPhone(lead.telefon);

  const demoLine = demoUrl ? `\n• Demo site pregătit pentru ${firm}: ${demoUrl}` : '';
  const offerLine = offerUrl ? `\n• Propunerea detaliată (cu diagnostic & prețuri): ${offerUrl}` : '';

  const whatsappText =
    `Bună ziua! Sunt ${rep} de la Atelier Web.\n\n` +
    `Am analizat prezența online pentru ${firm} (${city}) și, în loc să vă trimit o ofertă generică, am pregătit deja o propunere personalizată${demoUrl ? ' și o schiță de site live' : ''} cu datele firmei dvs.:` +
    `${demoLine}${offerLine}\n\n` +
    `Estimat: ${diag.roiHeadline}.\n` +
    `Dacă vi se pare util, putem vorbi 5 minute azi sau mâine să vedem ce ar merita ajustat?`;

  const whatsappLink = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(whatsappText)}`
    : '';

  const emailSubject = `Am pregătit o propunere${demoUrl ? ' + demo site' : ''} pentru ${firm} (${city})`;
  const emailBody =
    `Bună ziua,\n\n` +
    `Sunt ${rep} de la Atelier Web (lucrăm cu IMM-uri locale din ${lead.judet || 'Vrancea / Moldova'}). ` +
    `Am observat câteva oportunități concrete pentru ${firm}: ${diag.painPoints[0] || 'creșterea cererilor locale și eliminarea muncii repetitive'}.\n\n` +
    `Ca să economisim timpul dumneavoastră, am pregătit direct materialele dedicate pentru ${firm}:` +
    `${demoLine}${offerLine}\n\n` +
    `Pachet recomandat: ${diag.recommendedPackage} (${formatLei(diag.estimatedOneTime)}).\n` +
    `Aveți 5 minute mâine la telefon să parcurgem propunerea?\n\n` +
    `Toate cele bune,\n${rep}\n${agency.denumire || 'Atelier Web'}${agency.telefon ? ' · ' + agency.telefon : ''}`;

  const callScript =
    `[0–15s DESCHIDERE]\n` +
    `„Bună ziua, ${rep} sunt, de la Atelier Web. Nu sun să vă vând nimic la rece — am pregătit o schiță de site și un diagnostic scurt chiar pentru ${firm} și voiam să vă întreb pe ce număr de WhatsApp vi le pot trimite ca să le aruncați o privire 2 minute.”\n\n` +
    `[15–40s VALOARE SPECIFICĂ]\n` +
    `„Am observat că ${diag.painPoints[0] || 'clienții vă găsesc mai greu pe Google'}. Pe demo-ul făcut pentru dvs. am pus deja serviciile, butonul de contact rapid și protecția legală GDPR/ANPC.”\n\n` +
    `[40–60s ÎNCHIDERE SPRE PASUL URMĂTOR]\n` +
    `„Vi-l trimit acum pe WhatsApp, fără nicio obligație. Dacă vă place direcția, stabilim 10 minute mâine să îl personalizăm cu pozele finale. E bun numărul acesta?”`;

  const objections = [
    {
      q: '„Avem deja pagină de Facebook / Instagram.”',
      a: '„Super — site-ul nu înlocuiește Facebook-ul, ci îl completează: când cineva caută pe Google în ' + city + ', Facebook-ul nu apare sus, iar pe site aveți prețuri, programări și protecție ANPC/GDPR fără să depindeți de algoritm.”'
    },
    {
      q: '„E prea scump acum.”',
      a: '„Înțeleg perfect. Putem porni cu varianta Start sau Landing Page (de la 1.100 LEI) care își scoate banii din primii 3–4 clienți noi, și adăugăm automatizările abia după ce vedeți rezultatele.”'
    },
    {
      q: '„Nu am timp să mă ocup de poze și texte.”',
      a: '„Tocmai de aceea am pregătit deja demo-ul! Ne ocupăm noi de texte, conformitate legală și poze — de la dvs. avem nevoie doar de 10 minute să ne spuneți dacă e ok.”'
    }
  ];

  const followUps = [
    {
      day: 'Ziua 2',
      channel: 'WhatsApp',
      text: `Bună ziua! Ați apucat să aruncați o privire de 1 minut pe schița pregătită pentru ${firm}? ${demoUrl || offerUrl || ''} Dacă vreți să schimbăm culorile sau să punem alte poze ale locației, pot face asta azi.`
    },
    {
      day: 'Ziua 5',
      channel: 'Apel + WhatsApp',
      text: `Bună ziua! Revin scurt pe propunerea pentru ${firm} — dacă programul e încărcat luna asta, pot păstra demo-ul activ și reluăm săptămâna viitoare. Cum vă este mai comod?`
    },
    {
      day: 'Ziua 10',
      channel: 'WhatsApp (închidere politicoasă)',
      text: `Bună ziua! Urmează să eliberez link-ul demo creat pentru ${firm}. Dacă nu e prioritar acum, nicio problemă — rămân la dispoziție oricând aveți nevoie.`
    }
  ];

  return { whatsappText, whatsappLink, emailSubject, emailBody, callScript, objections, followUps };
}

module.exports = {
  SERVICE_CATALOG,
  PACKAGES,
  NICHE_AUTOMATIONS,
  matchNicheAutomation,
  buildNicheAutomationMatches,
  diagnoseLead,
  extractBrandFromUrl,
  generateOfferHtml,
  generateOutreachKit
};
