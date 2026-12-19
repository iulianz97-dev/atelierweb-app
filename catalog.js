'use strict';
// Catalogul aplicațiilor pe care agenția le instalează la clienți, cu partea juridică pentru fiecare.
// Licențe verificate la 04.11.2026 pe paginile oficiale ale proiectelor (vezi README). Se pot schimba: reverifică la fiecare instalare nouă.
// REGULA DE AUR: instalezi aplicația pe serverul/contul CLIENTULUI (el e utilizatorul licenței, uz intern).
// Găzduirea mai multor clienți pe același server al agenției „ca serviciu” încalcă unele licențe (n8n, NocoDB, Invoice Ninja, Dify).

const L = {
  MIT: (note = '') => ({ name: 'MIT', status: 'ok', note: note || 'Permisivă: poți instala, modifica și factura serviciile. Păstrezi nota de licență.' }),
  APACHE: (note = '') => ({ name: 'Apache 2.0', status: 'ok', note: note || 'Permisivă. Păstrezi notele de licență și de modificare.' }),
  GPL: (note = '') => ({ name: 'GPLv3', status: 'ok', note: note || 'Folosire și instalare libere. Dacă distribui o versiune modificată, publici codul modificărilor.' }),
  LGPL: (note = '') => ({ name: 'LGPLv3', status: 'ok', note: note || 'Folosire liberă; modificările bibliotecii se publică dacă o distribui.' }),
  AGPL: (note = '') => ({ name: 'AGPLv3', status: 'atentie', note: note || 'Folosirea nemodificată e liberă. Dacă modifici codul și utilizatorii îl accesează prin rețea, trebuie să le oferi codul modificat. Nu modifica aplicația fără să știi asta.' }),
  SUL: (note) => ({ name: 'Sustainable Use License (fair-code)', status: 'atentie', note }),
  ELV2: (note) => ({ name: 'Elastic License 2.0', status: 'atentie', note }),
  NA: (note) => ({ name: 'Serviciu al unei platforme', status: 'ok', note })
};

const COMMON_GOLIVE = ['DPA semnat și împuternicire de acces semnată', 'Cont nominal pentru agenție, cu 2FA; parola clientului nu se folosește', 'Backup automat activ și o restaurare de probă făcută', 'HTTPS activ, actualizări aplicate', 'Clientul a primit datele de acces de administrator ale lui'];

