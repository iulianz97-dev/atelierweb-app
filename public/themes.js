// Teme predefinite în limba română, șabloane de domeniu și aplicații de bază

window.ATELIER_THEMES = [
  {
    id: 'editorial-minimalist',
    name: 'Editorial Minimalist',
    description: 'Alb pur, piatră caldă și linii fine negre. Estetică de galerie & studio.',
    isDark: false,
    colors: {
      bg: '#F6F5F2',
      surface: '#FFFFFF',
      surfaceAlt: '#ECE9E4',
      text: '#141414',
      muted: '#66615B',
      border: '#DCD8D1',
      accent: '#181818',
      accentContrast: '#FFFFFF',
      heroBg: 'linear-gradient(180deg, #FFFFFF 0%, #F6F5F2 100%)'
    },
    defaultFont: 'editorial'
  },
  {
    id: 'nordic-curat',
    name: 'Nordic Curat',
    description: 'Aerisit, alb curat și albastru ardezie. Ideal pentru cabinete și servicii.',
    isDark: false,
    colors: {
      bg: '#f8fafc',
      surface: '#ffffff',
      surfaceAlt: '#f1f5f9',
      text: '#0f172a',
      muted: '#475569',
      border: '#e2e8f0',
      accent: '#2563eb',
      accentContrast: '#ffffff',
      heroBg: 'linear-gradient(135deg, #eff6ff 0%, #f8fafc 60%, #e0f2fe 100%)'
    },
    defaultFont: 'modern'
  },
  {
    id: 'noapte-digitala',
    name: 'Noapte Digitală',
    description: 'Mod întunecat modern cu accente cyan și tehnice. Perfect pentru IT și agenții.',
    isDark: true,
    colors: {
      bg: '#090d16',
      surface: '#111827',
      surfaceAlt: '#162033',
      text: '#f8fafc',
      muted: '#94a3b8',
      border: '#1f2937',
      accent: '#06b6d4',
      accentContrast: '#06121a',
      heroBg: 'radial-gradient(circle at 20% 20%, rgba(6,182,212,0.18), transparent 45%), linear-gradient(160deg, #090d16 0%, #0f172a 100%)'
    },
    defaultFont: 'tehnic'
  },
  {
    id: 'pamant-cald',
    name: 'Pământ Cald',
    description: 'Tonuri calde de crem, nisip și teracotă. Potrivit pentru restaurante și ateliere.',
    isDark: false,
    colors: {
      bg: '#faf6f1',
      surface: '#ffffff',
      surfaceAlt: '#f3ebe1',
      text: '#29201a',
      muted: '#6b5a4e',
      border: '#e6d9ca',
      accent: '#c2410c',
      accentContrast: '#ffffff',
      heroBg: 'linear-gradient(135deg, #fff7ed 0%, #faf6f1 55%, #f3e8d8 100%)'
    },
    defaultFont: 'editorial'
  },
  {
    id: 'auriu-regal',
    name: 'Auriu Regal',
    description: 'Antracit rafinat cu detalii aurii. Creat pentru saloane, avocatură și branduri premium.',
    isDark: true,
    colors: {
      bg: '#121110',
      surface: '#1c1a17',
      surfaceAlt: '#24211d',
      text: '#f7f3eb',
      muted: '#b4aa9a',
      border: '#332e27',
      accent: '#d4a853',
      accentContrast: '#16130e',
      heroBg: 'radial-gradient(circle at 80% 10%, rgba(212,168,83,0.16), transparent 45%), linear-gradient(160deg, #121110 0%, #1d1a16 100%)'
    },
    defaultFont: 'editorial'
  },
  {
    id: 'smarald-natural',
    name: 'Smarald Natural',
    description: 'Verde botanic proaspăt pe fundal ivoriu. Inspirație de încredere, sănătate și natură.',
    isDark: false,
    colors: {
      bg: '#f4f9f6',
      surface: '#ffffff',
      surfaceAlt: '#e8f3ec',
      text: '#0f291e',
      muted: '#426355',
      border: '#d1e4d9',
      accent: '#059669',
      accentContrast: '#ffffff',
      heroBg: 'linear-gradient(135deg, #ecfdf5 0%, #f4f9f6 55%, #d1fae5 100%)'
    },
    defaultFont: 'modern'
  },
  {
    id: 'energie-urbana',
    name: 'Energie Urbană',
    description: 'Contrast îndrăzneț de bleumarin și coral energic. Excelent pentru retail și fitness.',
    isDark: false,
    colors: {
      bg: '#ffffff',
      surface: '#ffffff',
      surfaceAlt: '#f8fafc',
      text: '#0f172a',
      muted: '#475569',
      border: '#e2e8f0',
      accent: '#f43f5e',
      accentContrast: '#ffffff',
      heroBg: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
      heroDarkText: true
    },
    defaultFont: 'modern'
  }
];

