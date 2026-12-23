// Module Suite IMM v3.0 — ANAF Live, Obligații Legale RO, Acte Tip (10 modele), Catalog & Licențe (20 aplicații), Prospectare Batch
document.addEventListener('DOMContentLoaded', () => {
  const AGENCY_KEY = 'atelierul_web_agency_profile_v1';
  const OBLIG_CHECKS_KEY = 'atelierul_web_oblig_checks_v1';

  let lastAnafCompany = null;
  let allSabloane = [];
  let allAutomationPacks = [];
  let docClientsCache = [];
  let docLeadsCache = [];
  let selectedDocEntity = null;
  let allCatalogApps = [];
  let lastRenderedDoc = null;
  let obligChecklist = loadJsonLocal(OBLIG_CHECKS_KEY, {});

  function loadJsonLocal(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || '') || fallback; } catch { return fallback; }
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toast(msg, type = 'info') {
    const box = document.getElementById('toastContainer');
    if (!box) return;
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => { el.classList.add('toast-out'); setTimeout(() => el.remove(), 260); }, 3200);
  }

  async function apiJson(url, opts = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      throw new Error(data.error || `Eroare server (HTTP ${res.status})`);
    }
    return data;
  }

  function fillBuilderInput(id, value) {
    const el = document.getElementById(id);
    if (!el || !value) return;
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function sendAnafCompanyToBuilder(c) {
    if (!c) return;
    const shortName = c.name.replace(/^S\.?C\.?\s+/i, '').replace(/\s+(S\.?R\.?L\.?|S\.?A\.?|P\.?F\.?A\.?)$/i, '').trim();
    fillBuilderInput('businessName', shortName || c.name);
    fillBuilderInput('legalName', c.name);
    const cuiText = [c.vatPayer ? `CUI RO${c.cui}` : `CUI ${c.cui}`, c.regCom].filter(Boolean).join(', ');
    fillBuilderInput('companyCui', cuiText);
    if (c.address) fillBuilderInput('address', c.address);
    if (c.phone) fillBuilderInput('phone', c.phone);
    // Comută pe Constructor
    const bBtn = document.querySelector('.module-btn[data-module="builder"]');
    if (bBtn) bBtn.click();
    toast(`Date ANAF încărcate în Constructor: ${c.name}`, 'success');
  }

  // =========================================================================
  // 1. STATUS NOTIFICĂRI (Telegram / WhatsApp / ntfy) în bara de jos
  // =========================================================================
  async function loadNotifyStatus() {
    const el = document.getElementById('notifyStatusLabel');
    if (!el) return;
    try {
      const st = await apiJson('/api/notify/status');
      const active = Object.entries(st.channels || {})
        .filter(([k, v]) => v && k !== 'publicWhatsappButton')
        .map(([k]) => k.toUpperCase());
      if (active.length) {
        el.innerHTML = `🔔 Notificări: <strong style="color:var(--success)">${esc(active.join(', '))}</strong>`;
      } else {
        el.innerHTML = `🔔 Notificări: <strong style="color:var(--warning)">Neconfigurate</strong>`;
      }
    } catch {
      el.textContent = '🔔 Notificări: local';
    }
  }

  // =========================================================================
  // 2. ANAF LIVE (în Constructor + în Tab-ul ANAF & Obligații)
  // =========================================================================
  function renderAnafCard(c) {
    const area = document.getElementById('anafResultArea');
    const acts = document.getElementById('anafQuickActions');
    if (!area) return;
    if (!c) {
      area.innerHTML = '<div class="empty-state"><p>Nu s-au găsit date ANAF.</p></div>';
      if (acts) acts.classList.add('hidden');
      return;
    }
    if (acts) acts.classList.remove('hidden');

    const badges = [
      c.inactive
        ? '<span class="suite-badge badge-danger">INACTIV FISCAL</span>'
        : '<span class="suite-badge badge-ok">ACTIV FISCAL</span>',
      c.vatPayer
        ? '<span class="suite-badge badge-info">Plătitor TVA</span>'
        : '<span class="suite-badge badge-muted">Neplătitor TVA</span>',
      c.eFactura
        ? '<span class="suite-badge badge-ok">RO e-Factura: Activ</span>'
        : '<span class="suite-badge badge-warn">RO e-Factura: Neînscris</span>',
      c.vatOnCollection ? '<span class="suite-badge badge-info">TVA la încasare</span>' : ''
    ].filter(Boolean).join('');

    area.innerHTML = `
      <div class="anaf-card-res">
        <div class="anaf-company-title">${esc(c.name)}</div>
        <div class="anaf-badges-row">${badges}</div>
        <div class="anaf-kv-grid">
          <div><span>CUI</span><strong>${esc(c.vatPayer ? 'RO' + c.cui : c.cui)}</strong></div>
          <div><span>Nr. Reg. Com.</span><strong>${esc(c.regCom || '—')}</strong></div>
          <div><span>Cod CAEN</span><strong>${esc(c.caen || '—')}</strong></div>
          <div><span>Județ</span><strong>${esc(c.county || '—')}</strong></div>
          <div><span>Telefon ANAF</span><strong>${esc(c.phone || '—')}</strong></div>
          <div><span>Stare ONRC</span><strong>${esc(c.registrationState || '—')}</strong></div>
          <div class="anaf-kv-full"><span>Sediu social</span><strong>${esc(c.address || '—')}</strong></div>
        </div>
      </div>
    `;
  }

  async function runAnafLookup(queryInput, target = 'tab') {
    const cleaned = String(queryInput || '').trim();
    if (!cleaned) {
      toast('Introdu un CUI, un nume de firmă sau un website.', 'error');
      return null;
    }
    const isPureCui = /^(?:RO)?\s*\d{5,10}$/i.test(cleaned.replace(/[\s.-]+/g, ''));
    try {
      if (isPureCui) {
        toast('Se interoghează ANAF v9...', 'info');
        const data = await apiJson('/api/anaf-lookup', {
          method: 'POST',
          body: JSON.stringify({ cui: cleaned })
        });
        lastAnafCompany = data.company;
        renderAnafCard(data.company);
        if (target === 'builder') sendAnafCompanyToBuilder(data.company);
        else toast(`Firmă verificată ANAF: ${data.company.name}`, 'success');
        return data.company;
      }

      // Dacă utilizatorul a introdus Nume firmă / Brand / Website -> căutare pe net + verificare LIVE ANAF v9!
      toast(`Caut pe net datele oficiale pentru „${cleaned}”...`, 'info');
      const found = await apiJson('/api/company/search-official', {
        method: 'POST',
        body: JSON.stringify({ query: cleaned })
      });
      const verified = (found.results || []).find(r => r.verifiedAnaf);
      if (verified) {
        lastAnafCompany = verified;
        renderAnafCard(verified);
        if (target === 'builder') sendAnafCompanyToBuilder(verified);
        else toast(`Firmă găsită și verificată ANAF: ${verified.name} (CUI ${verified.cui})`, 'success');
        return verified;
      }
      // Dacă nu s-a găsit CUI verificat, afișăm rezultatele web + link-uri oficiale direct în panou
      const area = document.getElementById('anafResultArea');
      if (area) {
        const links = found.officialLinks || {};
        const itemsHtml = (found.results || []).slice(0, 4).map(r => `
          <div style="padding:8px 0;border-bottom:1px solid var(--hair)">
            <strong>${esc(r.name)}</strong> ${r.city || r.county ? `<span class="hint">· ${esc([r.city, r.county].filter(Boolean).join(', '))}</span>` : ''}
            <div class="hint">${esc(r.address || '')} ${r.phone ? ' · Tel: ' + esc(r.phone) : ''} ${r.website ? ` · <a href="${esc(r.website)}" target="_blank" rel="noopener">${esc(r.website)}</a>` : ''}</div>
          </div>
        `).join('');
        area.innerHTML = `
          <div class="anaf-card-res">
            <div class="anaf-company-title">Rezultate publice pentru „${esc(cleaned)}”</div>
            <p class="hint" style="margin:6px 0 10px">Nu am extras automat CUI-ul din sursele publice pentru această denumire. Poți verifica rapid pe registrele oficiale și introduce CUI-ul exact:</p>
            ${itemsHtml || '<div class="hint">Nicio potrivire directă pe OpenStreetMap.</div>'}
            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px">
              ${links.listafirme ? `<a class="btn btn-secondary btn-sm" href="${esc(links.listafirme)}" target="_blank" rel="noopener">↗ ListaFirme</a>` : ''}
              ${links.portalJust ? `<a class="btn btn-secondary btn-sm" href="${esc(links.portalJust)}" target="_blank" rel="noopener">↗ Portal Justiție</a>` : ''}
              ${links.googleOfficial ? `<a class="btn btn-ghost btn-sm" href="${esc(links.googleOfficial)}" target="_blank" rel="noopener">↗ Google CUI Oficial</a>` : ''}
            </div>
          </div>
        `;
      }
      toast('Nu s-a găsit un CUI automat; am afișat rezultatele web și link-urile oficiale.', 'info');
      return null;
    } catch (err) {
      toast(err.message, 'error');
      return null;
    }
  }

  const btnBuilderAnaf = document.getElementById('btnBuilderAnafLookup');
  if (btnBuilderAnaf) {
    btnBuilderAnaf.addEventListener('click', () => {
      const v = document.getElementById('builderAnafCui')?.value || document.getElementById('companyCui')?.value;
      runAnafLookup(v, 'builder');
    });
  }

  const btnRunAnaf = document.getElementById('btnRunAnafLookup');
  const anafInput = document.getElementById('anafCuiInput');
  if (btnRunAnaf) {
    btnRunAnaf.addEventListener('click', () => runAnafLookup(anafInput?.value, 'tab'));
  }
  if (anafInput) {
    anafInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); runAnafLookup(anafInput.value, 'tab'); }
    });
  }

  document.getElementById('btnAnafToBuilder')?.addEventListener('click', () => sendAnafCompanyToBuilder(lastAnafCompany));
  document.getElementById('btnAnafToLead')?.addEventListener('click', async () => {
    if (!lastAnafCompany) return;
    try {
      await apiJson('/api/leads', {
        method: 'POST',
        body: JSON.stringify({
          numeFirma: lastAnafCompany.name,
          judet: lastAnafCompany.county || 'Vrancea',
          localitate: '',
          domeniu: lastAnafCompany.caen ? `CAEN ${lastAnafCompany.caen}` : 'Firmă verificată ANAF',
          telefon: lastAnafCompany.phone || '',
          adresa: lastAnafCompany.address || '',
          statusSite: lastAnafCompany.eFactura ? 'ANAF verificat • e-Factura' : 'ANAF verificat',
          statusLead: 'De sunat',
          note: `CUI ${lastAnafCompany.cui} | ${lastAnafCompany.regCom || ''}`
        })
      });
      toast(`Adăugat în Lead-uri: ${lastAnafCompany.name}`, 'success');
      setTimeout(() => window.location.reload(), 700);
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  // =========================================================================
  // 3. CALCULATOR 20 OBLIGAȚII LEGALE RO
  // =========================================================================
  async function refreshObligations() {
    const grid = document.getElementById('obligationsProfileGrid');
    const listEl = document.getElementById('obligationsList');
    const badge = document.getElementById('obligationsCountBadge');
    if (!grid || !listEl) return;

    const profile = { employees: Number(document.getElementById('profEmployees')?.value || 5) };
    grid.querySelectorAll('input[data-prof]').forEach(cb => {
      profile[cb.dataset.prof] = cb.checked;
    });

    try {
      const res = await apiJson('/api/obligations', {
        method: 'POST',
        body: JSON.stringify({ website: profile.website ? 'https://firma.ro' : '', profile, checklist: obligChecklist })
      });
      if (badge) badge.textContent = `${res.done}/${res.total} bifate (${res.score}%)`;
      listEl.innerHTML = (res.list || []).map(item => `
        <label class="oblig-item ${item.done ? 'oblig-done' : ''}">
          <input type="checkbox" data-oblig-id="${esc(item.id)}" ${item.done ? 'checked' : ''} />
          <div class="oblig-body">
            <div class="oblig-top">
              <strong>${esc(item.title)}</strong>
              <span class="suite-badge badge-info">${esc(item.law)}</span>
            </div>
            <div class="oblig-why">${esc(item.why)}</div>
            <div class="oblig-act">→ ${esc(item.action)}</div>
          </div>
        </label>
      `).join('');

      listEl.querySelectorAll('input[data-oblig-id]').forEach(cb => {
        cb.addEventListener('change', () => {
          obligChecklist[cb.dataset.obligId] = { done: cb.checked, at: new Date().toISOString() };
          localStorage.setItem(OBLIG_CHECKS_KEY, JSON.stringify(obligChecklist));
          refreshObligations();
        });
      });
    } catch (err) {
      listEl.innerHTML = `<div class="empty-state"><p>${esc(err.message)}</p></div>`;
    }
  }

  document.getElementById('obligationsProfileGrid')?.addEventListener('change', refreshObligations);

  // =========================================================================
  // 4. GENERATOR ACTE & CONTRACTE TIP (10 MODELE + SHA-256)
  // =========================================================================
  const agencyFields = {
    denumire: 'agDenumire',
    cui: 'agCui',
    regCom: 'agRegCom',
    reprezentant: 'agRep',
    sediu: 'agSediu',
    iban: 'agIban',
    email: 'agEmail'
  };

  function loadAgencyProfile() {
    const saved = loadJsonLocal(AGENCY_KEY, {
      denumire: 'Atelierul Web SRL',
      sediu: 'Focșani, jud. Vrancea',
      email: 'contact@atelierulweb.ro'
    });
    for (const [k, id] of Object.entries(agencyFields)) {
      const el = document.getElementById(id);
      if (el && saved[k]) el.value = saved[k];
    }
  }

  function readAgencyProfile() {
    const out = {};
    for (const [k, id] of Object.entries(agencyFields)) {
      out[k] = (document.getElementById(id)?.value || '').trim();
    }
    localStorage.setItem(AGENCY_KEY, JSON.stringify(out));
    return out;
  }

  function extractPlaceholders(body) {
    const keys = [];
    const seen = new Set();
    const re = /\{\{([^}]+)\}\}/g;
    let m;
    while ((m = re.exec(body)) !== null) {
      const k = m[1].trim();
      if (k === 'azi' || k === 'nr' || k === 'localitate' || k.startsWith('firma.')) continue;
      if (!seen.has(k)) { seen.add(k); keys.push(k); }
    }
    return keys;
  }

  function prettyFieldLabel(k) {
    const map = {
      nume: 'Nume client / Firmă beneficiar',
      adresa: 'Adresă / Sediu beneficiar',
      cui: 'CUI / CNP beneficiar',
      reprezentant: 'Reprezentant legal client',
      email: 'Email client',
      telefon: 'Telefon client',
      obiect: 'Obiectul serviciilor',
      pret: 'Preț Setup / Serviciu (ex: 2.500 RON)',
      abonament_mrr: 'Abonament lunar mentenanță MRR (ex: 350 RON)',
      tip_automatizare: 'Tip automatizare livrată',
      integrari_incluse: 'Integrări / API-uri incluse',
      canal_bot: 'Canal bot / asistent (ex: WhatsApp Business Oficial)',
      numar_whatsapp: 'Număr WhatsApp dedicat / canal',
      site_web: 'Website client',
      orar_firma: 'Program de lucru firmă (ex: Luni–Vineri 09:00–18:00)',
      termen_plata: 'Termen de plată (zile)',
      data_final: 'Data finalizare / valabilitate',
      penalitati: 'Penalități întârziere (% / zi)',
      preaviz: 'Preaviz reziliere (zile)',
      ce_se_preda: 'Ce se predă',
      stare: 'Starea la predare',
      scop: 'Scopul documentului',
      ani: 'Durată confidențialitate (ani)',
      ani_pastrare: 'Durată păstrare date (ani)'
    };
    return map[k] || k.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase());
  }

  function getSelectedAutomationPack() {
    const sel = document.getElementById('docAutoPackSelect');
    if (!sel || !sel.value) return allAutomationPacks[0] || null;
    return allAutomationPacks.find(p => p.id === sel.value) || allAutomationPacks[0] || null;
  }

  function buildDocValuesFromSelected(extraDefaults = {}) {
    const pack = getSelectedAutomationPack();
    const e = selectedDocEntity || {};
    const addrParts = [e.adresa, e.localitate, e.judet].filter(Boolean);
    const fullAddr = e.adresa || addrParts.join(', ');
    const oneTimeTxt = e.oneTimeValue ? `${Number(e.oneTimeValue).toLocaleString('ro-RO')} RON` : (pack ? pack.defaultPret : '2.500 RON');
    const mrrTxt = e.mrrValue ? `${Number(e.mrrValue).toLocaleString('ro-RO')} RON` : (pack ? pack.defaultMrr : '350 RON');

    return {
      nume: e.numeFirma || e.name || '',
      adresa: fullAddr || '',
      cui: e.cui || '',
      reprezentant: e.persoanaContact || e.reprezentant || (e.numeFirma ? `Administrator ${e.numeFirma}` : ''),
      email: e.email || '',
      telefon: e.telefon || e.phone || '',
      site_web: e.websiteUrl || e.website || e.demoUrl || 'site-ul oficial al beneficiarului',
      numar_whatsapp: e.telefon || e.phone || 'numărul oficial dedicat WhatsApp Business',
      tip_automatizare: (pack && pack.defaultTip) || 'Automatizare procese digitale & programări',
      obiect: (pack && pack.defaultTip) || 'Implementare site web, automatizări și mentenanță',
      integrari_incluse: (pack && pack.defaultIntegrari) || 'Meta WhatsApp Cloud API, n8n, Google Calendar',
      canal_bot: (pack && pack.defaultCanal) || 'WhatsApp Business Oficial (Meta Cloud API)',
      pret: oneTimeTxt,
      abonament_mrr: mrrTxt,
      orar_firma: 'Luni – Vineri, 09:00 – 18:00',
      termen_plata: '5',
      penalitati: '0.1',
      preaviz: '15',
      ani: '3',
      ani_pastrare: '5',
      stare: 'Conformă, testată live fără defecțiuni',
      ce_se_preda: (pack && pack.defaultTip) || 'Soluție web & automatizare configurată și testată live',
      ...extraDefaults
    };
  }

  function applyEntityValuesToDocInputs() {
    const vals = buildDocValuesFromSelected();
    let filled = 0;
    document.querySelectorAll('#docDynamicFields input[data-doc-key]').forEach(inp => {
      const k = inp.dataset.docKey;
      if (vals[k]) {
        inp.value = vals[k];
        filled++;
      }
    });
    return filled;
  }

  function renderDocFieldsForTemplate(tplKey) {
    const tpl = allSabloane.find(s => s.key === tplKey);
    const box = document.getElementById('docDynamicFields');
    if (!tpl || !box) return;
    const keys = extractPlaceholders(tpl.body);
    const defaults = buildDocValuesFromSelected();
    box.innerHTML = keys.map(k => `
      <div class="field">
        <label for="docf_${esc(k)}">${esc(prettyFieldLabel(k))}</label>
        <input type="text" id="docf_${esc(k)}" data-doc-key="${esc(k)}" value="${esc(defaults[k] || '')}" placeholder="Completează ${esc(k)}..." />
      </div>
    `).join('');
  }

  function renderAutomationPackPills() {
    const pack = getSelectedAutomationPack();
    const descEl = document.getElementById('docAutoPackDesc');
    const pillsEl = document.getElementById('docAutoPackPills');
    if (!pack || !pillsEl) return;
    if (descEl) descEl.textContent = pack.description || '';
    const activeTpl = document.getElementById('docTemplateSelect')?.value || '';
    pillsEl.innerHTML = (pack.docs || []).map((docKey, idx) => {
      const tpl = allSabloane.find(s => s.key === docKey);
      const label = tpl ? tpl.name : docKey;
      return `<button type="button" class="doc-pack-pill ${docKey === activeTpl ? 'active' : ''}" data-pack-doc="${esc(docKey)}">0${idx + 1}. ${esc(label)}</button>`;
    }).join('');
    pillsEl.querySelectorAll('[data-pack-doc]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.packDoc;
        const sel = document.getElementById('docTemplateSelect');
        if (sel) sel.value = key;
        renderDocFieldsForTemplate(key);
        renderAutomationPackPills();
        renderSelectedDoc();
      });
    });
  }

  async function loadDocClientPicker() {
    const sel = document.getElementById('docClientPicker');
    if (!sel) return;
    const prev = sel.value;
    try {
      const [cRes, lRes] = await Promise.all([
        apiJson('/api/clients').catch(() => ({ clients: [] })),
        apiJson('/api/leads').catch(() => ({ leads: [] }))
      ]);
      docClientsCache = Array.isArray(cRes.clients) ? cRes.clients : [];
      docLeadsCache = Array.isArray(lRes.leads) ? lRes.leads : [];

      let html = '<option value="">— Selectează un Client Activ sau Lead din CRM —</option>';
      if (docClientsCache.length) {
        html += '<optgroup label="Clienți Activi (Gestionare)">';
        docClientsCache.slice(0, 80).forEach(c => {
          html += `<option value="client:${esc(c.id)}">${esc(c.numeFirma)} ${c.cui ? '(CUI ' + esc(c.cui) + ')' : ''}</option>`;
        });
        html += '</optgroup>';
      }
      if (docLeadsCache.length) {
        html += '<optgroup label="Lead-uri CRM (Vânzare)">';
        docLeadsCache.slice(0, 100).forEach(l => {
          html += `<option value="lead:${esc(l.id)}">${esc(l.numeFirma)} · ${esc(l.localitate || l.judet || '')}</option>`;
        });
        html += '</optgroup>';
      }
      sel.innerHTML = html;
      if (prev && sel.querySelector(`option[value="${CSS.escape(prev)}"]`)) {
        sel.value = prev;
      }
    } catch {}
  }

  async function renderFullAutomationPack() {
    const pack = getSelectedAutomationPack();
    if (!pack || !pack.docs || !pack.docs.length) return;
    const btn = document.getElementById('btnRenderFullAutoPack');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Se generează dosarul...';
    }
    try {
      const firma = readAgencyProfile();
      // Combinăm valorile curente editate manual cu valorile clientului & pachetului
      const values = buildDocValuesFromSelected();
      document.querySelectorAll('#docDynamicFields input[data-doc-key]').forEach(inp => {
        const v = inp.value.trim();
        if (v) values[inp.dataset.docKey] = v;
      });

      const renderedList = [];
      for (let i = 0; i < pack.docs.length; i++) {
        const key = pack.docs[i];
        const res = await apiJson('/api/render-doc', {
          method: 'POST',
          body: JSON.stringify({
            key,
            firma,
            values,
            nr: `AW-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}-${i + 1}`
          })
        });
        renderedList.push(res);
      }

      const clientLabel = values.nume || 'Client Neselectat';
      lastRenderedDoc = {
        name: `Dosar ${pack.name} — ${clientLabel}`,
        nr: renderedList.map(r => r.nr).join(', '),
        text: renderedList.map((r, i) => `==================== ACT ${i + 1}/${renderedList.length}: ${r.name} ====================\n\n${r.text}\n\n[SHA-256: ${r.sha256}]`).join('\n\n\n')
      };

      document.getElementById('docPreviewTitle').textContent = `DOSAR COMPLET (${renderedList.length} acte): ${pack.name} — ${clientLabel}`;
      document.getElementById('docShaBadge').textContent = `${renderedList.length} acte cu amprentă SHA-256 individuală`;
      document.getElementById('docPreviewPaper').innerHTML = renderedList.map((r, i) => `
        <div class="doc-pack-section ${i > 0 ? 'doc-pack-break' : ''}">
          <div class="doc-pack-banner">ACT 0${i + 1} / 0${renderedList.length} · ${esc(r.name)}</div>
          ${markdownDocToHtml(r.text)}
          <div class="doc-foot-hash">Nr. ${esc(r.nr)} · Data ${esc(r.date)} · Amprentă integritate SHA-256: ${esc(r.sha256)}</div>
        </div>
      `).join('');
      toast(`Dosar complet generat: ${renderedList.length} acte pregătite pentru ${clientLabel}!`, 'success');
    } catch (err) {
      toast('Eroare generare dosar: ' + err.message, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = '📦 Generează TOT Dosarul Automatizării';
      }
    }
  }

  function pullClientFromBuilderIntoDoc() {
    const map = {
      nume: document.getElementById('legalName')?.value || document.getElementById('businessName')?.value || '',
      adresa: document.getElementById('address')?.value || '',
      cui: document.getElementById('companyCui')?.value || '',
      email: document.getElementById('email')?.value || '',
      telefon: document.getElementById('phone')?.value || '',
      obiect: 'Realizare site web de prezentare, configurare conformitate ANPC / GDPR și mentenanță'
    };
    let count = 0;
    for (const [k, v] of Object.entries(map)) {
      const inp = document.getElementById(`docf_${k}`);
      if (inp && v) { inp.value = v; count++; }
    }
    toast(count ? `Preluat automat ${count} câmpuri din Constructor.` : 'Completează mai întâi datele în Constructor.', count ? 'success' : 'info');
  }

  function markdownDocToHtml(text) {
    const lines = String(text || '').split(/\r?\n/);
    let html = '';
    let inList = false;
    for (const raw of lines) {
      const ln = raw.trim();
      if (!ln) {
        if (inList) { html += '</ul>'; inList = false; }
        continue;
      }
      if (ln === '[[semnaturi]]') {
        if (inList) { html += '</ul>'; inList = false; }
        html += `<div class="doc-sigs"><div><strong>PRESTATOR</strong><br/><br/>______________________</div><div><strong>BENEFICIAR</strong><br/><br/>______________________</div></div>`;
        continue;
      }
      if (ln.startsWith('# ')) {
        if (inList) { html += '</ul>'; inList = false; }
        html += `<h1>${esc(ln.slice(2))}</h1>`;
      } else if (ln.startsWith('## ')) {
        if (inList) { html += '</ul>'; inList = false; }
        html += `<h2>${esc(ln.slice(3))}</h2>`;
      } else if (ln.startsWith('- ')) {
        if (!inList) { html += '<ul>'; inList = true; }
        html += `<li>${esc(ln.slice(2))}</li>`;
      } else {
        if (inList) { html += '</ul>'; inList = false; }
        html += `<p>${esc(ln)}</p>`;
      }
    }
    if (inList) html += '</ul>';
    return html;
  }

  async function renderSelectedDoc() {
    const sel = document.getElementById('docTemplateSelect');
    if (!sel || !sel.value) return;
    const values = {};
    document.querySelectorAll('#docDynamicFields input[data-doc-key]').forEach(inp => {
      values[inp.dataset.docKey] = inp.value.trim();
    });
    const firma = readAgencyProfile();
    try {
      const res = await apiJson('/api/render-doc', {
        method: 'POST',
        body: JSON.stringify({ key: sel.value, firma, values })
      });
      lastRenderedDoc = res;
      document.getElementById('docPreviewTitle').textContent = `${res.name} (${res.nr})`;
      document.getElementById('docShaBadge').textContent = `SHA-256: ${res.sha256.slice(0, 16)}…`;
      document.getElementById('docPreviewPaper').innerHTML =
        markdownDocToHtml(res.text) +
        `<div class="doc-foot-hash">Nr. ${esc(res.nr)} · Data ${esc(res.date)} · Amprentă integritate SHA-256: ${esc(res.sha256)}</div>`;
      toast('Document generat cu succes!', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function loadSabloane() {
    const sel = document.getElementById('docTemplateSelect');
    const packSel = document.getElementById('docAutoPackSelect');
    if (!sel) return;
    try {
      const res = await apiJson('/api/sabloane');
      allSabloane = res.sabloane || [];
      allAutomationPacks = res.automationPacks || [];
      sel.innerHTML = allSabloane.map(s => `<option value="${esc(s.key)}">[${esc(s.category)}] ${esc(s.name)}</option>`).join('');
      if (packSel && allAutomationPacks.length) {
        packSel.innerHTML = allAutomationPacks.map(p => `<option value="${esc(p.id)}">${esc(p.name)} (${p.docs.length} acte)</option>`).join('');
        packSel.addEventListener('change', () => {
          renderAutomationPackPills();
          applyEntityValuesToDocInputs();
        });
        renderAutomationPackPills();
      }
      if (allSabloane.length) {
        renderDocFieldsForTemplate(allSabloane[0].key);
      }
      sel.addEventListener('change', () => {
        renderDocFieldsForTemplate(sel.value);
        renderAutomationPackPills();
      });
    } catch { /* ignore */ }
  }

  document.getElementById('docClientPicker')?.addEventListener('change', (e) => {
    const val = e.target.value;
    if (!val) {
      selectedDocEntity = null;
      return;
    }
    const [kind, id] = val.split(':');
    const rec = kind === 'client'
      ? docClientsCache.find(c => c.id === id)
      : docLeadsCache.find(l => l.id === id);
    if (!rec) return;
    selectedDocEntity = rec;
    applyEntityValuesToDocInputs();
    toast(`Client selectat pentru toate actele: ${rec.numeFirma}`, 'success');
  });

  document.getElementById('btnRenderFullAutoPack')?.addEventListener('click', renderFullAutomationPack);

  window.addEventListener('atelier:select-doc-client', async (e) => {
    const c = e.detail && e.detail.client;
    if (!c) return;
    selectedDocEntity = c;
    await loadDocClientPicker();
    const picker = document.getElementById('docClientPicker');
    if (picker && c.id) {
      const optVal = `client:${c.id}`;
      if (picker.querySelector(`option[value="${CSS.escape(optVal)}"]`)) picker.value = optVal;
    }
    applyEntityValuesToDocInputs();
    toast(`Date preluate automat pentru ${c.numeFirma} în toate actele!`, 'success');
  });

  window.addEventListener('atelier:module-changed', (e) => {
    if (e.detail && e.detail.module === 'docs') {
      loadDocClientPicker();
    }
  });

  document.getElementById('btnDocPullFromBuilder')?.addEventListener('click', pullClientFromBuilderIntoDoc);
  document.getElementById('btnRenderDoc')?.addEventListener('click', renderSelectedDoc);
  document.getElementById('btnCopyDocText')?.addEventListener('click', async () => {
    if (!lastRenderedDoc) { toast('Generează mai întâi documentul.', 'info'); return; }
    await navigator.clipboard.writeText(lastRenderedDoc.text);
    toast('Textul documentului a fost copiat!', 'success');
  });
  document.getElementById('btnPrintGeneratedDoc')?.addEventListener('click', () => {
    if (!lastRenderedDoc) { toast('Generează mai întâi documentul sau dosarul complet.', 'info'); return; }
    const html = `<!DOCTYPE html><html lang="ro"><head><meta charset="UTF-8"><title>${esc(lastRenderedDoc.name)}</title>
      <style>body{font-family:Inter,Segoe UI,Arial,sans-serif;max-width:760px;margin:36px auto;color:#111;line-height:1.55;font-size:13.5px}
      h1{font-size:20px;text-align:center;margin-bottom:6px}h2{font-size:15px;margin:18px 0 6px}p{margin:8px 0}ul{margin:6px 0 10px 22px}
      .doc-pack-banner{font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#555;border-bottom:1px solid #111;padding-bottom:4px;margin-bottom:14px}
      .doc-pack-break{margin-top:40px;padding-top:24px;border-top:2px dashed #ccc}
      .doc-sigs{display:flex;justify-content:space-between;margin-top:42px;padding-top:12px}
      .doc-foot-hash{margin-top:36px;padding-top:10px;border-top:1px solid #ddd;font-size:10.5px;color:#666;font-family:monospace;word-break:break-all}
      @media print{body{margin:14mm}.doc-pack-break{page-break-before:always;border-top:none;margin-top:0;padding-top:0}}</style></head><body>${document.getElementById('docPreviewPaper').innerHTML}</body></html>`;
    const win = window.open('', '_blank');
    if (win) {
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 250);
      return;
    }
    let frame = document.getElementById('__awDocPrintFrame');
    if (!frame) {
      frame = document.createElement('iframe');
      frame.id = '__awDocPrintFrame';
      frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
      document.body.appendChild(frame);
    }
    frame.srcdoc = html;
    frame.onload = () => {
      try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch {}
    };
  });

  // =========================================================================
  // 5. CATALOG EXEMPLE AUTOMATIZĂRI + APLICAȚII & LICENȚE IMM (20 soluții)
  // =========================================================================
  let allAutomationExamples = [];
  let activeAutoCat = '';

  function renderAutomationExamples() {
    const grid = document.getElementById('catalogAutoExamplesGrid');
    if (!grid) return;
    const list = allAutomationExamples.length ? allAutomationExamples : (window.ATELIER_AUTOMATIONS || []);
    const q = (document.getElementById('catalogSearchInput')?.value || '').trim().toLowerCase();

    const filtered = list.filter(ex => {
      if (activeAutoCat && ex.category !== activeAutoCat) return false;
      if (!q) return true;
      const hay = `${ex.title} ${ex.categoryLabel} ${ex.before} ${ex.after} ${ex.neverLost} ${ex.idealFor} ${ex.tool || ''}`.toLowerCase();
      return hay.includes(q);
    });

    if (!filtered.length) {
      grid.innerHTML = '<div class="empty-state"><p>Niciun exemplu de automatizare nu corespunde filtrului.</p></div>';
      return;
    }

    grid.innerHTML = filtered.map(ex => `
      <article class="auto-example-card">
        <div class="catalog-card-top">
          <span class="suite-badge badge-info">${esc(ex.categoryLabel)}</span>
          <span class="suite-badge badge-ok">⏱️ ${esc(ex.timeSaved)}</span>
        </div>
        <h4>${esc(ex.title)}</h4>
        <div class="auto-compare">
          <div class="auto-before"><strong>Înainte (manual):</strong> ${esc(ex.before)}</div>
          <div class="auto-after"><strong>După (automat):</strong> ${esc(ex.after)}</div>
          <div class="auto-safe"><strong>✓ Nu mai pierzi info:</strong> ${esc(ex.neverLost)}</div>
        </div>
        <div class="auto-meta-line">
          <span><strong>Ideal pt:</strong> ${esc(ex.idealFor)}</span>
          ${ex.tool ? `<span class="hint">Tool: ${esc(ex.tool)}</span>` : ''}
        </div>
        <div class="auto-card-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-copy-auto="${esc(ex.id)}">📋 Copiază pt. client</button>
          <span class="hint">${esc(ex.priceHint || '')}</span>
        </div>
      </article>
    `).join('');

    grid.querySelectorAll('[data-copy-auto]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const ex = list.find(x => x.id === btn.dataset.copyAuto);
        if (!ex) return;
        const msg = `⚡ Exemplu automatizare: ${ex.title}\n• Problema (înainte): ${ex.before}\n• Cum funcționează automat: ${ex.after}\n• Ce nu mai pierzi: ${ex.neverLost}\n• Timp economisit: ${ex.timeSaved} (${ex.priceHint})`;
        try {
          await navigator.clipboard.writeText(msg);
          toast('Exemplul a fost copiat — îl poți lipi direct pe WhatsApp clientului!', 'success');
        } catch {
          toast('Nu s-a putut copia automat.');
        }
      });
    });
  }

  function renderCatalog() {
    renderAutomationExamples();
    const grid = document.getElementById('catalogGrid');
    if (!grid) return;
    const q = (document.getElementById('catalogSearchInput')?.value || '').trim().toLowerCase();
    const pil = document.getElementById('catalogPillarFilter')?.value || '';

    const filtered = allCatalogApps.filter(a => {
      if (pil && a.pillar !== pil) return false;
      if (!q) return true;
      const hay = `${a.name} ${a.pillar} ${a.replaces} ${(a.examples || []).join(' ')} ${(a.laws || []).join(' ')} ${a.license?.name || ''} ${a.license?.note || ''}`.toLowerCase();
      return hay.includes(q);
    });

    if (!filtered.length) {
      grid.innerHTML = '<div class="empty-state"><p>Nicio aplicație nu corespunde filtrului.</p></div>';
      return;
    }

    grid.innerHTML = filtered.map(a => {
      const isWarn = a.license && a.license.status === 'atentie';
      const examplesBlock = (a.examples && a.examples.length)
        ? `<div class="catalog-examples-box"><strong>⚡ Exemple concrete:</strong><ul>${a.examples.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>`
        : '';
      return `
        <article class="catalog-card">
          <div class="catalog-card-top">
            <span class="suite-badge badge-info">${esc(a.pillar)}</span>
            <span class="suite-badge ${isWarn ? 'badge-warn' : 'badge-ok'}">${isWarn ? '⚠️ ' : '✓ '}${esc(a.license?.name || 'Licență')}</span>
          </div>
          <h3>${esc(a.name)}</h3>
          <p class="catalog-replaces"><strong>Înlocuiește:</strong> ${esc(a.replaces || '—')}</p>
          ${examplesBlock}
          <p class="catalog-lic-note">${esc(a.license?.note || '')}</p>
          <div class="catalog-laws">${(a.laws || []).map(l => `<span class="law-chip">${esc(l)}</span>`).join('')}</div>
          <details class="catalog-more">
            <summary>Clauze contract &amp; Checklist Go-Live</summary>
            <div class="catalog-more-body">
              <p><strong>Date prelucrate:</strong> ${esc(a.data || '')}</p>
              <p><strong>Păstrare date:</strong> ${esc(a.retention || '')}</p>
              ${(a.clauses || []).length ? `<div><strong>Clauze cheie:</strong><ul>${a.clauses.map(([t, d]) => `<li><strong>${esc(t)}:</strong> ${esc(d)}</li>`).join('')}</ul></div>` : ''}
              ${(a.golive || []).length ? `<div><strong>Checklist înainte de lansare:</strong><ul>${a.golive.map(g => `<li>${esc(g)}</li>`).join('')}</ul></div>` : ''}
            </div>
          </details>
        </article>
      `;
    }).join('');
  }

  async function loadCatalog() {
    try {
      const res = await apiJson('/api/catalog');
      allCatalogApps = res.apps || [];
      allAutomationExamples = res.automationExamples || window.ATELIER_AUTOMATIONS || [];
      renderCatalog();
    } catch {
      allAutomationExamples = window.ATELIER_AUTOMATIONS || [];
      renderAutomationExamples();
    }
  }

  document.getElementById('autoCategoryFilters')?.querySelectorAll('[data-auto-cat]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeAutoCat = btn.dataset.autoCat || '';
      document.querySelectorAll('#autoCategoryFilters [data-auto-cat]').forEach(b => b.classList.toggle('active', b === btn));
      renderAutomationExamples();
    });
  });

  document.getElementById('catalogSearchInput')?.addEventListener('input', renderCatalog);
  document.getElementById('catalogPillarFilter')?.addEventListener('change', renderCatalog);

  // =========================================================================
  // 6. PROSPECTARE BATCH MULTI-SITE (în Tab Conformitate)
  // =========================================================================
  document.getElementById('btnRunBatchAudit')?.addEventListener('click', async () => {
    const ta = document.getElementById('batchUrlsInput');
    const out = document.getElementById('batchAuditResults');
    const btn = document.getElementById('btnRunBatchAudit');
    if (!ta || !out) return;
    const urls = ta.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (!urls.length) { toast('Lipește cel puțin un site în casetă.', 'error'); return; }

    btn.disabled = true;
    btn.textContent = `Se scanează (${Math.min(10, urls.length)})...`;
    out.innerHTML = '<div class="empty-state"><p>Se scanează site-urile pe rând, te rog așteaptă câteva secunde...</p></div>';

    try {
      const res = await apiJson('/api/batch-audit', {
        method: 'POST',
        body: JSON.stringify({ urls })
      });
      const rows = res.results || [];
      out.innerHTML = rows.map((r, idx) => {
        if (!r.ok) {
          return `<div class="batch-row"><span class="suite-badge badge-danger">ERR</span><span class="batch-url">${esc(r.url)}</span><span class="hint">${esc(r.error)}</span></div>`;
        }
        const cls = r.score < 50 ? 'badge-danger' : (r.score < 75 ? 'badge-warn' : 'badge-ok');
        return `
          <div class="batch-row">
            <span class="suite-badge ${cls}">${r.score}%</span>
            <div class="batch-info">
              <strong>${esc(r.url)}</strong>
              <span class="hint">${r.failCount} neconformități${r.topIssues?.length ? ' · ' + esc(r.topIssues.join(', ')) : ''}</span>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" data-batch-add="${idx}">+ Lead</button>
          </div>
        `;
      }).join('');

      out.querySelectorAll('button[data-batch-add]').forEach(b => {
        b.addEventListener('click', async () => {
          const item = rows[Number(b.dataset.batchAdd)];
          if (!item) return;
          try {
            const host = item.url.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
            await apiJson('/api/leads', {
              method: 'POST',
              body: JSON.stringify({
                numeFirma: host,
                judet: 'Prospectare Web',
                localitate: '',
                domeniu: `Audit ${item.score}% (${item.failCount} probleme)`,
                statusSite: `Site existent • Scor ${item.score}%`,
                statusLead: 'De sunat',
                note: `URL: ${item.url} | Probleme: ${(item.topIssues || []).join('; ')}`
              })
            });
            b.textContent = '✓ Salvat';
            b.disabled = true;
            toast(`Lead adăugat: ${host}`, 'success');
          } catch (e) { toast(e.message, 'error'); }
        });
      });
    } catch (err) {
      out.innerHTML = `<div class="empty-state"><p>${esc(err.message)}</p></div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Scanează lista';
    }
  });

  // =========================================================================
  // 6. CĂUTARE UNIVERSALĂ FIRMĂ PE NET -> INFO OFICIALE ANAF (#view-prospect)
  // =========================================================================
  const btnOfficialSearch = document.getElementById('btnSearchOfficialCompany');
  const inpOfficialQuery = document.getElementById('officialCompanyQuery');
  const inpOfficialCity = document.getElementById('officialCompanyCity');
  const areaOfficialOut = document.getElementById('officialSearchResultsArea');

  async function runOfficialCompanySearch() {
    if (!inpOfficialQuery || !areaOfficialOut) return;
    const query = inpOfficialQuery.value.trim();
    const city = inpOfficialCity ? inpOfficialCity.value.trim() : '';
    if (!query || query.length < 2) {
      toast('Scrie un nume de firmă, CUI, website sau telefon.', 'error');
      return;
    }
    if (btnOfficialSearch) {
      btnOfficialSearch.disabled = true;
      btnOfficialSearch.textContent = 'Caut pe net & ANAF...';
    }
    areaOfficialOut.innerHTML = '<div class="empty-state"><p>Se caută firma pe net și se verifică datele oficiale în registrul ANAF v9...</p></div>';
    try {
      const data = await apiJson('/api/company/search-official', {
        method: 'POST',
        body: JSON.stringify({ query, city })
      });
      const rows = Array.isArray(data.results) ? data.results : [];
      const links = data.officialLinks || {};

      if (!rows.length) {
        areaOfficialOut.innerHTML = `
          <div class="official-company-card">
            <strong>Nu am găsit automat un CUI sau sediu pentru „${esc(query)}”.</strong>
            <p class="hint" style="margin:6px 0 10px">Încearcă cu CUI-ul exact sau deschide direct registrele oficiale:</p>
            <div class="official-links-row">
              ${links.listafirme ? `<a class="btn btn-secondary btn-sm" href="${esc(links.listafirme)}" target="_blank" rel="noopener">↗ ListaFirme</a>` : ''}
              ${links.portalJust ? `<a class="btn btn-secondary btn-sm" href="${esc(links.portalJust)}" target="_blank" rel="noopener">↗ Portal Justiție</a>` : ''}
              ${links.googleOfficial ? `<a class="btn btn-ghost btn-sm" href="${esc(links.googleOfficial)}" target="_blank" rel="noopener">↗ Google CUI Oficial</a>` : ''}
            </div>
          </div>
        `;
        return;
      }

      const CRM_TAGS = ['Fără site — Cald', 'Site vechi / Neconform', 'Prioritate Mare', 'De sunat azi', 'Recomandare / Inbound'];
      areaOfficialOut.innerHTML = `
        <div class="hint" style="margin-bottom:8px">Surse interogate: <strong>${esc((data.sourcesUsed || []).join(' → '))}</strong> · ${data.officialCount || 0} verificat(e) LIVE ANAF</div>
        <div class="official-results-grid">
          ${rows.map((r, idx) => {
            const badges = r.verifiedAnaf
              ? [
                `<span class="suite-badge ${r.inactive ? 'badge-danger' : 'badge-ok'}">${r.inactive ? 'INACTIV FISCAL' : '✓ VERIFICAT ANAF OFICIAL'}</span>`,
                r.vatPayer ? '<span class="suite-badge badge-info">TVA: DA</span>' : '<span class="suite-badge badge-muted">Neplătitor TVA</span>',
                r.eFactura ? '<span class="suite-badge badge-ok">RO e-Factura</span>' : ''
              ].filter(Boolean).join('')
              : `<span class="suite-badge badge-muted">${esc(r.source || 'Sursă publică')}</span>`;
            const rl = r.officialLinks || links;
            return `
              <div class="official-company-card ${r.verifiedAnaf ? 'is-anaf-verified' : ''}">
                <div class="official-card-head">
                  <div>
                    <div class="official-card-title">${esc(r.name)}</div>
                    <div class="anaf-badges-row" style="margin-top:4px">${badges}</div>
                  </div>
                  ${r.cui ? `<span class="mono-text" style="font-weight:700">CUI: ${esc(r.vatPayer ? 'RO' + r.cui : r.cui)}</span>` : ''}
                </div>
                <div class="official-card-meta">
                  ${r.regCom ? `<span><strong>Reg. Com.:</strong> ${esc(r.regCom)}</span>` : ''}
                  ${r.caen ? `<span><strong>CAEN:</strong> ${esc(r.caen)}</span>` : ''}
                  ${r.registrationState ? `<span><strong>Stare:</strong> ${esc(r.registrationState)}</span>` : ''}
                  ${r.phone ? `<span><strong>Telefon:</strong> <a href="tel:${esc(r.phone)}">${esc(r.phone)}</a></span>` : ''}
                  ${r.email ? `<span><strong>Email:</strong> ${esc(r.email)}</span>` : ''}
                  ${r.website ? `<span><strong>Site:</strong> <a href="${esc(r.website)}" target="_blank" rel="noopener">${esc(r.website)}</a></span>` : '<span><strong>Site:</strong> Fără site detectat</span>'}
                  ${r.address ? `<span class="official-meta-full"><strong>Sediu / Adresă:</strong> ${esc(r.address)}</span>` : ''}
                </div>
                <div class="official-card-actions">
                  <select class="official-tag-sel" data-off-tag="${idx}" aria-label="Etichetă CRM">
                    ${CRM_TAGS.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('')}
                  </select>
                  <button type="button" class="btn btn-primary btn-sm" data-off-save="${idx}">✓ Trimite în CRM</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-off-pitch="${idx}">⚡ Ofertare</button>
                  ${r.website ? `<button type="button" class="btn btn-ghost btn-sm" data-off-audit="${idx}">🛡️ Audit Site</button>` : ''}
                  ${rl.listafirme ? `<a class="btn btn-ghost btn-sm" href="${esc(rl.listafirme)}" target="_blank" rel="noopener">↗ ListaFirme</a>` : ''}
                  ${rl.portalJust ? `<a class="btn btn-ghost btn-sm" href="${esc(rl.portalJust)}" target="_blank" rel="noopener">↗ Dosare Just</a>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;

      // Legare acțiuni 1-click pe rezultatele oficiale
      areaOfficialOut.querySelectorAll('[data-off-save]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const i = Number(btn.dataset.offSave);
          const r = rows[i];
          const tagSel = areaOfficialOut.querySelector(`[data-off-tag="${i}"]`);
          const eticheta = tagSel ? tagSel.value : 'De sunat azi';
          if (!r) return;
          btn.disabled = true;
          try {
            await apiJson('/api/leads', {
              method: 'POST',
              body: JSON.stringify({
                numeFirma: r.name,
                cui: r.cui || '',
                judet: r.county || 'România',
                localitate: r.city || '',
                domeniu: r.caen ? `CAEN ${r.caen}` : (r.category || 'Firmă verificată oficial'),
                telefon: r.phone || '',
                email: r.email || '',
                adresa: r.address || '',
                websiteUrl: r.website || '',
                eticheta,
                statusSite: r.website ? 'Site existent' : 'Fără site propriu',
                statusLead: 'De sunat',
                note: [r.cui ? `CUI ${r.cui}` : '', r.regCom || '', r.verifiedAnaf ? 'Verificat LIVE ANAF v9' : r.source].filter(Boolean).join(' · ')
              })
            });
            btn.textContent = '✓ În CRM';
            toast(`Salvat în CRM (${eticheta}): ${r.name}`, 'success');
            if (window.AtelierBridge && window.AtelierBridge.reloadLeads) window.AtelierBridge.reloadLeads();
          } catch (e) {
            btn.disabled = false;
            toast(e.message, 'error');
          }
        });
      });

      areaOfficialOut.querySelectorAll('[data-off-pitch]').forEach(btn => {
        btn.addEventListener('click', () => {
          const r = rows[Number(btn.dataset.offPitch)];
          if (!r) return;
          window.dispatchEvent(new CustomEvent('atelier:open-pitch', {
            detail: {
              lead: {
                numeFirma: r.name,
                cui: r.cui || '',
                judet: r.county || '',
                localitate: r.city || '',
                domeniu: r.caen ? `CAEN ${r.caen}` : (r.category || 'Servicii'),
                telefon: r.phone || '',
                email: r.email || '',
                adresa: r.address || '',
                websiteUrl: r.website || ''
              }
            }
          }));
        });
      });

      areaOfficialOut.querySelectorAll('[data-off-audit]').forEach(btn => {
        btn.addEventListener('click', () => {
          const r = rows[Number(btn.dataset.offAudit)];
          if (!r || !r.website) return;
          const urlInp = document.getElementById('auditUrlInput');
          if (urlInp) urlInp.value = r.website;
          if (window.AtelierBridge) window.AtelierBridge.switchModule('compliance');
          document.getElementById('btnRunUrlAudit')?.click();
        });
      });
    } catch (err) {
      areaOfficialOut.innerHTML = `<div class="empty-state"><p>${esc(err.message)}</p></div>`;
    } finally {
      if (btnOfficialSearch) {
        btnOfficialSearch.disabled = false;
        btnOfficialSearch.textContent = 'Caută Info Oficiale →';
      }
    }
  }

  if (btnOfficialSearch) btnOfficialSearch.addEventListener('click', runOfficialCompanySearch);
  if (inpOfficialQuery) {
    inpOfficialQuery.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); runOfficialCompanySearch(); }
    });
  }

  // =========================================================================
  // 7. AUDIT RECLAME FALSE / MINCINOASE (#view-compliance)
  // =========================================================================
  const btnAdAudit = document.getElementById('btnRunAdCopyAudit');
  const btnCopySafeAd = document.getElementById('btnCopySafeAdCopy');
  const txtAdAudit = document.getElementById('adAuditTextInput');
  const outAdAudit = document.getElementById('adCopyAuditResult');
  let lastStandaloneSafeAd = '';

  if (btnAdAudit && txtAdAudit && outAdAudit) {
    btnAdAudit.addEventListener('click', async () => {
      const text = txtAdAudit.value.trim();
      if (!text) { toast('Lipește textul unei reclame mai întâi.', 'error'); return; }
      btnAdAudit.disabled = true;
      btnAdAudit.textContent = 'Se analizează...';
      try {
        const res = await apiJson('/api/audit/ad-copy', {
          method: 'POST',
          body: JSON.stringify({ text })
        });
        const r = res.report;
        lastStandaloneSafeAd = r.safeText || '';
        if (btnCopySafeAd) btnCopySafeAd.classList.toggle('hidden', !r.issues.length);

        if (!r.issues.length) {
          outAdAudit.innerHTML = `
            <div class="ad-risk-banner ad-risk-safe">
              <strong>✓ Scor ${r.score}/100 — ${esc(r.verdict)}</strong>
              <div>Textul este curat și respectă regulile de bază ale Legii 363/2007 (ANPC) și Legii 158/2008.</div>
            </div>
          `;
        } else {
          outAdAudit.innerHTML = `
            <div class="ad-risk-banner ad-risk-${esc(r.riskLevel)}">
              <strong>⚠ Scor ${r.score}/100 — ${esc(r.verdict)}</strong>
              <div>${r.highCount} risc(uri) majore · ${r.mediumCount} avertisment(e)</div>
            </div>
            <div class="ad-issues-list" style="margin-top:8px">
              ${r.issues.map(i => `
                <div class="ad-issue-row">
                  <div class="ad-issue-head"><strong>${esc(i.category)}</strong> <span class="ad-law-tag">${esc(i.law)}</span></div>
                  <div class="ad-issue-match">Text riscant: <code>${esc(i.matches.join(', '))}</code> · ${esc(i.fineRange)}</div>
                  <div class="hint">${esc(i.reason)}</div>
                  <div style="font-size:12px;margin-top:3px"><strong>Recomandare:</strong> ${esc(i.fix)}</div>
                </div>
              `).join('')}
            </div>
            <div class="ad-safe-box">
              <div class="micro-eyebrow" style="margin-bottom:4px">VARIANTĂ REFORMULATĂ SIGUR (CONFORM ANPC)</div>
              <div style="white-space:pre-wrap;font-size:13px">${esc(r.safeText)}</div>
            </div>
          `;
        }
      } catch (err) {
        outAdAudit.innerHTML = `<div class="empty-state"><p>${esc(err.message)}</p></div>`;
      } finally {
        btnAdAudit.disabled = false;
        btnAdAudit.textContent = 'Scanează Reclama';
      }
    });
  }

  if (btnCopySafeAd) {
    btnCopySafeAd.addEventListener('click', async () => {
      if (!lastStandaloneSafeAd) return;
      try {
        await navigator.clipboard.writeText(lastStandaloneSafeAd);
        toast('Varianta sigură ANPC a fost copiată în clipboard!', 'success');
      } catch {
        toast('Selectează și copiază din caseta de rezultat.', 'info');
      }
    });
  }

  // =========================================================================
  // 5B. MATRICE DIRECTĂ: PACHETE AUTOMATIZĂRI PE NIȘE -> CLIENȚI & LEAD-URI ȚINTĂ
  // =========================================================================
  async function loadNicheAutomationMatches() {
    const grid = document.getElementById('nicheAutoMatchesGrid');
    if (!grid) return;
    try {
      const res = await apiJson('/api/automation-matches');
      const list = Array.isArray(res.matches) ? res.matches : [];
      if (!list.length) {
        grid.innerHTML = '<div class="hint">Niciun pachet disponibil.</div>';
        return;
      }
      grid.innerHTML = list.map((m, mIdx) => {
        const cliRows = (m.matchedClients || []).map((c, cIdx) => `
          <div class="niche-target-row">
            <div><strong>[CLIENT] ${esc(c.numeFirma)}</strong> <span class="hint">· ${esc(c.domeniu || c.localitate || '')}</span></div>
            <div class="niche-target-acts">
              ${c.whatsappUrl ? `<a class="btn btn-primary btn-sm" href="${esc(c.whatsappUrl)}" target="_blank" rel="noopener">↗ WhatsApp</a>` : ''}
              <button type="button" class="btn btn-outline-win btn-sm" data-nm-upsell="${mIdx}:${cIdx}">+ Upsell Client</button>
            </div>
          </div>
        `).join('');

        const leadRows = (m.matchedLeads || []).slice(0, 5).map((l, lIdx) => `
          <div class="niche-target-row">
            <div><strong>[LEAD] ${esc(l.numeFirma)}</strong> <span class="hint">· ${esc(l.localitate || l.domeniu || '')}</span></div>
            <div class="niche-target-acts">
              ${l.whatsappUrl ? `<a class="btn btn-secondary btn-sm" href="${esc(l.whatsappUrl)}" target="_blank" rel="noopener">↗ WhatsApp</a>` : ''}
              <button type="button" class="btn btn-ghost btn-sm" data-nm-pitch="${mIdx}:${lIdx}">⚡ Ofertare</button>
            </div>
          </div>
        `).join('');

        return `
          <article class="niche-match-card">
            <div class="niche-card-head">
              <div>
                <span class="micro-eyebrow">${esc(m.targetLabel)}</span>
                <h4>${esc(m.name)}</h4>
              </div>
              <div class="niche-price-box">
                <strong>${m.oneTime.toLocaleString('ro-RO')} LEI</strong>
                <small>+ ${m.mrr} LEI / lună</small>
              </div>
            </div>
            <p class="hint" style="margin:6px 0"><strong>Durere:</strong> ${esc(m.pain)}<br/><strong>ROI:</strong> ${esc(m.roi)}</p>
            <div class="niche-counts-strip">
              <span>Clienți eligibili: <strong>${m.matchedClientsCount}</strong></span>
              <span>Lead-uri țintă: <strong>${m.matchedLeadsCount}</strong></span>
              <span>Potențial: <strong>+${m.potentialOneTime.toLocaleString('ro-RO')} LEI</strong></span>
            </div>
            <div class="niche-targets-list">
              ${cliRows || leadRows ? (cliRows + leadRows) : '<div class="hint" style="padding:6px 0">Nicio firmă din această nișă în CRM momentan — caută în „Caută Firme (Toată RO)” și vor apărea automat aici.</div>'}
            </div>
          </article>
        `;
      }).join('');

      // 1-Click Upsell direct pe Client Activ
      grid.querySelectorAll('[data-nm-upsell]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const [mi, ci] = btn.dataset.nmUpsell.split(':').map(Number);
          const pack = list[mi];
          const cli = pack && pack.matchedClients[ci];
          if (!pack || !cli) return;
          btn.disabled = true;
          try {
            const cAll = await apiJson('/api/clients');
            const full = (cAll.clients || []).find(x => x.id === cli.id);
            if (!full) throw new Error('Client negăsit');
            const updatedServices = [...(full.services || []), { id: pack.id, name: pack.name, category: 'Automatizări Nișă', oneTime: pack.oneTime, mrr: pack.mrr, status: 'De făcut' }];
            await apiJson(`/api/clients/${encodeURIComponent(full.id)}`, {
              method: 'PATCH',
              body: JSON.stringify({
                services: updatedServices,
                oneTimeValue: (Number(full.oneTimeValue) || 0) + pack.oneTime,
                mrrValue: (Number(full.mrrValue) || 0) + pack.mrr,
                logEntry: `Upsell pachet nișă activat: ${pack.name} (+${pack.oneTime} LEI / +${pack.mrr} LEI/l)`
              })
            });
            btn.textContent = '✓ Adăugat';
            toast(`Pachet adăugat pe ${cli.numeFirma}: ${pack.name}!`, 'success');
            loadNicheAutomationMatches();
          } catch (err) {
            btn.disabled = false;
            toast(err.message, 'error');
          }
        });
      });

      // 1-Click Ofertare pe Lead
      grid.querySelectorAll('[data-nm-pitch]').forEach(btn => {
        btn.addEventListener('click', () => {
          const [mi, li] = btn.dataset.nmPitch.split(':').map(Number);
          const pack = list[mi];
          const lead = pack && pack.matchedLeads[li];
          if (!lead) return;
          window.dispatchEvent(new CustomEvent('atelier:open-pitch', { detail: { lead } }));
        });
      });
    } catch {
      grid.innerHTML = '<div class="hint">Nu am putut încărca potrivirile CRM.</div>';
    }
  }

  document.getElementById('btnRefreshNicheMatches')?.addEventListener('click', loadNicheAutomationMatches);
  window.addEventListener('atelier:module-changed', (e) => {
    if (e.detail && e.detail.module === 'catalog') loadNicheAutomationMatches();
  });

  // Inițializare la încărcare
  loadAgencyProfile();
  loadNotifyStatus();
  refreshObligations();
  loadSabloane();
  loadDocClientPicker();
  loadCatalog();
  loadNicheAutomationMatches();
});