const APPS = [
  { key: 'site', name: 'Site de prezentare (WordPress sau static)', pillar: 'Marketing', replaces: 'site vechi, pagini neactualizate',
    license: L.GPL('WordPress e GPLv2+. Temele și pluginurile plătite au licențe proprii: cumpără-le pe numele clientului.'),
    data: 'Date din formulare de contact (nume, telefon, email, mesaj), date de navigare (IP, cookie-uri).',
    access: ['Panoul site-ului (cont Administrator nominal)', 'Găzduire / cPanel (pentru backup și SSL)', 'Domeniu și DNS (acces de membru, nu de proprietar)'],
    clauses: [
      ['Conținut furnizat de Beneficiar', 'Beneficiarul garantează că are drepturile asupra textelor, fotografiilor, mărcilor și logo-urilor pe care le furnizează și răspunde pentru exactitatea prețurilor și informațiilor afișate.'],
      ['Proprietatea site-ului', 'După plata integrală, Beneficiarul devine titularul conținutului și al configurării site-ului. Domeniul și găzduirea rămân sau se înregistrează pe numele Beneficiarului.'],
      ['Informațiile obligatorii', 'Prestatorul afișează datele de identificare furnizate de Beneficiar (denumire, CUI, Nr. Reg. Com., sediu, contact) și paginile legale pe baza modelelor agreate; conținutul juridic final rămâne responsabilitatea Beneficiarului.']],
    client: ['Furnizează datele firmei corecte și conținutul în termenul agreat', 'Aprobă textele legale (politică de confidențialitate, termeni) sau le verifică cu juristul propriu', 'Nu instalează pluginuri fără să anunțe agenția'],
    ours: ['Actualizări lunare ale nucleului, temei și pluginurilor', 'Backup zilnic, păstrat cel puțin 14 zile', 'Scanare lunară de conformitate și raport'],
    retention: 'Mesajele din formulare: cel mult 12 luni, apoi se șterg automat, dacă nu au devenit contracte.',
    golive: ['Subsol cu datele firmei și link ANPC SAL (fără link SOL)', 'Politică de confidențialitate și de cookie-uri publicate', 'Formularele au informare GDPR și nu au căsuțe pre-bifate', 'Scorul din scanner peste 80'],
    laws: ['Legea 365/2002 Art. 5', 'GDPR Art. 13', 'Legea 506/2004 Art. 4', 'Ordin ANPC 449/2022'] },

  { key: 'magazin', name: 'Magazin online (WooCommerce sau Shopify)', pillar: 'Marketing', replaces: 'comenzi pe telefon, cataloage PDF',
    license: L.GPL('WooCommerce e GPLv3. Shopify e serviciu plătit, pe contul clientului. Aplicațiile din Shopify au condiții proprii.'),
    data: 'Date de comandă și livrare, istoric de cumpărături, date de plată procesate de procesatorul de plăți (nu de agenție).',
    access: ['Panoul magazinului (cont staff sau colaborator, nu proprietar)', 'Procesatorul de plăți: doar vizualizare, dacă e nevoie', 'Curierat și program de facturare: doar configurare'],
    clauses: [
      ['Prețuri și reduceri', 'Beneficiarul stabilește prețurile. Orice reducere afișată respectă regula prețului celui mai mic din ultimele 30 de zile; Prestatorul configurează afișarea automată, iar Beneficiarul verifică corectitudinea istoricului.'],
      ['Plăți', 'Datele cardurilor sunt procesate exclusiv de procesatorul de plăți al Beneficiarului. Prestatorul nu stochează și nu are acces la date complete de card.'],
      ['Facturare', 'Factura fiscală se emite din programul de facturare al Beneficiarului și se transmite în RO e-Factura, inclusiv pentru consumatori, în termenul legal.'],
      ['Accesibilitate', 'Dacă Beneficiarul nu este exceptat ca microîntreprindere, părțile agreează un audit de accesibilitate și o declarație de accesibilitate pentru serviciul de comerț electronic.']],
    client: ['Stabilește politica de retur, livrare și garanție', 'Răspunde reclamațiilor consumatorilor', 'Verifică lunar facturile respinse în SPV'],
    ours: ['Configurează pagina de retur și formularul de retragere de 14 zile', 'Configurează prețul minim pe 30 de zile la reduceri', 'Monitorizează disponibilitatea magazinului'],
    retention: 'Datele de comandă și facturile: cât cer normele contabile (stabilite cu contabilul). Conturile de client inactive: ștergere sau anonimizare după 3 ani.',
    golive: ['Termeni, retur 14 zile, formular de retragere', 'Preț minim 30 de zile lângă reduceri', 'Link ANPC SAL; fără link SOL', 'Facturare legată de RO e-Factura, testată cu o comandă reală'],
    laws: ['OUG 34/2014', 'OUG 58/2022', 'Ordin ANPC 449/2022', 'Legea 232/2022', 'OUG 120/2021'] },

  { key: 'consent', name: 'Banner de cookie-uri + Google Consent Mode v2', pillar: 'Conformitate', replaces: 'banner decorativ care nu blochează nimic',
    license: L.NA('Platforma de consimțământ (de ex. Complianz, CookieYes, Cookiebot) are licență proprie, cumpărată pe numele clientului dacă e plătită.'),
    data: 'Alegerile de consimțământ ale vizitatorilor și identificatori de cookie.',
    access: ['Panoul site-ului', 'Google Tag Manager (drept de publicare)'],
    clauses: [
      ['Clasificarea cookie-urilor', 'Prestatorul clasifică scripturile detectate la data implementării. Beneficiarul anunță Prestatorul înainte de a adăuga scripturi noi; scripturile adăugate ulterior fără anunț nu sunt acoperite.'],
      ['Dovada consimțământului', 'Platforma păstrează jurnalul consimțămintelor pentru a putea demonstra acordul, conform politicii de păstrare a Beneficiarului.']],
    client: ['Nu adaugă coduri de urmărire direct în site, ci prin Tag Manager', 'Anunță agenția la fiecare instrument nou de marketing'],
    ours: ['Verifică lunar că nimic nu se încarcă înainte de accept', 'Actualizează lista de cookie-uri la fiecare schimbare'],
    retention: 'Jurnalul de consimțământ: 12 luni (sau cât stabilește Beneficiarul).',
    golive: ['Niciun script de marketing nu pornește înainte de accept (verificat în browser)', 'Butoanele „Accept” și „Refuz” la fel de vizibile', 'Semnalele Consent Mode v2 confirmate în Tag Assistant'],
    laws: ['Legea 506/2004 Art. 4', 'GDPR Art. 7'] },

  { key: 'google-ads', name: 'Google Ads + Google Analytics 4', pillar: 'Marketing', replaces: 'reclame fără măsurare',
    license: L.NA('Conturile rămân ale clientului. Agenția primește acces prin contul ei de manager (MCC).'),
    data: 'Date de navigare și conversie, liste de remarketing; date agregate de la Google.',
    access: ['Google Ads: legătură cu contul de manager al agenției', 'Google Analytics: utilizator cu rol de editor', 'Google Tag Manager: drept de publicare'],
    clauses: [
      ['Bugetul de reclame', 'Bugetul se plătește direct de Beneficiar către Google, din mijloacele lui de plată. Prestatorul nu poate depăși plafonul lunar aprobat în scris.'],
      ['Rezultate', 'Prestatorul nu garantează un număr de vânzări sau un cost anume pe client; raportează lunar cheltuiala, cererile primite și costul pe cerere.'],
      ['Proprietatea conturilor', 'Conturile Google Ads și Analytics sunt create pe numele Beneficiarului și rămân ale lui la încetarea contractului.']],
    client: ['Aprobă bugetul lunar maxim', 'Furnizează informații corecte despre produse și oferte'],
    ours: ['Raport lunar în limbaj simplu', 'Respectă politicile de publicitate Google'],
    retention: 'Analytics: perioada de păstrare setată la 14 luni.',
    golive: ['Consent Mode v2 activ înainte de pornirea campaniilor', 'Plafon de buget setat în cont', 'Conversiile testate'],
    laws: ['Legea 506/2004', 'GDPR Art. 6'] },

  { key: 'meta-ads', name: 'Meta Ads (Facebook/Instagram) + Pixel', pillar: 'Marketing', replaces: 'postări promovate fără strategie',
    license: L.NA('Conturile rămân ale clientului, în Business Manager-ul lui; agenția primește acces de partener.'),
    data: 'Date de navigare (Pixel), evenimente de conversie, audiențe personalizate.',
    access: ['Meta Business Manager: acces de partener pentru agenție', 'Pagina și contul de reclame: rol de advertiser'],
    clauses: [
      ['Operatori asociați', 'Pentru colectarea datelor prin Pixel, Beneficiarul și Meta pot fi considerați operatori asociați; Beneficiarul acceptă termenii Meta pentru operatori și menționează Pixel-ul în politica de confidențialitate.'],
      ['Buget și conținut', 'Bugetul se plătește de Beneficiar direct către Meta. Beneficiarul aprobă textele și imaginile înainte de publicare.']],
    client: ['Aprobă reclamele', 'Deține drepturile asupra imaginilor folosite'],
    ours: ['Pixel încărcat doar după consimțământ', 'Raport lunar'],
    retention: 'Audiențele personalizate se revizuiesc la 180 de zile.',
    golive: ['Pixel blocat până la accept', 'Business Manager pe numele firmei, nu pe profil personal', 'Plafon de cheltuieli setat'],
    laws: ['Legea 506/2004 Art. 4', 'GDPR Art. 26 (operatori asociați)'] },

  { key: 'gbp', name: 'Google Business Profile + recenzii prin cod QR', pillar: 'Marketing', replaces: 'profil Maps neactualizat',
    license: L.NA('Profilul rămâne al clientului; agenția e adăugată ca manager.'),
    data: 'Recenzii publice și răspunsuri; datele de contact publice ale firmei.',
    access: ['Google Business Profile: rol de manager (nu proprietar principal)'],
    clauses: [['Recenzii autentice', 'Prestatorul nu scrie, nu cumpără și nu filtrează recenzii. Codul QR invită toți clienții, fără recompense condiționate de o recenzie pozitivă.']],
    client: ['Răspunde sau aprobă răspunsurile la recenzii', 'Ține programul și datele de contact corecte'],
    ours: ['Actualizează profilul lunar', 'Semnalează recenziile false către Google, prin procedura lor'],
    retention: 'Nu se aplică (date publice).',
    golive: ['Proprietarul principal e firma clientului', 'Program, categorii și fotografii actualizate'],
    laws: ['OUG 58/2022 (recenzii false interzise)'] },

  { key: 'activepieces', name: 'Activepieces (automatizări)', pillar: 'Automatizari', replaces: 'Zapier, Make',
    examples: [
      'Formular site / reclame Facebook → salvare automată în tabel + alertă WhatsApp în 5 secunde (0 lead-uri pierdute)',
      'Email cu factură de la furnizor → salvare automată PDF în Google Drive pe lună + notificare contabil (economie 30 min/zi)',
      'Comandă nouă pe site → adăugare automată în Google Sheets + mesaj confirmare client (fără copy-paste manual)'
    ],
    license: L.MIT('Ediția Community e MIT. Funcțiile Enterprise (SSO, jurnale de audit, personalizare cu sigla agenției) cer licență plătită. Nu promite „white-label” fără licența Enterprise.'),
    data: 'Orice date trec prin fluxuri: lead-uri, comenzi, mesaje, documente.',
    access: ['Serverul (VPS) clientului', 'Conturile conectate în fluxuri (email, WhatsApp, facturare), prin chei API dedicate'],
    clauses: [
      ['Inventarul fluxurilor', 'Fiecare flux livrat e descris în Anexa de fluxuri: declanșator, date transmise, destinatar, serviciu terț. Fluxurile adăugate de Beneficiar nu sunt în garanție.'],
      ['Servicii terțe', 'Fluxurile pot trimite date către servicii terțe alese de Beneficiar. Pentru fiecare serviciu din afara SEE se verifică temeiul transferului înainte de activare.'],
      ['Erori', 'Prestatorul monitorizează execuțiile eșuate și corectează în termenul din abonament; pierderile cauzate de date greșite primite din sistemele Beneficiarului sunt excluse.']],
    client: ['Aprobă fiecare flux înainte de pornire', 'Nu schimbă parolele conturilor conectate fără să anunțe'],
    ours: ['Chei API cu drepturi minime', 'Alertă la fluxuri eșuate', 'Jurnale de execuție păstrate 30 de zile'],
    retention: 'Jurnalele de execuție: 30 de zile.',
    golive: ['Fiecare flux testat cu date fictive', 'Alertele de eroare ajung la agenție'],
    laws: ['GDPR Art. 28 și 44', 'Legea 506/2004 Art. 12 (mesaje comerciale)'] },

  { key: 'n8n', name: 'n8n (automatizări avansate)', pillar: 'Automatizari', replaces: 'Zapier, integrări scrise de mână',
    examples: [
      'Verificare zilnică scadențe facturi / ITP / RCA / contracte → trimitere automată memento client + listă zilnică administrator',
      'Introduci CUI-ul clientului → interogare automată ANAF + completare contract / ofertă PDF în 10 secunde',
      'Raport automat la ora 18:00 pe telefon cu cererile noi, ofertele trimise și încasările zilei'
    ],
    license: L.SUL('Sustainable Use License: permite folosirea internă de către firma care îl rulează. Instalează-l pe serverul clientului, pentru uzul lui; nu îl oferi ca platformă găzduită pentru mai mulți clienți.'),
    data: 'Orice date trec prin fluxuri.',
    access: ['Serverul (VPS) clientului', 'Conturile conectate prin chei API dedicate'],
    clauses: [
      ['Licență', 'n8n se instalează pe infrastructura Beneficiarului, pentru uzul lui intern. Prestatorul facturează doar serviciile de configurare și mentenanță.'],
      ['Inventarul fluxurilor', 'Fiecare flux livrat e descris în Anexa de fluxuri (declanșator, date, destinatar, serviciu terț).']],
    client: ['Aprobă fluxurile', 'Plătește serverul pe numele lui'],
    ours: ['Chei API cu drepturi minime', 'Alerte la erori', 'Actualizări de securitate lunare'],
    retention: 'Execuțiile salvate: 30 de zile.',
    golive: ['Instalat pe serverul clientului, nu pe al agenției', 'Fluxuri testate cu date fictive'],
    laws: ['GDPR Art. 28 și 44'] },

  { key: 'rag', name: 'Asistent AI pe documentele firmei (AnythingLLM sau RAG propriu)', pillar: 'AI', replaces: 'căutat manual prin dosare',
    license: L.MIT('AnythingLLM e MIT. Modelul AI (Gemini, Claude etc.) e un serviciu plătit pe contul clientului.'),
    data: 'Conținutul documentelor încărcate: contracte, tarife, proceduri. Pot apărea date personale.',
    access: ['Serverul clientului', 'Contul AI al clientului (cheie API pe un plan plătit)'],
    clauses: [
      ['Plan plătit, fără antrenare', 'Pentru date reale se folosește exclusiv un cont AI plătit, cu termeni care exclud folosirea datelor la antrenarea modelelor. Planurile gratuite se folosesc doar pentru demonstrații cu date fictive.'],
      ['Verificare umană', 'Răspunsurile AI sunt asistență, nu decizii. Beneficiarul verifică prin personal propriu orice cifră, act sau sfat înainte de a-l folosi față de terți.'],
      ['Secret profesional', 'Pentru avocați, notari, medici și contabili, documentele supuse secretului profesional nu se încarcă decât după evaluarea riscului și cu filtrul de date personale activ; acolo unde riscul e mare se folosește un model rulat local.'],
      ['Minimizare', 'În arhivă intră doar documentele necesare scopului. Buletinele, fișele medicale și datele bancare nu se încarcă.']],
    client: ['Alege ce documente intră în arhivă', 'Verifică răspunsurile înainte de folosire'],
    ours: ['Filtru de date personale activ', 'Jurnal al întrebărilor fără conținut sensibil', 'Revizuire trimestrială a arhivei'],
    retention: 'Documentele din arhivă: cât timp sunt valabile; versiunile vechi se șterg la actualizare.',
    golive: ['Cont AI plătit configurat (nu planul gratuit)', 'Test cu 10 întrebări reale, răspunsuri verificate de client', 'Documentele sensibile excluse'],
    laws: ['GDPR Art. 5, 25 și 32', 'Regulamentul (UE) 2024/1689', 'Legea 46/2003 (date medicale)', 'Legea 51/1995 și Legea 36/1995 (secret profesional)'] },

  { key: 'chatbot', name: 'Chatbot AI pe site sau WhatsApp (Flowise sau Dify)', pillar: 'AI', replaces: 'răspunsuri manuale la aceleași întrebări',
    license: L.APACHE('Flowise: Apache 2.0. Dify: Apache 2.0 cu condiții: nu poți rula un serviciu cu mai mulți clienți (multi-tenant) și nu poți scoate logo-ul Dify fără acord scris. Instalează Dify separat la fiecare client.'),
    data: 'Mesajele vizitatorilor, uneori nume și telefon.',
    access: ['Serverul clientului', 'Contul AI al clientului', 'Site-ul sau WhatsApp Business (API oficial)'],
    clauses: [
      ['Anunț AI', 'Chatbotul anunță la începutul fiecărei conversații că utilizatorul vorbește cu un sistem automat (AI) și oferă o cale de a ajunge la un om.'],
      ['Limitele răspunsurilor', 'Chatbotul răspunde doar din informațiile aprobate de Beneficiar și nu dă sfaturi medicale, juridice sau financiare personalizate.'],
      ['Conversații', 'Conversațiile se păstrează doar cât e necesar pentru a răspunde și pentru îmbunătățire, conform politicii de confidențialitate a Beneficiarului.']],
    client: ['Aprobă informațiile din care răspunde', 'Preia conversațiile trimise către un om'],
    ours: ['Mesajul de anunț AI configurat', 'Test lunar al răspunsurilor'],
    retention: 'Conversațiile: 90 de zile.',
    golive: ['Primul mesaj spune clar că e un asistent AI', 'Buton „vreau să vorbesc cu un om”', 'Mențiune în politica de confidențialitate'],
    laws: ['Regulamentul (UE) 2024/1689 Art. 50', 'GDPR Art. 13'] },

  { key: 'chatwoot', name: 'Chatwoot (inbox unificat WhatsApp, Facebook, site)', pillar: 'Automatizari', replaces: 'Intercom, Zendesk, mesaje pierdute pe telefoane',
    examples: [
      'Toate mesajele din WhatsApp, Facebook, Instagram și chat-ul site-ului într-un singur ecran — niciun mesaj nu rămâne nevăzut',
      'Răspuns automat în afara programului (seara/weekend) care preia numele, telefonul și cererea clientului',
      'Notițe interne pe conversație: dacă lipsește un coleg, altul preia clientul în 3 secunde fără să întrebe de la zero'
    ],
    license: L.MIT('Nucleul e MIT; funcțiile din folderul Enterprise au licență separată.'),
    data: 'Conversații cu clienții, nume, telefon, email, fișiere trimise.',
    access: ['Serverul clientului', 'WhatsApp Business Platform (API oficial Meta), pe contul clientului', 'Pagina de Facebook / Instagram'],
    clauses: [
      ['API oficial', 'Se folosește doar API-ul oficial WhatsApp. Scripturile neoficiale (prin scanare de cod QR) sunt excluse, pentru că pot duce la blocarea numărului.'],
      ['Mesaje comerciale', 'Mesajele promoționale se trimit doar persoanelor care și-au dat acordul. Mesajele legate de o comandă sau programare sunt tranzacționale.']],
    client: ['Desemnează cine răspunde la conversații', 'Nu exportă conversațiile în afara aplicației fără motiv'],
    ours: ['Roluri pe agenți', 'Backup zilnic'],
    retention: 'Conversațiile închise: 12 luni, apoi ștergere sau anonimizare.',
    golive: ['Număr WhatsApp verificat prin Meta', 'Mesaj automat de întâmpinare cu informare GDPR'],
    laws: ['Legea 506/2004 Art. 12', 'GDPR Art. 6 și 13'] },

  { key: 'calcom', name: 'Cal.com (programări online + SMS)', pillar: 'Automatizari', replaces: 'programări la telefon, neprezentări',
    examples: [
      'Clientul își alege singur ziua și ora liberă de pe telefon — zero telefoane de 10 minute pentru „când aveți liber?”',
      'Reminder automat pe SMS/WhatsApp cu 24h și 2h înainte (reduce neprezentările cu 60–70%)',
      'La 2 ore după vizită, trimite automat link cu 1 click pentru recenzie Google Maps'
    ],
    license: L.AGPL('AGPLv3, cu funcții Enterprise sub licență comercială. Folosește-l nemodificat.'),
    data: 'Nume, telefon, email, data programării; la clinici, motivul vizitei poate fi dată de sănătate.',
    access: ['Serverul clientului', 'Calendarul firmei', 'Furnizorul de SMS (cont pe numele clientului)'],
    clauses: [
      ['SMS-uri', 'Mementourile de programare sunt mesaje tranzacționale. Orice mesaj promoțional cere acord separat, cu căsuță nebifată implicit.'],
      ['Date de sănătate', 'La clinici, formularul de programare nu cere detalii medicale; motivul vizitei se scrie generic.']],
    client: ['Stabilește regulile de anulare', 'Plătește SMS-urile pe contul lui'],
    ours: ['Memento automat cu 24 h înainte', 'Backup zilnic'],
    retention: 'Programările trecute: 12 luni, dacă nu fac parte din fișa medicală (care e în sistemul clinicii).',
    golive: ['Formular fără câmpuri medicale detaliate', 'Test de programare + SMS', 'Informare GDPR în formular'],
    laws: ['Legea 506/2004 Art. 12', 'GDPR Art. 9'] },

  { key: 'docuseal', name: 'DocuSeal (contracte și semnătură electronică)', pillar: 'Automatizari', replaces: 'DocuSign, contracte tipărite',
    examples: [
      'Trimiți link de semnare pe WhatsApp → clientul semnează de pe telefon în 30 de secunde, fără imprimantă și scanare',
      'Contractul semnat se arhivează automat în folderul clientului + copie automată pe email la ambele părți',
      'Procese-verbale de predare-primire semnate direct pe teren de pe telefon'
    ],
    license: L.AGPL('DocuSeal e AGPLv3 (nu MIT, cum scria în materialele vechi). Folosire nemodificată: liberă. Pentru personalizare în cod sau integrare într-un produs propriu: licență comercială.'),
    data: 'Documentele semnate, numele semnatarilor, email, IP, marca temporală.',
    access: ['Serverul clientului', 'Email-ul de trimitere'],
    clauses: [
      ['Valoarea semnăturii', 'Semnătura desenată pe ecran este o semnătură electronică simplă sau avansată, nu calificată. Părțile o acceptă între ele pentru contracte comerciale, comenzi, devize și procese-verbale. Pentru actele pentru care legea cere semnătură calificată sau formă autentică (ANAF, ONRC, acte notariale) nu se folosește.'],
      ['Dovada', 'Fiecare document semnat păstrează jurnalul de semnare: IP, data și ora, amprenta documentului.']],
    client: ['Include clauza de acceptare a semnăturii în contractele lui', 'Nu folosește aplicația pentru acte care cer formă autentică'],
    ours: ['Backup zilnic al documentelor', 'Verificarea jurnalului de semnare'],
    retention: 'Contractele semnate: pe durata contractului plus termenul de prescripție stabilit cu juristul clientului.',
    golive: ['Clauza de acceptare a semnăturii în modele', 'Test complet de semnare pe telefon'],
    laws: ['Legea 214/2024', 'Regulamentul (UE) 910/2014 (eIDAS)'] },

  { key: 'paperless', name: 'Paperless-ngx (arhivă digitală cu OCR)', pillar: 'AI', replaces: 'dosare de hârtie, DocuWare',
    license: L.GPL(),
    data: 'Facturi, contracte, acte; pot conține date personale.',
    access: ['Serverul clientului', 'Scannerul sau emailul de import'],
    clauses: [
      ['Originalele', 'Arhivarea digitală nu înlocuiește automat originalele. Beneficiarul decide, împreună cu contabilul, ce originale păstrează și cât timp. Pentru e-Factura se păstrează fișierul XML original din SPV.'],
      ['Etichete de păstrare', 'Fiecare document primește o etichetă de păstrare stabilită de Beneficiar; Prestatorul configurează alertele de expirare.']],
    client: ['Stabilește termenele de păstrare cu contabilul', 'Nu aruncă originalele fără acordul contabilului'],
    ours: ['OCR în limba română configurat', 'Backup zilnic criptat, extern'],
    retention: 'Conform termenelor legale stabilite de contabil pentru fiecare tip de document.',
    golive: ['Etichete de păstrare create', 'Import automat testat', 'Restaurare din backup testată'],
    laws: ['Legea 82/1991 (contabilitatea)', 'Legea 16/1996 (arhivele)', 'OUG 120/2021'] },

  { key: 'inventree', name: 'InvenTree (stocuri, rețete de producție, coduri QR)', pillar: 'Automatizari', replaces: 'Excel cu stocuri, Katana MRP',
    examples: [
      'Alertă automată când un material scade sub stocul minim — nu mai rămâi fără marfă în mijlocul lucrării',
      'Scanezi codul QR cu telefonul la intrare/ieșire din depozit → stocul se actualizează instant fără Excel manual'
    ],
    license: L.MIT(),
    data: 'Stocuri, furnizori, comenzi; puține date personale (persoane de contact).',
    access: ['Serverul clientului', 'Utilizatori pentru depozit și producție'],
    clauses: [
      ['Documente contabile', 'Aplicația ajută la gestiune; documentele financiar-contabile oficiale (NIR, bon de consum, aviz) se emit conform normelor, cu modelele aprobate de contabilul Beneficiarului.'],
      ['Transport', 'Pentru transporturile care intră sub RO e-Transport, Beneficiarul obține codul UIT; aplicația doar îl înregistrează.']],
    client: ['Inventar inițial corect', 'Contabilul aprobă documentele generate'],
    ours: ['Modele de documente în română', 'Backup zilnic'],
    retention: 'Conform normelor contabile.',
    golive: ['Inventar inițial importat și verificat', 'Modelele NIR / bon de consum aprobate de contabil'],
    laws: ['Legea 82/1991', 'OMFP 2634/2015', 'OUG 41/2022 (e-Transport)'] },

  { key: 'erp', name: 'ERPNext sau Odoo Community (ERP)', pillar: 'Automatizari', replaces: 'programe de gestiune scumpe',
    license: L.GPL('ERPNext: GPLv3. Odoo Community: LGPLv3. Modulele Odoo Enterprise și cele din magazin au licențe proprii, plătite.'),
    data: 'Clienți, furnizori, angajați, comenzi, facturi, stocuri.',
    access: ['Serverul clientului', 'Utilizatori pe roluri'],
    clauses: [
      ['Contabilitate oficială', 'ERP-ul nu înlocuiește contabilul și programul de contabilitate acceptat de el. Declarațiile fiscale rămân în sarcina Beneficiarului și a contabilului.'],
      ['Migrare', 'Datele migrate din sistemul vechi se verifică de Beneficiar înainte de pornire; diferențele găsite după aprobare nu sunt în garanție.']],
    client: ['Desemnează un responsabil intern', 'Verifică datele migrate'],
    ours: ['Roluri cu acces minim', 'Backup zilnic și test de restaurare lunar'],
    retention: 'Conform normelor contabile și de muncă.',
    golive: ['Date migrate aprobate în scris', 'Instruire utilizatori', 'Restaurare testată'],
    laws: ['Legea 82/1991', 'OMFP 2634/2015', 'GDPR (date angajați)'] },

  { key: 'nocodb', name: 'NocoDB (tabele web în loc de Excel)', pillar: 'Automatizari', replaces: 'Excel, Airtable',
    examples: [
      'Formular web de comenzi sau lucrări care intră direct în tabel fără să poată nimeni șterge accidental formulele',
      'Filtrare instant pe angajat, status lucrare sau client + backup automat zilnic (0 fișiere „Final_v3_bun.xlsx”)'
    ],
    license: L.SUL('Din 9 ianuarie 2026 (v0.301.0) NocoDB are Sustainable Use License. Uzul intern al clientului, pe serverul lui, e liber. Dacă agenția îl găzduiește pentru clienți sau le dă acces direct ca parte dintr-un serviciu plătit, e nevoie de licență comercială. Alternativă: versiunile anterioare (AGPL) sau Grist (Apache 2.0).'),
    data: 'Orice date mută clientul din Excel.',
    access: ['Serverul clientului'],
    clauses: [['Licență', 'NocoDB se instalează pe infrastructura Beneficiarului pentru uzul lui intern. Prestatorul nu oferă NocoDB ca serviciu găzduit.']],
    client: ['Nu dă acces direct clienților lui la NocoDB'], ours: ['Backup zilnic'],
    retention: 'Conform scopului fiecărui tabel.', golive: ['Instalat pe serverul clientului', 'Roluri configurate'],
    laws: ['GDPR Art. 5'] },

  { key: 'twenty', name: 'Twenty CRM (vânzări B2B)', pillar: 'Automatizari', replaces: 'HubSpot, Pipedrive',
    examples: [
      'Fișă unică de client cu toate apelurile, emailurile și ofertele — nu pierzi informația dacă pleacă un om de vânzări',
      'Reminder automat de follow-up la 3 zile după trimiterea unei oferte fără răspuns'
    ],
    license: L.AGPL('AGPLv3, cu funcții Enterprise sub licență comercială. Folosește-l nemodificat.'),
    data: 'Contacte, firme, oportunități, emailuri sincronizate.',
    access: ['Serverul clientului', 'Conturile de email sincronizate (dacă e cazul)'],
    clauses: [['Sincronizare email', 'Sincronizarea emailurilor se activează doar pentru conturile de serviciu ale Beneficiarului, cu informarea angajaților.']],
    client: ['Informează angajații despre sincronizare'], ours: ['Backup zilnic'],
    retention: 'Lead-urile fără activitate: ștergere după 24 de luni.', golive: ['Import contacte cu sursa acordului', 'Roluri configurate'],
    laws: ['GDPR Art. 6 și 13'] },

  { key: 'invoiceninja', name: 'Invoice Ninja (proforme, oferte, portal de plăți)', pillar: 'Automatizari', replaces: 'FreshBooks, oferte în Word',
    examples: [
      'Generezi oferta/proforma în 30 de secunde cu prețuri predefinite și o trimiți clientului cu buton de aprobare online',
      'Alerte automate pentru proforme/facturi recurente lunare (abonamente, chirii, mentenanță) fără să le faci manual lunar'
    ],
    license: L.ELV2('Elastic License 2.0: poți să-l instalezi și să-l folosești pentru firma clientului, dar nu să-l oferi ca serviciu găzduit pentru mai mulți clienți. Scoaterea siglei Invoice Ninja din portal cere licența white-label plătită.'),
    data: 'Clienți, produse, oferte, plăți.',
    access: ['Serverul clientului', 'Procesatorul de plăți (doar configurare)'],
    clauses: [['Fără valoare fiscală', 'Invoice Ninja emite doar proforme și oferte. Factura fiscală se emite din programul de facturare conectat la SPV și se transmite în RO e-Factura în termenul legal; responsabilitatea transmiterii rămâne a Beneficiarului.']],
    client: ['Emite factura fiscală din programul conectat la SPV'], ours: ['Flux automat proformă → factură în programul de facturare, dacă e comandat'],
    retention: 'Conform normelor contabile.', golive: ['Proformele poartă mențiunea „nu e document fiscal”', 'Test proformă → plată → factură fiscală'],
    laws: ['OUG 120/2021', 'Codul fiscal Art. 319'] },

  { key: 'plane', name: 'Plane sau Vikunja (proiecte, șantiere, sarcini)', pillar: 'Automatizari', replaces: 'Jira, Trello, grupuri de WhatsApp',
    examples: [
      'Echipa din teren urcă poze și bifează etapele lucrării direct pe tichet — nu se mai pierd printre 200 de mesaje pe WhatsApp',
      'Vezi instant ce sarcini întârzie, cine e responsabil și ce a fost predat clientului'
    ],
    license: L.AGPL(),
    data: 'Sarcini, comentarii, fotografii din teren, nume angajați.',
    access: ['Serverul clientului'],
    clauses: [['Fotografii din teren', 'Fotografiile încărcate nu trebuie să surprindă persoane neimplicate; dacă apar, se blurează sau se șterg.']],
    client: ['Informează angajații despre aplicație'], ours: ['Backup zilnic'],
    retention: 'Proiectele închise: arhivate 3 ani.', golive: ['Utilizatori pe echipe', 'Instruire scurtă'],
    laws: ['GDPR Art. 5 și 13'] },

  { key: 'constructor', name: 'Constructor CRM (aplicația Atelierul Web)', pillar: 'Automatizari', replaces: 'Excel cu clienți, contracte scrise de mână, CRM-uri plătite pe utilizator',
    examples: [
      'Introduci datele clientului o singură dată → generezi automat contractul, oferta, procesul-verbal și fișa de urmărire',
      'Tot istoricul clientului (telefon, CUI, lucrări, promisiuni, documente) rămâne centralizat și cu backup automat'
    ],
    license: { name: 'Proprietară – Atelierul Web', status: 'ok', note: 'Aplicația agenției, fără componente terțe. Clientul primește drept de folosire pe durata contractului; datele lui rămân ale lui și le poate exporta oricând (CSV și backup criptat).' },
    data: 'Ce module construiește clientul: de regulă clienți, contacte, oportunități, lucrări, programări. Opțional CNP (date sensibile, ascunse în tabele și exporturi). Actele generate.',
    access: ['Serverul sau calculatorul clientului (instalare)', 'Cont de administrator nominal pentru agenție, cu 2FA, doar la cerere pentru suport'],
    clauses: [
      ['Legătura cu Atelierul Web', 'Aplicația transmite Prestatorului doar datele de identificare ale firmei și statistici agregate (număr de module, înregistrări, utilizatori, utilizatori cu 2FA), semnate criptografic. Înregistrările Beneficiarului nu sunt transmise.'],
      ['Acte tip', 'Actele din bibliotecă sunt modele orientative. Beneficiarul verifică textul înainte de semnare și răspunde pentru conținutul actelor pe care le emite.'],
      ['Datele Beneficiarului', 'Beneficiarul este operator pentru datele introduse. La încetarea contractului primește exportul complet, iar copia Prestatorului (dacă există) se șterge în 30 de zile.']],
    client: ['Alege o parolă de seif puternică și o păstrează offline', 'Activează 2FA pentru toți utilizatorii', 'Adaugă CNP doar dacă e obligatoriu'], ours: ['Actualizări ale aplicației și ale actelor tip', 'Alerte legislative pentru firma clientului', 'Monitorizarea semnalului zilnic'],
    retention: 'Cât hotărăște clientul pentru fiecare modul; actele generate se păstrează conform termenelor legale ale clientului.', golive: ['Seif creat pe serverul clientului, parola la client', 'Datele firmei completate (apar în acte)', 'Conectat la Atelierul Web cu cheie unică', 'Backup descărcat o dată de probă'],
    laws: ['GDPR Art. 5, 25, 32', 'Codul civil (contracte)', 'OUG 34/2014 (formular de retragere)'] },
];

