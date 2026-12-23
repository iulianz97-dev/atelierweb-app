'use strict';
// Biblioteca de acte tip, comună aplicației mamă și Constructorului CRM.
// Sintaxă: „# ” titlu, „## ” subtitlu, „- ” listă, rând gol = paragraf nou, [[semnaturi]] = bloc semnături.
// {{camp}} = câmp din înregistrare; {{firma.x}} = datele firmei care emite actul; {{azi}}, {{nr}}, {{localitate}}.
// Câmpurile care nu există în înregistrare sunt cerute la generare; ce rămâne gol apare ca linie punctată.
// Sunt modele orientative: textul final trebuie verificat de un jurist pentru situații speciale.

const VERSION = '2026.12.2';

const SABLOANE = [
  {
    key: 'contract-prestari', name: 'Contract de prestări servicii', category: 'Contracte',
    body: `# CONTRACT DE PRESTĂRI SERVICII
nr. {{nr}} din {{azi}}

## 1. Părțile
{{firma.denumire}}, cu sediul în {{firma.sediu}}, CUI {{firma.cui}}, Nr. Reg. Com. {{firma.regCom}}, IBAN {{firma.iban}}, reprezentată de {{firma.reprezentant}}, în calitate de PRESTATOR,

și

{{nume}}, cu sediul/domiciliul în {{adresa}}, CUI/CNP {{cui}}, reprezentată de {{reprezentant}}, email {{email}}, telefon {{telefon}}, în calitate de BENEFICIAR,

au convenit încheierea prezentului contract.

## 2. Obiectul contractului
Prestatorul se obligă să presteze următoarele servicii: {{obiect}}.

## 3. Prețul și plata
Prețul serviciilor este de {{pret}}. Plata se face în {{termen_plata}} zile de la emiterea facturii, prin transfer bancar în contul prestatorului.

## 4. Durata
Contractul intră în vigoare la data semnării și este valabil până la {{data_final}}.

## 5. Obligațiile părților
- Prestatorul execută serviciile cu profesionalism, la termenele convenite.
- Beneficiarul pune la dispoziție informațiile necesare și plătește prețul la termen.
- Întârzierea la plată atrage penalități de {{penalitati}}% pe zi din suma datorată, fără a depăși suma datorată.

## 6. Confidențialitate și date personale
Părțile păstrează confidențialitatea informațiilor primite. Datele personale se prelucrează conform Regulamentului (UE) 2016/679 (GDPR), doar pentru executarea contractului.

## 7. Încetare
Contractul încetează la expirarea duratei, prin acordul părților sau prin reziliere, cu notificare scrisă de {{preaviz}} zile, dacă cealaltă parte nu își execută obligațiile.

## 8. Litigii
Litigiile se soluționează pe cale amiabilă, iar în caz contrar de instanțele competente de la sediul prestatorului.

Contractul a fost încheiat în două exemplare, câte unul pentru fiecare parte.

[[semnaturi]]`
  },
  {
    key: 'pv-predare-primire', name: 'Proces-verbal de predare-primire', category: 'Contracte',
    body: `# PROCES-VERBAL DE PREDARE-PRIMIRE
nr. {{nr}} din {{azi}}

Încheiat astăzi, {{azi}}, în localitatea {{localitate}}, între:

{{firma.denumire}}, CUI {{firma.cui}}, reprezentată de {{firma.reprezentant}}, în calitate de PREDATOR,

și

{{nume}}, CUI/CNP {{cui}}, reprezentată de {{reprezentant}}, în calitate de PRIMITOR.

## Obiectul predării
{{ce_se_preda}}

## Starea la predare
{{stare}}

Primitorul declară că a verificat cele predate și nu are obiecții, cu excepția celor menționate mai sus.

[[semnaturi]]`
  },
  {
    key: 'declaratie-proprie-raspundere', name: 'Declarație pe propria răspundere', category: 'Declarații',
    body: `# DECLARAȚIE PE PROPRIA RĂSPUNDERE

Subsemnatul/Subsemnata {{nume}}, domiciliat(ă) în {{adresa}}, identificat(ă) cu {{act_identitate}}, în calitate de {{calitate}},

cunoscând prevederile art. 326 din Codul penal privind falsul în declarații, declar pe propria răspundere că:

{{continut_declaratie}}

Prezenta declarație este dată pentru a-mi servi la {{scop}}.

Data: {{azi}}

Semnătura: ..............................`
  },
  {
    key: 'acord-marketing', name: 'Acord pentru comunicări comerciale', category: 'GDPR',
    body: `# ACORD PENTRU COMUNICĂRI COMERCIALE

Subsemnatul/Subsemnata {{nume}}, email {{email}}, telefon {{telefon}},

sunt de acord ca {{firma.denumire}} (CUI {{firma.cui}}) să îmi trimită oferte și noutăți despre produsele și serviciile sale, prin:

- [ ] email
- [ ] SMS
- [ ] telefon / WhatsApp

Știu că îmi pot retrage acordul oricând, gratuit, scriind la {{firma.email}} sau prin linkul de dezabonare din fiecare mesaj. Retragerea nu afectează mesajele trimise înainte.

Temei: art. 6 alin. (1) lit. a) din Regulamentul (UE) 2016/679 și Legea 506/2004.

Data: {{azi}}

Semnătura: ..............................`
  },
  {
    key: 'nota-informare-gdpr', name: 'Notă de informare privind datele personale', category: 'GDPR',
    body: `# NOTĂ DE INFORMARE PRIVIND PRELUCRAREA DATELOR PERSONALE
(art. 13 din Regulamentul (UE) 2016/679)

Către: {{nume}}

## Cine prelucrează datele
{{firma.denumire}}, CUI {{firma.cui}}, sediu {{firma.sediu}}, email {{firma.email}}.

## Ce date și de ce
- date de identificare și contact: pentru încheierea și executarea contractului (art. 6 alin. 1 lit. b);
- date de facturare: pentru obligații fiscale și contabile (art. 6 alin. 1 lit. c);
- corespondența: pentru a vă răspunde și pentru apărarea drepturilor noastre (art. 6 alin. 1 lit. f).

## Cât timp
Pe durata contractului și apoi cât cer legile fiscale și contabile; restul datelor, cel mult {{ani_pastrare}} ani de la încetarea relației.

## Cui le transmitem
Furnizorilor care ne ajută (contabilitate, găzduire IT, curierat), doar cât e necesar, și autorităților, când legea o cere.

## Drepturile dumneavoastră
Acces, rectificare, ștergere, restricționare, portabilitate, opoziție. Ne puteți scrie la {{firma.email}}. Aveți dreptul să faceți plângere la ANSPDCP (www.dataprotection.ro).

Am primit un exemplar al acestei note.

Data: {{azi}}

Semnătura: ..............................`
  },
  {
    key: 'oferta-comerciala', name: 'Ofertă comercială', category: 'Comercial',
    body: `# OFERTĂ COMERCIALĂ
nr. {{nr}} din {{azi}}

Către: {{nume}}
În atenția: {{reprezentant}}

Vă mulțumim pentru interes. Vă propunem:

## Ce oferim
{{descriere_oferta}}

## Preț
{{pret}}

## Termen de livrare / execuție
{{termen_livrare}}

## Valabilitate
Oferta este valabilă {{valabilitate_zile}} zile de la data emiterii.

Pentru acceptare, ne puteți răspunde la {{firma.email}} sau {{firma.telefon}}.

Cu stimă,
{{firma.reprezentant}}
{{firma.denumire}}`
  },
  {
    key: 'imputernicire', name: 'Împuternicire', category: 'Declarații',
    body: `# ÎMPUTERNICIRE

Subsemnatul/Subsemnata {{firma.reprezentant}}, în calitate de reprezentant al {{firma.denumire}}, CUI {{firma.cui}}, cu sediul în {{firma.sediu}},

împuternicesc pe {{nume}}, identificat(ă) cu {{act_identitate}},

să reprezinte firma în fața {{institutie}}, pentru: {{actiuni}}.

Împuternicirea este valabilă până la {{valabila_pana}} și poate fi revocată oricând, în scris.

Data: {{azi}}

Semnătura și ștampila (dacă există): ..............................`
  },
  {
    key: 'notificare-plata', name: 'Notificare de plată (somație amiabilă)', category: 'Comercial',
    body: `# NOTIFICARE DE PLATĂ
nr. {{nr}} din {{azi}}

Către: {{nume}}, {{adresa}}

Stimate client,

Vă aducem la cunoștință că factura nr. {{nr_factura}} din {{data_factura}}, în valoare de {{suma}}, scadentă la {{scadenta}}, nu a fost achitată până la această dată.

Vă rugăm să efectuați plata în {{zile_plata}} zile de la primirea notificării, în contul {{firma.iban}} deschis la {{firma.banca}}.

Dacă ați efectuat deja plata, vă rugăm să ignorați acest mesaj și să ne trimiteți dovada la {{firma.email}}.

În lipsa plății, ne rezervăm dreptul de a recupera suma pe cale legală, inclusiv prin procedura somației de plată (art. 1014 și urm. din Codul de procedură civilă), cu cheltuielile aferente.

Cu stimă,
{{firma.denumire}}`
  },
  {
    key: 'nda', name: 'Acord de confidențialitate', category: 'Contracte',
    body: `# ACORD DE CONFIDENȚIALITATE
nr. {{nr}} din {{azi}}

Între {{firma.denumire}}, CUI {{firma.cui}}, reprezentată de {{firma.reprezentant}},

și {{nume}}, CUI/CNP {{cui}}, reprezentată de {{reprezentant}},

## 1. Scop
Părțile își vor comunica informații confidențiale în legătură cu: {{scop}}.

## 2. Ce este confidențial
Orice informație comercială, tehnică sau financiară primită de la cealaltă parte, marcată sau nu ca fiind confidențială, cu excepția celor publice.

## 3. Obligații
- informațiile se folosesc doar pentru scopul de mai sus;
- nu se transmit terților fără acord scris;
- se returnează sau se distrug la cerere.

## 4. Durată
Obligația de confidențialitate durează {{ani}} ani de la semnare.

## 5. Încălcare
Partea care încalcă acordul răspunde pentru prejudiciul produs.

[[semnaturi]]`
  },
  {
    key: 'formular-retragere', name: 'Formular de retragere din contract (consumatori)', category: 'Declarații',
    body: `# FORMULAR DE RETRAGERE
(OUG nr. 34/2014, anexa nr. 1, partea B)

Către: {{firma.denumire}}, {{firma.sediu}}, {{firma.email}}

Vă informez prin prezenta cu privire la retragerea mea din contractul referitor la vânzarea următoarelor produse / prestarea următoarelor servicii: {{produse}}

Comandate la data: {{data_comanda}} / primite la data: {{data_primire}}

Numele consumatorului: {{nume}}

Adresa consumatorului: {{adresa}}

Data: {{azi}}

Semnătura (doar dacă formularul e pe hârtie): ..............................`
  },

  // =========================================================================
  // PACHET COMPLET ACTE PENTRU AUTOMATIZĂRI, BOT WHATSAPP, AI & INTEGRĂRI RO
  // =========================================================================
  {
    key: 'adeverinta-salariat',
    name: 'Adeverință de salariat (bancă / medic / instituții)',
    category: 'Resurse Umane',
    body: `# ADEVERINȚĂ DE SALARIAT
nr. {{nr}} din {{azi}}

Prin prezenta, societatea {{firma.denumire}}, cu sediul în {{firma.sediu}}, CUI {{firma.cui}}, reprezentată legal de {{firma.reprezentant}},

ADEVERIM că domnul / doamna {{nume}}, identificat(ă) cu {{act_identitate}}, este angajat(ă) al(a) societății noastre în funcția de {{functie}}, începând cu data de {{data_angajare}}, cu contract individual de muncă pe perioadă {{durata_cim}}.

Prezenta adeverință se eliberează pentru a-i servi la {{scop}}.

Data: {{azi}}
{{firma.denumire}}
Reprezentant legal: {{firma.reprezentant}}
Semnătura: ..............................`
  },
  {
    key: 'cerere-concediu',
    name: 'Cerere de concediu de odihnă',
    category: 'Resurse Umane',
    body: `# CERERE DE CONCEDIU DE ODIHNĂ

Către conducerea {{firma.denumire}} (CUI {{firma.cui}})

Subsemnatul / Subsemnata {{nume}}, angajat(ă) în funcția de {{functie}}, vă rog să îmi aprobați efectuarea concediului de odihnă aferent anului curent pentru un număr de {{nr_zile}} zile lucrătoare, în perioada {{perioada}}.

Pe durata absenței, atribuțiile curente vor fi preluate de {{inlocuitor}}.

Data: {{azi}}

Semnătura angajat: ..............................
Aprobat conducere ({{firma.reprezentant}}): ..............................`
  },
  {
    key: 'ordin-deplasare',
    name: 'Ordin de deplasare (Delegație)',
    category: 'Administrativ',
    body: `# ORDIN DE DEPLASARE (DELEGAȚIE)
nr. {{nr}} din {{azi}}

Societatea: {{firma.denumire}} | CUI: {{firma.cui}} | Sediu: {{firma.sediu}}

Domnul / Doamna {{nume}}, având funcția de {{functie}}, identificat(ă) cu {{act_identitate}}, este delegat(ă) în localitatea {{destinatie}} în perioada {{perioada}}.

## Scopul deplasării
{{scop}}

## Mijloc de transport
{{transport}}

Data emiterii: {{azi}}
Reprezentant legal ({{firma.reprezentant}}): ..............................`
  },
  {
    key: 'notificare-legea-9',
    name: 'Notificare instituție publică — Legea 9/2023 („Fără dosar cu șină”)',
    category: 'Administrativ',
    body: `# NOTIFICARE DE SOLUȚIONARE ÎN TERMEN LEGAL
(Temei: Legea nr. 9/2023 „fără dosar cu șină”, OUG nr. 38/2015, Legea nr. 554/2004)
nr. {{nr}} din {{azi}}

Către: {{institutie}}
În atenția Conducătorului Instituției

Subscrisa {{firma.denumire}}, CUI {{firma.cui}}, sediu {{firma.sediu}}, reprezentată de {{firma.reprezentant}}, referitor la solicitarea / dosarul nr. {{nr_dosar}}, vă solicităm soluționarea în termenul legal și comunicarea răspunsului electronic la {{firma.email}}, având în vedere:

1. Legea nr. 9/2023 interzice instituțiilor publice să solicite copii pe hârtie după acte emise de alte instituții publice sau dosare cu șină și obligă la acceptarea documentelor transmise electronic.
2. OUG nr. 38/2015 obligă instituțiile publice să proceseze cererile depuse electronic.
3. Conform Legii nr. 554/2004 (Art. 7, 18, 24), depășirea termenului legal de 30 de zile dă dreptul solicitantului de a se adresa instanței de contencios administrativ.

Vă rugăm să ne comunicați stadiul oficial în termen de {{zile_raspuns}} zile lucrătoare.

Cu stimă,
{{firma.denumire}} — {{firma.reprezentant}}
Semnătura: ..............................`
  },
  {
    key: 'contract-automatizare',
    name: 'Contract Implementare Automatizare, Bot & Mentenanță SLA',
    category: 'Automatizări',
    body: `# CONTRACT DE IMPLEMENTARE AUTOMATIZARE, BOT & MENTENANȚĂ
nr. {{nr}} din {{azi}}

## 1. Părțile
{{firma.denumire}}, cu sediul în {{firma.sediu}}, CUI {{firma.cui}}, Nr. Reg. Com. {{firma.regCom}}, IBAN {{firma.iban}}, reprezentată de {{firma.reprezentant}}, email {{firma.email}}, în calitate de PRESTATOR,

și

{{nume}}, cu sediul în {{adresa}}, CUI {{cui}}, reprezentată de {{reprezentant}}, email {{email}}, telefon {{telefon}}, website {{site_web}}, în calitate de BENEFICIAR.

## 2. Obiectul contractului (Automatizări & Sisteme Livrate)
Prestatorul proiectează, configurează, testează și predă Beneficiarului sistemul de automatizare: {{tip_automatizare}} ({{obiect}}).

Componentele incluse:
- configurare fluxuri automate (n8n / API / Webhook) și integrări: {{integrari_incluse}};
- configurare mesaje standard, reguli de escaladare către operator uman și notificări de eroare;
- testare live împreună cu Beneficiarul și ghid scurt de utilizare.

## 3. Preț implementare (Setup) și Abonament Mentenanță (MRR)
- Taxă unică de implementare (Setup): {{pret}}. Plata se face în {{termen_plata}} zile de la emiterea facturii (avans minim 50% înainte de începerea configurării, diferența la predare).
- Abonament lunar de mentenanță, monitorizare și suport tehnic (MRR): {{abonament_mrr}} / lună, scadent lunar pe baza facturii emise de Prestator.
- Costurile directe ale terților (abonament număr telefon SIM/eSIM, taxe mesaje Meta WhatsApp Business API după pragul gratuit, abonament SmartBill/Oblio, găzduire VPS pe numele Beneficiarului) se achită direct de Beneficiar către furnizorii respectivi.

## 4. Proprietate, Conturi și Licențe Terți
- Conturile operaționale (Meta Business Manager, Google Calendar, domeniu, SmartBill/Oblio, VPS dedicat) sunt deschise pe numele Beneficiarului, Prestatorul primind acces de administrare tehnică pe durata contractului.
- Aplicațiile cu licență restrictivă (ex: n8n / ERP) se instalează exclusiv pe instanța/contul Beneficiarului.

## 5. Scut SLA și Obligațiile Beneficiarului
- Beneficiarul furnizează în maximum 3 zile lucrătoare accesele, numărul dedicat de programări, lista de servicii, orarul și aprobările necesare. Întârzierile Beneficiarului îngheață automat termenul de livrare (SLA intern).
- Prestatorul nu răspunde pentru întreruperi temporare cauzate de platforme terțe (Meta/WhatsApp, Google, ANAF, curieri, furnizori internet) sau de modificări neautorizate făcute de Beneficiar în setări.

## 6. Protecția Datelor și Transparență AI
Prelucrarea datelor cu caracter personal este guvernată de Acordul de Prelucrare a Datelor (DPA Art. 28 GDPR), anexă obligatorie la prezentul contract. Beneficiarul are obligația de a afișa Nota de Transparență AI și Termenii de programare pe site și în primul mesaj al botului.

## 7. Durată, Încetare și Litigii
Contractul este valabil pe durată nedeterminată pentru mentenanță, cu preaviz de {{preaviz}} zile. Întârzierea la plată cu peste 10 zile suspendă automat mentenanța și fluxurile găzduite. Litigiile se soluționează amiabil sau de instanțele de la sediul Prestatorului.

[[semnaturi]]`
  },
  {
    key: 'dpa-gdpr-art28',
    name: 'Acord Prelucrare Date Personale — DPA (Art. 28 GDPR)',
    category: 'Automatizări',
    body: `# ACORD DE PRELUCRARE A DATELOR CU CARACTER PERSONAL (DPA)
Anexă la Contractul nr. {{nr}} din {{azi}} — conform Art. 28 din Regulamentul (UE) 2016/679 (GDPR)

## 1. Rolurile Părților
- OPERATOR DE DATE: {{nume}}, CUI {{cui}}, sediu {{adresa}}, reprezentată de {{reprezentant}}, email {{email}}.
- ÎMPUTERNICIT (PROCESATOR): {{firma.denumire}}, CUI {{firma.cui}}, sediu {{firma.sediu}}, reprezentată de {{firma.reprezentant}}, email {{firma.email}}.

## 2. Obiectul, Scopul și Durata Prelucrării
Împuternicitul prelucrează date cu caracter personal exclusiv în numele Operatorului și doar pe baza instrucțiunilor documentate ale acestuia, pentru funcționarea și mentenanța automatizării: {{tip_automatizare}}.

Durata prelucrării coincide cu durata contractului de servicii și mentenanță.

## 3. Categorii de Persoane Vizate și Date Prelucrate
- Persoane vizate: clienți finali, potențiali clienți (lead-uri), angajați/operatori ai {{nume}}.
- Categorii de date: nume, prenume, număr de telefon, adresă de email, data/ora programării, serviciul ales, istoric mesaje de programare/solicitări, date facturare (CUI, adresă).
- Restricție date sensibile (Art. 9 GDPR): NU se transmit și NU se stochează diagnostice medicale, rezultate de analize sau date biometrice prin boți WhatsApp/AI fără anexă dedicată și măsuri suplimentare.

## 4. Sub-împuterniciți Autorizați
Operatorul {{nume}} autorizează utilizarea următorilor sub-împuterniciți tehnici (după caz, în funcție de automatizarea activată):
- Meta Platforms Ireland Ltd. (WhatsApp Business Cloud API — mesagerie oficială);
- Google Ireland Ltd. (Google Calendar / Workspace / Gmail — sincronizare programări);
- Furnizor găzduire VPS în Spațiul Economic European (UE — ex: Hetzner / Render / Cloudflare);
- Furnizori locali autorizați de Operator (SmartBill / Oblio / FGO / Curieri RO), conform integrărilor: {{integrari_incluse}}.

## 5. Obligațiile Împuternicitului ({{firma.denumire}})
- Asigură confidențialitatea persoanelor autorizate să acceseze datele;
- Implementează măsuri tehnice și organizatorice adecvate (criptare HTTPS/TLS, acces pe roluri, chei API stocate securizat, backup controlat, loguri de audit);
- Notifică Operatorul {{nume}} fără întârzieri nejustificate (în max. 48 de ore) în cazul detectării unei breșe de securitate a datelor;
- Asistă Operatorul la cererile persoanelor vizate (acces, rectificare, ștergere — „dreptul de a fi uitat”);
- La încetarea contractului, șterge sau returnează Operatorului toate datele personale stocate pe sistemele Împuternicitului în termen de 15 zile.

## 6. Obligațiile Operatorului ({{nume}})
Operatorul garantează că are temei legal valid (Art. 6 GDPR — executare contract sau consimțământ explicit opt-in) pentru colectarea și contactarea clienților săi, a actualizat Politica de Confidențialitate de pe site-ul {{site_web}} și respectă cererile de dezabonare („STOP”).

[[semnaturi]]`
  },
  {
    key: 'nota-transparenta-ai',
    name: 'Notă Transparență AI & Asistent Automat (EU AI Act Art. 50)',
    category: 'Automatizări',
    body: `# NOTĂ DE TRANSPARENȚĂ AI & INTERACȚIUNE CU ASISTENT AUTOMAT
Conform Art. 50 din Regulamentul (UE) 2024/1689 (EU AI Act) & GDPR
Valabilă pentru: {{nume}} (CUI {{cui}}) · Website: {{site_web}} · Data: {{azi}}

## 1. Informare Transparentă privind Sistemul Automat / AI
{{nume}} utilizează sisteme software automatizate și/sau asistenți bazați pe inteligență artificială (canal: {{canal_bot}}, număr/adresă: {{numar_whatsapp}}) pentru a răspunde rapid solicitărilor, a oferi informații orientative și a gestiona programările.

## 2. Mesaj Obligatoriu de Bun-Venit (de afișat la începutul fiecărei conversații)
„Bună! Sunt asistentul automat al {{nume}}. Te pot ajuta rapid cu o programare sau informații despre servicii. Dacă preferi să discuți direct cu un coleg, scrie oricând OPERATOR sau sună la {{telefon}}.”

## 3. Ce Poate și Ce NU Poate Face Asistentul Automat
- Poate verifica disponibilitatea, propune intervale orare, confirma/reprograma și trimite remindere automate.
- NU ia decizii cu efect juridic automat fără confirmare umană, NU oferă sfaturi medicale, juridice sau financiare cu caracter definitiv.
- Informațiile generate automat au rol orientativ; oferta finală, prețul ferm și programarea definitivă sunt supuse confirmării de către personalul {{nume}}.

## 4. Dreptul la Intervenție Umană
Orice utilizator poate solicita în orice moment preluarea conversației de către un reprezentant uman al {{nume}}, scriind „OPERATOR” / „OM” sau contactând direct firma la telefon {{telefon}} ori email {{email}}.

## 5. Protecția Datelor în Conversații
Nu introduceți în chat date bancare (număr card, CVV), CNP-uri sau informații medicale sensibile. Datele de contact și programare sunt prelucrate de {{nume}} conform Politicii de Confidențialitate afișate pe {{site_web}}.

Aprobat pentru publicare de către Operator: {{nume}} ({{reprezentant}}), la data {{azi}}.

Semnătura beneficiar: ..............................`
  },
  {
    key: 'termeni-automatizare-whatsapp',
    name: 'Termeni & Politică Programări Automate WhatsApp / SMS (Opt-In)',
    category: 'Automatizări',
    body: `# TERMENI, CONDIȚII & POLITICĂ PROGRAMĂRI AUTOMATE WHATSAPP / SMS
Document oficial pentru clienții {{nume}} (CUI {{cui}}, sediu {{adresa}})
Data intrării în vigoare: {{azi}} · Website: {{site_web}}

## 1. Cum Funcționează Serviciul de Programări Automate
{{nume}} pune la dispoziția clienților un sistem automat de programare și informare prin {{canal_bot}} (număr oficial: {{numar_whatsapp}}) și/sau formular online pe {{site_web}}.

## 2. Ce Mesaje Veți Primi (Temei Legal)
- Mesaje tranzacționale (temei: executarea solicitării/contractului — Art. 6 alin. 1 lit. b GDPR): confirmare programare, reminder automat cu 24h și/sau 2h înainte, notificare reprogramare sau anulare.
- Mesaje promoționale / oferte comerciale (temei: consimțământ explicit Opt-In — Art. 6 alin. 1 lit. a GDPR & Legea 506/2004): se trimit EXCLUSIV clienților care au bifat sau transmis în mod expres acordul.

## 3. Dezabonare Instantă („STOP”)
Clientul se poate dezabona oricând, gratuit, de la mesajele automate sau promoționale trimițând simplu cuvântul STOP pe WhatsApp la {{numar_whatsapp}} sau un email la {{email}}. Sistemul blochează automat trimiterea viitoarelor mesaje comerciale.

## 4. Reguli de Anulare și Reprogramare
Programările pot fi anulate sau reprogramate cu cel puțin 4 ore înainte, direct din mesajul de confirmare/reminder sau telefonic la {{telefon}}.

## 5. Program de Funcționare și Limitare Răspundere
Asistentul automat preia solicitări 24/7. Solicitările care necesită intervenție umană sunt preluate de echipa {{nume}} în timpul programului de lucru: {{orar_firma}}.

## 6. Reclamații și Contact Operator
Operator: {{nume}}, CUI {{cui}}, adresă {{adresa}}, telefon {{telefon}}, email {{email}}. Consumatorii pot apela la ANPC (www.anpc.ro / SAL) și platforma europeană SOL (ec.europa.eu/consumers/odr).

Aprobat spre publicare de {{nume}} ({{reprezentant}}) — {{azi}}.`
  },
  {
    key: 'anexa-date-medicale-art9',
    name: 'Anexă Specială Date Medicale / Sensibile (Art. 9 GDPR — Clinici)',
    category: 'Automatizări',
    body: `# ANEXĂ SPECIALĂ PRIVIND DATELE MEDICALE & SENSIBILE (ART. 9 GDPR)
Anexă obligatorie la Contractul & DPA nr. {{nr}} din {{azi}}
Între {{firma.denumire}} (Împuternicit) și {{nume}} (Operator — Unitate Medicală / Clinică / Cabinet)

## 1. Principiul Minimizării Stricte pe Canalele Automate
Întrucât {{nume}} (CUI {{cui}}) prelucrează date privind sănătatea (categorii speciale conform Art. 9 din Regulamentul UE 2016/679), părțile stabilesc reguli stricte pentru sistemul de automatizare {{tip_automatizare}}:

## 2. Date PERMISE în Botul WhatsApp / Formularul de Programare
Sistemul automat colectează și procesează STRICT date administrative de programare:
- Nume și prenume pacient;
- Număr de telefon / email de contact;
- Specialitate / tip serviciu general (ex: „Consultație”, „Igienizare”, „Control”) și medic/cabinet;
- Data și ora programării, status confirmare/anulare.

## 3. Date STRICT INTERZISE în Botul WhatsApp / LLM Extern
Este interzisă solicitarea, colectarea automată sau transmiterea către API-uri terțe de inteligență artificială a următoarelor date:
- diagnostice medicale, scrisori medicale, bilete de trimitere, rezultate de analize sau radiografii;
- simptomatologie detaliată, istoricul bolilor, medicație sau CNP pacient în chat-ul deschis.

## 4. Mesaj Obligatoriu de Avertizare Pacienți
Botul va include avertizarea: „Pentru confidențialitatea datelor dumneavoastră medicale, vă rugăm să NU trimiteți analize, rețete, radiografii sau diagnostice în acest chat. Aici stabilim doar data și ora programării.”

## 5. Răspunderea Operatorului Medical
{{nume}} rămâne exclusiv responsabilă de gestionarea dosarului medical în software-ul medical autorizat al clinicii, de obținerea consimțământului informat al pacientului și de desemnarea DPO (dacă este aplicabil conform volumului de pacienți).

[[semnaturi]]`
  },
  {
    key: 'anexa-acces-api-local',
    name: 'Anexă Acces API, Facturare e-Factura & Integrare Locală',
    category: 'Automatizări',
    body: `# ANEXĂ TEHNICĂ: ACCES API, FACTURARE e-FACTURA & INTEGRARE LOCALĂ
Anexă la Contractul nr. {{nr}} din {{azi}}
Prestator: {{firma.denumire}} (CUI {{firma.cui}}) · Beneficiar: {{nume}} (CUI {{cui}})

## 1. Sisteme și Chei API Conectate
Beneficiarul {{nume}} autorizează Prestatorul să configureze și să mențină conexiunile tehnice pentru: {{integrari_incluse}}.

## 2. Securitatea Credențialelor și Rotația Cheilor
- Cheile API, token-urile și parolele de integrare sunt stocate exclusiv în variabile de mediu criptate (Environment / .env protejat), niciodată în cod public.
- Beneficiarul se obligă să nu distribuie cheile terților neautorizați și să notifice imediat Prestatorul dacă schimbă parolele conturilor (SmartBill, Oblio, FGO, Curier, Google, Meta), fapt care necesită actualizarea conexiunii.

## 3. Reguli pentru Integrări Locale (Sediul Beneficiarului)
Dacă automatizarea include echipamente din sediul {{nume}} (imprimantă termică AWB, folder export CSV/Saga/WinMentor, mini-PC/agent local prin Cloudflare Tunnel sau Tailscale):
- Conexiunea se face exclusiv prin tunel criptat outbound (fără deschiderea de porturi publice nesecurizate în routerul Beneficiarului);
- Beneficiarul asigură alimentarea electrică și conexiunea la internet a echipamentului local.

## 4. Interdicție Privind Memoria Fiscală (Case de Marcat / POS)
Prestatorul NU intervine asupra memoriei fiscale sau firmware-ului aparatelor de marcat electronice fiscale (AMEF). Integrarea fiscală/e-Factura se realizează exclusiv prin API-urile oficiale ale platformelor autorizate ale Beneficiarului (ex: SmartBill, Oblio, FGO) și ale SPV ANAF.

## 5. Validarea Contabilă
Beneficiarul și contabilul {{nume}} rămân responsabili de verificarea cotelor de TVA, a seriilor de facturi și a transmiterilor finale în RO e-Factura.

[[semnaturi]]`
  },
  {
    key: 'anexa-conformitate-reclame-anpc',
    name: 'Anexă Conformitate Reclame Video & Ads (Legea 363/2007 ANPC)',
    category: 'Automatizări',
    body: `# DECLARAȚIE & ANEXĂ DE CONFORMITATE PUBLICITATE ȘI RECLAME VIDEO
Anexă la Contractul nr. {{nr}} din {{azi}}
Prestator: {{firma.denumire}} · Beneficiar: {{nume}} (CUI {{cui}})

## 1. Conformitatea cu Legislația Publicității (România / UE)
Pentru materialele video, textele de promovare, ofertele și campaniile create pentru {{nume}}, părțile convin respectarea strictă a:
- Legii nr. 363/2007 privind combaterea practicilor incorecte ale comercianților (ANPC);
- Legii nr. 158/2008 privind publicitatea înșelătoare și publicitatea comparativă;
- OG nr. 99/2000 & Directivei (UE) 2019/2161 Omnibus (afișarea celui mai mic preț din ultimele 30 de zile la orice reducere de preț).

## 2. Responsabilitatea Beneficiarului ({{nume}})
Beneficiarul aprobă textele finale înainte de publicare și declară pe propria răspundere că:
- prețurile, reducerile, prețul de referință (ultimele 30 de zile), perioadele de campanie și disponibilitatea stocului/locurilor sunt reale și verificabile;
- deține drepturile de autor și acordul persoanelor care apar în fotografiile sau clipurile din locația proprie furnizate către Prestator;
- nu solicită publicarea de afirmații medicale neprobate, garanții false („100% garantat”) sau urgență artificială („doar azi”).

## 3. Licențe Media & B-Roll Furnizate de Prestator
Clipurile stock (Pixabay / Coverr / Pexels) și imaginile Openverse integrate de {{firma.denumire}} sunt selectate din biblioteci cu licență comercială liberă.

[[semnaturi]]`
  },
  {
    key: 'pv-predare-automatizare',
    name: 'Proces-Verbal Predare-Primire & Testare Live Automatizare',
    category: 'Automatizări',
    body: `# PROCES-VERBAL DE PREDARE-PRIMIRE & ACCEPTANȚĂ AUTOMATIZARE
nr. {{nr}} din {{azi}} · Localitatea: {{localitate}}

Între {{firma.denumire}} (CUI {{firma.cui}}, reprezentată de {{firma.reprezentant}}), în calitate de PRESTATOR,

și {{nume}} (CUI {{cui}}, sediu {{adresa}}, reprezentată de {{reprezentant}}), în calitate de BENEFICIAR.

## 1. Sistemul Predat
Automatizare livrată: {{tip_automatizare}}
Canale / Integrări active: {{integrari_incluse}} · Număr/Cont oficial: {{numar_whatsapp}} · Website: {{site_web}}

## 2. Verificări și Teste Live Efectuate Împreună
Beneficiarul confirmă testarea funcțională a următoarelor scenarii la data {{azi}}:
- [x] Mesaj de bun-venit cu mențiune transparentă de asistent automat (EU AI Act Art. 50);
- [x] Flux complet de colectare solicitare / programare și înregistrare automată în Calendar / CRM;
- [x] Escaladare corectă către operator uman (comanda „OPERATOR” / număr telefon {{telefon}});
- [x] Verificare notificări eroare, dezabonare „STOP” și link Politică GDPR / Termeni;
- [x] Predare accese conturi și ghid scurt de utilizare zilnică.

## 3. Acceptanță și Pornire Mentenanță
Beneficiarul {{nume}} declară că automatizarea a fost testată și recepționată fără obiecții. Începând cu data {{azi}} se activează abonamentul lunar de mentenanță ({{abonament_mrr}} / lună) conform contractului.

[[semnaturi]]`
  },
  {
    key: 'anexa-secret-profesional',
    name: 'Anexă Secret Profesional & Sub-Clienți (Contabili, Avocați, Notari, Brokeri)',
    category: 'Automatizări',
    body: `# ANEXĂ SPECIALĂ PRIVIND SECRETUL PROFESIONAL & DATELE SUB-CLIENȚILOR
Anexă obligatorie la Contractul & DPA nr. {{nr}} din {{azi}}
Temei: Legea 51/1995 (avocatură), Legea 36/1995 (notariat), OG 65/1994 (contabilitate/CECCAR), GDPR Art. 28 & 32
Prestator: {{firma.denumire}} (CUI {{firma.cui}}) · Beneficiar: {{nume}} (CUI {{cui}})

## 1. Izolarea Strictă a Documentelor Supuse Secretului Profesional
Întrucât {{nume}} reprezintă și gestionează datele financiare, fiscale, juridice sau de asigurare ale propriilor clienți (sub-clienți), părțile stabilesc următoarele garanții obligatorii pentru automatizarea {{tip_automatizare}}:

## 2. Regula „Zero AI Extern pe Dosare Confidențiale”
- Documentele contabile, contractele clienților, actele notariale, cărțile de identitate, dosarele din instanță și polițele NU se transmit către modele AI gratuite sau neautorizate în scop de antrenare.
- Fluxurile de automatizare ({{integrari_incluse}}) procesează strict metadate operaționale (termen scadent, nume firmă/dosar, status încărcare documente, link securizat Google Drive / Portal pe contul Beneficiarului).

## 3. Infrastructură pe Contul Beneficiarului
Stocarea documentelor clienților finali (Google Drive / VPS UE / Portal) se realizează exclusiv pe conturile deținute și controlate de {{nume}}, cu autentificare 2FA activă și acces nominal limitat al Prestatorului doar pe durata mentenanței.

## 4. Clauză de Sub-Împuternicire & Confidențialitate Absolută
{{firma.denumire}} și personalul său se obligă la păstrarea confidențialității absolute asupra oricăror date ale sub-clienților la care ar putea avea acces accidental în timpul configurării tehnice, pe toată durata contractului și încă 5 ani după încetare.

[[semnaturi]]`
  }
];