window.ATELIER_BASIC_APPS = [
  {
    id: 'servicii',
    emoji: '🧾',
    title: 'Servicii & Prețuri',
    description: 'Listă clară cu serviciile sau produsele și tarifele în LEI.'
  },
  {
    id: 'programari',
    emoji: '📅',
    title: 'Programări Online',
    description: 'Formular interactiv unde clientul alege serviciul, data și ora.'
  },
  {
    id: 'whatsapp',
    emoji: '💬',
    title: 'Buton WhatsApp Rapid',
    description: 'Buton plutitor permanent pentru mesaj direct pe WhatsApp.'
  },
  {
    id: 'formularContact',
    emoji: '✉️',
    title: 'Formular de Contact',
    description: 'Trimitere rapidă de cereri de ofertă sau mesaje direct din site.'
  },
  {
    id: 'apelRapid',
    emoji: '📞',
    title: 'Apel Rapid pe Mobil',
    description: 'Buton vizibil de apelare directă cu o singură atingere.'
  },
  {
    id: 'hartaProgram',
    emoji: '📍',
    title: 'Hartă & Program de Lucru',
    description: 'Card dedicat cu adresa, programul și deschidere în Google Maps.'
  },
  {
    id: 'statistici',
    emoji: '📊',
    title: 'Cifre Cheie (Încredere)',
    description: 'Bandă vizuală cu experiența, numărul de clienți și garanții.'
  },
  {
    id: 'galerie',
    emoji: '🖼️',
    title: 'Galerie Foto / Portofoliu',
    description: 'Secțiune vizuală pentru lucrări, spațiu sau produse.'
  },
  {
    id: 'recenzii',
    emoji: '⭐',
    title: 'Recenzii Clienți',
    description: 'Păreri și evaluări cu 5 stele pentru credibilitate imediată.'
  },
  {
    id: 'faq',
    emoji: '❓',
    title: 'Întrebări Frecvente (FAQ)',
    description: 'Listă interactivă de întrebări și răspunsuri utile.'
  },
  {
    id: 'gdprCookie',
    emoji: '🛡️',
    title: 'Banner Cookie & GDPR (RO)',
    description: 'Notificare cookie + linkuri obligatorii ANPC / SOL în subsol.'
  }
];

