'use strict';
// Obligațiile legale ale unei firme mici, calculate din profilul ei.
// Listă orientativă, de verificat cu un jurist/contabil pentru fiecare client.
// Fiecare regulă: când se aplică, de ce, temeiul și ce faci concret.

const RULES = [
  { id: 'gdpr-info', title: 'Politică de confidențialitate și informarea persoanelor', when: p => true,
    why: 'Orice firmă care colectează date de la clienți sau angajați.', law: 'GDPR Art. 13–14', action: 'Politică publicată pe site și la punctul de colectare.' },
  { id: 'gdpr-ropa', title: 'Registrul activităților de prelucrare', when: p => true,
    why: 'Excepția pentru sub 250 de angajați nu se aplică dacă prelucrarea e regulată (clienți, salarii, camere video), deci practic orice firmă activă îl ține.', law: 'GDPR Art. 30', action: 'Registru completat și revizuit anual.' },
  { id: 'gdpr-dpa', title: 'Contracte cu furnizorii care prelucrează date (DPA)', when: p => true,
    why: 'Agenția, contabilul, hostingul, CRM-ul prelucrează date în numele firmei.', law: 'GDPR Art. 28', action: 'Anexă DPA semnată cu fiecare furnizor.' },
  { id: 'gdpr-breach', title: 'Procedură pentru incidente de securitate', when: p => true,
    why: 'Scurgerile de date se notifică la ANSPDCP în 72 de ore, dacă există risc.', law: 'GDPR Art. 33–34', action: 'Registru de incidente + persoană de contact.' },
  { id: 'gdpr-dpo', title: 'Responsabil cu protecția datelor (DPO) – de evaluat', when: p => p.specialData && p.largeScale,
    why: 'Prelucrare pe scară largă de date de sănătate sau alte categorii speciale.', law: 'GDPR Art. 37', action: 'Evaluare scrisă; DPO intern sau extern dacă e cazul.' },
  { id: 'gdpr-special', title: 'Date sensibile (ex. sănătate): temei și măsuri suplimentare', when: p => p.specialData,
    why: 'Clinici, cabinete, saloane care țin fișe medicale.', law: 'GDPR Art. 9; Legea 190/2018', action: 'Acces restricționat, criptare, consimțământ sau temei medical documentat.' },
  { id: 'cctv', title: 'Supraveghere video: informare și durată de stocare', when: p => p.cctv,
    why: 'Camerele care filmează clienți sau angajați.', law: 'GDPR; Legea 190/2018 Art. 5', action: 'Afiș de informare, stocare limitată, acces doar persoane desemnate.' },
  { id: 'cookies', title: 'Consimțământ pentru cookie-uri și pixeli de reclamă', when: p => p.website && p.tracking,
    why: 'Site-ul folosește Google Analytics/Ads, Meta Pixel sau altele.', law: 'Legea 506/2004 Art. 4', action: 'Banner care blochează scripturile până la accept + Consent Mode v2.' },
  { id: 'marketing', title: 'Acord separat pentru email/SMS de marketing', when: p => p.marketing,
    why: 'Mesajele promoționale cer acord expres, separat de cele tranzacționale.', law: 'Legea 506/2004 Art. 12; GDPR Art. 7', action: 'Căsuță nebifată, dată și sursă salvate, dezabonare în fiecare mesaj.' },
  { id: 'site-id', title: 'Datele firmei pe site (denumire, CUI, Reg. Com., contact)', when: p => p.website,
    why: 'Orice prestator de servicii online.', law: 'Legea 365/2002 Art. 5', action: 'Subsol cu datele complete.' },
  { id: 'consumer-online', title: 'Informații precontractuale, retur 14 zile, termeni', when: p => p.ecommerce && p.b2c,
    why: 'Vânzare la distanță către consumatori.', law: 'OUG 34/2014', action: 'Termeni, formular de retragere, informații despre livrare și plată.' },
  { id: 'anpc-sal', title: 'Link ANPC SAL pe site', when: p => p.b2c && p.website,
    why: 'Comercianți către consumatori.', law: 'Ordin ANPC 449/2022', action: 'Pictograma și linkul SAL în subsol. Linkul SOL nu mai e obligatoriu din 20.07.2025.' },
  { id: 'omnibus', title: 'Reduceri: prețul cel mai mic din ultimele 30 de zile', when: p => p.ecommerce && p.b2c,
    why: 'Orice anunț de reducere de preț.', law: 'OUG 58/2022', action: 'Afișare automată a prețului minim din 30 de zile lângă reducere.' },
  { id: 'accessibility', title: 'Accesibilitate pentru magazinul online (de evaluat)', when: p => p.ecommerce && p.b2c && !p.micro,
    why: 'Serviciile de comerț electronic către consumatori, din 28 iunie 2025; microîntreprinderile prestatoare de servicii au excepții.', law: 'Legea 232/2022', action: 'Audit de accesibilitate și declarație de accesibilitate.' },
  { id: 'ai-act', title: 'Chatbot AI: anunț că utilizatorul vorbește cu un AI', when: p => p.aiChatbot,
    why: 'Orice sistem AI care discută cu oameni; în vigoare din 2 august 2026.', law: 'Regulamentul (UE) 2024/1689 Art. 50', action: 'Mesaj clar la începutul conversației + etichetarea conținutului generat, unde e cazul.' },
  { id: 'efactura', title: 'Facturi transmise în RO e-Factura în 5 zile', when: p => true,
    why: 'Facturile între firme și către consumatori se raportează în SPV.', law: 'OUG 120/2021', action: 'Program de facturare conectat la SPV + verificare săptămânală a erorilor.' },
  { id: 'esign', title: 'Semnătură electronică în contracte', when: p => p.esign,
    why: 'Contracte semnate pe telefon/tabletă.', law: 'Legea 214/2024; Regulamentul eIDAS', action: 'Clauză prin care părțile acceptă semnătura folosită; semnătură calificată unde legea o cere.' },
  { id: 'whistleblowing', title: 'Canal intern pentru avertizori de integritate', when: p => p.employees >= 50,
    why: 'Angajatori privați cu cel puțin 50 de angajați.', law: 'Legea 361/2022', action: 'Canal de raportare confidențial + persoană desemnată + procedură.' },
  { id: 'nis2', title: 'Securitate cibernetică NIS2: evaluare dacă firma intră sub lege', when: p => p.nis2Sector && (p.employees >= 50 || p.nis2SpecialCase),
    why: 'Sectoarele din anexele OUG 155/2024, de regulă firme medii și mari; firmele mici doar în cazuri speciale.', law: 'OUG 155/2024 (aprobată prin Legea 124/2025)', action: 'Analiză de încadrare; dacă intră, înregistrare la DNSC și măsuri de securitate.' },
  { id: 'security-basic', title: 'Măsuri minime de securitate IT', when: p => true,
    why: 'Datele trebuie protejate proporțional cu riscul.', law: 'GDPR Art. 32', action: '2FA pe email și conturi bancare, backup offline, actualizări, parole unice, instruire anuală.' }
];