/**
 * Pachete complete de acte obligatorii în funcție de automatizarea vândută clientului.
 */
const AUTOMATION_DOC_PACKS = [
  {
    id: 'bot-whatsapp-programari',
    name: 'Bot WhatsApp Programări + Google Calendar',
    description: 'Pachet complet pentru saloane, service-uri auto, birouri, HoReCa (Contract + DPA GDPR + Transparență AI + Termeni WhatsApp Opt-In + PV Predare).',
    defaultTip: 'Bot WhatsApp Programări Automate + Sincronizare Google Calendar & Remindere',
    defaultIntegrari: 'Meta WhatsApp Cloud API, n8n, Google Calendar, Notificări Reminder 24h/2h',
    defaultCanal: 'WhatsApp Business Oficial (Meta Cloud API)',
    defaultPret: '2.500 RON (setup unic)',
    defaultMrr: '350 RON',
    docs: ['contract-automatizare', 'dpa-gdpr-art28', 'nota-transparenta-ai', 'termeni-automatizare-whatsapp', 'pv-predare-automatizare']
  },
  {
    id: 'bot-clinica-medicala',
    name: 'Bot Programări Clinică Medicală / Stomatologie (Art. 9 GDPR)',
    description: 'Include toate actele de programare WhatsApp PLUS Anexa Specială Date Medicale / Sensibile Art. 9 GDPR.',
    defaultTip: 'Sistem Programări Automate WhatsApp pentru Clinică Medicală (cu protecție Art. 9 GDPR)',
    defaultIntegrari: 'Meta WhatsApp Cloud API, n8n, Google Calendar Cabinete, Avertizare Anti-Date Medicale',
    defaultCanal: 'WhatsApp Business Oficial (strict programări administrative)',
    defaultPret: '3.200 RON (setup unic)',
    defaultMrr: '450 RON',
    docs: ['contract-automatizare', 'dpa-gdpr-art28', 'anexa-date-medicale-art9', 'nota-transparenta-ai', 'termeni-automatizare-whatsapp', 'pv-predare-automatizare']
  },
  {
    id: 'automatizare-facturare-local',
    name: 'Automatizare Facturare, RO e-Factura, AWB & Integrare Locală',
    description: 'Pentru magazine online, depozite și firme cu SmartBill/Oblio, curieri (FAN/Sameday) sau imprimantă/soft local prin tunel securizat.',
    defaultTip: 'Automatizare Facturare + RO e-Factura + Generare AWB Curier & Sincronizare CRM',
    defaultIntegrari: 'n8n, SmartBill / Oblio (RO e-Factura), FAN Courier / Sameday, Cloudflare Tunnel (dacă e local)',
    defaultCanal: 'Automatizare Backend API / Webhook',
    defaultPret: '2.200 RON (setup unic)',
    defaultMrr: '300 RON',
    docs: ['contract-automatizare', 'dpa-gdpr-art28', 'anexa-acces-api-local', 'pv-predare-automatizare']
  },
  {
    id: 'ai-chatbot-site',
    name: 'Asistent AI / Chatbot Site Web & Calificare Lead-uri',
    description: 'Pentru site-uri cu widget AI / formular inteligent de calificare lead-uri și redirecționare automată în CRM + WhatsApp.',
    defaultTip: 'Asistent AI Web & Calificare Automată Lead-uri + Notificări Instant',
    defaultIntegrari: 'Widget Site Web, API AI (Gemini/OpenAI), Webhook CRM Atelier Web, Email/Telegram',
    defaultCanal: 'Chat Web pe site-ul clientului',
    defaultPret: '1.900 RON (setup unic)',
    defaultMrr: '300 RON',
    docs: ['contract-automatizare', 'dpa-gdpr-art28', 'nota-transparenta-ai', 'nota-informare-gdpr', 'pv-predare-automatizare']
  },
  {
    id: 'reprezentare-clienti-b2b',
    name: 'Contabili, Avocați, Notari, Brokeri & Consultanți (Secret Profesional)',
    description: 'Pachet complet B2B2B pentru profesii care reprezintă clienți: Contract + DPA Art. 28 + Anexă Secret Profesional & Sub-Clienți + Transparență AI + PV Predare.',
    defaultTip: 'Sistem Automat Colectare Acte / Alerte Termene & Reînnoiri Clienți (cu protecție Secret Profesional)',
    defaultIntegrari: 'Meta WhatsApp Cloud API, n8n pe VPS/Cont Client, Google Drive/Calendar, Alerte Cron Termene',
    defaultCanal: 'WhatsApp Business Oficial + Link Securizat Upload',
    defaultPret: '1.900 RON (setup unic)',
    defaultMrr: '350 RON',
    docs: ['contract-automatizare', 'dpa-gdpr-art28', 'anexa-secret-profesional', 'nota-transparenta-ai', 'pv-predare-automatizare']
  },
  {
    id: 'studio-reclame-video',
    name: 'Producție Reclame Video Minimaliste & Campanii Ads (ANPC)',
    description: 'Contract + Declarație Conformitate Reclame ANPC (Legea 363/2007 & Omnibus 30 zile) + Acord Marketing + PV Predare.',
    defaultTip: 'Producție Reclame Video Minimaliste HD & Audit Conformitate Publicitate ANPC',
    defaultIntegrari: 'Studio Reclame Video, Audit Legea 363/2007, Licențe B-Roll comerciale',
    defaultCanal: 'Reels / TikTok / Meta Ads / Site Web',
    defaultPret: '1.500 RON',
    defaultMrr: '400 RON',
    docs: ['contract-prestari', 'anexa-conformitate-reclame-anpc', 'acord-marketing', 'pv-predare-primire']
  }
];

const CLIENT_PORTAL_DOC_KEYS = [
  'imputernicire',
  'adeverinta-salariat',
  'cerere-concediu',
  'pv-predare-primire',
  'oferta-comerciala',
  'notificare-plata',
  'notificare-legea-9',
  'ordin-deplasare',
  'acord-marketing',
  'nota-informare-gdpr'
];

const byKey = k => SABLOANE.find(s => s.key === k);
const packById = id => AUTOMATION_DOC_PACKS.find(p => p.id === id);
module.exports = { SABLOANE, AUTOMATION_DOC_PACKS, CLIENT_PORTAL_DOC_KEYS, byKey, packById, VERSION };
