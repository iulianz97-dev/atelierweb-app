'use strict';
/**
 * lib/fiscal-arbitrage.js
 * Motor Integrat de Economii Fiscale & Recuperări Legale B2B (România 2025–2026)
 *
 * 100% legal, transparent, zero dependențe externe, cu formule exacte din legislația românească:
 *  1. Audit Batch Furnizori Inactivi ANAF v9 (Art. 11 alin. 6–9 Cod Fiscal: risc TVA 19% + Impozit Profit 16%)
 *  2. Recuperare Facturi B2B Restante (Legea nr. 72/2013 Art. 10 — 40 EUR/factură + dobândă BNR + 8%/an)
 *  3. Concedii Medicale Restante FNUASS (OUG nr. 158/2005 — prag fatal 90 zile + termen CAS 60 zile)
 *  4. Optimizator Taxă Fond de Handicap (Legea nr. 448/2006 Art. 78 — ≥50 angajați, 50% redirecționare UPA)
 *  5. Restituire Acciză Motorină Transportatori (vehicule ≥7,5t / transport persoane M2-M3)
 *  6. Diagnostic Unificat „Bani Pierduți” (All-in-One Multi-Law Executive Dossier + Mesaj B2B natural)
 */

function fmtRo(n) {
  return Math.round(Number(n) || 0).toLocaleString('ro-RO');
}