function profileFromFirm(f) {
  const p = f.profile || {};
  return {
    employees: Number(p.employees || 0), micro: Number(p.employees || 0) < 10 && Number(p.turnoverEur || 0) <= 2000000,
    b2c: !!p.b2c, ecommerce: !!p.ecommerce, website: !!(f.website || p.website), tracking: !!p.tracking,
    marketing: !!p.marketing, cctv: !!p.cctv, specialData: !!p.specialData, largeScale: !!p.largeScale,
    aiChatbot: !!p.aiChatbot, esign: !!p.esign, nis2Sector: !!p.nis2Sector, nis2SpecialCase: !!p.nis2SpecialCase
  };
}

function obligationsFor(firm, checklist = {}) {
  const p = profileFromFirm(firm);
  const list = RULES.filter(r => r.when(p)).map(r => ({ id: r.id, title: r.title, why: r.why, law: r.law, action: r.action, done: !!(checklist[r.id] && checklist[r.id].done), doneAt: checklist[r.id] ? checklist[r.id].at : null, note: checklist[r.id] ? checklist[r.id].note || '' : '' }));
  const done = list.filter(o => o.done).length;
  return { profile: p, list, score: list.length ? Math.round(100 * done / list.length) : 0, done, total: list.length };
}

module.exports = { obligationsFor, RULES, profileFromFirm };