const AUTOMATION_EXAMPLES = [
  {
    id: 'auto-lead-capture', category: 'leaduri', categoryLabel: 'Lead-uri & Clienți',
    title: 'Preluare automată cereri din Site / Reclame → Tabel + Alertă WhatsApp',
    timeSaved: '45 min / zi', priceHint: 'de la 950 LEI', tool: 'Activepieces / Webhook',
    before: 'Clienții scriu pe Facebook, WhatsApp, email și telefon; datele se notează pe foi și multe cereri rămân fără răspuns.',
    after: 'Orice formular completat intră automat într-un singur tabel, clientul primește confirmare instant, iar echipa primește alertă imediată pe telefon.',
    neverLost: 'Niciun număr de telefon, nume sau cerere de ofertă nu se mai pierde între mesaje.',
    idealFor: 'Servicii locale, construcții, clinici, imobiliare, service auto',
    serviceDesc: 'Conectăm formularele din site și reclame direct într-un tabel centralizat cu alerte instant pe telefon.'
  },
  {
    id: 'auto-programari-reminder', category: 'programari', categoryLabel: 'Programări & Clienți',
    title: 'Reminder automat programări (cu 24h și 2h înainte pe WhatsApp / SMS)',
    timeSaved: '1–2 ore / zi', priceHint: 'de la 1.100 LEI', tool: 'Cal.com + SMS/WhatsApp',
    before: 'Recepția sună manual zeci de clienți zilnic pentru confirmare, iar mulți uită și lasă locuri goale.',
    after: 'Sistemul trimite singur mesaj politicos cu data, ora și locația Google Maps, iar clientul confirmă sau reprogramează dintr-un mesaj.',
    neverLost: 'Istoricul programărilor și confirmările rămân salvate automat pe fiecare client.',
    idealFor: 'Cabinete stomatologice, clinici, saloane de înfrumusețare, service auto / ITP',
    serviceDesc: 'Trimitere automată de reamintiri pe WhatsApp/SMS înainte de programare — reduce neprezentările cu până la 70%.'
  },
  {
    id: 'auto-facturi-cui', category: 'acte', categoryLabel: 'Facturi & Acte',
    title: 'Completare automată firmă după CUI (ANAF) + Emitere & trimitere factură',
    timeSaved: '30–60 min / zi', priceHint: 'de la 1.200 LEI', tool: 'ANAF API + Facturare / n8n',
    before: 'Cauți manual pe internet datele firmei clientului, le transcrii în factură, salvezi PDF și îl trimiți manual pe email.',
    after: 'Introduci doar CUI-ul — sistemul preia automat denumirea, adresa și Reg. Com., generează factura și o trimite automat clientului.',
    neverLost: 'Zero cifre greșite la CUI/IBAN și toate facturile arhivate automat pe lună și client.',
    idealFor: 'Firme B2B, contabilitate, distribuție, ateliere, prestatori servicii',
    serviceDesc: 'Auto-completare date fiscale după CUI, generare automată documente și expediere cu 1 click.'
  },
  {
    id: 'auto-scadente-alerte', category: 'acte', categoryLabel: 'Facturi & Acte',
    title: 'Alerte automate scadențe: facturi neîncasate, ITP, RCA, revizii, contracte',
    timeSaved: '3–4 ore / săptămână', priceHint: 'de la 1.000 LEI', tool: 'n8n / Activepieces',
    before: 'Verifici manual tabele Excel ca să vezi cine are de plătit sau cui îi expiră ITP-ul / contractul săptămâna asta.',
    after: 'Sistemul verifică zilnic termenele și trimite singur notificări discrete clientului (și o listă rezumat ție) înainte de expirare.',
    neverLost: 'Nu mai scapi nicio factură restantă, niciun contract expirat și aduci clienții înapoi la timp.',
    idealFor: 'Service auto / ITP, brokeri asigurări, firme cu abonamente, chirii, B2B',
    serviceDesc: 'Monitorizare automată de termene și notificări programate către clienți și echipă.'
  },
  {
    id: 'auto-oferte-contracte', category: 'acte', categoryLabel: 'Facturi & Acte',
    title: 'Generare automată Oferte, Devize și Contracte PDF din 4 câmpuri + Semnare telefon',
    timeSaved: '20 min / ofertă', priceHint: 'de la 950 LEI', tool: 'Acte Tip + DocuSeal',
    before: 'Modifici vechi fișiere Word cu Copy-Paste și riști să rămână numele sau prețul altui client în contract.',
    after: 'Completezi 4–5 câmpuri simple → PDF curat cu antet, număr unic și link de semnare direct pe telefonul clientului.',
    neverLost: 'Fiecare ofertă și contract are număr unic și rămâne arhivat automat în folderul clientului.',
    idealFor: 'Construcții, mobilă la comandă, tâmplărie PVC, instalații, agenții',
    serviceDesc: 'Generator intern de oferte, devize și contracte PDF cu semnare de pe telefon, fără erori de copiere.'
  },
  {
    id: 'auto-raspuns-nonstop', category: 'leaduri', categoryLabel: 'Lead-uri & Clienți',
    title: 'Răspuns instant în afara programului + preluare automată solicitări',
    timeSaved: 'Non-stop 24/7', priceHint: 'de la 850 LEI', tool: 'Chatwoot / WhatsApp API',
    before: 'Un client scrie la 20:30 sau în weekend, nu primește niciun semn și până luni cumpără de la concurență.',
    after: 'Primește instant un mesaj politicos cu serviciile/prețurile orientative și lasă datele; dimineața ai cererea deja ordonată.',
    neverLost: 'Captezi clienții de seară și weekend fără să stai cu telefonul în mână.',
    idealFor: 'Saloane, pensiuni, restaurante, meșteri, clinici, magazine locale',
    serviceDesc: 'Răspuns automat politicos 24/7 și colectare structurată a datelor clientului.'
  },
  {
    id: 'auto-istoric-client', category: 'organizare', categoryLabel: 'Rapoarte & Organizare',
    title: 'Fișă unică de client & istoric comun pentru toată echipa (fără „era pe WhatsApp”)',
    timeSaved: '1 oră / zi / angajat', priceHint: 'de la 1.400 LEI', tool: 'Twenty CRM / NocoDB / Plane',
    before: 'Un coleg a vorbit la telefon, altul pe WhatsApp, prețul e pe o agendă — dacă lipsește un om, nimeni nu știe ce s-a promis.',
    after: 'Toate notițele, promisiunile, documentele și pozele din teren stau pe fișa clientului, accesibile de pe telefon sau PC în 3 secunde.',
    neverLost: 'Informația rămâne în firmă, nu în telefonul personal al unui angajat.',
    idealFor: 'Echipe de vânzări, birouri servicii, clinici, service auto, amenajări',
    serviceDesc: 'Fișă client comună cu notițe, status lucrări, poze și istoric complet pentru toată echipa.'
  },
  {
    id: 'auto-raport-zilnic', category: 'organizare', categoryLabel: 'Rapoarte & Organizare',
    title: 'Raport automat zilnic / săptămânal pe telefon pentru administrator',
    timeSaved: '2–3 ore / săptămână', priceHint: 'de la 900 LEI', tool: 'n8n / Activepieces',
    before: 'La final de zi sau săptămână aduni cifre din 3 tabele și dai telefoane colegilor ca să afli cum a mers activitatea.',
    after: 'Primești automat la ora 18:00 un rezumat scurt: cereri noi, oferte trimise, programări mâine și încasări ale zilei.',
    neverLost: 'Ai control clar al firmei în 30 de secunde, fără să alergi după rapoarte manuale.',
    idealFor: 'Administratori și manageri de IMM-uri cu 2–30 de angajați',
    serviceDesc: 'Raportare automată zilnică/săptămânală pe WhatsApp sau Email cu indicatorii cheie.'
  },
  {
    id: 'auto-comenzi-excel', category: 'organizare', categoryLabel: 'Rapoarte & Organizare',
    title: 'Sincronizare automată comenzi / formulare → Google Sheets / Excel + Backup',
    timeSaved: '40 min / zi', priceHint: 'de la 850 LEI', tool: 'Activepieces / NocoDB',
    before: 'Copiezi de mână comenzile din site, email sau mesaje într-un Excel pentru livrări și contabilitate.',
    after: 'Fiecare comandă sau cerere nouă adaugă automat un rând ordonat cu dată, sumă, telefon și status, cu backup automat.',
    neverLost: 'Elimină 100% greșelile de transcriere și păstrează automat istoricul în cloud.',
    idealFor: 'Magazine online mici, catering, florării, producători locali, distribuție',
    serviceDesc: 'Conectare automată între site/formulare și tabelele Google Sheets sau Excel ale firmei.'
  },
  {
    id: 'auto-recenzii-google', category: 'programari', categoryLabel: 'Programări & Clienți',
    title: 'Solicitare automată de recenzie Google după finalizarea lucrării',
    timeSaved: 'Creștere organică continuă', priceHint: 'de la 750 LEI', tool: 'Activepieces + Google Business',
    before: 'Clienții mulțumiți pleacă și uită să lase recenzie; pe Google Maps apar rar păreri noi și pierzi poziții locale.',
    after: 'La 2 ore după finalizare, clientul primește un mesaj scurt de mulțumire cu link direct (1 click) spre recenzii Google.',
    neverLost: 'Transformă fiecare client mulțumit într-o recomandare publică vizibilă pe Google.',
    idealFor: 'Restaurante, cabinete, saloane, service auto, pensiuni, magazine',
    serviceDesc: 'Sistem automat de follow-up care crește constant numărul de recenzii reale pe Google Maps.'
  },
  {
    id: 'auto-cybersecurity-10', category: 'securitate', categoryLabel: 'Cybersecurity & SEO',
    title: 'Securizare Cybersecurity 10/10: Site, Email Firmă (SPF/DKIM/DMARC) & Backup 3-2-1',
    timeSaved: 'Protecție 24/7 (0 blocaje)', priceHint: 'de la 1.100 LEI', tool: 'OWASP Headers + Cloudflare + 2FA',
    before: 'Site-ul nu are antete OWASP, parolele sunt slabe, emailurile ajung în Spam și nu există backup testat în caz de atac.',
    after: 'Configurăm HTTPS/HSTS, CSP, anti-brute-force, CSRF, SPF/DKIM/DMARC pe domeniu, 2FA și backup automat criptat zilnic.',
    neverLost: 'Datele firmei și ale clienților rămân protejate și recuperabile rapid în orice incident.',
    idealFor: 'Orice IMM, cabinet medical, contabilitate, magazin online, firmă B2B',
    serviceDesc: 'Hardening complet OWASP A+, securizare email domeniu (SPF/DKIM/DMARC), 2FA și backup automat 3-2-1.'
  },
  {
    id: 'auto-seo-local-10', category: 'securitate', categoryLabel: 'Cybersecurity & SEO',
    title: 'SEO Local 10/10: Schema.org JSON-LD, Google Search Console, Sitemap & Viteză Mobil',
    timeSaved: 'Clienți organici lunar', priceHint: 'de la 950 LEI', tool: 'Schema.org + GSC + Sitemap',
    before: 'Site-ul nu apare pe Google când cineva caută serviciul + orașul tău, iar linkurile pe WhatsApp arată gol.',
    after: 'Setăm Canonical, Open Graph, Schema.org LocalBusiness + FAQ, robots.txt, sitemap.xml, Search Console și viteză mobilă.',
    neverLost: 'Fiecare pagină este indexată corect și aduce trafic organic gratuit lună de lună.',
    idealFor: 'Afaceri locale din Vrancea, Buzău, Brăila, Galați, Bacău și național',
    serviceDesc: 'Optimizare SEO tehnică completă + date structurate Schema.org + Google Business Profile.'
  },
  {
    id: 'auto-uptime-monitor', category: 'securitate', categoryLabel: 'Cybersecurity & SEO',
    title: 'Monitorizare automată Uptime 24/7 + Alerte expirare SSL / Domeniu pe telefon',
    timeSaved: 'Zero zile cu site picat', priceHint: 'de la 450 LEI', tool: 'Uptime Kuma / Alertă WhatsApp',
    before: 'Afli de la un client după 3 zile că site-ul nu merge sau că a expirat certificatul SSL ori domeniul .ro.',
    after: 'Sistemul verifică site-ul din 5 în 5 minute și îți trimite instant alertă pe telefon dacă apare o eroare sau expiră SSL-ul.',
    neverLost: 'Nu pierzi niciun client din reclame plătite trimiși către un site nefuncțional.',
    idealFor: 'Firme cu reclame Google/Facebook, magazine online, cabinete',
    serviceDesc: 'Monitorizare continuă a disponibilității site-ului, SSL-ului și domeniului cu alerte instant.'
  }
];

const byKey = Object.fromEntries(APPS.map(a => [a.key, a]));
module.exports = { APPS, AUTOMATION_EXAMPLES, byKey, COMMON_GOLIVE };
