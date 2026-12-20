'use strict';

/**
 * Audit Anti-Reclame False, Mincinoase & Practici Comerciale Incorecte (România / UE)
 * Bază legală:
 * - Legea 363/2007 (Practici comerciale incorecte ale comercianților în relația cu consumatorii — ANPC)
 * - Legea 158/2008 (Publicitate înșelătoare și publicitate comparativă)
 * - OG 99/2000 & HG 947/2000 + Directiva (UE) 2019/2161 Omnibus (preț minim din ultimele 30 de zile la reduceri)
 * - Legea 148/2000 (Publicitate, restricții afirmații medicale) & OUG 50/2010 (creditare / DAE)
 */

const AD_RULES = [
  {
    id: 'unproven_superlative',
    severity: 'high',
    penalty: 18,
    category: 'Superlativ Absolut Nedovedit',
    law: 'Legea 158/2008 Art. 5 & Legea 363/2007 Art. 6',
    fineRange: 'Amendă ANPC/MF: 3.000 – 30.000 LEI',
    pattern: /\b(cel\s+mai\s+(bun|ieftin|rapid|mare|performant|eficient|sigur|tare)|cea\s+mai\s+(bun[ăa]|ieftin[ăa]|rapid[ăa]|mare|eficient[ăa])|cei\s+mai\s+(buni|ieftini|rapizi)|nr\.?\s*1\b|#\s*1\b|num[ăa]rul\s+1\b|unic\s+[îi]n\s+(rom[âa]nia|lume|[țt]ar[ăa]|ora[șs])|imbatabil[ăaei]?|de\s+ne[îi]nvins|lider\s+absolut|f[ăa]r[ăa]\s+concuren[țt][ăa])\b/gi,
    reason: 'Afirmațiile de superioritate absolută („cel mai bun”, „Nr. 1”, „cel mai ieftin”) sunt considerate publicitate înșelătoare dacă nu pot fi probate cu un studiu oficial independent.',
    fix: 'Înlocuiește cu formulări verificabile și elegante (ex: „standard premium local”, „apreciat de clienți”, „soluții optimizate”).',
    safeReplace: (match) => {
      const low = match.toLowerCase();
      if (low.includes('ieftin')) return 'preț corect și transparent';
      if (low.includes('rapid')) return 'livrare promptă';
      if (low.includes('unic')) return 'dedicat local';
      return 'apreciat la nivel local';
    }
  },
  {
    id: 'absolute_guarantee',
    severity: 'high',
    penalty: 18,
    category: 'Garanție Absolută / Promisiune Imposibilă',
    law: 'Legea 363/2007 Art. 6 alin. (1) lit. b)',
    fineRange: 'Amendă ANPC: 5.000 – 50.000 LEI',
    pattern: /\b(100\s*%\s*(garantat|sigur|eficient|satisf[ăa]cut|rezultat|f[ăa]r[ăa]\s+risc)|garantat\s+100\s*%|rezultate\s+garantate|f[ăa]r[ăa]\s+niciun\s+risc|zero\s+riscuri|garant[ăa]m\s+(succesul|v[âa]nz[ăa]rile|c[âa][șs]tigul|rezultatul)|f[ăa]r[ăa]\s+excep[țt]ie|sigur\s+100\s*%)\b/gi,
    reason: 'Promisiunile absolute de tip „100% garantat” sau „zero riscuri” fără condiții contractuale explicite sunt sancționate ca practici înșelătoare.',
    fix: 'Specifică garanția reală din contract (ex: „garanție legală conform contractului”, „obiective măsurabile”).',
    safeReplace: () => 'calitate verificată conform contractului'
  },
  {
    id: 'fake_urgency',
    severity: 'high',
    penalty: 20,
    category: 'Urgență Falsă / Presiune Artificială (Dark Pattern)',
    law: 'Legea 363/2007 — Anexa 1 pct. 7 (Lista Neagră)',
    fineRange: 'Amendă ANPC: 20.000 – 100.000 LEI',
    pattern: /\b(doar\s+ast[ăa]zi|numai\s+azi|ultim(ul|ele)\s+\d*\s*(loc|locuri|buc[ăa][țt]i|ore|minute)|expir[ăa]\s+[îi]n\s+\d+\s*(minute|ore|secunde)|acum\s+ori\s+niciodat[ăa]|ofert[ăa]\s+care\s+nu\s+se\s+mai\s+repet[ăa]|gr[ăa]be[șs]te-te\s+acum|stoc\s+aproape\s+epuizat)\b/gi,
    reason: 'Crearea unei urgențe false („doar azi”, „ultimele 2 locuri”, „expiră în 10 minute”) este interzisă în ORICE situație pe Lista Neagră ANPC dacă oferta continuă și a doua zi.',
    fix: 'Menționează data calendaristică reală a campaniei (ex: „ofertă valabilă până la 30 ale lunii” sau „programări în limita intervalelor disponibile”).',
    safeReplace: () => 'în limita programărilor disponibile'
  },
  {
    id: 'misleading_discount',
    severity: 'high',
    penalty: 16,
    category: 'Reducere / Preț Tăiat Fără Referință 30 Zile (Omnibus)',
    law: 'OG 99/2000 Art. 33 & Directiva (UE) 2019/2161 Omnibus',
    fineRange: 'Amendă ANPC: până la 4% din cifra de afaceri / 5.000 – 50.000 LEI',
    pattern: /(\-\s*(5[0-9]|6[0-9]|7[0-9]|8[0-9]|9[0-9])\s*%|reducere\s+(uria[șs][ăa]|masiv[ăa]|colosal[ăa]|de\s+p[âa]n[ăa]\s+la\s+[6-9]\d\s*%)|mega\s+reducere|lichidare\s+total[ăa]|cel\s+mai\s+mic\s+pre[țt]\s+de\s+pe\s+pia[țt][ăa]|pre[țt]\s+de\s+produc[ăa]tor\s+garantat)/gi,
    reason: 'Reducerile mari sau „preț tăiat” necesită obligatoriu afișarea celui mai mic preț practicat în ultimele 30 de zile și perioada exactă a campaniei (regula Omnibus).',
    fix: 'Afișează prețul anterior real din ultimele 30 de zile și perioada exactă a promoției (sau evită procentele exagerate nedovedite).',
    safeReplace: () => 'ofertă sezonieră conform listei de prețuri'
  },
  {
    id: 'medical_miracle',
    severity: 'high',
    penalty: 24,
    category: 'Afirmație Medicală / Vindecare Miraculoasă Interzisă',
    law: 'Legea 363/2007 Anexa 1 pct. 17 & Legea 148/2000',
    fineRange: 'Amendă ANPC / MS: 20.000 – 100.000 LEI',
    pattern: /\b(vindec[ăa]\s*(definitiv|complet|100\s*%|garantat|rapid)?|trateaz[ăa]\s+definitiv|elimin[ăa]\s+(complet|definitiv|instant)\s+(durerea|boala|ridurile|celulita|gr[ăa]simea)|sl[ăa]be[șs]ti\s+\d+\s*kg\s+[îi]n|f[ăa]r[ăa]\s+efecte\s+secundare|remediu\s+miraculos|efect\s+miraculos|anti-[îi]mb[ăa]tr[âa]nire\s+100\s*%)\b/gi,
    reason: 'Afirmația falsă că un produs sau serviciu vindecă boli, disfuncții sau garantează slăbire/rezultate medicale fără studii clinice aprobate este interzisă expres.',
    fix: 'Folosește formulări corecte medical: „sprijină recuperarea”, „evaluare personalizată cu medic specialist”, „rezultatele pot varia”.',
    safeReplace: () => 'îngrijire profesională personalizată'
  },
  {
    id: 'misleading_free',
    severity: 'medium',
    penalty: 12,
    category: 'Folosirea „Gratis / 0 Lei” cu Posibile Condiții Ascunse',
    law: 'Legea 363/2007 — Anexa 1 pct. 20',
    fineRange: 'Amendă ANPC: 5.000 – 50.000 LEI',
    pattern: /\b(100\s*%\s*grat(is|uit)|complet\s+grat(is|uit)|total\s+grat(is|uit)|0\s*lei\s*(f[ăa]r[ăa]\s+costuri)?|cadou\s+garantat|absolut\s+grat(is|uit))\b/gi,
    reason: 'Termenul „gratis / 0 lei” este ilegal dacă clientul trebuie să plătească orice alt cost obligatoriu (livrare, abonament, comandă minimă) care nu e vizibil imediat.',
    fix: 'Specifică exact condiția lângă cuvântul „gratuit” (ex: „consultanță inițială inclusă”, „livrare inclusă la comenzi peste X lei”).',
    safeReplace: () => 'evaluare inițială inclusă'
  },
  {
    id: 'financial_misleading',
    severity: 'high',
    penalty: 20,
    category: 'Promisiune Financiară Înșelătoare / Lipsă DAE',
    law: 'OUG 50/2010 & Legea 363/2007 Art. 7',
    fineRange: 'Amendă ANPC: 10.000 – 80.000 LEI',
    pattern: /\b([îi]mbog[ăa][țt]e[șs]te-te|c[âa][șs]tig\s+(sigur|garantat|rapid)|venit\s+pasiv\s+garantat|dubleaz[ăa](-[țt]i)?\s+banii|0\s*%\s*dob[âa]nd[ăa]|credit\s+f[ăa]r[ăa]\s+verificare|aprobare\s+100\s*%)\b/gi,
    reason: 'Promisiunile de câștig financiar garantat sau „0% dobândă / aprobare 100%” fără DAE și exemplu reprezentativ încalcă direct OUG 50/2010 și Legea 363/2007.',
    fix: 'Elimină promisiunile de câștig garantat; la rate/finanțare include obligatoriu DAE, suma totală de plată și condițiile partenerului financiar.',
    safeReplace: () => 'soluții transparente de plată conform condițiilor'
  },
  {
    id: 'fake_social_proof',
    severity: 'medium',
    penalty: 10,
    category: 'Dovadă Socială / Recenzii Neverificabile',
    law: 'Directiva Omnibus (OUG 58/2022) & Legea 363/2007 Art. 6',
    fineRange: 'Amendă ANPC: 5.000 – 50.000 LEI',
    pattern: /\b(100\s*%\s*clien[țt]i\s+mul[țt]umi[țt]i|recomandat\s+de\s+to[țt]i\s+(medicii|speciali[șs]tii)|to[țt]i\s+clien[țt]ii\s+no[șs]tri|premiat\s+interna[țt]ional\s+f[ăa]r[ăa]|5\s+stele\s+garantat)\b/gi,
    reason: 'OUG 58/2022 (Omnibus) interzice afirmațiile despre recenzii sau aprobări colective care nu pot fi verificate pe surse reale (Google Reviews, registru oficial).',
    fix: 'Citează date reale și verificabile (ex: „4.9★ din recenzii verificate pe Google”).',
    safeReplace: () => 'apreciat în recenziile clienților'
  },
  {
    id: 'unfair_comparison',
    severity: 'medium',
    penalty: 12,
    category: 'Publicitate Comparativă Neloială / Denigrare',
    law: 'Legea 158/2008 Art. 6',
    fineRange: 'Amendă MF/ANPC: 3.000 – 30.000 LEI',
    pattern: /\b(singurii\s+(din|care)|restul\s+(sunt|te\s+mint|te\s+[țt]epuiesc)|nu\s+ca\s+ceilal[țt]i|mai\s+buni\s+dec[âa]t\s+concuren[țt]a|concuren[țt]a\s+(minte|vinde\s+prost))\b/gi,
    reason: 'Denigrarea concurenței sau afirmația neprobată „singurii care...” încalcă condițiile publicității comparative din Legea 158/2008.',
    fix: 'Vorbește pozitiv exclusiv despre propriile procese, termene și avantaje măsurabile.',
    safeReplace: () => 'accent pe seriozitate și execuție curată'
  }
];

function auditAdCopy({ text = '', scenes = null, isWebsite = false } = {}) {
  const combinedText = Array.isArray(scenes) && scenes.length
    ? scenes.map((sc, i) => `[Scena 0${i + 1}] ${sc.text || ''} — ${sc.subtext || ''}`).join('\n')
    : String(text || '');

  const cleanInput = combinedText.trim();
  const issues = [];
  let totalPenalty = 0;

  for (const rule of AD_RULES) {
    const matches = [];
    let m;
    rule.pattern.lastIndex = 0;
    while ((m = rule.pattern.exec(cleanInput)) !== null) {
      const phrase = m[0].trim();
      if (phrase && !matches.some(x => x.toLowerCase() === phrase.toLowerCase())) {
        matches.push(phrase);
      }
      if (matches.length >= 4) break;
    }
    if (matches.length) {
      totalPenalty += rule.penalty + Math.min(10, (matches.length - 1) * 4);
      issues.push({
        id: rule.id,
        severity: rule.severity,
        category: rule.category,
        law: rule.law,
        fineRange: rule.fineRange,
        matches,
        reason: rule.reason,
        fix: rule.fix
      });
    }
  }

  // Verificare suplimentară pentru reclame cu reducere/preț dar fără mențiune perioadă / condiții
  const hasPromoWord = /\b(reducere|ofert[ăa]\s+special[ăa]|promo[țt]ie|discount|-\d{2}\s*%)\b/i.test(cleanInput);
  const hasPromoConditions = /\b(p[âa]n[ăa]\s+la|valabil[ăa]|termeni|condi[țt]ii|ultimele\s+30\s+de\s+zile|stocului)\b/i.test(cleanInput);
  if (hasPromoWord && !hasPromoConditions && !isWebsite) {
    totalPenalty += 8;
    issues.push({
      id: 'missing_promo_terms',
      severity: 'medium',
      category: 'Lipsă Perioadă / Condiții Promoție',
      law: 'OG 99/2000 Art. 33 & Legea 363/2007 Art. 7',
      fineRange: 'Amendă ANPC: 2.000 – 20.000 LEI',
      matches: ['Promoție / reducere fără dată limită'],
      reason: 'Reclama menționează o reducere/promoție, dar nu indică perioada de valabilitate sau trimiterea la condițiile ofertei.',
      fix: 'Adaugă în subtext sau CTA: „Ofertă valabilă până la [dată] · Detalii pe site”.'
    });
  }

  const score = Math.max(0, Math.min(100, 100 - totalPenalty));
  const highCount = issues.filter(i => i.severity === 'high').length;
  const mediumCount = issues.filter(i => i.severity === 'medium').length;

  let verdict = 'CONFORM ANPC (Fără afirmații înșelătoare detectate)';
  let riskLevel = 'safe';
  if (highCount >= 2 || score < 55) {
    verdict = 'RISC MARE AMENDĂ ANPC — Reclame potențial înșelătoare';
    riskLevel = 'danger';
  } else if (highCount >= 1 || mediumCount >= 1 || score < 85) {
    verdict = 'ATENȚIE — Necesită reformulare conform Legii 363/2007';
    riskLevel = 'warn';
  }

  // Generează varianta curățată automat (pentru 1-click fix)
  const sanitizeStr = (s) => {
    let out = String(s || '');
    for (const rule of AD_RULES) {
      rule.pattern.lastIndex = 0;
      out = out.replace(rule.pattern, (match) => rule.safeReplace(match));
    }
    return out.replace(/\s{2,}/g, ' ').trim();
  };

  const safeScenes = Array.isArray(scenes)
    ? scenes.map(sc => ({
      ...sc,
      text: sanitizeStr(sc.text || ''),
      subtext: sanitizeStr(sc.subtext || '')
    }))
    : null;

  return {
    score,
    riskLevel,
    verdict,
    highCount,
    mediumCount,
    totalIssues: issues.length,
    issues,
    safeText: sanitizeStr(cleanInput),
    safeScenes
  };
}

module.exports = {
  AD_RULES,
  auditAdCopy
};