function fmtDecRo(n) {
  return (Number(n) || 0).toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function parseDateSafe(str) {
  if (!str) return null;
  const s = String(str).trim();
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return d;
  // Support DD.MM.YYYY
  const m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (m) {
    const d2 = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    if (!Number.isNaN(d2.getTime())) return d2;
  }
  return null;
}

function diffDays(fromDate, toDate = new Date()) {
  const a = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const b = new Date(toDate.getFullYear(), toDate.getMonth(), toDate.getDate());
  return Math.floor((b.getTime() - a.getTime()) / 86400000);
}

// ============================================================================
// 1. PARSER & ANALIZOR BATCH FURNIZORI INACTIVI ANAF (ART. 11 COD FISCAL)
// ============================================================================
function parseSupplierInput(rawTextOrList) {
  if (Array.isArray(rawTextOrList)) {
    return rawTextOrList
      .map(item => {
        if (typeof item === 'string' || typeof item === 'number') {
          return parseSupplierLine(String(item));
        }
        const cuiClean = String(item.cui || '').toUpperCase().replace(/^RO/i, '').replace(/\D/g, '');
        return cuiClean ? {
          cui: cuiClean,
          label: String(item.label || item.name || '').trim(),
          invoiceBaseLei: Math.max(0, Number(item.invoiceBaseLei || item.amount || 0) || 0)
        } : null;
      })
      .filter(Boolean);
  }
  const lines = String(rawTextOrList || '').split(/\r?\n/);
  const parsed = [];
  for (const line of lines) {
    const row = parseSupplierLine(line);
    if (row) parsed.push(row);
  }
  return parsed;
}

function parseSupplierLine(line) {
  const trimmed = String(line || '').trim();
  if (!trimmed) return null;
  // Acceptă: "RO12345678", "12345678, 45000", "12345678; SC Firma SRL; 45000", "12345678\t45000"
  const parts = trimmed.split(/[;,\t|]+/).map(p => p.trim()).filter(Boolean);
  let cui = '';
  let invoiceBaseLei = 0;
  let label = '';

  for (const p of parts) {
    const roMatch = p.match(/^(?:RO)?\s*(\d{2,10})$/i);
    if (!cui && roMatch) {
      cui = roMatch[1];
      continue;
    }
    const numClean = p.replace(/\s+/g, '').replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.').replace(/[^\d.]/g, '');
    if (cui && !invoiceBaseLei && numClean && !Number.isNaN(Number(numClean)) && Number(numClean) > 0 && !/[a-zA-Z]{4,}/.test(p)) {
      invoiceBaseLei = Number(numClean);
      continue;
    }
    if (!label && p.length >= 2) {
      label = p;
    }
  }

  // Fallback dacă linia e de forma "SC Firma SRL RO12345678 15000 lei"
  if (!cui) {
    const m = trimmed.match(/\b(?:RO)?(\d{4,10})\b/i);
    if (m) cui = m[1];
  }
  if (!cui) return null;
  return { cui, label, invoiceBaseLei: Math.max(0, invoiceBaseLei) };
}

function evaluateSupplierBatch(entries, anafBatchResult) {
  const byCui = new Map();
  for (const f of (anafBatchResult.found || [])) {
    byCui.set(String(f.cui), f);
  }

  let criticalCount = 0;
  let warnCount = 0;
  let okCount = 0;
  let totalInvoiceBaseChecked = 0;
  let totalVatAtRiskLei = 0;
  let totalProfitTaxAtRiskLei = 0;

  const rows = entries.map(entry => {
    const anafData = byCui.get(String(entry.cui)) || null;
    const base = Math.max(0, Number(entry.invoiceBaseLei) || 0);
    totalInvoiceBaseChecked += base;

    if (!anafData) {
      warnCount += 1;
      return {
        cui: entry.cui,
        name: entry.label || `CUI ${entry.cui}`,
        invoiceBaseLei: base,
        foundInAnaf: false,
        riskLevel: 'WARN',
        riskCode: 'NOT_FOUND',
        riskReason: 'CUI negăsit în registrul public ANAF — verificați corectitudinea CUI-ului de pe factură.',
        vatAtRiskLei: 0,
        profitTaxAtRiskLei: 0,
        totalRiskLei: 0,
        anaf: null
      };
    }

    const flags = [];
    let riskLevel = 'OK';
    let riskCode = 'ACTIVE_OK';
    let vatAtRiskLei = 0;
    let profitTaxAtRiskLei = 0;

    if (anafData.inactive || anafData.isRadiat) {
      riskLevel = 'CRITICAL';
      riskCode = anafData.isRadiat ? 'RADIAT' : 'INACTIV_ART11';
      vatAtRiskLei = Math.round(base * 0.19);
      profitTaxAtRiskLei = Math.round(base * 0.16);
      totalVatAtRiskLei += vatAtRiskLei;
      totalProfitTaxAtRiskLei += profitTaxAtRiskLei;
      criticalCount += 1;
      if (anafData.inactive) {
        flags.push(`INACTIV FISCAL (din ${anafData.inactiveDate || 'data ANAF'}) — Art. 11 alin. (6)–(9) Cod Fiscal: pierdeți deductibilitatea TVA (19%) și a cheltuielii (16% impozit profit)!`);
      }
      if (anafData.isRadiat) {
        flags.push(`FIRMĂ RADIATĂ (${anafData.registrationState || anafData.radiationDate}) — facturile emise după radiere sunt nule fiscal.`);
      }
    } else {
      if (!anafData.vatPayer) {
        flags.push('Neplătitor de TVA — verificați să nu fie dedus TVA pe facturile acestui furnizor.');
        riskLevel = 'WARN';
        riskCode = 'NON_VAT';
      }
      if (anafData.vatOnCollection) {
        flags.push('TVA la încasare — TVA-ul devine deductibil abia la plata efectivă a facturii, nu la data emiterii.');
        if (riskLevel === 'OK') {
          riskLevel = 'INFO';
          riskCode = 'VAT_ON_COLLECTION';
        }
      }
      if (!anafData.eFactura) {
        flags.push('Nu figurează în registrul RO e-Factura (verificați dacă emite prin SPV).');
      }
      if (riskLevel === 'WARN') warnCount += 1;
      else okCount += 1;
    }

    return {
      cui: anafData.cui,
      name: anafData.name || entry.label || `CUI ${entry.cui}`,
      county: anafData.county || '',
      address: anafData.address || '',
      registrationState: anafData.registrationState || '',
      invoiceBaseLei: base,
      foundInAnaf: true,
      inactive: Boolean(anafData.inactive),
      isRadiat: Boolean(anafData.isRadiat),
      vatPayer: Boolean(anafData.vatPayer),
      vatOnCollection: Boolean(anafData.vatOnCollection),
      eFactura: Boolean(anafData.eFactura),
      inactiveDate: anafData.inactiveDate || '',
      riskLevel,
      riskCode,
      riskReason: flags.length ? flags.join(' ') : 'Activ fiscal, fără blocaje Art. 11 Cod Fiscal.',
      vatAtRiskLei,
      profitTaxAtRiskLei,
      totalRiskLei: vatAtRiskLei + profitTaxAtRiskLei,
      anaf: anafData
    };
  });

  // Sortare: CRITICAL primii, apoi WARN, apoi INFO, apoi OK
  const rank = { CRITICAL: 0, WARN: 1, INFO: 2, OK: 3 };
  rows.sort((a, b) => (rank[a.riskLevel] ?? 9) - (rank[b.riskLevel] ?? 9));

  const totalRiskLei = totalVatAtRiskLei + totalProfitTaxAtRiskLei;
  const criticalNames = rows.filter(r => r.riskLevel === 'CRITICAL').slice(0, 3).map(r => `${r.name} (CUI ${r.cui})`);

  const whatsappAlert = criticalCount > 0
    ? `Bună ziua! Am rulat verificarea oficială ANAF v9 pe lista de ${rows.length} furnizori și am detectat ${criticalCount} furnizor(i) cu risc critic Art. 11 Cod Fiscal (inactivi/radiați): ${criticalNames.join(', ')}. ` +
      (totalRiskLei > 0
        ? `Expunerea fiscală estimată pe facturile introduse este de ${fmtRo(totalRiskLei)} LEI (${fmtRo(totalVatAtRiskLei)} LEI TVA + ${fmtRo(totalProfitTaxAtRiskLei)} LEI impozit pe profit) la un control ANAF. `
        : '') +
      `Vă trimit raportul complet ca să puteți verifica împreună cu contabilitatea înainte de închiderea de lună.`
    : `Bună ziua! Am verificat lista celor ${rows.length} furnizori în registrul oficial ANAF v9 — nu am detectat furnizori inactivi sau radiați (0 LEI expunere Art. 11 Cod Fiscal). ` +
      (warnCount > 0 ? `Sunt doar ${warnCount} atenționări de verificat (neplătitori TVA / CUI-uri de confirmat).` : 'Toți furnizorii sunt activi fiscal.');

  return {
    checkedAt: anafBatchResult.checkedAt || new Date().toISOString(),
    summary: {
      totalChecked: rows.length,
      criticalCount,
      warnCount,
      okCount,
      totalInvoiceBaseChecked: Math.round(totalInvoiceBaseChecked),
      totalVatAtRiskLei,
      totalProfitTaxAtRiskLei,
      totalRiskLei
    },
    rows,
    whatsappAlert
  };
}

// ============================================================================
// 2. MOTOR RECUPERARE FACTURI B2B RESTANTE — LEGEA NR. 72/2013
//    Art. 10: 40 EUR/factură automat + Dobândă legală penalizatoare (BNR + 8%)
// ============================================================================
function calculateLegea72B2B(payload = {}) {
  const bnrRate = Math.max(0, Math.min(25, Number(payload.bnrRate ?? 6.5)));
  const eurRon = Math.max(3, Math.min(10, Number(payload.eurRon ?? 4.977)));
  const statutoryAnnualPct = Math.round((bnrRate + 8) * 100) / 100; // OG 13/2011 Art. 3 alin. 2^1
  const dailyRate = (statutoryAnnualPct / 100) / 365;
  const fixed40EurLei = Math.round(40 * eurRon * 100) / 100;

  const creditor = {
    name: String(payload.creditor?.name || payload.creditorName || 'SC CREDITOR SRL').trim(),
    cui: String(payload.creditor?.cui || payload.creditorCui || 'RO........').trim(),
    iban: String(payload.creditor?.iban || payload.creditorIban || 'RO00 XXXX XXXX XXXX XXXX XXXX').trim(),
    address: String(payload.creditor?.address || payload.creditorAddress || '').trim()
  };

  const debtor = {
    name: String(payload.debtor?.name || payload.debtorName || 'SC DEBITOR SRL').trim(),
    cui: String(payload.debtor?.cui || payload.debtorCui || 'RO........').trim(),
    address: String(payload.debtor?.address || payload.debtorAddress || '').trim()
  };

  const rawInvoices = Array.isArray(payload.invoices) ? payload.invoices : [];
  const today = new Date();
  const todayStr = today.toLocaleDateString('ro-RO');

  let totalPrincipalLei = 0;
  let totalInterestLei = 0;
  let totalFixed40EurLei = 0;
  let overdueCount = 0;

  const items = rawInvoices
    .filter(inv => Number(inv.amountLei) > 0)
    .map((inv, idx) => {
      const amountLei = Math.round(Number(inv.amountLei) * 100) / 100;
      let daysOverdue = Number(inv.daysOverdue);
      const dueDateObj = parseDateSafe(inv.dueDate);
      if ((!Number.isFinite(daysOverdue) || daysOverdue < 0) && dueDateObj) {
        daysOverdue = Math.max(0, diffDays(dueDateObj, today));
      }
      daysOverdue = Math.max(0, Math.floor(Number.isFinite(daysOverdue) ? daysOverdue : 0));

      const isOverdue = daysOverdue > 0;
      const interestLei = isOverdue ? Math.round(amountLei * dailyRate * daysOverdue * 100) / 100 : 0;
      const comp40Lei = isOverdue ? fixed40EurLei : 0;
      const lineTotal = Math.round((amountLei + interestLei + comp40Lei) * 100) / 100;

      totalPrincipalLei += amountLei;
      totalInterestLei += interestLei;
      totalFixed40EurLei += comp40Lei;
      if (isOverdue) overdueCount += 1;

      return {
        index: idx + 1,
        invoiceNo: String(inv.invoiceNo || `F-${idx + 1}`).trim(),
        dueDate: String(inv.dueDate || '—').trim(),
        amountLei,
        daysOverdue,
        isOverdue,
        interestLei,
        fixed40EurLei: comp40Lei,
        lineTotal
      };
    });

  totalPrincipalLei = Math.round(totalPrincipalLei * 100) / 100;
  totalInterestLei = Math.round(totalInterestLei * 100) / 100;
  totalFixed40EurLei = Math.round(totalFixed40EurLei * 100) / 100;
  const extraLegalRecoveryLei = Math.round((totalInterestLei + totalFixed40EurLei) * 100) / 100;
  const grandTotalLei = Math.round((totalPrincipalLei + extraLegalRecoveryLei) * 100) / 100;

  const invoiceLinesText = items.map(it =>
    `  ${it.index}. Factura ${it.invoiceNo} (scadență: ${it.dueDate}, întârziere: ${it.daysOverdue} zile): ` +
    `Debit ${fmtDecRo(it.amountLei)} LEI + Dobândă legală ${fmtDecRo(it.interestLei)} LEI + Daune minime Art. 10 (${it.isOverdue ? '40 EUR = ' + fmtDecRo(it.fixed40EurLei) + ' LEI' : '0 LEI'}) = ${fmtDecRo(it.lineTotal)} LEI`
  ).join('\n');

  const noticeText = [
    `SOMAȚIE COMERCIALĂ OFICIALĂ DE PLATĂ (PROCEDURA ORDONANȚEI DE PLATĂ)`,
    `Temei legal: Legea nr. 72/2013 (Art. 3, Art. 8, Art. 10), OG nr. 13/2011 (Art. 3 alin. 2¹), Art. 1.014–1.025 Cod Procedură Civilă`,
    `Data emiterii: ${todayStr}`,
    ``,
    `CREDITOR: ${creditor.name} | CUI: ${creditor.cui}${creditor.address ? ' | Sediu: ' + creditor.address : ''}`,
    `DEBITOR:  ${debtor.name} | CUI: ${debtor.cui}${debtor.address ? ' | Sediu: ' + debtor.address : ''}`,
    ``,
    `Stimate reprezentant al ${debtor.name},`,
    ``,
    `Prin prezenta vă somăm oficial să achitați în termen de 15 zile calendaristice de la primire (conform Art. 1.015 Cod Procedură Civilă) suma totală de ${fmtDecRo(grandTotalLei)} LEI, rezultată din relațiile comerciale dintre profesioniști și scadentă la plată:`,
    ``,
    `1. SITUAȚIA FACTURILOR RESTANTE ȘI A ACCESORIILOR LEGALE:`,
    invoiceLinesText || '  (Nu au fost introduse facturi restante)',
    ``,
    `2. CENTRALIZATOR SUMĂ DE PLATĂ:`,
    `- Debit principal (facturi neachitate): ${fmtDecRo(totalPrincipalLei)} LEI`,
    `- Dobândă legală penalizatoare (BNR ${bnrRate}% + 8% = ${statutoryAnnualPct}%/an, Art. 3 alin. 2¹ OG 13/2011): ${fmtDecRo(totalInterestLei)} LEI`,
    `- Daune-interese minimale fixe de recuperare (40 EUR × ${overdueCount} facturi restante × ${eurRon} LEI/EUR, Art. 10 Legea 72/2013): ${fmtDecRo(totalFixed40EurLei)} LEI`,
    `- TOTAL GENERAL DE PLATĂ: ${fmtDecRo(grandTotalLei)} LEI`,
    ``,
    `Menționăm că, potrivit Legii nr. 72/2013, atât dobânda penalizatoare, cât și suma fixă minimă de 40 EUR per factură curg de drept de la data scadenței, fără a fi necesară punerea prealabilă în întârziere și fără obligația dovedirii unui prejudiciu suplimentar.`,
    ``,
    `3. MODALITATE DE PLATĂ:`,
    `Vă rugăm să efectuați plata în contul IBAN: ${creditor.iban} (titular: ${creditor.name}), cu menționarea numerelor de factură.`,
    ``,
    `În lipsa încasării integrale sau a unui acord scris de eșalonare în termenul legal de 15 zile, vom proceda fără altă notificare la introducerea cererii de Ordonanță de Plată (Art. 1.014 CPC — procedură de urgență, taxă de timbru fixă 200 LEI) și la recuperarea integrală a cheltuielilor de judecată și de executare silită.`,
    ``,
    `Cu stimă,`,
    `${creditor.name}`,
    `Reprezentant legal / Semnătură: ..............................`
  ].join('\n');

  const whatsappText =
    `Bună ziua! Vă scriem din partea ${creditor.name} privind ${overdueCount} factură/facturi scadente (${fmtDecRo(totalPrincipalLei)} LEI debit principal). ` +
    `Am preferat să vă anunțăm amiabil înainte de emiterea somației formale pe Legea 72/2013 (care adaugă automat +${fmtDecRo(extraLegalRecoveryLei)} LEI în dobânzi legale și daune fixe de 40 EUR/factură). ` +
    `Ne puteți confirma o dată exactă de plată în această săptămână ca să închidem situația simplu, fără costuri suplimentare?`;

  return {
    params: { bnrRate, eurRon, statutoryAnnualPct, fixed40EurLei },
    creditor,
    debtor,
    items,
    summary: {
      invoiceCount: items.length,
      overdueCount,
      totalPrincipalLei,
      totalInterestLei,
      totalFixed40EurLei,
      extraLegalRecoveryLei,
      grandTotalLei
    },
    noticeText,
    whatsappText
  };
}

// ============================================================================
// 3. TRACKER & GENERATOR CERERE CONCEDII MEDICALE FNUASS (OUG 158/2005)
//    Prag fatal: 90 de zile calendaristice pentru depunere la CAS!
// ============================================================================
function analyzeFnuassMedicalLeaves(payload = {}) {
  const company = {
    name: String(payload.company?.name || payload.companyName || 'SC EXEMPLU SRL').trim(),
    cui: String(payload.company?.cui || payload.companyCui || 'RO........').trim(),
    iban: String(payload.company?.iban || payload.companyIban || 'RO00 XXXX XXXX XXXX XXXX XXXX').trim(),
    casCounty: String(payload.company?.casCounty || payload.casCounty || 'Vrancea').trim()
  };

  const leaves = Array.isArray(payload.leaves) ? payload.leaves : [];
  const today = new Date();
  const todayStr = today.toLocaleDateString('ro-RO');

  let totalRecoverableLei = 0;
  let atRisk90DaysLei = 0;
  let overdueCas60DaysLei = 0;
  let expiredLei = 0;

  const evaluated = leaves
    .filter(l => Number(l.amountLei) > 0)
    .map((l, idx) => {
      const amountLei = Math.round(Number(l.amountLei) * 100) / 100;
      const eligibleDate = parseDateSafe(l.eligibleDate);
      const submittedDate = parseDateSafe(l.submittedDate);
      const daysSinceEligible = eligibleDate ? diffDays(eligibleDate, today) : 0;
      const daysLeft90 = 90 - daysSinceEligible;
      const daysSinceSubmitted = submittedDate ? diffDays(submittedDate, today) : null;

      let status = 'DE_DEPUS';
      let severity = 'INFO';
      let action = '';

      if (submittedDate) {
        totalRecoverableLei += amountLei;
        if (daysSinceSubmitted > 60) {
          status = 'RESTANT_CAS_60Z';
          severity = 'CRITICAL';
          overdueCas60DaysLei += amountLei;
          action = `Depus acum ${daysSinceSubmitted} zile (depășit termenul legal CAS de 60 zile cu ${daysSinceSubmitted - 60} zile) — trimiteți imediat Somația de urgentare plată către CAS ${company.casCounty}!`;
        } else {
          status = 'IN_TERMEN_CAS';
          severity = 'OK';
          action = `Depus acum ${daysSinceSubmitted} zile — în termenul legal de 60 zile al CAS (mai sunt ${Math.max(0, 60 - daysSinceSubmitted)} zile).`;
        }
      } else {
        if (daysLeft90 < 0) {
          status = 'EXPIRAT_90Z';
          severity = 'EXPIRED';
          expiredLei += amountLei;
          action = `Termenul de 90 de zile (Art. 40 OUG 158/2005) a fost depășit cu ${Math.abs(daysLeft90)} zile — verificați imediat cu contabilul dacă există temei de repunere/rectificare.`;
        } else if (daysLeft90 <= 15) {
          status = 'CRITIC_90Z';
          severity = 'CRITICAL';
          totalRecoverableLei += amountLei;
          atRisk90DaysLei += amountLei;
          action = `URGENȚĂ MAXIMĂ: mai aveți doar ${daysLeft90} zile până la pierderea definitivă a sumei! Depuneți cererea la CAS ${company.casCounty} azi.`;
        } else {
          status = 'DE_DEPUS';
          severity = 'WARN';
          totalRecoverableLei += amountLei;
          action = `Nedepus încă — mai aveți ${daysLeft90} zile până la limita de 90 zile (OUG 158/2005). Pregătiți cererea + centralizatorul D112.`;
        }
      }

      return {
        index: idx + 1,
        ref: String(l.ref || `CM-${idx + 1}`).trim(),
        employeeInitials: String(l.employeeInitials || 'Angajat').trim(),
        eligibleDate: l.eligibleDate || '—',
        submittedDate: l.submittedDate || '',
        amountLei,
        daysLeft90,
        daysSinceSubmitted,
        status,
        severity,
        action
      };
    });

  const activeRows = evaluated.filter(e => e.status !== 'EXPIRAT_90Z');
  const rowsTxt = activeRows.map(e =>
    `  ${e.index}. Certificat/Dosar ${e.ref} (${e.employeeInitials}) — Sumă de recuperat din FNUASS: ${fmtDecRo(e.amountLei)} LEI | ` +
    (e.submittedDate ? `Depus la ${e.submittedDate} (${e.daysSinceSubmitted} zile)` : `Nedepus (termen rămas: ${e.daysLeft90} zile)`)
  ).join('\n');

  const claimText = [
    `CĂTRE: CASA DE ASIGURĂRI DE SĂNĂTATE (CAS) ${company.casCounty.toUpperCase()}`,
    `CERERE DE RECUPERARE / URGENTARE PLATĂ INDEMNIZAȚII CONCEDII MEDICALE (FNUASS)`,
    `Temei legal: OUG nr. 158/2005 (Art. 38–40), Ordinul MS/CNAS nr. 15/2018`,
    `Data: ${todayStr}`,
    ``,
    `Subscrisa ${company.name}, CUI ${company.cui}, vă solicităm verificarea și virarea cu prioritate a sumelor cuvenite din Fondul Național Unic de Asigurări Sociale de Sănătate (FNUASS), aferente indemnizațiilor de concediu medical achitate angajaților și declarate prin Declarația D112, în cuantum total de ${fmtDecRo(totalRecoverableLei)} LEI:`,
    ``,
    rowsTxt || '  (Introduceți certificatele de concediu medical)',
    ``,
    `Solicităm virarea sumelor aprobate în contul de trezorerie / IBAN al societății: ${company.iban}.`,
    overdueCas60DaysLei > 0
      ? `Menționăm expres că pentru suma de ${fmtDecRo(overdueCas60DaysLei)} LEI a fost depășit termenul legal de 60 de zile de la depunerea cererii de recuperare, solicitând comunicarea stadiului exact de plată și a datei de virament în termen de 10 zile lucrătoare.`
      : `Anexăm prezentei centralizatorul certificatelor de concediu medical și dovada depunerii Declarației D112.`,
    ``,
    `Cu stimă,`,
    `${company.name} (CUI ${company.cui})`,
    `Administrator / Semnătură: ..............................`
  ].join('\n');

  return {
    company,
    items: evaluated,
    summary: {
      totalCount: evaluated.length,
      totalRecoverableLei: Math.round(totalRecoverableLei * 100) / 100,
      atRisk90DaysLei: Math.round(atRisk90DaysLei * 100) / 100,
      overdueCas60DaysLei: Math.round(overdueCas60DaysLei * 100) / 100,
      expiredLei: Math.round(expiredLei * 100) / 100
    },
    claimText
  };
}

// ============================================================================
// 4. OPTIMIZATOR TAXĂ FOND DE HANDICAP — LEGEA NR. 448/2006 ART. 78
//    Prag ≥50 angajați: 4% × nr. angajați × salariu minim | 50% legal către UPA
// ============================================================================
function calculateDisabilityTaxArt78(payload = {}) {
  const employees = Math.max(0, Math.floor(Number(payload.employees) || 0));
  const disabledHired = Math.max(0, Number(payload.disabledHired) || 0);
  const minWage = Math.max(2000, Number(payload.minWage) || 4050);

  const applies = employees >= 50;
  const requiredPositions = applies ? Math.round(employees * 0.04 * 100) / 100 : 0;
  const uncoveredPositions = applies ? Math.max(0, Math.round((requiredPositions - disabledHired) * 100) / 100) : 0;

  const monthlyFullTaxLei = applies ? Math.round(uncoveredPositions * minWage) : 0;
  const annualFullTaxLei = monthlyFullTaxLei * 12;

  // Art. 78 alin. (3) lit. b: 50% buget de stat + 50% achiziții produse/servicii de la Unități Protejate Autorizate (UPA)
  const monthlyStateHalfLei = Math.round(monthlyFullTaxLei * 0.5);
  const monthlyUpaRedirectLei = monthlyFullTaxLei - monthlyStateHalfLei;
  const annualUpaRedirectLei = monthlyUpaRedirectLei * 12;

  const whatsappOpener = applies && annualUpaRedirectLei > 0
    ? `Bună ziua! O întrebare scurtă — având peste 50 de angajați (${employees}), folosiți în prezent opțiunea legală din Legea 448/2006 (Art. 78 alin. 3 lit. b) pentru Fondul de Handicap? ` +
      `Din cele ~${fmtRo(annualFullTaxLei)} LEI/an care pleacă la stat, exact 50% (~${fmtRo(annualUpaRedirectLei)} LEI/an) se pot direcționa legal către achiziții utile pentru firmă (papetărie, tipărituri, echipamente, servicii) prin Unități Protejate Autorizate, fără niciun cost suplimentar pentru bugetul firmei.`
    : `Sub pragul de 50 de angajați (${employees}), taxa prevăzută de Art. 78 din Legea 448/2006 nu se aplică (0 LEI).`;

  return {
    applies,
    employees,
    disabledHired,
    minWage,
    requiredPositions,
    uncoveredPositions,
    monthlyFullTaxLei,
    annualFullTaxLei,
    monthlyStateHalfLei,
    monthlyUpaRedirectLei,
    annualUpaRedirectLei,
    whatsappOpener
  };
}

// ============================================================================
// 5. RESTITUIRE ACCIZĂ MOTORINĂ TRANSPORTATORI (≥7,5t / TRANSPORT PERSOANE)
// ============================================================================
function calculateFuelExciseRecovery(payload = {}) {
  const vehicles = Math.max(0, Math.floor(Number(payload.vehicles) || 0));
  const litersPerVehicleMonth = Math.max(0, Number(payload.litersPerVehicleMonth) || 2500);
  // Cotă orientativă editabilă (ex: 0,20 LEI/litru conform schemelor HG 301/2024 / MF — se actualizează după ordinul trimestrial)
  const refundRateRonPerLiter = Math.max(0, Math.min(2, Number(payload.refundRateRonPerLiter ?? 0.20)));

  const monthlyLiters = Math.round(vehicles * litersPerVehicleMonth);
  const quarterlyLiters = monthlyLiters * 3;
  const annualLiters = monthlyLiters * 12;

  const monthlyRefundLei = Math.round(monthlyLiters * refundRateRonPerLiter);
  const quarterlyRefundLei = Math.round(quarterlyLiters * refundRateRonPerLiter);
  const annualRefundLei = Math.round(annualLiters * refundRateRonPerLiter);

  const checklist = [
    'Licență comunitară de transport marfă (≥7,5 tone) sau transport regulat de persoane (M2/M3) valabilă',
    'Facturi fiscale de achiziție motorină cu numărul de înmatriculare al vehiculului eligibil și card de carburant / dovadă plată bancară',
    'Certificat de atestare fiscală fără datorii restante la bugetul de stat (ANAF) la data depunerii cererii',
    'Centralizator trimestrial consum motorină pe vehicul (depus în portalul ARR în termenul trimestrial legal)'
  ];

  const whatsappOpener = vehicles > 0
    ? `Bună ziua! O întrebare rapidă — pentru flota dvs. de ${vehicles} vehicule eligibile (≥7,5t), depuneți trimestrial dosarul de restituire acciză la motorină prin ARR? ` +
      `La un consum mediu de ${fmtRo(litersPerVehicleMonth)} L/vehicul/lună și cota de ${fmtDecRo(refundRateRonPerLiter)} LEI/L, vorbim de aproximativ ${fmtRo(quarterlyRefundLei)} LEI/trimestru (${fmtRo(annualRefundLei)} LEI/an) care rămân în firma dvs.`
    : 'Introduceți numărul de vehicule eligibile (≥7,5t sau transport persoane) pentru calcul.';

  return {
    vehicles,
    litersPerVehicleMonth,
    refundRateRonPerLiter,
    monthlyLiters,
    quarterlyLiters,
    annualLiters,
    monthlyRefundLei,
    quarterlyRefundLei,
    annualRefundLei,
    checklist,
    whatsappOpener
  };
}

// ============================================================================
// 6. DIAGNOSTIC UNIFICAT „BANI PIERDUȚI” (MULTI-LAW EXECUTIVE REPORT)
// ============================================================================
function buildUnifiedSavingsDiagnostic(input = {}) {
  const firmName = String(input.firmName || 'Firma Analizată').trim();
  const cui = String(input.cui || '').trim();
  const county = String(input.county || 'România').trim();
  const employees = Math.max(0, Math.floor(Number(input.employees) || 0));
  const buildingValLei = Math.max(0, Number(input.buildingValLei) || 0);
  const buildingNormalRate = Math.max(0.2, Math.min(2.5, Number(input.buildingNormalRate) || 1.3));
  const overdueB2bTotal = Math.max(0, Number(input.overdueB2bTotal) || 0);
  const overdueInvoicesCount = Math.max(0, Math.floor(Number(input.overdueInvoicesCount) || 0));
  const overdueAvgDays = Math.max(0, Math.floor(Number(input.overdueAvgDays) || 45));
  const fnuassAmount = Math.max(0, Number(input.fnuassAmount) || 0);
  const fleetVehicles = Math.max(0, Math.floor(Number(input.fleetVehicles) || 0));
  const fleetLitersPerVehicle = Math.max(0, Number(input.fleetLitersPerVehicle) || 2500);
  const fuelRefundRate = Math.max(0, Number(input.fuelRefundRate ?? 0.20));
  const anafBlockedAmount = Math.max(0, Number(input.anafBlockedAmount) || 0);
  const anafDelayedDays = Math.max(0, Math.floor(Number(input.anafDelayedDays) || 45));
  const riskySuppliersInvoiceBase = Math.max(0, Number(input.riskySuppliersInvoiceBase) || 0);

  const levers = [];

  // 1. Art. 460 alin. 8 Cod Fiscal (5% -> 1.3%)
  if (buildingValLei > 0) {
    const saving = Math.round(buildingValLei * ((5 - buildingNormalRate) / 100));
    levers.push({
      id: 'art460',
      category: 'Economie Taxe Locale',
      law: 'Art. 460 alin. (8) Cod Fiscal',
      title: `Reducere Impozit Clădire/Hală PJ (5% → ${buildingNormalRate}%)`,
      amountLei: saving,
      horizon: 'Anual (×5 ani după evaluare ANEVAR)',
      effort: 'Scăzut (Raport ANEVAR depus până la 31 martie)',
      detail: `Fără evaluare ANEVAR la 5 ani, primăria aplică penalitatea de 5% (${fmtRo(buildingValLei * 0.05)} LEI/an) în loc de ${buildingNormalRate}% (${fmtRo(buildingValLei * buildingNormalRate / 100)} LEI/an).`
    });
  }

  // 2. Legea 72/2013 (Facturi B2B restante: 40 EUR/factură + 14.5%/an)
  if (overdueB2bTotal > 0 && overdueInvoicesCount > 0) {
    const fixed40 = Math.round(overdueInvoicesCount * 40 * 4.977);
    const interest = Math.round(overdueB2bTotal * (0.145 / 365) * overdueAvgDays);
    const extra = fixed40 + interest;
    levers.push({
      id: 'legea72',
      category: 'Cash-Flow & Recuperări B2B',
      law: 'Legea nr. 72/2013 (Art. 10) & OG 13/2011',
      title: `Recuperare Facturi B2B Restante (+${fmtRo(extra)} LEI accesorii legale)`,
      amountLei: overdueB2bTotal + extra,
      extraBonusLei: extra,
      horizon: 'Imediat (Somație 15 zile / Ordonanță de Plată)',
      effort: 'Scăzut (Somație oficială generată în 1 minut)',
      detail: `Debit principal ${fmtRo(overdueB2bTotal)} LEI + ${overdueInvoicesCount} × 40 EUR (${fmtRo(fixed40)} LEI daune minime automate) + ${fmtRo(interest)} LEI dobândă legală (14,5%/an pentru ${overdueAvgDays} zile).`
    });
  }

  // 3. Legea 448/2006 Art. 78 (Fond Handicap ≥50 angajați)
  const art78 = calculateDisabilityTaxArt78({ employees });
  if (art78.applies && art78.annualUpaRedirectLei > 0) {
    levers.push({
      id: 'art78',
      category: 'Optimizare Taxe Salariale',
      law: 'Legea nr. 448/2006 Art. 78 alin. (3) lit. b)',
      title: `Redirecționare Legală 50% Fond Handicap (UPA — ${employees} angajați)`,
      amountLei: art78.annualUpaRedirectLei,
      horizon: 'Anual (recurent în fiecare lună)',
      effort: 'Scăzut (Contract cu Unitate Protejată Autorizată)',
      detail: `Din ${fmtRo(art78.annualFullTaxLei)} LEI/an taxă totală (${art78.uncoveredPositions} posturi), 50% (${fmtRo(art78.annualUpaRedirectLei)} LEI/an) devin produse/servicii utile pentru firmă fără cost extra.`
    });
  }

  // 4. OUG 158/2005 (Concedii Medicale FNUASS — prag 90 zile)
  if (fnuassAmount > 0) {
    levers.push({
      id: 'fnuass',
      category: 'Cash-Flow & Recuperări Stat',
      law: 'OUG nr. 158/2005 (Art. 38–40)',
      title: 'Recuperare Concedii Medicale Restante din FNUASS (CAS)',
      amountLei: Math.round(fnuassAmount),
      horizon: 'Urgent (Prag fatal 90 zile la depunere!)',
      effort: 'Scăzut (Cerere + centralizator D112 către CAS)',
      detail: `Sume plătite deja angajaților care se pierd definitiv dacă nu sunt cerute în 90 de zile sau rămân blocate fără somație la CAS.`
    });
  }

  // 5. Acciză Motorină Transportatori (≥7,5t)
  if (fleetVehicles > 0) {
    const fuel = calculateFuelExciseRecovery({
      vehicles: fleetVehicles,
      litersPerVehicleMonth: fleetLitersPerVehicle,
      refundRateRonPerLiter: fuelRefundRate
    });
    levers.push({
      id: 'acciza',
      category: 'Economie Flotă & Transport',
      law: 'Schemă Restituire Acciză Motorină (ARR / MF)',
      title: `Restituire Acciză Motorină (${fleetVehicles} vehicule ≥7,5t)`,
      amountLei: fuel.annualRefundLei,
      horizon: 'Anual (rambursare trimestrială)',
      effort: 'Mediu (Dosar trimestrial ARR cu facturi carburant)',
      detail: `Estimat ${fmtRo(fuel.quarterlyRefundLei)} LEI/trimestru (${fmtRo(fuel.annualLiters)} litri/an × ${fmtDecRo(fuelRefundRate)} LEI/L).`
    });
  }

  // 6. Dobândă ANAF Art. 182 (0,02%/zi)
  if (anafBlockedAmount > 0 && anafDelayedDays > 0) {
    const dob = Math.round(anafBlockedAmount * 0.0002 * anafDelayedDays);
    levers.push({
      id: 'art182',
      category: 'Cash-Flow & Recuperări Stat',
      law: 'Art. 182 + Art. 174 alin. (5) Cod Procedură Fiscală',
      title: `Dobândă Legală ANAF pentru Rambursări Întârziate (0,02%/zi)`,
      amountLei: dob,
      horizon: 'Imediat (Cerere oficială către AJFP/ANAF)',
      effort: 'Scăzut (Cerere generată 1-click)',
      detail: `Pentru ${fmtRo(anafBlockedAmount)} LEI întârziați ${anafDelayedDays} zile peste termenul legal de rambursare/restituire.`
    });
  }

  // 7. Art. 11 Cod Fiscal (Risc Furnizori Inactivi — 19% TVA + 16% Profit)
  if (riskySuppliersInvoiceBase > 0) {
    const riskProtected = Math.round(riskySuppliersInvoiceBase * 0.35);
    levers.push({
      id: 'art11',
      category: 'Protecție Control ANAF',
      law: 'Art. 11 alin. (6)–(9) Cod Fiscal',
      title: 'Protecție Deductibilitate Facturi Furnizori Inactivi (35% risc)',
      amountLei: riskProtected,
      horizon: 'Preventiv (Scanare automată ANAF v9)',
      effort: 'Instant (Batch 100 CUI-uri în 1 secundă)',
      detail: `Pe facturi de ${fmtRo(riskySuppliersInvoiceBase)} LEI de la furnizori inactivi, riscul la inspecție ANAF este de ${fmtRo(Math.round(riskySuppliersInvoiceBase * 0.19))} LEI TVA + ${fmtRo(Math.round(riskySuppliersInvoiceBase * 0.16))} LEI impozit profit.`
    });
  }

  // Sortare descrescătoare după impact financiar real
  levers.sort((a, b) => b.amountLei - a.amountLei);

  const totalImpactLei = levers.reduce((s, l) => s + l.amountLei, 0);
  const topLever = levers[0] || null;
  const todayStr = new Date().toLocaleDateString('ro-RO');

  const executiveReportText = [
    `RAPORT EXECUTIV DE ECONOMII FISCALE & RECUPERĂRI LEGALE (ROMÂNIA)`,
    `Beneficiar: ${firmName}${cui ? ' | CUI: ' + cui : ''}${county ? ' | ' + county : ''}`,
    `Data analizei: ${todayStr}`,
    `====================================================================`,
    `IMPACT FINANCIAR TOTAL IDENTIFICAT: ${fmtRo(totalImpactLei)} LEI`,
    `Număr pârghii legale aplicabile: ${levers.length}`,
    ``,
    ...levers.map((l, i) => [
      `${i + 1}. ${l.title.toUpperCase()} — ${fmtRo(l.amountLei)} LEI`,
      `   Temei legal: ${l.law}`,
      `   Orizont & Efort: ${l.horizon} | ${l.effort}`,
      `   Explicație: ${l.detail}`,
      ``
    ].join('\n')),
    `====================================================================`,
    `Notă: Calculele au caracter de diagnoză orientativă pe baza legislației în vigoare și a cifrelor introduse; aplicarea efectivă se validează împreună cu contabilul / juristul societății.`
  ].join('\n');

  // Mesaj B2B curat, uman, FĂRĂ prețuri, FĂRĂ nume de pachete, FĂRĂ aluzii la reducere de personal
  const naturalWhatsappOpener = topLever
    ? `Bună ziua! Am făcut o verificare rapidă pentru ${firmName} pe câteva puncte legale unde multe firme din ${county} pierd bani fără să știe — în special ${topLever.title} (${topLever.law}, impact estimat ~${fmtRo(topLever.amountLei)} LEI${levers.length > 1 ? `, plus încă ${levers.length - 1} puncte, total ~${fmtRo(totalImpactLei)} LEI` : ''}). ` +
      `Dacă vă e util, vă pot trimite pe WhatsApp fișa scurtă de 1 pagină ca să o verificați în 2 minute cu contabilul.`
    : `Completați cel puțin un parametru financiar al firmei pentru a genera diagnosticul unificat.`;

  return {
    firmName,
    cui,
    county,
    generatedAt: new Date().toISOString(),
    totalImpactLei,
    leversCount: levers.length,
    levers,
    executiveReportText,
    naturalWhatsappOpener
  };
}

module.exports = {
  parseSupplierInput,
  evaluateSupplierBatch,
  calculateLegea72B2B,
  analyzeFnuassMedicalLeaves,
  calculateDisabilityTaxArt78,
  calculateFuelExciseRecovery,
  buildUnifiedSavingsDiagnostic
};