window.ATELIER_PRESETS = [
  {
    id: 'clinica',
    icon: '🩺',
    label: 'Clinică / Cabinet',
    themeId: 'smarald-natural',
    data: {
      businessName: 'Clinica Zâmbet Clar',
      tagline: 'Îngrijire medicală blândă, precisă și fără stres',
      subtitle: 'Oferim consultații complete, tratamente moderne și planuri personalizate pentru întreaga familie, cu programări rapide și prețuri transparente.',
      ctaText: 'Programează o consultație',
      phone: '0744 321 980',
      whatsapp: '40744321980',
      email: 'programari@zambetclar.ro',
      schedule: 'Luni–Vineri: 08:30–19:30 | Sâmbătă: 09:00–14:00',
      address: 'Str. Republicii nr. 24, Focșani',
      domainName: 'www.zambetclar.ro',
      aboutText: 'Echipa noastră îmbină experiența clinică cu aparatură digitală de ultimă generație. Ne concentrăm pe prevenție, explicații clare și confort real la fiecare vizită.',
      stats: [
        { val: '12+', label: 'Ani de experiență' },
        { val: '3.400+', label: 'Pacienți tratați' },
        { val: '4.9/5', label: 'Recenzii reale' }
      ],
      services: [
        { title: 'Consultație & Plan Tratament', price: '150 LEI', desc: 'Evaluare completă, discuție deschisă și deviz clar înainte de orice procedură.' },
        { title: 'Igienizare Profesională Completă', price: '280 LEI', desc: 'Detartraj ultrasonic, periaj profesional și air-flow delicat.' },
        { title: 'Tratamente Estetice & Restaurare', price: 'de la 350 LEI', desc: 'Materiale biocompatibile durabile și aspect natural.' }
      ],
      reviews: [
        { author: 'Elena M.', role: 'Pacientă', text: 'Foarte multă răbdare și profesionalism. Am primit toate explicațiile clar și fără nicio durere.' },
        { author: 'Marius D.', role: 'Pacient', text: 'Programare respectată la minut, cabinet impecabil și prețuri corecte.' },
        { author: 'Ioana C.', role: 'Pacientă', text: 'Recomand din suflet! Atmosferă calmă și rezultate excelente.' }
      ],
      faqs: [
        { q: 'Cum pot face o programare rapidă?', a: 'Direct din formularul de pe site, telefonic sau printr-un mesaj pe WhatsApp — confirmăm în cel mai scurt timp.' },
        { q: 'Prețurile sunt comunicate dinainte?', a: 'Da, după prima consultație primiți un plan clar cu costurile exacte, fără surprize.' },
        { q: 'Acceptați și urgențe?', a: 'Da, rezervăm zilnic intervale speciale pentru cazurile urgente.' }
      ]
    }
  },
  {
    id: 'restaurant',
    icon: '🍽️',
    label: 'Restaurant / Cafe',
    themeId: 'pamant-cald',
    data: {
      businessName: 'Bistro Cuptorul Vechi',
      tagline: 'Gust autentic, ingrediente locale și atmosferă caldă',
      subtitle: 'Gătim zilnic preparate proaspete, pâine cu maia și deserturi de casă, perfecte pentru prânzuri liniștite sau cine cu cei dragi.',
      ctaText: 'Rezervă o masă',
      phone: '0755 890 412',
      whatsapp: '40755890412',
      email: 'rezervari@cuptorulvechi.ro',
      schedule: 'Luni–Duminică: 11:00–23:00',
      address: 'Bd. Unirii nr. 18, Focșani',
      domainName: 'www.cuptorulvechi.ro',
      aboutText: 'Fiecare farfurie pornește de la furnizori locali și rețete testate cu răbdare. Îți oferim un loc primitor în care să revii cu plăcere ori de câte ori vrei o masă bună.',
      stats: [
        { val: '100%', label: 'Ingrediente proaspete' },
        { val: '45+', label: 'Preparate în meniu' },
        { val: '8 ani', label: 'Tradiție culinară' }
      ],
      services: [
        { title: 'Platou Artizanal la Cuptor', price: '68 LEI', desc: 'Carne fragedă gătită lent, cartofi rumeniți cu rozmarin și sos de casă.' },
        { title: 'Paste Proaspete cu Trufe', price: '49 LEI', desc: 'Paste făcute zilnic, cremă fină de parmezan maturat și ulei de trufe.' },
        { title: 'Meniu Prânz Complet', price: '39 LEI', desc: 'Ciorbă sau supă cremă + fel principal cald, servit Luni–Vineri 12:00–16:00.' }
      ],
      reviews: [
        { author: 'Andreea P.', role: 'Clientă fidelă', text: 'Mâncare absolut delicioasă, porții generoase și servire foarte zâmbitoare.' },
        { author: 'Vlad R.', role: 'Client', text: 'Cel mai bun loc din oraș pentru o cină liniștită. Recomand platoul casei!' },
        { author: 'Cristina T.', role: 'Clientă', text: 'Pâinea caldă și deserturile de casă fac toată diferența.' }
      ],
      faqs: [
        { q: 'Este necesară rezervarea din timp?', a: 'În weekend recomandăm rezervarea cu cel puțin câteva ore înainte, direct din site sau telefonic.' },
        { q: 'Aveți și opțiuni vegetariene?', a: 'Da, meniul include preparate vegetariene proaspete, salate calde și paste.' },
        { q: 'Organizați mese festive sau evenimente mici?', a: 'Da, putem pregăti meniuri personalizate pentru grupuri de până la 40 de persoane.' }
      ]
    }
  },
  {
    id: 'salon',
    icon: '✨',
    label: 'Salon Frumusețe',
    themeId: 'auriu-regal',
    data: {
      businessName: 'Atelier Estetic Lumière',
      tagline: 'Eleganță naturală și răsfăț creat special pentru tine',
      subtitle: 'Coafură, cosmetică facială, manichiură și ritualuri de îngrijire cu produse profesionale premium, într-un spațiu intim și relaxant.',
      ctaText: 'Rezervă ședința ta',
      phone: '0733 610 220',
      whatsapp: '40733610220',
      email: 'salon@lumiere-estetic.ro',
      schedule: 'Marți–Sâmbătă: 09:00–20:00',
      address: 'Str. Cuza Vodă nr. 9, Focșani',
      domainName: 'www.lumiere-estetic.ro',
      aboutText: 'Credem că frumusețea autentică începe cu îngrijirea corectă. Stiliștii noștri acordă timp fiecărei cliente pentru un rezultat armonios și rezistent.',
      stats: [
        { val: '9+', label: 'Stiliști certificați' },
        { val: '2.500+', label: 'Cliente fericite' },
        { val: 'Premium', label: 'Produse profesionale' }
      ],
      services: [
        { title: 'Tuns, Spălat & Coafat Personalizat', price: '160 LEI', desc: 'Consultanță de formă, mască nutritivă și styling adaptat stilului tău.' },
        { title: 'Tratament Facial Hidratare Profundă', price: '240 LEI', desc: 'Curățare blândă, seruri active și masaj facial relaxant.' },
        { title: 'Manichiură Semipermanentă Apex', price: '130 LEI', desc: 'Îngrijire cuticule, bază fortifiantă și luciu impecabil până la 4 săptămâni.' }
      ],
      reviews: [
        { author: 'Bianca S.', role: 'Clientă', text: 'Salon superb, curat și relaxant. De fiecare dată plec încântată de rezultat.' },
        { author: 'Raluca N.', role: 'Clientă', text: 'Atenție extraordinară la detalii și produse care chiar se simt de calitate.' },
        { author: 'Diana L.', role: 'Clientă', text: 'Programarea online merge super simplu, iar echipa este minunată.' }
      ],
      faqs: [
        { q: 'Cu cât timp înainte trebuie să mă programez?', a: 'De obicei găsim loc în 2–3 zile, iar pentru weekend recomandăm cu o săptămână înainte.' },
        { q: 'Oferiți vouchere cadou?', a: 'Da, pregătim vouchere fizice elegante sau digitale pentru orice serviciu.' },
        { q: 'Ce produse folosiți?', a: 'Lucrăm exclusiv cu game profesionale certificate, testate dermatologic.' }
      ]
    }
  },
  {
    id: 'constructii',
    icon: '🏗️',
    label: 'Construcții / Meșteri',
    themeId: 'energie-urbana',
    data: {
      businessName: 'MeșterPro Amenajări',
      tagline: 'Renovări complete la cheie, executate curat și la termen',
      subtitle: 'De la finisaje interioare și instalații până la case la cheie — oferim deviz clar, contract, garanție scrisă și echipă proprie cu experiență.',
      ctaText: 'Cere ofertă gratuită',
      phone: '0721 445 789',
      whatsapp: '40721445789',
      email: 'oferte@mesterpro.ro',
      schedule: 'Luni–Sâmbătă: 08:00–18:00',
      address: 'Str. Brăilei nr. 52, Focșani',
      domainName: 'www.mesterpro.ro',
      aboutText: 'Știm cât de stresantă poate fi o renovare. De aceea lucrăm organizat, cu termen stabilit în contract, fotografii zilnice de pe șantier și curățenie la predare.',
      stats: [
        { val: '180+', label: 'Lucrări finalizate' },
        { val: '5 ani', label: 'Garanție execuție' },
        { val: '0', label: 'Costuri ascunse' }
      ],
      services: [
        { title: 'Renovare Apartament la Cheie', price: 'de la 1.450 LEI/mp', desc: 'Decopertare, instalații electrice/sanitare, glet, lavabilă, gresie și parchet.' },
        { title: 'Instalații Electrice & Sanitare', price: 'deviz gratuit', desc: 'Tablouri moderne, circuite dedicate și obiecte sanitare montate corect.' },
        { title: 'Termosistem & Fațade Case', price: 'de la 190 LEI/mp', desc: 'Izolare termică eficientă cu materiale certificate și tencuială decorativă.' }
      ],
      reviews: [
        { author: 'Dan V.', role: 'Proprietar', text: 'Au terminat renovarea apartamentului cu 2 zile înainte de termen. Lucrare impecabilă!' },
        { author: 'Cătălin G.', role: 'Client', text: 'Singura echipă care a respectat exact devizul semnat la început.' },
        { author: 'Mihaela O.', role: 'Clientă', text: 'Seriozitate, curățenie și comunicare excelentă pe tot parcursul lucrării.' }
      ],
      faqs: [
        { q: 'Vizionarea și devizul costă?', a: 'Nu, ne deplasăm gratuit la locație pentru măsurători și ofertă detaliată.' },
        { q: 'Lucrați cu contract și garanție?', a: 'Da, toate lucrările includ contract, factură și garanție scrisă.' },
        { q: 'Ne ajutați și cu achiziția materialelor?', a: 'Da, putem asigura transportul și materialele la prețuri de partener.' }
      ]
    }
  },
  {
    id: 'magazin',
    icon: '🛍️',
    label: 'Magazin / Atelier',
    themeId: 'nordic-curat',
    data: {
      businessName: 'Atelierul de Mobilă Nord',
      tagline: 'Mobilier la comandă construit exact pe spațiul tău',
      subtitle: 'Proiectăm și realizăm bucătării, dressinguri și piese de mobilier durabile, cu feronerie silențioasă și livrare + montaj inclus.',
      ctaText: 'Solicită măsurători',
      phone: '0766 202 334',
      whatsapp: '40766202334',
      email: 'comenzi@mobilanord.ro',
      schedule: 'Luni–Vineri: 09:00–18:00',
      address: 'Calea Moldovei nr. 11, Focșani',
      domainName: 'www.mobilanord.ro',
      aboutText: 'Transformăm schițele în mobilier practic și estetic. Folosim PAL și MDF vopsit de calitate, feronerie cu amortizare și proiectare 3D înainte de producție.',
      stats: [
        { val: '3D', label: 'Proiectare inclusă' },
        { val: '450+', label: 'Bucătării montate' },
        { val: '14–21 zile', label: 'Termen mediu' }
      ],
      services: [
        { title: 'Bucătării la Comandă', price: 'de la 4.800 LEI', desc: 'Design ergonomic, blaturi rezistente și sisteme silențioase cu amortizare.' },
        { title: 'Dressinguri & Dulapuri', price: 'de la 2.900 LEI', desc: 'Compartimentare inteligentă din podea până în tavan pentru maxim de spațiu.' },
        { title: 'Mobilier Birou & Living', price: 'ofertă personalizată', desc: 'Linii curate, cabluri ascunse și culori asortate cu locuința ta.' }
      ],
      reviews: [
        { author: 'Sorin B.', role: 'Client', text: 'Bucătăria arată exact ca în randarea 3D! Montaj rapid și foarte curat.' },
        { author: 'Alina F.', role: 'Clientă', text: 'Au profitat de fiecare centimetru din hol pentru un dressing superb.' },
        { author: 'George P.', role: 'Client', text: 'Raport calitate-preț excelent și comunicare foarte ușoară.' }
      ],
      faqs: [
        { q: 'Cum funcționează comanda?', a: 'Facem măsurătorile, prezentăm schița 3D + prețul final, iar după aprobare intrăm în producție.' },
        { q: 'Montajul este inclus?', a: 'Da, transportul și montajul profesional sunt incluse în ofertă.' },
        { q: 'Pot alege culorile și mânerele?', a: 'Desigur, venim cu mostrare reale de culori, texturi și feronerie.' }
      ]
    }
  },
  {
    id: 'it',
    icon: '💻',
    label: 'IT & Consultanță',
    themeId: 'noapte-digitala',
    data: {
      businessName: 'DigitalCraft Soluții IMM',
      tagline: 'Digitalizăm afacerea ta rapid, sigur și fără bătăi de cap',
      subtitle: 'Creăm site-uri web rapide, automatizări, integrări e-Factura și consultanță IT dedicată pentru firme locale care vor să crească online.',
      ctaText: 'Cere o discuție gratuită',
      phone: '0729 515 600',
      whatsapp: '40729515600',
      email: 'salut@digitalcraft.ro',
      schedule: 'Luni–Vineri: 09:00–18:00',
      address: 'Str. Mare a Unirii nr. 7, Focșani',
      domainName: 'www.digitalcraft.ro',
      aboutText: 'Traducem tehnologia pe înțelesul antreprenorilor. Construim sisteme rapide, ușor de administrat, care aduc clienți noi și economisesc ore întregi în fiecare săptămână.',
      stats: [
        { val: '99.9%', label: 'Stabilitate & viteză' },
        { val: '90+', label: 'Firme digitalizate' },
        { val: '24h', label: 'Suport tehnic' }
      ],
      services: [
        { title: 'Site de Prezentare Rapid', price: '1.800 LEI', desc: 'Design modern pe mobil și desktop, SEO de bază și conectare WhatsApp.' },
        { title: 'Automatizări & CRM Firmă', price: 'de la 2.500 LEI', desc: 'Evidență clienți, notificări automate și rapoarte clare într-un singur loc.' },
        { title: 'Mentenanță & Securitate Web', price: '290 LEI/lună', desc: 'Backup zilnic, actualizări de securitate și modificări lunare incluse.' }
      ],
      reviews: [
        { author: 'Radu I.', role: 'Antreprenor', text: 'Site-ul a fost gata într-o săptămână și deja ne aduce cereri zilnice pe WhatsApp.' },
        { author: 'Oana M.', role: 'Manager firmă', text: 'Explică totul simplu, fără termeni complicați, și răspund imediat la orice întrebare.' },
        { author: 'Alexandru K.', role: 'Director', text: 'Cea mai bună investiție de anul acesta pentru imaginea firmei noastre.' }
      ],
      faqs: [
        { q: 'În cât timp este gata un site?', a: 'Un site de prezentare complet este livrat de obicei în 3–7 zile lucrătoare.' },
        { q: 'Ne ajutați și cu domeniul .ro și găzduirea?', a: 'Da, ne ocupăm de tot: domeniu .ro, certificat SSL, email-uri pe domeniu și găzduire.' },
        { q: 'Putem modifica ulterior textele sau prețurile?', a: 'Da, oferim suport rapid sau acces simplu pentru actualizări oricând aveți nevoie.' }
      ]
    }
  }
];
