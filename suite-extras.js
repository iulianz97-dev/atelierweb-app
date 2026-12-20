// Module Suite IMM v3.0 — ANAF Live, Obligații Legale RO, Acte Tip (10 modele), Catalog & Licențe (20 aplicații), Prospectare Batch
document.addEventListener('DOMContentLoaded', () => {
  const AGENCY_KEY = 'atelierul_web_agency_profile_v1';
  const OBLIG_CHECKS_KEY = 'atelierul_web_oblig_checks_v1';

  let lastAnafCompany = null;
  let allSabloane = [];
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

  async function runAnafLookup(cui, target = 'tab') {
    const cleaned = String(cui || '').trim();
    if (!cleaned) {
      toast('Introdu un CUI (ex: 12345678).', 'error');
      return null;
    }
    try {
      toast('Se interoghează ANAF...', 'info');
      const data = await apiJson('/api/anaf-lookup', {
        method: 'POST',
        body: JSON.stringify({ cui: cleaned })
      });
      lastAnafCompany = data.company;
      renderAnafCard(data.company);
      if (target === 'builder') {
        sendAnafCompanyToBuilder(data.company);
      } else {
        toast(`Firmă găsită: ${data.company.name}`, 'success');
      }
      return data.company;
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
      pret: 'Preț (ex: 1.500 RON)',
      termen_plata: 'Termen de plată (zile)',
      data_final: 'Data finalizare / valabilitate',
      penalitati: 'Penalități întârziere (% / zi)',
      preaviz: 'Preaviz reziliere (zile)',
      ce_se_preda: 'Ce se predă',
      stare: 'Starea la predare',
      scop: 'Scopul documentului',
      ani: 'Durată confidențialitate (ani)'
    };
    return map[k] || k.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase());
  }

  function renderDocFieldsForTemplate(tplKey) {
    const tpl = allSabloane.find(s => s.key === tplKey);
    const box = document.getElementById('docDynamicFields');
    if (!tpl || !box) return;
    const keys = extractPlaceholders(tpl.body);
    const defaults = { termen_plata: '5', penalitati: '0.1', preaviz: '15', ani: '3', stare: 'Conformă, fără defecțiuni' };
    box.innerHTML = keys.map(k => `
      <div class="field">
        <label for="docf_${esc(k)}">${esc(prettyFieldLabel(k))}</label>
        <input type="text" id="docf_${esc(k)}" data-doc-key="${esc(k)}" value="${esc(defaults[k] || '')}" placeholder="Completează ${esc(k)}..." />
      </div>
    `).join('');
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
    if (!sel) return;
    try {
      const res = await apiJson('/api/sabloane');
      allSabloane = res.sabloane || [];
      sel.innerHTML = allSabloane.map(s => `<option value="${esc(s.key)}">[${esc(s.category)}] ${esc(s.name)}</option>`).join('');
      if (allSabloane.length) {
        renderDocFieldsForTemplate(allSabloane[0].key);
      }
      sel.addEventListener('change', () => renderDocFieldsForTemplate(sel.value));
    } catch { /* ignore */ }
  }

  document.getElementById('btnDocPullFromBuilder')?.addEventListener('click', pullClientFromBuilderIntoDoc);
  document.getElementById('btnRenderDoc')?.addEventListener('click', renderSelectedDoc);
  document.getElementById('btnCopyDocText')?.addEventListener('click', async () => {
    if (!lastRenderedDoc) { toast('Generează mai întâi documentul.', 'info'); return; }
    await navigator.clipboard.writeText(lastRenderedDoc.text);
    toast('Textul documentului a fost copiat!', 'success');
  });
  document.getElementById('btnPrintGeneratedDoc')?.addEventListener('click', () => {
    if (!lastRenderedDoc) { toast('Generează mai întâi documentul.', 'info'); return; }
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html lang="ro"><head><meta charset="UTF-8"><title>${esc(lastRenderedDoc.name)}</title>
      <style>body{font-family:Inter,Segoe UI,Arial,sans-serif;max-width:760px;margin:36px auto;color:#111;line-height:1.55;font-size:13.5px}
      h1{font-size:20px;text-align:center;margin-bottom:6px}h2{font-size:15px;margin:18px 0 6px}p{margin:8px 0}ul{margin:6px 0 10px 22px}
      .doc-sigs{display:flex;justify-content:space-between;margin-top:42px;padding-top:12px}
      .doc-foot-hash{margin-top:36px;padding-top:10px;border-top:1px solid #ddd;font-size:10.5px;color:#666;font-family:monospace;word-break:break-all}
      @media print{body{margin:14mm}}</style></head><body>${document.getElementById('docPreviewPaper').innerHTML}</body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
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

  // Inițializare la încărcare
  loadAgencyProfile();
  loadNotifyStatus();
  refreshObligations();
  loadSabloane();
  loadCatalog();
});
