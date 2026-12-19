'use strict';
// Biblioteca de acte tip, comună aplicației mamă și Constructorului CRM.
// Sintaxă: „# ” titlu, „## ” subtitlu, „- ” listă, rând gol = paragraf nou, [[semnaturi]] = bloc semnături.
// {{camp}} = câmp din înregistrare; {{firma.x}} = datele firmei care emite actul; {{azi}}, {{nr}}, {{localitate}}.
// Câmpurile care nu există în înregistrare sunt cerute la generare; ce rămâne gol apare ca linie punctată.
// Sunt modele orientative: textul final trebuie verificat de un jurist pentru situații speciale.

const VERSION = '2026.11.1';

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
  }
];

const byKey = k => SABLOANE.find(s => s.key === k);
module.exports = { SABLOANE, byKey, VERSION };
