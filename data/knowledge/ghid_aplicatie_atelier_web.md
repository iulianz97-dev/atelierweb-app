---
status: active
role: all
title: Ghid Complet Pas cu Pas — Atelier Web Studio (Module & Fluxuri)
---
# Ghid Complet Atelier Web Studio (Pas cu Pas)

- **Cum adaug un client nou în aplicație (pas cu pas):**
  Ai 2 variante simple:
  1. **Direct în Gestionare (client nou fără lead anterior):** Intră în **02 / GESTIONARE → Clienți Activi**, apasă butonul **+ Client Nou** (sus dreapta), completează **Nume firmă** (obligatoriu), CUI, domeniu, telefon, website, pachet, valoare One-Time și MRR lunar, apoi apasă **Adaugă Client**. Portalul Clientului (`/portal/<token>`) și task-urile se creează automat.
  2. **Din Pipeline CRM (când un lead a acceptat oferta):** Intră în **01 / VÂNZARE → Pipeline & CRM Lead-uri**, găsește firma și apasă **✓ Vândut → Client** (sau din Power Dialer). Datele, serviciile și portalul se copiază automat în Clienți Activi.
- **Cum adaug un lead / firmă nouă în CRM (pas cu pas):**
  Ai 3 variante:
  1. **Manual:** În **01 / VÂNZARE → Pipeline & CRM Lead-uri**, apasă **+ Adaugă Lead**, completează numele firmei, județul, domeniul și telefonul, apoi apasă **Salvează lead-ul** (scorul și pachetul recomandat se calculează automat).
  2. **Din Prospector Național (42 județe):** Alege județul și domeniul, apasă **Caută Firme Noi în România**, verifică firmele și apasă **✓ Trimite în CRM** (sau **Aruncă** pentru a nu mai apărea niciodată).
  3. **Automat din Landing Page (`/`):** Când un client își lasă datele pe pagina publică, intră automat în CRM cu notificare.
- **Cum caut firme noi la nivel național (Prospector Național):**
  Deschide **01 / VÂNZARE → Prospector Național (42 județe)**. Alege județul, orașul (opțional), domeniul și apasă „Caută Firme Noi în România”. Poți verifica câte 10–15 firme pe rând, le trimiți în CRM cu etichetă sau le arunci cu butonul „Aruncă” (firmele aruncate sunt memorate permanent ca să nu mai apară la căutările viitoare).
- **Cum caut informații oficiale despre o firmă după nume, CUI, site sau telefon:**
  Folosește **Search Bar-ul Universal** din partea de sus a modulului **Prospector Național** sau tab-ul **Verificare ANAF**. Introdu numele firmei, CUI-ul, site-ul sau telefonul și apasă caută pentru a aduce datele oficiale ANAF v9 (plătitor TVA, e-Factura, inactivitate, sediu, CAEN) și link-urile web.
- **Cum generez o ofertă personalizată și un demo site pentru un prospect:**
  În **01 / VÂNZARE → Pipeline & CRM Lead-uri** apasă „Generează Ofertă” pe rândul firmei (sau folosește **Fabrica de Ofertare**). Sistemul creează automat o pagină de ofertă personalizată cu datele firmei, culorile brandului și demo live, apoi urmărește în **Radar Vizualizări Live** când o deschide clientul.
- **Cum creez și editez un site web în Constructorul de Site-uri (pas cu pas):**
  1. Intră în **02 / GESTIONARE → Constructor Site-uri**.
  2. Completează datele firmei (nume, CUI, telefon, adresă) și încarcă logo/poze.
  3. Alege una dintre cele 7 teme minimaliste și activează aplicațiile de bază (WhatsApp, Programări, GDPR/ANPC).
  4. Activează **✏️ Editare Directă: ON** în previzualizare pentru a edita orice text direct pe pagină și folosește panoul **Poziție Secțiuni** pentru a muta secțiunile sus/jos.
  5. Apasă **Salvează & Publică** — primești link-ul live `/sites/<slug>/`.
- **Cum creez o reclamă video minimalistă (Studio Video):**
  Deschide **02 / GESTIONARE → Studio Reclame Video**. Introdu numele firmei și mesajul (sau alege un client din CRM), alege dintre cele 3 variante minimaliste generate automat, rulează verificarea Anti-Reclame ANPC (cu Auto-Fix 1-click dacă e cazul), adaugă clipuri B-roll Pixabay / poze locale și randează direct în browser (`.webm` 0€) sau pe server.
- **Cum verific dacă o reclamă sau un site încalcă legea (Audit Conformitate ANPC & Reclame Mincinoase):**
  Intră în **Audit Conformitate RO & Cyber 10/10**. Poți scana orice URL (ANPC SAL/SOL, GDPR, Cookie, HTTPS, OWASP, SEO) sau poți verifica textul unei reclame contra Legii 363/2007 și Directivei Omnibus (reduceri false, garanții înșelătoare), inclusiv cu Auto-Fix ANPC direct în Studio Video.
- **Cum generez contracte, GDPR, Notă Transparență AI și acte de automatizare:**
  Intră în **02 / GESTIONARE → Documente & Acte Tip**. Alege clientul sau lead-ul din selector (se completează automat CUI, nume, sediu) și selectează fie un act individual, fie unul dintre cele 6 **Pachete Complete de Documente** (Contract Automatizare, DPA GDPR Art. 28, Notă Transparență AI, Termeni WhatsApp, Anexă Medicală Art. 9, PV Predare) pentru export PDF 1-click.
- **Cum confirm plata avansului, deblochez Portalul Client și configurez Botul WhatsApp n8n:**
  Intră în **02 / GESTIONARE → Clienți Activi**. Pe cardul clientului: (1) Adminul apasă **Confirmă Plată Avans** → portalul `/portal/<token>` se deblochează automat și se creează task-urile de livrare pe 4 zile; (2) Apasă **Kit Bot WhatsApp / n8n** pentru JSON-ul gata de importat în n8n și șabloanele Meta; (3) Lunar apasă **Încasează MRR (+30 zile)** pentru actualizarea automată a scadenței.
- **Ce găsesc în butonul Unused (LAB — Motoare Fiscale & Recuperări Legale B2B):**
  Secțiunea **Unused** din meniul lateral conține 9 instrumente separate: (1) **Diagnostic Bani Pierduți (All-in-One pe 7 legi RO)**, (2) **Scanner Batch 100 Furnizori Inactivi ANAF v9 (Art. 11)**, (3) **Recuperare Facturi B2B Restante (Legea 72/2013 — 40€ + 14,5% și Somație Ordonanță de Plată)**, (4) **Concedii Medicale FNUASS 90z · Fond Handicap Art. 78 (≥50 angajați, 50% UPA) · Acciză Motorină**, (5) **Impozit Clădiri 5%→1% (Art. 460) + Radar Live Hale/Depozite**, (6) **Dobândă ANAF 0,02%/zi & Somații Legea 9/2023**, (7) **Impozite RO & Depozite 10%**, (8) **Timp Eliberat & Venituri Recuperate**, (9) **Widget Lead Magnet ANPC**.
