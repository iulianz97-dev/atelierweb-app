// Modul Split VÂNZARE & GESTIONARE — Ofertare Automată Țintită, Brand Matcher & Administrare Clienți Activi
document.addEventListener('DOMContentLoaded', () => {
  let salesCatalog = { services: [], packages: [] };
  let clientsList = [];
  let clientsRole = 'admin';
  let clientFilterMode = 'all';
  let selectedClientId = null;
  let activeMode = 'vanzare'; // 'vanzare' | 'gestionare'

  // Stare Studio Ofertare Automată
  const pitchState = {
    lead: null,
    brand: null,
    diagnosis: null,
    photos: [],
    accentColor: '#181818',
    themeId: 'editorial-minimalist',
    selectedServiceIds: new Set(),
    lastResult: null
  };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toast(msg, type = 'info') {
    if (window.AtelierBridge && window.AtelierBridge.showToast) {
      window.AtelierBridge.showToast(msg, type);
    }
  }

  async function apiJson(url, opts = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  function getAgencyProfile() {
    try {
      const saved = JSON.parse(localStorage.getItem('atelierul_web_agency_profile_v1') || '{}');
      return {
        denumire: saved.denumire || 'ATELIER WEB',
        reprezentant: saved.reprezentant || 'Echipa Atelier Web',
        telefon: saved.telefon || '',
        email: saved.email || 'contact@atelierulweb.ro'
      };
    } catch {
      return { denumire: 'ATELIER WEB', reprezentant: 'Echipa Atelier Web', telefon: '', email: 'contact@atelierulweb.ro' };
    }
  }

  // =========================================================================
  // 1. COMUTATOR SPLIT: 01 / VÂNZARE  vs  02 / GESTIONARE
  // =========================================================================
  const VANZARE_MODULES = new Set(['leads', 'prospect', 'pitch']);
  const GESTIONARE_MODULES = new Set(['clients', 'builder', 'video', 'docs', 'catalog', 'governance']);
  const lastModuleByMode = { vanzare: 'leads', gestionare: 'clients' };

  function setSplitMode(mode, switchToDefaultModule = true) {
    activeMode = mode === 'gestionare' ? 'gestionare' : 'vanzare';
    document.querySelectorAll('.split-pillar-btn').forEach(btn => {
      const isAct = btn.dataset.pillar === activeMode;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
    });
    document.querySelectorAll('.rail-nav-group').forEach(grp => {
      grp.classList.toggle('active', grp.dataset.pillarGroup === activeMode);
    });
    const modeTitleEl = document.getElementById('activePillarHeading');
    if (modeTitleEl) {
      modeTitleEl.textContent = activeMode === 'vanzare' ? '01 / VÂNZARE — PIPELINE & OFERTARE' : '02 / GESTIONARE — CLIENȚI & LIVRARE';
    }
    if (switchToDefaultModule && window.AtelierBridge) {
      window.AtelierBridge.switchModule(lastModuleByMode[activeMode]);
    }
  }

  document.querySelectorAll('.split-pillar-btn').forEach(btn => {
    btn.addEventListener('click', () => setSplitMode(btn.dataset.pillar, true));
  });

  // Legăm și butoanele din sub-meniu ale noilor module (#view-prospect, #view-pitch, #view-clients, #view-video și #view-unused)
  document.querySelectorAll('.module-btn[data-module="prospect"], .module-btn[data-module="pitch"], .module-btn[data-module="clients"], .module-btn[data-module="video"], .module-btn[data-module="unused"]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (window.AtelierBridge) window.AtelierBridge.switchModule(btn.dataset.module);
    });
  });

  window.addEventListener('atelier:module-changed', (e) => {
    const mod = e.detail && e.detail.module;
    if (!mod) return;
    if (VANZARE_MODULES.has(mod)) {
      lastModuleByMode.vanzare = mod;
      if (activeMode !== 'vanzare') setSplitMode('vanzare', false);
    } else if (GESTIONARE_MODULES.has(mod)) {
      lastModuleByMode.gestionare = mod;
      if (activeMode !== 'gestionare') setSplitMode('gestionare', false);
    } else {
      lastModuleByMode[activeMode] = mod;
    }
    if (mod === 'pitch') populatePitchLeadDropdown();
    if (mod === 'clients') loadClients();
  });

  // Deschidere Ofertare Automată din tabelul de lead-uri
  window.addEventListener('atelier:open-pitch', (e) => {
    const lead = e.detail && e.detail.lead;
    setSplitMode('vanzare', false);
    if (window.AtelierBridge) window.AtelierBridge.switchModule('pitch');
    if (lead) loadLeadIntoPitch(lead);
  });

  // Convertire 1-click Lead Câștigat → Client Activ în GESTIONARE
  window.addEventListener('atelier:convert-lead', async (e) => {
    const lead = e.detail && e.detail.lead;
    if (!lead) return;
    if (!confirm(`Marchezi „${lead.numeFirma}” ca VÂNDUT și îl muți în modulul GESTIONARE Clienți?`)) return;
    try {
      const data = await apiJson(`/api/leads/${encodeURIComponent(lead.id)}/convert`, {
        method: 'POST',
        body: JSON.stringify({})
      });
      toast(`Felicitări! ${lead.numeFirma} este acum Client Activ în Gestionare.`, 'success');
      if (window.AtelierBridge) await window.AtelierBridge.loadLeads();
      await loadClients();
      selectedClientId = data.client ? data.client.id : null;
      setSplitMode('gestionare', false);
      if (window.AtelierBridge) window.AtelierBridge.switchModule('clients');
      renderClientsView();
    } catch (err) {
      toast('Eroare la convertire: ' + err.message, 'error');
    }
  });

  window.addEventListener('atelier:leads-loaded', () => {
    populatePitchLeadDropdown();
  });

  // =========================================================================
  // 2. MODUL VÂNZARE — OFERTARE AUTOMATĂ & BRAND MATCHER (#view-pitch)
  // =========================================================================
  async function loadSalesCatalog() {
    try {
      const data = await apiJson('/api/sales/catalog');
      salesCatalog.services = data.services || [];
      salesCatalog.packages = data.packages || [];
      renderPitchServicesPicker();
    } catch {}
  }

  function populatePitchLeadDropdown() {
    const sel = document.getElementById('pitchLeadSelect');
    if (!sel) return;
    const leads = window.AtelierBridge ? window.AtelierBridge.getLeads() : [];
    const currentVal = sel.value;
    sel.innerHTML = `<option value="">— Selectează o firmă din CRM (${leads.length} disponibile) —</option>` +
      leads.map(l => `<option value="${esc(l.id)}">${esc(l.numeFirma)} · ${esc(l.localitate || l.judet)} (${l.winScore || 68}%)</option>`).join('');
    if (currentVal && leads.some(l => l.id === currentVal)) sel.value = currentVal;
  }

  async function loadLeadIntoPitch(lead) {
    pitchState.lead = { ...lead };
    pitchState.brand = null;
    pitchState.photos = Array.isArray(lead.photos) ? [...lead.photos] : [];
    pitchState.lastResult = null;

    const sel = document.getElementById('pitchLeadSelect');
    if (sel && lead.id) sel.value = lead.id;

    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    setVal('pitchFirmName', lead.numeFirma);
    setVal('pitchFirmDomain', lead.domeniu);
    setVal('pitchFirmCity', lead.localitate || lead.judet);
    setVal('pitchFirmPhone', lead.telefon);
    setVal('pitchFirmWebsite', lead.websiteUrl || '');
    setVal('pitchFirmCui', lead.cui || '');
    setVal('pitchCustomNote', '');

    try {
      const res = await apiJson('/api/sales/diagnose', {
        method: 'POST',
        body: JSON.stringify({ lead })
      });
      pitchState.diagnosis = res.diagnosis;
      pitchState.accentColor = lead.brandAccent || res.diagnosis.recommendedAccent || '#181818';
      pitchState.themeId = res.diagnosis.recommendedThemeId || 'editorial-minimalist';
      pitchState.selectedServiceIds = new Set((res.diagnosis.recommendedServices || []).map(s => s.id));
    } catch {
      pitchState.diagnosis = null;
    }

    syncPitchControls();
    renderPitchDiagnosis();
    renderPitchServicesPicker();
    renderPitchPhotos();
    const outBox = document.getElementById('pitchOutputArea');
    if (outBox) {
      outBox.innerHTML = '<div class="empty-state"><p>Materialele vor apărea aici după ce apeși <strong>„Generează Pachet Complet”</strong>.</p></div>';
    }
  }

  function syncPitchControls() {
    const colEl = document.getElementById('pitchAccentColor');
    const hexEl = document.getElementById('pitchAccentHex');
    const themeEl = document.getElementById('pitchThemeSelect');
    if (colEl) colEl.value = /^#[0-9a-f]{6}$/i.test(pitchState.accentColor) ? pitchState.accentColor : '#181818';
    if (hexEl) hexEl.value = colEl ? colEl.value : '#181818';
    if (themeEl) themeEl.value = pitchState.themeId || 'editorial-minimalist';
  }

  function renderPitchDiagnosis() {
    const box = document.getElementById('pitchDiagnosisCard');
    if (!box) return;
    const d = pitchState.diagnosis;
    if (!d) {
      box.innerHTML = '<div class="empty-state"><p>Selectează o firmă din CRM pentru diagnoza automată a ofertei și scorul de câștig.</p></div>';
      return;
    }
    const brandAuditHtml = pitchState.brand && pitchState.brand.audit
      ? `<div class="diag-audit-pill">Audit live site: <strong>${pitchState.brand.audit.score}/100</strong> (${esc(pitchState.brand.audit.verdict)})</div>`
      : '';
    box.innerHTML = `
      <div class="diag-top">
        <div>
          <span class="micro-eyebrow">DIAGNOZĂ AUTOMATĂ &amp; PROBABILITATE</span>
          <h4>${esc(d.recommendedPackage)}</h4>
        </div>
        <div class="diag-score-box">
          <strong>${d.score}%</strong>
          <span>${esc(d.priority)}</span>
        </div>
      </div>
      ${brandAuditHtml}
      <p class="diag-roi">${esc(d.roiHeadline)}</p>
      <ul class="diag-pains">
        ${(d.painPoints || []).map(p => `<li>${esc(p)}</li>`).join('')}
      </ul>
    `;
  }

  function renderPitchServicesPicker() {
    const box = document.getElementById('pitchServicesPicker');
    if (!box) return;
    if (!salesCatalog.services.length) return;
    let totalOne = 0;
    let totalMrr = 0;
    box.innerHTML = salesCatalog.services.map(s => {
      const checked = pitchState.selectedServiceIds.has(s.id);
      if (checked) {
        totalOne += Number(s.oneTime) || 0;
        totalMrr += Number(s.mrr) || 0;
      }
      return `
        <label class="pitch-srv-item ${checked ? 'checked' : ''}">
          <input type="checkbox" data-pitch-srv="${esc(s.id)}" ${checked ? 'checked' : ''} />
          <div class="pitch-srv-info">
            <strong>${esc(s.name)}</strong>
            <small>${esc(s.desc)}</small>
          </div>
          <span class="pitch-srv-price">${s.oneTime ? `${s.oneTime.toLocaleString('ro-RO')} LEI` : `${s.mrr} LEI/lună`}</span>
        </label>
      `;
    }).join('');

    const totEl = document.getElementById('pitchLiveTotals');
    if (totEl) {
      totEl.innerHTML = `<span>Plată unică: <strong>${totalOne.toLocaleString('ro-RO')} LEI</strong></span> · <span>Lunar (opțional): <strong>${totalMrr.toLocaleString('ro-RO')} LEI / lună</strong></span>`;
    }

    box.querySelectorAll('[data-pitch-srv]').forEach(chk => {
      chk.addEventListener('change', () => {
        if (chk.checked) pitchState.selectedServiceIds.add(chk.dataset.pitchSrv);
        else pitchState.selectedServiceIds.delete(chk.dataset.pitchSrv);
        renderPitchServicesPicker();
      });
    });
  }

  function renderPitchPhotos() {
    const box = document.getElementById('pitchPhotosGrid');
    if (!box) return;
    if (!pitchState.photos.length) {
      box.innerHTML = '<div class="small-note">Nicio poză încărcată. Poți extrage automat pozele de pe site-ul existent al firmei sau încărca poze ale locației (Google Maps / Facebook) pentru a le integra în Demo &amp; Ofertă.</div>';
      return;
    }
    box.innerHTML = pitchState.photos.map((src, idx) => `
      <div class="pitch-photo-thumb">
        <img src="${esc(src)}" alt="Foto ${idx + 1}" />
        <button type="button" data-rm-pitch-photo="${idx}" title="Elimină">×</button>
      </div>
    `).join('');
    box.querySelectorAll('[data-rm-pitch-photo]').forEach(b => {
      b.addEventListener('click', () => {
        pitchState.photos.splice(Number(b.dataset.rmPitchPhoto), 1);
        renderPitchPhotos();
      });
    });
  }

  function renderBrandSwatches(palette = []) {
    const box = document.getElementById('pitchExtractedSwatches');
    if (!box) return;
    if (!palette.length) {
      box.innerHTML = '';
      return;
    }
    box.innerHTML = '<span class="small-note">Culori detectate pe site:</span> ' + palette.map(hex =>
      `<button type="button" class="swatch-pick" style="background:${esc(hex)}" data-pick-hex="${esc(hex)}" title="Folosește ${esc(hex)}"></button>`
    ).join('');
    box.querySelectorAll('[data-pick-hex]').forEach(b => {
      b.addEventListener('click', () => {
        pitchState.accentColor = b.dataset.pickHex;
        syncPitchControls();
        toast(`Culoare brand aplicată: ${pitchState.accentColor}`, 'success');
      });
    });
  }

  function collectPitchLeadObject() {
    const base = pitchState.lead ? { ...pitchState.lead } : {};
    base.numeFirma = (document.getElementById('pitchFirmName')?.value || '').trim();
    base.domeniu = (document.getElementById('pitchFirmDomain')?.value || '').trim();
    base.localitate = (document.getElementById('pitchFirmCity')?.value || '').trim();
    base.telefon = (document.getElementById('pitchFirmPhone')?.value || '').trim();
    base.websiteUrl = (document.getElementById('pitchFirmWebsite')?.value || '').trim();
    base.cui = (document.getElementById('pitchFirmCui')?.value || '').trim();
    return base;
  }

  function renderPitchOutput(data) {
    const box = document.getElementById('pitchOutputArea');
    if (!box) return;
    const o = data.outreach || {};
    box.innerHTML = `
      <div class="pitch-ready-banner">
        <div>
          <span class="micro-eyebrow">PACHET PERSONALIZAT GENERAT &amp; SALVAT ÎN CRM</span>
          <h4>Materiale pregătite pentru ${esc(data.offer?.numeFirma || 'Client')}</h4>
        </div>
        <div class="pitch-ready-links">
          <a class="btn btn-primary" href="${esc(data.offerUrl)}" target="_blank" rel="noopener">↗ Deschide Ofertă / PDF</a>
          ${data.demoAbsUrl ? `<a class="btn btn-secondary" href="${esc(data.demoAbsUrl)}" target="_blank" rel="noopener">↗ Deschide Demo Site</a>` : ''}
          ${o.whatsappLink ? `<a class="btn btn-outline-win" href="${esc(o.whatsappLink)}" target="_blank" rel="noopener">Trimite pe WhatsApp →</a>` : ''}
        </div>
      </div>

      <div class="outreach-tabs" role="tablist">
        <button type="button" class="outreach-tab active" data-otab="wa">WhatsApp</button>
        <button type="button" class="outreach-tab" data-otab="email">Email</button>
        <button type="button" class="outreach-tab" data-otab="call">Script Apel 60s &amp; Obiecții</button>
        <button type="button" class="outreach-tab" data-otab="followup">Secvență Follow-up (Z2/Z5/Z10)</button>
      </div>

      <div class="outreach-pane active" id="otab-wa">
        <textarea class="outreach-text" id="outreachWaText" rows="7">${esc(o.whatsappText || '')}</textarea>
        <div class="outreach-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-copy-el="outreachWaText">Copiază mesaj WhatsApp</button>
          ${o.whatsappLink ? `<a class="btn btn-primary btn-sm" href="${esc(o.whatsappLink)}" target="_blank" rel="noopener">Deschide direct în WhatsApp →</a>` : ''}
        </div>
      </div>

      <div class="outreach-pane" id="otab-email">
        <div class="field"><label>Subiect Email</label><input type="text" id="outreachEmailSubj" value="${esc(o.emailSubject || '')}" /></div>
        <div class="field"><label>Text Email</label><textarea class="outreach-text" id="outreachEmailBody" rows="8">${esc(o.emailBody || '')}</textarea></div>
        <div class="outreach-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-copy-el="outreachEmailSubj">Copiază subiect</button>
          <button type="button" class="btn btn-primary btn-sm" data-copy-el="outreachEmailBody">Copiază text email</button>
        </div>
      </div>

      <div class="outreach-pane" id="otab-call">
        <textarea class="outreach-text" id="outreachCallText" rows="7">${esc(o.callScript || '')}</textarea>
        <div class="objections-list">
          ${(o.objections || []).map(obj => `
            <div class="obj-card">
              <strong>${esc(obj.q)}</strong>
              <p>${esc(obj.a)}</p>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="outreach-pane" id="otab-followup">
        <div class="followups-list">
          ${(o.followUps || []).map((f, idx) => `
            <div class="fu-card">
              <div class="fu-head"><strong>${esc(f.day)}</strong><span>${esc(f.channel)}</span></div>
              <textarea class="outreach-text" id="fuText_${idx}" rows="3">${esc(f.text)}</textarea>
              <button type="button" class="btn btn-ghost btn-sm" data-copy-el="fuText_${idx}">Copiază</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    box.querySelectorAll('.outreach-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.otab;
        box.querySelectorAll('.outreach-tab').forEach(t => t.classList.toggle('active', t === tab));
        box.querySelectorAll('.outreach-pane').forEach(p => p.classList.toggle('active', p.id === `otab-${target}`));
      });
    });

    box.querySelectorAll('[data-copy-el]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const el = document.getElementById(btn.dataset.copyEl);
        if (!el) return;
        try {
          await navigator.clipboard.writeText(el.value);
          toast('Copiat în clipboard!', 'success');
        } catch {
          el.select();
          document.execCommand('copy');
          toast('Copiat!', 'success');
        }
      });
    });
  }

  function bindPitchEvents() {
    const sel = document.getElementById('pitchLeadSelect');
    if (sel) {
      sel.addEventListener('change', () => {
        const leads = window.AtelierBridge ? window.AtelierBridge.getLeads() : [];
        const lead = leads.find(l => l.id === sel.value);
        if (lead) loadLeadIntoPitch(lead);
      });
    }

    const colEl = document.getElementById('pitchAccentColor');
    const hexEl = document.getElementById('pitchAccentHex');
    const themeEl = document.getElementById('pitchThemeSelect');
    if (colEl) {
      colEl.addEventListener('input', () => {
        pitchState.accentColor = colEl.value;
        if (hexEl) hexEl.value = colEl.value;
      });
    }
    if (hexEl) {
      hexEl.addEventListener('input', () => {
        if (/^#[0-9a-f]{6}$/i.test(hexEl.value)) {
          pitchState.accentColor = hexEl.value;
          if (colEl) colEl.value = hexEl.value;
        }
      });
    }
    if (themeEl) {
      themeEl.addEventListener('change', () => { pitchState.themeId = themeEl.value; });
    }

    // Extragere Brand / Culori / Poze / Audit din site-ul existent al firmei
    const btnExtract = document.getElementById('btnExtractBrand');
    if (btnExtract) {
      btnExtract.addEventListener('click', async () => {
        const url = (document.getElementById('pitchFirmWebsite')?.value || '').trim();
        if (!url) return toast('Introdu mai întâi adresa site-ului existent al firmei.', 'error');
        btnExtract.disabled = true;
        btnExtract.textContent = 'Se analizează...';
        try {
          const data = await apiJson('/api/sales/extract-brand', {
            method: 'POST',
            body: JSON.stringify({ url })
          });
          pitchState.brand = data.brand;
          if (data.brand.primaryColor) pitchState.accentColor = data.brand.primaryColor;
          if (Array.isArray(data.brand.photos) && data.brand.photos.length) {
            pitchState.photos = [...new Set([...data.brand.photos, ...pitchState.photos])].slice(0, 6);
          }
          if (data.brand.phoneFound && !document.getElementById('pitchFirmPhone').value) {
            document.getElementById('pitchFirmPhone').value = data.brand.phoneFound;
          }
          // Re-rulează diagnoza incluzând scorul de audit live
          const leadObj = collectPitchLeadObject();
          const diagRes = await apiJson('/api/sales/diagnose', {
            method: 'POST',
            body: JSON.stringify({ lead: leadObj, audit: data.brand.audit || null })
          });
          pitchState.diagnosis = diagRes.diagnosis;
          pitchState.selectedServiceIds = new Set((diagRes.diagnosis.recommendedServices || []).map(s => s.id));

          syncPitchControls();
          renderBrandSwatches(data.brand.palette || []);
          renderPitchDiagnosis();
          renderPitchServicesPicker();
          renderPitchPhotos();
          toast(`Brand extras! ${data.brand.photos.length} poze + ${data.brand.palette.length} culori detectate.`, 'success');
        } catch (err) {
          toast('Eroare extragere brand: ' + err.message, 'error');
        } finally {
          btnExtract.disabled = false;
          btnExtract.textContent = 'Scanează Site & Brand';
        }
      });
    }

    // Încărcare poze locale ale locației
    const photoInput = document.getElementById('pitchPhotoUpload');
    if (photoInput) {
      photoInput.addEventListener('change', async (e) => {
        const files = Array.from(e.target.files || []).slice(0, 6);
        for (const f of files) {
          try {
            const dataUrl = await window.AtelierBridge.compressImageFile(f, 1100, 0.82);
            pitchState.photos.push(dataUrl);
          } catch {}
        }
        pitchState.photos = pitchState.photos.slice(0, 6);
        renderPitchPhotos();
        toast(`${files.length} poză(e) adăugată(e) pentru Demo & Ofertă.`, 'success');
        e.target.value = '';
      });
    }

    // Adăugare URL poză (ex. Google Maps / Facebook)
    const btnAddPhotoUrl = document.getElementById('btnAddPitchPhotoUrl');
    if (btnAddPhotoUrl) {
      btnAddPhotoUrl.addEventListener('click', () => {
        const inp = document.getElementById('pitchPhotoUrlInput');
        const val = (inp?.value || '').trim();
        if (!/^https?:\/\//i.test(val)) return toast('Introdu un link valid care începe cu https://', 'error');
        pitchState.photos.push(val);
        pitchState.photos = pitchState.photos.slice(0, 6);
        inp.value = '';
        renderPitchPhotos();
      });
    }

    // Preseturi 1-Click Oferte B2B2B (Contabili, Avocați/Notari, Brokeri, Imobiliare/Fonduri UE)
    const B2B_PRESETS = {
      contabil: { numeFirma: 'Cabinet Expertiză Contabilă (Model)', domeniu: 'Contabilitate & Audit Fiscal CECCAR', localitate: 'România', judet: '', telefon: '', statusSite: 'Site existent' },
      juridic: { numeFirma: 'Cabinet Avocatură / Birou Notarial (Model)', domeniu: 'Avocatură & Notariat (Secret Profesional)', localitate: 'România', judet: '', telefon: '', statusSite: 'Site existent' },
      broker: { numeFirma: 'Agenție Broker Asigurări & Credite (Model)', domeniu: 'Broker Asigurări RCA CASCO & Credite', localitate: 'România', judet: '', telefon: '', statusSite: 'Site existent' },
      reprezentare: { numeFirma: 'Agenție Imobiliară / Consultanță Fonduri UE (Model)', domeniu: 'Imobiliare, Fonduri Europene & Administrare Imobile', localitate: 'România', judet: '', telefon: '', statusSite: 'Site existent' }
    };
    document.querySelectorAll('[data-b2b-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const preset = B2B_PRESETS[btn.dataset.b2bPreset];
        if (!preset) return;
        loadLeadIntoPitch(preset);
        toast(`Preset încărcat: ${preset.numeFirma}. Înlocuiește doar numele firmei client și apasă Generează!`, 'success');
      });
    });

    // GENERARE PACHET COMPLET (Demo Site + Ofertă Personalizată PDF + Kit Outreach)
    const btnGen = document.getElementById('btnGenerateFullPitch');
    if (btnGen) {
      btnGen.addEventListener('click', async () => {
        const leadObj = collectPitchLeadObject();
        if (!leadObj.numeFirma) return toast('Selectează o firmă din CRM sau introdu numele firmei.', 'error');
        const createDemo = document.getElementById('pitchIncludeDemo')?.checked !== false;

        btnGen.disabled = true;
        btnGen.textContent = 'Se generează materialele...';
        try {
          let demoUrl = leadObj.demoUrl || '';
          if (createDemo && window.AtelierBridge) {
            const pub = await window.AtelierBridge.publishDemoForLead(leadObj, {
              themeId: pitchState.themeId,
              accentColor: pitchState.accentColor,
              photos: pitchState.photos,
              logoUrl: pitchState.brand?.logoUrl || ''
            });
            if (pub && pub.publishedUrl) demoUrl = pub.publishedUrl;
          }

          const selectedServices = salesCatalog.services.filter(s => pitchState.selectedServiceIds.has(s.id));
          const customNote = (document.getElementById('pitchCustomNote')?.value || '').trim();

          const data = await apiJson('/api/sales/generate-offer', {
            method: 'POST',
            body: JSON.stringify({
              lead: leadObj,
              diagnosis: pitchState.diagnosis,
              brand: pitchState.brand,
              demoUrl,
              agency: getAgencyProfile(),
              photos: pitchState.photos,
              accentColor: pitchState.accentColor,
              selectedServices,
              customNote
            })
          });

          pitchState.lastResult = data;
          renderPitchOutput(data);
          if (window.AtelierBridge) await window.AtelierBridge.loadLeads();
          toast(`Pachet complet generat pentru ${leadObj.numeFirma}!`, 'success');
        } catch (err) {
          toast('Eroare generare pachet: ' + err.message, 'error');
        } finally {
          btnGen.disabled = false;
          btnGen.textContent = 'Generează Pachet Complet (Demo + Ofertă PDF + Scripturi) →';
        }
      });
    }
  }

  // =========================================================================
  // 3. MODUL GESTIONARE — CLIENȚI ACTIVI, SERVICII, MRR & SCADENȚE (#view-clients)
  // =========================================================================
  async function loadClients() {
    try {
      const data = await apiJson('/api/clients');
      clientsList = data.clients || [];
      clientsRole = data.role || 'admin';
      const cntEl = document.getElementById('clientsNavCount');
      if (cntEl) cntEl.textContent = String(clientsList.length);
      if (!selectedClientId && clientsList.length) selectedClientId = clientsList[0].id;
      renderClientsView();
    } catch {}
  }

  document.querySelectorAll('#clientsStatusFilters [data-cli-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      clientFilterMode = btn.dataset.cliFilter || 'all';
      document.querySelectorAll('#clientsStatusFilters [data-cli-filter]').forEach(b => b.classList.toggle('active', b === btn));
      renderClientsView();
    });
  });

  function daysUntil(dateStr) {
    if (!dateStr) return 999;
    const diff = new Date(dateStr).getTime() - Date.now();
    return Math.ceil(diff / 86400000);
  }

  function renderClientsView() {
    const activeClients = clientsList.filter(c => c.statusClient !== 'Pauză');
    const totalMrr = activeClients.reduce((s, c) => s + (Number(c.mrrValue) || 0), 0);
    const totalOneTime = clientsList.reduce((s, c) => s + (Number(c.oneTimeValue) || 0), 0);
    let expiringCount = 0;
    clientsList.forEach(c => {
      const r = c.renewals || {};
      if ([r.domainExpiry, r.sslExpiry, r.hostingExpiry, r.nextBillingDate].some(d => daysUntil(d) <= 30)) {
        expiringCount++;
      }
    });

    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT('kpiClientsCount', String(activeClients.length));
    setT('kpiClientsMrr', clientsRole === 'admin' ? `${totalMrr.toLocaleString('ro-RO')} LEI` : 'Confidențial');
    setT('kpiClientsOneTime', clientsRole === 'admin' ? `${totalOneTime.toLocaleString('ro-RO')} LEI` : 'Confidențial');
    setT('kpiClientsExpiring', String(expiringCount));

    const listEl = document.getElementById('clientsListCol');
    const detailEl = document.getElementById('clientDetailCol');
    if (!listEl || !detailEl) return;

    const q = (document.getElementById('clientSearchInput')?.value || '').trim().toLowerCase();
    const filtered = clientsList.filter(c => {
      if (q && !`${c.numeFirma} ${c.cui} ${c.domeniu} ${c.pachet} ${c.telefon} ${c.persoanaContact}`.toLowerCase().includes(q)) return false;
      if (clientFilterMode === 'unpaid') return c.paymentState === 'SIGNED_UNPAID';
      if (clientFilterMode === 'due7') {
        const r = c.renewals || {};
        return [r.nextBillingDate, r.domainExpiry, r.sslExpiry, r.hostingExpiry].some(d => daysUntil(d) <= 7);
      }
      if (clientFilterMode === 'sla') return c.statusClient === 'Așteptare client' || (c.sla && c.sla.slaStatus === 'BLOCKED_BY_CLIENT');
      if (clientFilterMode !== 'all') return c.statusClient === clientFilterMode;
      return true;
    });

    if (!filtered.length) {
      listEl.innerHTML = `
        <div class="empty-state">
          <p>${clientsList.length ? 'Niciun client nu corespunde filtrului selectat.' : 'Încă nu ai clienți activi în Gestionare.'}</p>
          ${!clientsList.length ? '<p style="margin-top:8px">Apasă <strong>„✓ Client”</strong> pe un lead câștigat din <strong>01 / VÂNZARE</strong> sau apasă <strong>„+ Client Nou”</strong> mai sus.</p>' : ''}
        </div>`;
      detailEl.innerHTML = '<div class="empty-state"><p>Selectează un client activ pentru a-i gestiona site-ul, conformitatea, automatizările, scadențele și contractele.</p></div>';
      return;
    }

    listEl.innerHTML = filtered.map(c => {
      const checks = Object.values(c.checklist || {});
      const done = checks.filter(Boolean).length;
      const pct = checks.length ? Math.round((done / checks.length) * 100) : 0;
      const isSel = c.id === selectedClientId;
      const openTickets = (c.tickets || []).filter(t => t.status !== 'Rezolvat').length;
      const r = c.renewals || {};
      const mrrLeft = daysUntil(r.nextBillingDate);
      const flags = [];
      if (c.paymentState === 'SIGNED_UNPAID') flags.push('<span class="cli-flag flag-warn">💳 AVANS</span>');
      if (mrrLeft <= 0 && (Number(c.mrrValue) || 0) > 0) flags.push('<span class="cli-flag flag-danger">🔴 RESTANT</span>');
      else if (mrrLeft <= 7 && (Number(c.mrrValue) || 0) > 0) flags.push(`<span class="cli-flag flag-warn">⏰ ${mrrLeft}z</span>`);
      if (c.statusClient === 'Așteptare client' || (c.sla && c.sla.slaStatus === 'BLOCKED_BY_CLIENT')) flags.push('<span class="cli-flag flag-danger">⏳ SLA</span>');
      if (c.portalUnreadChange) flags.push('<span class="cli-flag flag-info">📥 PORTAL</span>');
      if (openTickets > 0) flags.push(`<span class="cli-flag flag-muted">🎫 ${openTickets}</span>`);

      return `
        <button type="button" class="client-list-item ${isSel ? 'active' : ''}" data-select-client="${esc(c.id)}">
          <div class="cli-item-top">
            <strong>${esc(c.numeFirma)}</strong>
            <span class="cli-status-tag">${esc(c.statusClient || 'Activ')}</span>
          </div>
          <div class="cli-item-sub">${esc(c.pachet || 'Servicii digitale')}</div>
          ${flags.length ? `<div class="cli-flags-row">${flags.join('')}</div>` : ''}
          <div class="cli-item-meta">
            <span>MRR: <strong>${clientsRole === 'admin' ? (Number(c.mrrValue) || 0).toLocaleString('ro-RO') + ' LEI' : 'Confidențial'}</strong></span>
            <span>Livrare: ${pct}%</span>
          </div>
        </button>
      `;
    }).join('');

    listEl.querySelectorAll('[data-select-client]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedClientId = btn.dataset.selectClient;
        renderClientsView();
      });
    });

    const client = clientsList.find(c => c.id === selectedClientId) || filtered[0];
    selectedClientId = client.id;
    renderClientDetail(client, detailEl);
  }

  function renderClientDetail(c, container) {
    const CHECK_LABELS = {
      contractSemnat: 'Contract semnat',
      avansIncasat: 'Avans / factură încasată',
      materialePrimite: 'Logo, poze & texte primite',
      sitePublicat: 'Site publicat pe domeniu',
      gdprAnpcVerificat: 'Conformitate GDPR & ANPC SAL verificată',
      cyber10Activat: 'Cybersecurity 10/10 (SSL/HSTS/SPF/Backup)',
      seoLocalSetat: 'SEO Tehnic & Google Business setate',
      automatizariTestate: 'Fluxuri automatizări testate cap-coadă'
    };
    const r = c.renewals || {};
    const fmtAlert = (d) => {
      const left = daysUntil(d);
      if (left <= 7) return `<span class="due-badge critical">${left}z</span>`;
      if (left <= 30) return `<span class="due-badge warn">${left}z</span>`;
      return '';
    };

    const isAdmin = clientsRole === 'admin';
    const waDigits = String(c.telefon || '').replace(/\D/g, '');
    const waHref = waDigits ? `https://wa.me/${waDigits.startsWith('0') ? '4' + waDigits : waDigits}` : '';
    const tasks = Array.isArray(c.deliveryTasks) ? c.deliveryTasks : [];
    const tickets = Array.isArray(c.tickets) ? c.tickets : [];
    const payments = Array.isArray(c.payments) ? c.payments : [];
    const paidSum = payments.filter(p => p.status === 'Încasat').reduce((s, p) => s + (Number(p.amount) || 0), 0);

    container.innerHTML = `
      <div class="cli-detail-head">
        <div>
          <span class="micro-eyebrow">FIȘĂ CLIENT ACTIV · ${esc(c.cui || 'FĂRĂ CUI')} · ${esc(c.paymentState || 'PAID_ONBOARDING')}</span>
          <h3>${esc(c.numeFirma)}</h3>
          <p class="cli-subline">${esc(c.domeniu || 'Servicii')} · ${esc(c.localitate || c.judet || '')} · Tel: ${esc(c.telefon || '—')} ${c.email ? '· ' + esc(c.email) : ''}</p>
        </div>
        <div class="cli-quick-btns">
          ${c.paymentState === 'SIGNED_UNPAID' && isAdmin ? `<button type="button" class="btn btn-outline-win btn-sm" id="btnCliConfirmPayment">✓ Confirmă Plată &amp; Deblochează Portal</button>` : ''}
          ${waHref ? `<a class="btn btn-secondary btn-sm" href="${esc(waHref)}" target="_blank" rel="noopener">↗ WhatsApp</a>` : ''}
          ${c.portalToken ? `<a class="btn btn-primary btn-sm" href="/portal/${esc(c.portalToken)}" target="_blank" rel="noopener">↗ Portal Client</a>` : ''}
          ${c.portalToken ? `<button type="button" class="btn btn-secondary btn-sm" id="btnCopyPortalLink">Copiază Acces Client (${esc(c.clientAccessCode || 'cod')})</button>` : ''}
          <button type="button" class="btn btn-secondary btn-sm" id="btnCliOpenBuilder">Constructor Site</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btnCliOpenVideo">🎬 Reclamă Video</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btnCliOpenAudit">Audit Cyber/GDPR</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btnCliOpenDocs">Acte &amp; Contracte</button>
          <button type="button" class="btn btn-primary btn-sm" id="btnCliOpenAutoKit">🤖 Kit Bot WhatsApp (n8n)</button>
          ${isAdmin && Number(c.mrrValue) > 0 ? `<button type="button" class="btn btn-outline-win btn-sm" id="btnCliMarkMrrPaid">💰 ✓ Încasat MRR (+30z)</button>` : ''}
          ${c.offerUrl ? `<a class="btn btn-ghost btn-sm" href="${esc(c.offerUrl)}" target="_blank" rel="noopener">↗ Ofertă</a>` : ''}
          ${c.demoUrl ? `<a class="btn btn-ghost btn-sm" href="${esc(c.demoUrl)}" target="_blank" rel="noopener">↗ Demo</a>` : ''}
          ${isAdmin ? `<button type="button" class="btn btn-ghost btn-sm" id="btnCliDelete" style="color:#991b1b" title="Șterge definitiv clientul">🗑️ Șterge</button>` : ''}
        </div>
      </div>

      ${(c.clientMaterials || (c.upsellRequests && c.upsellRequests.length) || c.portalUnreadChange) ? `
      <div class="portal-inbox-box" style="margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <span class="micro-eyebrow">📥 PRIMIT DIRECT DIN PORTALUL CLIENTULUI</span>
          ${c.portalUnreadChange ? `<button type="button" class="btn btn-ghost btn-sm" id="btnCliClearPortalFlag">✓ Marchează văzut</button>` : ''}
        </div>
        ${c.clientMaterials ? `<div style="font-size:12.5px;margin-top:4px"><strong>Program:</strong> ${esc(c.clientMaterials.schedule || '—')} · <strong>WhatsApp Bot:</strong> ${esc(c.clientMaterials.whatsappDedicated || '—')} · <strong>Calendar/Facturare:</strong> ${esc(c.clientMaterials.calendarEmail || '—')}<br/><strong>Servicii:</strong> ${esc(c.clientMaterials.servicesText || '—')} · <strong>Link poze/ONRC:</strong> ${esc(c.clientMaterials.notes || '—')}</div>` : ''}
        ${(c.upsellRequests && c.upsellRequests.length) ? `<div style="font-size:12.5px;margin-top:6px;color:var(--success)"><strong>💰 Cereri Upsell din Portal:</strong> ${c.upsellRequests.map(u => esc(u.serviceName)).join(', ')}</div>` : ''}
      </div>` : ''}

      <div class="cli-grid-two">
        <div class="cli-panel">
          <h4>Date Firmă, Contact, Abonament &amp; Scadențe</h4>
          <div class="field-row">
            <div class="field">
              <label>Status client</label>
              <select id="cliEditStatus">
                ${['Onboarding', 'Activ', 'Așteptare client', 'Mentenanță', 'Pauză'].map(s => `<option ${c.statusClient === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label>Pachet</label>
              <input type="text" id="cliEditPachet" value="${esc(c.pachet || '')}" />
            </div>
          </div>
          <div class="field-row">
            <div class="field"><label>Persoană contact</label><input type="text" id="cliEditContact" value="${esc(c.persoanaContact || '')}" /></div>
            <div class="field"><label>CUI</label><input type="text" id="cliEditCui" value="${esc(c.cui || '')}" /></div>
          </div>
          <div class="field-row">
            <div class="field"><label>Telefon</label><input type="text" id="cliEditPhone" value="${esc(c.telefon || '')}" /></div>
            <div class="field"><label>Email</label><input type="email" id="cliEditEmail" value="${esc(c.email || '')}" /></div>
          </div>
          <div class="field-row">
            <div class="field"><label>Website Live</label><input type="text" id="cliEditWeb" value="${esc(c.websiteUrl || '')}" placeholder="https://firma.ro" /></div>
            <div class="field"><label>Adresă sediu</label><input type="text" id="cliEditAddr" value="${esc(c.adresa || '')}" /></div>
          </div>
          ${isAdmin ? `
          <div class="field-row">
            <div class="field"><label>Valoare One-Time (LEI)</label><input type="number" id="cliEditOne" value="${Number(c.oneTimeValue) || 0}" /></div>
            <div class="field"><label>Abonament Lunar MRR (LEI)</label><input type="number" id="cliEditMrr" value="${Number(c.mrrValue) || 0}" /></div>
          </div>` : `<p class="hint" style="margin:6px 0">Valorile financiare sunt vizibile exclusiv pentru rolul Admin.</p>`}
          <div class="field-row">
            <div class="field"><label>Expirare Domeniu ${fmtAlert(r.domainExpiry)}</label><input type="date" id="cliExpDomain" value="${esc(r.domainExpiry || '')}" /></div>
            <div class="field"><label>Expirare SSL ${fmtAlert(r.sslExpiry)}</label><input type="date" id="cliExpSsl" value="${esc(r.sslExpiry || '')}" /></div>
          </div>
          <div class="field-row">
            <div class="field"><label>Expirare Hosting ${fmtAlert(r.hostingExpiry)}</label><input type="date" id="cliExpHost" value="${esc(r.hostingExpiry || '')}" /></div>
            <div class="field"><label>Scadență Factură MRR ${fmtAlert(r.nextBillingDate)}</label><input type="date" id="cliExpBill" value="${esc(r.nextBillingDate || '')}" /></div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btnSaveClientMeta">Salvează datele clientului</button>
        </div>

        <div class="cli-panel">
          <h4>Checklist Livrare &amp; Calitate 10/10</h4>
          <div class="cli-checks-grid">
            ${Object.entries(CHECK_LABELS).map(([k, lbl]) => `
              <label class="cli-check-row">
                <input type="checkbox" data-cli-chk="${k}" ${c.checklist && c.checklist[k] ? 'checked' : ''} />
                <span>${esc(lbl)}</span>
              </label>
            `).join('')}
          </div>

          <h4 style="margin-top:16px">Task-uri Livrare Interactive (${tasks.filter(t => t.done).length}/${tasks.length})</h4>
          <div style="display:flex;gap:6px;margin-bottom:8px">
            <input type="text" id="cliNewTaskInput" placeholder="+ Task livrare nou (ex: Configurează Meta Template)..." />
            <button type="button" class="btn btn-secondary btn-sm" id="btnCliAddTask">+</button>
          </div>
          <div class="cli-tasks-list">
            ${tasks.length ? tasks.map((t, idx) => `
              <label class="cli-check-row ${t.done ? 'is-done' : ''}">
                <input type="checkbox" data-cli-task="${idx}" ${t.done ? 'checked' : ''} />
                <span><strong>${esc(t.day || 'Task')}:</strong> ${esc(t.title)} ${t.due ? `<small class="hint">(${esc(t.due)})</small>` : ''}</span>
              </label>
            `).join('') : '<p class="hint">Niciun task adăugat încă.</p>'}
          </div>
        </div>
      </div>

      <!-- TICHETE SUPORT & CERERI MODIFICĂRI -->
      <div class="cli-panel" style="margin-top:14px">
        <div class="block-head">
          <h4>🎫 Tichete Suport &amp; Cereri Modificări (${tickets.filter(t => t.status !== 'Rezolvat').length} active / ${tickets.length} total)</h4>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">
          <input type="text" id="cliNewTicketTitle" placeholder="Ex: Schimbare orar pe site / adăugare serviciu nou în bot WhatsApp..." style="flex:1 1 220px" />
          <select id="cliNewTicketPrio" style="max-width:120px">
            <option value="Normal">Normal</option>
            <option value="Urgent">Urgent</option>
          </select>
          <button type="button" class="btn btn-secondary btn-sm" id="btnCliAddTicket">+ Tichet</button>
        </div>
        <div class="cli-services-list">
          ${tickets.length ? tickets.map(t => `
            <div class="cli-srv-row">
              <div>
                <strong>${t.priority === 'Urgent' ? '🔴 ' : ''}${esc(t.title)}</strong>
                <small>${esc(t.source || 'Echipă')} · ${t.createdAt ? new Date(t.createdAt).toLocaleDateString('ro-RO') : ''}</small>
              </div>
              <select data-cli-ticket-st="${esc(t.id)}">
                ${['Nou', 'În lucru', 'Rezolvat'].map(st => `<option ${t.status === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>
            </div>
          `).join('') : '<p class="small-note">Niciun tichet deschis. Cererile trimise de client din Portal apar automat aici.</p>'}
        </div>
      </div>

      ${isAdmin ? `
      <!-- REGISTRU ÎNCASĂRI / FACTURI & ACT ADIȚIONAL SHA-256 -->
      <div class="cli-grid-two" style="margin-top:14px">
        <div class="cli-panel">
          <div class="block-head">
            <h4>🧾 Registru Încasări &amp; Facturi (Total încasat: ${paidSum.toLocaleString('ro-RO')} LEI)</h4>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
            <select id="cliPayType" style="max-width:130px"><option>Abonament MRR</option><option>Avans 50%</option><option>Diferență Proiect</option><option>Act Adițional</option></select>
            <input type="number" id="cliPayAmt" placeholder="Sumă LEI" value="${Number(c.mrrValue) || Number(c.oneTimeValue) || 0}" style="max-width:110px" />
            <input type="text" id="cliPayInv" placeholder="Nr. factură" style="max-width:120px" />
            <button type="button" class="btn btn-secondary btn-sm" id="btnCliAddPayment">+ Înregistrează</button>
          </div>
          <ul class="cli-log-list">
            ${payments.length ? payments.slice(0, 8).map(p => `<li><span>${esc(p.date)}</span> <strong>${esc(p.type)}</strong> ${p.invoiceNo ? '#' + esc(p.invoiceNo) : ''} — <strong>${(Number(p.amount) || 0).toLocaleString('ro-RO')} LEI</strong> (${esc(p.status)})</li>`).join('') : '<li class="hint">Nicio plată înregistrată încă.</li>'}
          </ul>
        </div>

        <div class="cli-panel">
          <div class="block-head">
            <h4>📜 Emitere Act Adițional Imutabil (SHA-256)</h4>
          </div>
          <p class="hint" style="margin-bottom:8px">Leagă criptografic de contractul inițial orice modul/upsell nou și actualizează automat valoarea clientului.</p>
          <div class="field"><label>Descriere act adițional / modul nou</label><input type="text" id="cliAddendTitle" placeholder="Ex: Activare Bot WhatsApp Programări" /></div>
          <div class="field-row">
            <div class="field"><label>+ One-Time (LEI)</label><input type="number" id="cliAddendOne" value="0" /></div>
            <div class="field"><label>+ MRR / lună (LEI)</label><input type="number" id="cliAddendMrr" value="0" /></div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btnCliEmitAddendum">📜 Emite Act Adițional SHA-256</button>
        </div>
      </div>` : ''}

      <div class="cli-panel" style="margin-top:14px">
        <div class="block-head">
          <h4>Servicii Contractate &amp; Upsell (${(c.services || []).length})</h4>
          <div style="display:flex;gap:8px;align-items:center">
            <select id="cliAddServiceSel" style="max-width:260px">
              <option value="">+ Adaugă serviciu (Upsell)...</option>
              ${salesCatalog.services.map(s => `<option value="${esc(s.id)}">${esc(s.name)} (${s.oneTime ? s.oneTime + ' LEI' : s.mrr + ' LEI/l'})</option>`).join('')}
            </select>
            <button type="button" class="btn btn-secondary btn-sm" id="btnCliAddService">Adaugă</button>
          </div>
        </div>
        <div class="cli-services-list">
          ${(c.services || []).length ? (c.services || []).map((s, idx) => `
            <div class="cli-srv-row">
              <div>
                <strong>${esc(s.name)}</strong>
                <small>${esc(s.category || 'Serviciu')} · ${s.oneTime ? s.oneTime + ' LEI' : (s.mrr ? s.mrr + ' LEI/lună' : 'Inclus')}</small>
              </div>
              <select data-cli-srv-status="${idx}">
                ${['De făcut', 'În lucru', 'Livrat', 'Activ lunar'].map(st => `<option ${s.status === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>
            </div>
          `).join('') : '<p class="small-note">Niciun serviciu listat încă. Adaugă servicii din selectorul de mai sus.</p>'}
        </div>
      </div>

      <div class="cli-panel" style="margin-top:14px">
        <h4>Jurnal Activitate &amp; Note Echipă</h4>
        <div style="display:flex;gap:8px;margin-bottom:10px">
          <input type="text" id="cliNewLogInput" placeholder="Ex: Site publicat pe domeniu + activat reminder WhatsApp..." />
          <button type="button" class="btn btn-secondary btn-sm" id="btnCliAddLog">Înregistrează</button>
        </div>
        <ul class="cli-log-list">
          ${(c.activityLog || []).slice(0, 8).map(l => `<li><span>${new Date(l.at).toLocaleDateString('ro-RO')}</span> ${esc(l.text)}</li>`).join('')}
        </ul>
      </div>
    `;

    // Evenimente fișă client
    document.getElementById('btnCliConfirmPayment')?.addEventListener('click', async () => {
      try {
        const res = await apiJson(`/api/clients/${encodeURIComponent(c.id)}/confirm-payment`, { method: 'POST', body: '{}' });
        toast('Plată confirmată! Portalul e deblocat, task-urile pe 4 zile au pornit și mesajul de bun-venit e gata!', 'success');
        await loadClients();
        loadAutopilotToday();
        if (res.welcomeWhatsappUrl && confirm('Plata confirmată! Vrei să deschizi WhatsApp cu mesajul de Bun-Venit + Link Portal gata scris?')) {
          window.open(res.welcomeWhatsappUrl, '_blank', 'noopener');
        }
      } catch (err) { toast(err.message, 'error'); }
    });
    document.getElementById('btnCliMarkMrrPaid')?.addEventListener('click', async () => {
      try {
        const res = await apiJson(`/api/clients/${encodeURIComponent(c.id)}/mark-mrr-paid`, { method: 'POST', body: '{}' });
        toast(`MRR marcat încasat! Următoarea scadență: ${res.nextBillingDate}`, 'success');
        await loadClients();
        loadAutopilotToday();
      } catch (err) { toast(err.message, 'error'); }
    });
    document.getElementById('btnCliOpenAutoKit')?.addEventListener('click', () => openClientAutomationKit(c));
    document.getElementById('btnCopyPortalLink')?.addEventListener('click', async () => {
      const loginUrl = `${location.origin}/client`;
      const directUrl = `${location.origin}/portal/${c.portalToken}`;
      const ident = c.cui || c.telefon || c.email || c.portalToken;
      const msg = `Acces Cont Client — ${c.numeFirma}\n• Autentificare: ${loginUrl}\n• CUI / Telefon: ${ident}\n• Cod acces: ${c.clientAccessCode || '—'}\n• Sau link direct 1-click: ${directUrl}`;
      try { await navigator.clipboard.writeText(msg); } catch {}
      toast(`Date acces client copiate (Cod: ${c.clientAccessCode || '—'})!`, 'success');
    });
    document.getElementById('btnCliOpenBuilder')?.addEventListener('click', () => {
      window.AtelierBridge.loadEntityIntoBuilder(c);
      window.AtelierBridge.switchModule('builder');
      toast(`Clientul ${c.numeFirma} încărcat în Constructor.`, 'success');
    });
    document.getElementById('btnCliOpenAudit')?.addEventListener('click', () => {
      const inp = document.getElementById('auditUrlInput');
      if (inp && (c.websiteUrl || c.demoUrl)) inp.value = c.websiteUrl || c.demoUrl;
      window.AtelierBridge.switchModule('compliance');
    });
    document.getElementById('btnCliOpenDocs')?.addEventListener('click', () => {
      window.AtelierBridge.loadEntityIntoBuilder(c);
      window.AtelierBridge.switchModule('docs');
      window.dispatchEvent(new CustomEvent('atelier:select-doc-client', { detail: { client: c } }));
    });
    document.getElementById('btnCliOpenVideo')?.addEventListener('click', () => {
      window.AtelierBridge.switchModule('video');
      window.dispatchEvent(new CustomEvent('atelier:open-video-client', { detail: { client: c } }));
    });
    document.getElementById('btnCliClearPortalFlag')?.addEventListener('click', async () => {
      try {
        await apiJson(`/api/clients/${encodeURIComponent(c.id)}`, { method: 'PATCH', body: JSON.stringify({ portalUnreadChange: false }) });
        await loadClients();
      } catch {}
    });
    document.getElementById('btnCliDelete')?.addEventListener('click', async () => {
      if (!confirm(`Ștergi definitiv clientul ${c.numeFirma}?`)) return;
      try {
        await apiJson(`/api/clients/${encodeURIComponent(c.id)}`, { method: 'DELETE' });
        selectedClientId = null;
        toast(`Client șters: ${c.numeFirma}`, 'info');
        await loadClients();
        loadAutopilotToday();
      } catch (err) { toast(err.message, 'error'); }
    });

    document.getElementById('btnSaveClientMeta')?.addEventListener('click', async () => {
      try {
        const payload = {
          statusClient: document.getElementById('cliEditStatus').value,
          pachet: document.getElementById('cliEditPachet').value.trim(),
          persoanaContact: document.getElementById('cliEditContact').value.trim(),
          cui: document.getElementById('cliEditCui').value.trim(),
          telefon: document.getElementById('cliEditPhone').value.trim(),
          email: document.getElementById('cliEditEmail').value.trim(),
          websiteUrl: document.getElementById('cliEditWeb').value.trim(),
          adresa: document.getElementById('cliEditAddr').value.trim(),
          renewals: {
            domainExpiry: document.getElementById('cliExpDomain').value,
            sslExpiry: document.getElementById('cliExpSsl').value,
            hostingExpiry: document.getElementById('cliExpHost').value,
            nextBillingDate: document.getElementById('cliExpBill').value
          }
        };
        if (isAdmin && document.getElementById('cliEditOne')) {
          payload.oneTimeValue = Number(document.getElementById('cliEditOne').value) || 0;
          payload.mrrValue = Number(document.getElementById('cliEditMrr').value) || 0;
        }
        await apiJson(`/api/clients/${encodeURIComponent(c.id)}`, {
          method: 'PATCH',
          body: JSON.stringify(payload)
        });
        toast('Date client salvate!', 'success');
        await loadClients();
        loadAutopilotToday();
      } catch (err) {
        toast('Eroare salvare: ' + err.message, 'error');
      }
    });

    // Task-uri livrare interactive
    container.querySelectorAll('[data-cli-task]').forEach(chk => {
      chk.addEventListener('change', async () => {
        const idx = Number(chk.dataset.cliTask);
        const list = Array.isArray(c.deliveryTasks) ? [...c.deliveryTasks] : [];
        if (list[idx]) list[idx].done = chk.checked;
        try {
          await apiJson(`/api/clients/${encodeURIComponent(c.id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ deliveryTasks: list })
          });
          await loadClients();
        } catch {}
      });
    });
    document.getElementById('btnCliAddTask')?.addEventListener('click', async () => {
      const inp = document.getElementById('cliNewTaskInput');
      const txt = (inp?.value || '').trim();
      if (!txt) return;
      const list = [...(c.deliveryTasks || []), { id: 't_' + Date.now().toString(36), day: 'Task', due: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10), title: txt, done: false }];
      try {
        await apiJson(`/api/clients/${encodeURIComponent(c.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ deliveryTasks: list, logEntry: `Task nou adăugat: ${txt}` })
        });
        await loadClients();
      } catch (e) { toast(e.message, 'error'); }
    });

    // Tichete suport & modificări
    document.getElementById('btnCliAddTicket')?.addEventListener('click', async () => {
      const title = (document.getElementById('cliNewTicketTitle')?.value || '').trim();
      const priority = document.getElementById('cliNewTicketPrio')?.value || 'Normal';
      if (!title) return;
      try {
        await apiJson(`/api/clients/${encodeURIComponent(c.id)}/tickets`, {
          method: 'POST',
          body: JSON.stringify({ title, priority })
        });
        toast('Tichet adăugat!', 'success');
        await loadClients();
      } catch (e) { toast(e.message, 'error'); }
    });
    container.querySelectorAll('[data-cli-ticket-st]').forEach(sel => {
      sel.addEventListener('change', async () => {
        try {
          await apiJson(`/api/clients/${encodeURIComponent(c.id)}/tickets/${encodeURIComponent(sel.dataset.cliTicketSt)}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: sel.value })
          });
          toast(`Tichet actualizat: ${sel.value}`, 'success');
          await loadClients();
        } catch (e) { toast(e.message, 'error'); }
      });
    });

    // Registru plăți & Act adițional SHA-256 (Admin)
    document.getElementById('btnCliAddPayment')?.addEventListener('click', async () => {
      const type = document.getElementById('cliPayType')?.value || 'Factură';
      const amount = Number(document.getElementById('cliPayAmt')?.value) || 0;
      const invoiceNo = (document.getElementById('cliPayInv')?.value || '').trim();
      try {
        await apiJson(`/api/clients/${encodeURIComponent(c.id)}/payments`, {
          method: 'POST',
          body: JSON.stringify({ type, amount, invoiceNo, status: 'Încasat' })
        });
        toast(`Încasare înregistrată: ${amount.toLocaleString('ro-RO')} LEI`, 'success');
        await loadClients();
      } catch (e) { toast(e.message, 'error'); }
    });
    document.getElementById('btnCliEmitAddendum')?.addEventListener('click', async () => {
      const title = (document.getElementById('cliAddendTitle')?.value || '').trim();
      const oneTimeValue = Number(document.getElementById('cliAddendOne')?.value) || 0;
      const mrrValue = Number(document.getElementById('cliAddendMrr')?.value) || 0;
      if (!title) { toast('Introdu descrierea actului adițional.', 'error'); return; }
      try {
        const res = await apiJson(`/api/clients/${encodeURIComponent(c.id)}/addendum`, {
          method: 'POST',
          body: JSON.stringify({ title, oneTimeValue, mrrValue })
        });
        toast(`Act adițional emis cu SHA-256: ${(res.snapshot?.sha256 || '').slice(0, 12)}!`, 'success');
        await loadClients();
      } catch (e) { toast(e.message, 'error'); }
    });

    container.querySelectorAll('[data-cli-chk]').forEach(chk => {
      chk.addEventListener('change', async () => {
        const key = chk.dataset.cliChk;
        c.checklist = c.checklist || {};
        c.checklist[key] = chk.checked;
        try {
          await apiJson(`/api/clients/${encodeURIComponent(c.id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ checklist: { [key]: chk.checked } })
          });
          renderClientsView();
        } catch {}
      });
    });

    container.querySelectorAll('[data-cli-srv-status]').forEach(sel => {
      sel.addEventListener('change', async () => {
        const idx = Number(sel.dataset.cliSrvStatus);
        if (c.services[idx]) c.services[idx].status = sel.value;
        try {
          await apiJson(`/api/clients/${encodeURIComponent(c.id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ services: c.services, logEntry: `Status serviciu „${c.services[idx].name}” → ${sel.value}` })
          });
          toast('Status serviciu actualizat.', 'success');
          await loadClients();
        } catch {}
      });
    });

    document.getElementById('btnCliAddService')?.addEventListener('click', async () => {
      const srvId = document.getElementById('cliAddServiceSel').value;
      const srv = salesCatalog.services.find(s => s.id === srvId);
      if (!srv) return;
      const updated = [...(c.services || []), { id: srv.id, name: srv.name, category: srv.category, oneTime: srv.oneTime, mrr: srv.mrr, status: 'De făcut' }];
      try {
        await apiJson(`/api/clients/${encodeURIComponent(c.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            services: updated,
            oneTimeValue: (Number(c.oneTimeValue) || 0) + (Number(srv.oneTime) || 0),
            mrrValue: (Number(c.mrrValue) || 0) + (Number(srv.mrr) || 0),
            logEntry: `Upsell adăugat: ${srv.name}`
          })
        });
        toast(`Serviciu adăugat: ${srv.name}`, 'success');
        await loadClients();
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    document.getElementById('btnCliAddLog')?.addEventListener('click', async () => {
      const inp = document.getElementById('cliNewLogInput');
      const txt = (inp?.value || '').trim();
      if (!txt) return;
      try {
        await apiJson(`/api/clients/${encodeURIComponent(c.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ logEntry: txt })
        });
        inp.value = '';
        await loadClients();
      } catch {}
    });
  }

  function bindClientsEvents() {
    document.getElementById('clientSearchInput')?.addEventListener('input', renderClientsView);
    const modal = document.getElementById('addClientModal');
    document.getElementById('btnOpenAddClient')?.addEventListener('click', () => modal?.classList.remove('hidden'));
    modal?.addEventListener('click', (e) => { if (e.target === modal) modal.classList.add('hidden'); });
    document.getElementById('addClientForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        numeFirma: document.getElementById('newCliName').value.trim(),
        cui: document.getElementById('newCliCui').value.trim(),
        domeniu: document.getElementById('newCliDomain').value.trim(),
        telefon: document.getElementById('newCliPhone').value.trim(),
        websiteUrl: document.getElementById('newCliWeb').value.trim(),
        pachet: document.getElementById('newCliPkg').value.trim(),
        oneTimeValue: Number(document.getElementById('newCliOne').value) || 0,
        mrrValue: Number(document.getElementById('newCliMrr').value) || 0
      };
      if (!payload.numeFirma) return;
      try {
        const res = await apiJson('/api/clients', { method: 'POST', body: JSON.stringify(payload) });
        selectedClientId = res.client.id;
        e.target.reset();
        modal.classList.add('hidden');
        await loadClients();
        toast(`Client activ adăugat: ${payload.numeFirma}`, 'success');
      } catch (err) {
        toast('Eroare: ' + err.message, 'error');
      }
    });
  }

  // =========================================================================
  // 4. RADAR LIVE VIZUALIZĂRI, RADAR UPSELL, POWER DIALER & FABRICA BATCH
  // =========================================================================
  async function loadLiveRadar() {
    const sumEl = document.getElementById('liveRadarSummary');
    const itemsEl = document.getElementById('liveRadarItems');
    if (!sumEl || !itemsEl) return;
    try {
      const data = await apiJson('/api/sales/radar');
      if (!data.hot || !data.hot.length) {
        sumEl.textContent = `${data.totalOffers || 0} oferte generate · Monitorizare activă: când un prospect deschide oferta, apare aici instant.`;
        itemsEl.innerHTML = '';
        return;
      }
      sumEl.innerHTML = `<strong>${data.totalViews}</strong> vizualizări totale · <strong>${data.totalAccepted}</strong> acceptate online — sună prospecții calzi în primele 5 minute:`;
      itemsEl.innerHTML = data.hot.slice(0, 6).map(o => {
        const digits = String(o.telefon || '').replace(/\D/g, '');
        const waNum = digits.startsWith('0') ? '4' + digits : digits;
        const when = o.lastViewedAt ? new Date(o.lastViewedAt).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' }) : '';
        return `
          <div class="radar-chip ${o.accepted ? 'accepted' : ''}">
            <div>
              <strong>${o.accepted ? '✓ ACCEPTAT: ' : '🔥 '}${esc(o.numeFirma)}</strong>
              <span style="color:var(--muted);margin-left:6px">${o.views || 1}× viz.${o.demoClicks ? ` · ${o.demoClicks}× demo` : ''}${when ? ` · ${when}` : ''}</span>
            </div>
            ${digits.length >= 9 ? `<a href="tel:${esc(digits)}">Sună ACUM</a>` : ''}
            ${waNum.length >= 10 ? `<a class="sec" href="https://wa.me/${esc(waNum)}?text=${encodeURIComponent(`Bună ziua! Am văzut că ați analizat propunerea pentru ${o.numeFirma}. Aveți 2 minute să vedem ce ar merita ajustat?`)}" target="_blank" rel="noopener">WA</a>` : ''}
            <a class="sec" href="${esc(o.offerUrl)}" target="_blank" rel="noopener">Ofertă</a>
          </div>
        `;
      }).join('');
    } catch {}
  }

  async function loadUpsellRadar() {
    const sumEl = document.getElementById('upsellRadarSummary');
    const itemsEl = document.getElementById('upsellRadarItems');
    if (!sumEl || !itemsEl) return;
    try {
      const data = await apiJson('/api/clients/upsell-radar');
      if (!data.opportunities || !data.opportunities.length) {
        sumEl.textContent = 'Toți clienții activi au acoperire optimă sau nu există clienți activi încă.';
        itemsEl.innerHTML = '';
        return;
      }
      sumEl.innerHTML = `Potențial imediat din portofoliul actual: <strong>+${data.untappedMrr.toLocaleString('ro-RO')} LEI/lună MRR</strong> și <strong>+${data.untappedOneTime.toLocaleString('ro-RO')} LEI unic</strong>`;
      itemsEl.innerHTML = data.opportunities.slice(0, 6).map(op => `
        <div class="radar-chip">
          <div><strong>${esc(op.numeFirma)}</strong> · ${esc(op.label)} (<strong>+${op.valueLei.toLocaleString('ro-RO')} LEI ${op.unit}</strong>)</div>
          <button type="button" data-focus-cli="${esc(op.clientId)}">Deschide →</button>
        </div>
      `).join('');
      itemsEl.querySelectorAll('[data-focus-cli]').forEach(b => {
        b.addEventListener('click', () => {
          selectedClientId = b.dataset.focusCli;
          renderClientsView();
        });
      });
    } catch {}
  }

  // POWER DIALER — "BANII DE AZI"
  let dialerQueue = [];
  let dialerIndex = 0;

  function buildDialerQueue() {
    const leads = window.AtelierBridge ? window.AtelierBridge.getLeads() : [];
    const todayIso = new Date().toISOString().slice(0, 10);
    return leads
      .filter(l => l.statusLead !== 'Client' && l.statusLead !== 'Refuzat')
      .map(l => {
        let rank = Number(l.winScore) || 60;
        if (l.offerViews > 0) rank += 40;
        if (l.nextFollowUp && l.nextFollowUp <= todayIso) rank += 25;
        if (l.statusLead === 'Interesat') rank += 20;
        return { ...l, _rank: rank };
      })
      .sort((a, b) => b._rank - a._rank);
  }

  function renderDialerCard() {
    const body = document.getElementById('powerDialerBody');
    const counter = document.getElementById('powerDialerCounter');
    if (!body) return;
    if (!dialerQueue.length || dialerIndex >= dialerQueue.length) {
      if (counter) counter.textContent = 'Coadă finalizată';
      body.innerHTML = '<div class="empty-state"><p>Toți prospecții din coada de azi au fost procesați! Excelent ritm.</p></div>';
      return;
    }
    const l = dialerQueue[dialerIndex];
    const isFollowUpStage = Boolean(l.offerUrl || l.offerViews || l.statusLead === 'Ofertă Trimisă' || l.statusLead === 'Site Trimis' || l.statusLead === 'Interesat');
    if (counter) {
      counter.textContent = `Prospect ${dialerIndex + 1} din ${dialerQueue.length} · ${isFollowUpStage ? 'ETAPA 2 — FOLLOW-UP (OFERTĂ TRIMISĂ)' : 'ETAPA 1 — PRIMUL APEL (FĂRĂ PREȚ, DOAR CALIFICARE)'}`;
    }
    const digits = String(l.telefon || '').replace(/\D/g, '');
    const waNum = digits.startsWith('0') ? '4' + digits : digits;
    const absOffer = l.offerUrl ? `${location.origin}${l.offerUrl}` : '';
    const absDemo = l.demoUrl ? `${location.origin}${l.demoUrl}` : '';
    const city = l.localitate || l.judet || 'zonă';
    const dom = String(l.domeniu || '').toLowerCase();

    // Întrebare naturală adaptată pe nișă (ZERO preț, ZERO nume de pachete la prima discuție!)
    let nicheQ = `Am văzut că ${l.numeFirma} apare pe Google în ${city}, dar nu are încă un site propriu unde să vă vadă clienții serviciile. V-ați gândit să faceți ceva pe partea asta sau nu e o prioritate acum?`;
    if (/salon|coafor|beauty|frizer|estetic|clinic|stomat|dent|medic/.test(dom)) {
      nicheQ = `Cum vă organizați acum programările și mesajele clienților — tot manual pe telefon și WhatsApp? Întreb pentru că lucrăm cu câteva saloane/cabinete din zonă ca să scape de telefoanele repetate și de neprezentări.`;
    } else if (/auto|service|vulcaniz|itp|mecanic/.test(dom)) {
      nicheQ = `Cum țineți acum legătura cu clienții când le expiră ITP-ul sau revizia — vă sună ei sau îi mai anunțați dvs.? Am văzut că ${l.numeFirma} nu are încă site și voiam să văd dacă vă ajută mai mulți șoferi din ${city}.`;
    } else if (/contab|avocat|notar|broker|asigurar|imobiliar|consult/.test(dom)) {
      nicheQ = `Cum strângeți acum actele și documentele lunare de la clienți — tot prin WhatsApp și email? Întreb pentru că ajutăm câteva cabinete să scape de alergatul după documente.`;
    } else if (/construct|mobil|instal|termop|amenaj/.test(dom)) {
      nicheQ = `Cum trimiteți acum ofertele și devizele către clienți — le faceți manual seara? Am văzut ${l.numeFirma} în ${city} și voiam să văd dacă aveți nevoie de un site simplu + oferte rapide de pe telefon.`;
    }

    const waMsg = isFollowUpStage
      ? `Bună ziua! Revin scurt de la Atelier Web legat de ce am pregătit pentru ${l.numeFirma}${absDemo ? '\n• Schița de site: ' + absDemo : ''}${absOffer ? '\n• Propunerea: ' + absOffer : ''}.\nAți apucat să aruncați o privire? Dacă vreți să schimbăm ceva, îmi spuneți simplu aici.`
      : `Bună ziua! Am încercat să vă prind scurt la telefon (Atelier Web). Am văzut ${l.numeFirma} pe Google în ${city} și voiam să vă întreb dacă v-ar fi util să vă trimit o idee scurtă pentru site / organizarea programărilor — fără nicio obligație.`;

    const script = isFollowUpStage
      ? `[FOLLOW-UP — SCURT & RELAXAT]\n` +
        `„Bună ziua! Revin scurt de la Atelier Web legat de ${l.numeFirma}. ${l.offerViews ? 'Am văzut că ați reușit să vă uitați peste link' : 'V-am trimis zilele trecute schița/propunerea pe WhatsApp'} — cum vi se pare direcția?”\n\n` +
        `[DACĂ ARE ÎNTREBĂRI / EZITĂ]\n` +
        `„Spuneți-mi sincer ce v-ar ajuta cel mai mult acum și ce nu vi se pare necesar — putem scoate orice nu vă trebuie și pornim simplu.”`
      : `[DESCHIDERE — 10s, CA UN OM NORMAL]\n` +
        `„Bună ziua! [Numele tău] sunt, de la Atelier Web. Am găsit ${l.numeFirma} pe Google în ${city} și vă deranjez 30 de secunde cu o întrebare simplă — aveți un moment?”\n\n` +
        `[CALIFICARE — 20s, ZERO PREȚ / ZERO PACHETE]\n` +
        `„${nicheQ}”\n\n` +
        `[PASUL URMĂTOR — DOAR ACORD PT. WHATSAPP]\n` +
        `„Nu vă țin acum la telefon. Dacă vi se pare interesant, pot să vă las un exemplu scurt pe WhatsApp să vă uitați când aveți timp? E bun numărul acesta?”`;

    body.innerHTML = `
      <div class="dialer-card">
        <div class="dialer-top">
          <div>
            <span class="micro-eyebrow">${esc(l.judet)} · ${esc(l.localitate || '')} · ${esc(l.domeniu || '')} ${l.offerViews ? '· 🔥 A DESCHIS OFERTA!' : ''}</span>
            <h3>${esc(l.numeFirma)}</h3>
            <div class="small-note">${esc(l.adresa || 'Adresă necompletată')} · Status: <strong>${esc(l.statusLead || 'De sunat')}</strong></div>
          </div>
          <div style="text-align:right">
            <a class="dialer-phone" href="tel:${esc(digits)}">${esc(l.telefon || 'Fără telefon')}</a>
            <div style="margin-top:8px;display:flex;gap:6px;justify-content:flex-end">
              ${l.offerUrl ? `<a class="btn btn-secondary btn-sm" href="${esc(l.offerUrl)}" target="_blank">↗ Ofertă</a>` : `<button type="button" class="btn btn-secondary btn-sm" id="dialerMakePitch">Pregătește Ofertă</button>`}
              ${l.demoUrl ? `<a class="btn btn-ghost btn-sm" href="${esc(l.demoUrl)}" target="_blank">↗ Demo</a>` : ''}
            </div>
          </div>
        </div>
        <div class="dialer-script-box" style="white-space:pre-wrap">${esc(script)}</div>
        <div class="dialer-actions-grid">
          <button type="button" class="btn btn-ghost" id="dialerNoAnswer">Nu răspunde (+2 zile)</button>
          <button type="button" class="btn btn-secondary" id="dialerSentWa">${isFollowUpStage ? 'Trimite Follow-up WA' : 'Trimite Mesaj Scurt WA'}</button>
          <button type="button" class="btn btn-primary" id="dialerInterested">Interesat (Mâine)</button>
          <button type="button" class="btn btn-outline-win" id="dialerWon">✓ Vândut → Client</button>
        </div>
      </div>
    `;

    const plusDaysIso = (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
    const patchAndNext = async (patch, msg) => {
      try {
        await apiJson(`/api/leads/${encodeURIComponent(l.id)}`, { method: 'PATCH', body: JSON.stringify(patch) });
        toast(msg, 'success');
      } catch {}
      dialerIndex++;
      renderDialerCard();
      if (window.AtelierBridge) window.AtelierBridge.loadLeads();
    };

    document.getElementById('dialerMakePitch')?.addEventListener('click', () => {
      document.getElementById('powerDialerModal')?.classList.add('hidden');
      window.dispatchEvent(new CustomEvent('atelier:open-pitch', { detail: { lead: l } }));
    });
    document.getElementById('dialerNoAnswer')?.addEventListener('click', () => {
      patchAndNext({ statusLead: 'Follow-up', nextFollowUp: plusDaysIso(2) }, 'Reprogramat peste 2 zile.');
    });
    document.getElementById('dialerSentWa')?.addEventListener('click', () => {
      if (waNum.length >= 10) window.open(`https://wa.me/${waNum}?text=${encodeURIComponent(waMsg)}`, '_blank', 'noopener');
      const nextStatus = isFollowUpStage ? 'Ofertă Trimisă' : 'Contactat';
      patchAndNext({ statusLead: nextStatus, nextFollowUp: plusDaysIso(2) }, `Marcat ${nextStatus} + Follow-up peste 2 zile.`);
    });
    document.getElementById('dialerInterested')?.addEventListener('click', () => {
      patchAndNext({ statusLead: 'Interesat', nextFollowUp: plusDaysIso(1) }, 'Marcat Interesat — reminder mâine.');
    });
    document.getElementById('dialerWon')?.addEventListener('click', async () => {
      try {
        await apiJson(`/api/leads/${encodeURIComponent(l.id)}/convert`, { method: 'POST', body: JSON.stringify({}) });
        toast(`🎉 ${l.numeFirma} convertit în Client Activ cu Portal privat!`, 'success');
        await loadClients();
        if (window.AtelierBridge) await window.AtelierBridge.loadLeads();
      } catch (err) { toast(err.message, 'error'); }
      dialerIndex++;
      renderDialerCard();
    });
  }

  // FABRICA DE OFERTARE — SPRINT BATCH (5 FIRME ÎN 1 CLICK)
  async function runBatchPitchSprint() {
    const modal = document.getElementById('batchSprintModal');
    const body = document.getElementById('batchSprintBody');
    if (!modal || !body) return;
    const leads = window.AtelierBridge ? window.AtelierBridge.getLeads() : [];
    const targets = leads
      .filter(l => l.statusLead !== 'Client' && l.statusLead !== 'Refuzat' && !l.offerUrl)
      .sort((a, b) => (Number(b.winScore) || 0) - (Number(a.winScore) || 0))
      .slice(0, 5);

    if (!targets.length) {
      return toast('Toți prospecții activi au deja oferte generate!', 'info');
    }

    modal.classList.remove('hidden');
    body.innerHTML = `<div class="empty-state"><p>Se generează automat <strong>${targets.length} Site-uri Demo + ${targets.length} Oferte Interactive cu Calculator ROI &amp; Semnare Online</strong>...</p></div>`;

    const generated = [];
    for (const lead of targets) {
      try {
        let demoUrl = lead.demoUrl || '';
        if (window.AtelierBridge) {
          const pub = await window.AtelierBridge.publishDemoForLead(lead, { themeId: 'editorial-minimalist' });
          if (pub && pub.publishedUrl) demoUrl = pub.publishedUrl;
        }
        const res = await apiJson('/api/sales/generate-offer', {
          method: 'POST',
          body: JSON.stringify({ lead, demoUrl, agency: getAgencyProfile() })
        });
        generated.push({ lead, res });
      } catch {}
    }

    if (window.AtelierBridge) await window.AtelierBridge.loadLeads();
    loadLiveRadar();

    body.innerHTML = `
      <p class="small-note" style="margin-bottom:12px">Gata! <strong>${generated.length} pachete personalizate</strong> sunt live și monitorizate de Radarul de Vizualizări. Apasă pe rând <strong>Trimite WA</strong> ca să le expediezi în 60 de secunde:</p>
      ${generated.map(({ lead, res }, idx) => `
        <div class="batch-row" id="batchRow_${idx}">
          <div>
            <strong>${idx + 1}. ${esc(lead.numeFirma)}</strong>
            <div class="small-note">${esc(lead.localitate || lead.judet)} · ${esc(res.diagnosis?.recommendedPackage || '')} · <strong>${(res.diagnosis?.estimatedOneTime || 1900).toLocaleString('ro-RO')} LEI</strong></div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <a class="btn btn-secondary btn-sm" href="${esc(res.offerUrl)}" target="_blank">↗ Ofertă</a>
            ${res.demoAbsUrl ? `<a class="btn btn-ghost btn-sm" href="${esc(res.demoAbsUrl)}" target="_blank">↗ Demo</a>` : ''}
            ${res.outreach?.whatsappLink ? `<a class="btn btn-primary btn-sm" data-batch-sent="${idx}" data-batch-lead="${esc(lead.id)}" href="${esc(res.outreach.whatsappLink)}" target="_blank" rel="noopener">Trimite WA #${idx + 1} →</a>` : ''}
          </div>
        </div>
      `).join('')}
    `;

    body.querySelectorAll('[data-batch-sent]').forEach(a => {
      a.addEventListener('click', () => {
        document.getElementById(`batchRow_${a.dataset.batchSent}`)?.classList.add('sent');
        apiJson(`/api/leads/${encodeURIComponent(a.dataset.batchLead)}`, {
          method: 'PATCH',
          body: JSON.stringify({ statusLead: 'Ofertă Trimisă' })
        }).catch(() => {});
      });
    });
  }

  document.getElementById('btnOpenPowerDialer')?.addEventListener('click', () => {
    dialerQueue = buildDialerQueue();
    dialerIndex = 0;
    renderDialerCard();
    document.getElementById('powerDialerModal')?.classList.remove('hidden');
  });
  document.getElementById('btnBatchPitchSprint')?.addEventListener('click', runBatchPitchSprint);
  document.getElementById('powerDialerModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'powerDialerModal') e.target.classList.add('hidden');
  });
  document.getElementById('batchSprintModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'batchSprintModal') e.target.classList.add('hidden');
  });

  // =========================================================================
  // 5. CĂUTARE NAȚIONALĂ FIRME ROMÂNIA (42 JUDEȚE) & COMUTATOR MOBIL BUILDER
  // =========================================================================
  let lastNationalResults = [];
  let nationalCurrentPage = 1;

  async function executeNationalSearch(pageNum = 1) {
    const btn = document.getElementById('btnRunNationalSearch');
    const area = document.getElementById('prospectResultsArea');
    const payload = {
      county: document.getElementById('prospCounty')?.value || '',
      city: (document.getElementById('prospCity')?.value || '').trim(),
      niche: document.getElementById('prospNiche')?.value || 'toate',
      keyword: (document.getElementById('prospKeyword')?.value || '').trim(),
      onlyNoWebsite: Boolean(document.getElementById('prospOnlyNoWeb')?.checked),
      onlyWithPhone: Boolean(document.getElementById('prospOnlyPhone')?.checked),
      excludeExisting: document.getElementById('prospExcludeCrm')?.checked !== false,
      page: pageNum,
      limit: Number(document.getElementById('prospLimit')?.value) || 35
    };
    if (!payload.county && !payload.city && !payload.keyword) {
      return toast('Selectează un județ sau introdu un oraș / cuvânt cheie pentru căutare.', 'error');
    }
    nationalCurrentPage = pageNum;
    if (btn) { btn.disabled = true; btn.textContent = 'Se caută firme live...'; }
    if (area) area.innerHTML = '<div class="empty-state"><p>Se interoghează baza națională România... (2–8 secunde)</p></div>';
    try {
      const data = await apiJson('/api/prospect/search', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      renderNationalResults(data);
      toast(`Pagina ${data.page}/${data.totalPages}: ${data.results.length} firme noi în ${data.queryLabel}!`, 'success');
    } catch (err) {
      if (area) area.innerHTML = `<div class="empty-state"><p style="color:var(--danger)">${esc(err.message)}</p></div>`;
      toast(err.message, 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Caută Firme Noi în România →'; }
    }
  }

  async function initNationalProspector() {
    const prospCounty = document.getElementById('prospCounty');
    const crmCounty = document.getElementById('leadCountyFilter');
    const addLeadCounty = document.getElementById('newLeadCounty');
    try {
      const meta = await apiJson('/api/prospect/meta');
      const counties = meta.counties || [];
      const optsHtml = counties.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
      if (prospCounty) {
        prospCounty.innerHTML = '<option value="">Toată România (cu cuvânt cheie sau oraș)</option>' + optsHtml;
      }
      if (crmCounty) {
        crmCounty.innerHTML = '<option value="">Toate județele (42 + RO)</option><option value="Cerere Online">Cereri Landing Page</option>' + optsHtml;
      }
      if (addLeadCounty) {
        addLeadCounty.innerHTML = optsHtml;
        addLeadCounty.value = 'Vrancea';
      }
    } catch {}
  }

  const CRM_TAGS = [
    'Fierbinte · Fără Site',
    'Site Vechi / Neconform',
    'Automatizări / Programări',
    'SEO Local / Ads',
    'De sunat / Standard'
  ];

  async function refreshDiscardedBadge() {
    try {
      const d = await apiJson('/api/prospect/discarded');
      const el = document.getElementById('discardedCountBadge');
      if (el) el.textContent = String(d.count || 0);
    } catch {}
  }

  async function openDiscardedModal() {
    const modal = document.getElementById('discardedModal');
    const listEl = document.getElementById('discardedModalList');
    if (!modal || !listEl) return;
    modal.classList.remove('hidden');
    listEl.innerHTML = '<div class="empty-state"><p>Se încarcă lista firmelor invalidate...</p></div>';
    try {
      const data = await apiJson('/api/prospect/discarded');
      const items = data.discarded || [];
      const bEl = document.getElementById('discardedCountBadge');
      if (bEl) bEl.textContent = String(data.count || 0);
      if (!items.length) {
        listEl.innerHTML = '<div class="empty-state"><p>Nicio firmă aruncată/invalidată încă.</p></div>';
        return;
      }
      listEl.innerHTML = items.map(it => `
        <div class="gov-row" id="discRow_${esc(it.id)}">
          <div>
            <strong>${esc(it.numeFirma)}</strong>
            <span class="small-note"> · ${esc(it.localitate || it.judet || 'RO')} · ${esc(it.reason || 'Invalidată')}</span>
            <div class="small-note">Aruncată la: ${new Date(it.discardedAt).toLocaleDateString('ro-RO')}</div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-restore-disc="${esc(it.id)}">Restaurează</button>
        </div>
      `).join('');
      listEl.querySelectorAll('[data-restore-disc]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.restoreDisc;
          try {
            const res = await apiJson(`/api/prospect/discarded/${encodeURIComponent(id)}`, { method: 'DELETE' });
            document.getElementById(`discRow_${id}`)?.remove();
            if (bEl) bEl.textContent = String(res.count || 0);
            toast('Firmă restaurată — poate reapărea la căutare.', 'success');
          } catch (err) { toast(err.message, 'error'); }
        });
      });
    } catch (err) {
      listEl.innerHTML = `<div class="empty-state"><p>${esc(err.message)}</p></div>`;
    }
  }

  function renderNationalResults(data) {
    const area = document.getElementById('prospectResultsArea');
    const title = document.getElementById('prospectResultsTitle');
    const metaEl = document.getElementById('prospectResultsMeta');
    const btnAll = document.getElementById('btnImportAllProspects');
    if (!area) return;

    const list = data.results || [];
    lastNationalResults = list;
    let remainingInLot = list.length;

    if (title) title.textContent = `Lot Triaj: ${data.queryLabel || 'România'} (${list.length} firme noi de verificat)`;
    const skipParts = [];
    if (data.skippedInCrm) skipParts.push(`${data.skippedInCrm} deja în CRM`);
    if (data.skippedDiscarded) skipParts.push(`${data.skippedDiscarded} aruncate permanent`);
    if (metaEl) metaEl.textContent = `${data.totalAvailable || list.length} firme rămase neprocesate${skipParts.length ? ` · Ascunse automat: ${skipParts.join(', ')}` : ''}`;

    if (!list.length) {
      if (btnAll) btnAll.classList.add('hidden');
      area.innerHTML = '<div class="empty-state"><p>Nu mai sunt firme noi neprocesate pentru filtrele exacte (toate au fost deja puse în CRM sau aruncate). Schimbă nișa, orașul sau județul.</p></div>';
      return;
    }

    if (btnAll) {
      btnAll.classList.remove('hidden');
      btnAll.textContent = `+ Importă Lotul în CRM (${list.length})`;
    }

    area.innerHTML = `
      <div class="leads-table-wrap">
        <table class="leads-table">
          <thead>
            <tr>
              <th>Firmă &amp; Verificare Rapidă</th>
              <th>Zonă &amp; Contact</th>
              <th>Etichetă CRM</th>
              <th>Decizie Triaj</th>
            </tr>
          </thead>
          <tbody id="prospectTriageTbody">
            ${list.map((f, idx) => {
              const gQuery = encodeURIComponent(`"${f.numeFirma}" ${f.localitate || f.judet || ''}`);
              const mQuery = encodeURIComponent(`${f.numeFirma} ${f.adresa || f.localitate || ''}`);
              const defaultTag = f.websiteUrl ? 'Site Vechi / Neconform' : 'Fierbinte · Fără Site';
              return `
              <tr id="prospRow_${idx}">
                <td>
                  <div class="lead-firm-name">
                    <span>${esc(f.numeFirma)}</span>
                    <span class="score-pill ${f.winScore >= 80 ? 'score-hot' : 'score-warm'}">${f.winScore}%</span>
                  </div>
                  <div class="lead-firm-addr">${esc(f.adresa)} · ${esc(f.domeniu)}</div>
                  <div class="lead-links-inline">
                    <a href="https://www.google.com/search?q=${gQuery}" target="_blank" rel="noopener">↗ Verifică pe Google</a>
                    <a href="https://www.google.com/maps/search/?api=1&query=${mQuery}" target="_blank" rel="noopener">↗ Google Maps</a>
                    ${f.websiteUrl ? `<a href="${esc(f.websiteUrl)}" target="_blank" rel="noopener">↗ Site listat</a>` : ''}
                  </div>
                </td>
                <td>
                  <strong>${esc(f.localitate || f.judet)}</strong>
                  <div class="lead-firm-addr">${f.telefon ? `<a class="mono-link" href="tel:${esc(f.telefon.replace(/\D/g, ''))}">${esc(f.telefon)}</a>` : 'Fără tel. în OSM (verifică Google)'}</div>
                  <div class="lead-firm-addr">${esc(f.recommendedPackage)} (${(Number(f.estimatedOneTime) || 1900).toLocaleString('ro-RO')} LEI)</div>
                </td>
                <td>
                  <select class="lead-status-select" id="prospTag_${idx}">
                    ${CRM_TAGS.map(t => `<option value="${esc(t)}" ${t === defaultTag ? 'selected' : ''}>${esc(t)}</option>`).join('')}
                  </select>
                </td>
                <td>
                  <div class="lead-row-actions">
                    <button type="button" class="btn btn-outline-win btn-sm" data-import-one="${idx}">✓ În CRM</button>
                    <button type="button" class="btn btn-ghost btn-sm" data-discard-one="${idx}" title="Invalidează definitiv — nu mai apare niciodată">✕ Aruncă</button>
                  </div>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
      <div id="prospLotDoneBox" class="empty-state hidden" style="margin-top:12px">
        <p style="margin-bottom:10px"><strong>Lot verificat 100%!</strong> Toate firmele au fost fie adăugate în CRM cu etichetă, fie aruncate permanent.</p>
        <button type="button" class="btn btn-primary" id="btnLoadNextFreshLot">Încarcă următorul lot de firme noi →</button>
      </div>
      ${(data.totalPages || 1) > 1 ? `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:14px;flex-wrap:wrap">
        <button type="button" class="btn btn-secondary btn-sm" id="btnProspPrevPage" ${(data.page || 1) <= 1 ? 'disabled' : ''}>← Lot anterior</button>
        <span class="hint">Lot <strong>${data.page}</strong> din <strong>${data.totalPages}</strong> (${data.totalAvailable} firme noi disponibile)</span>
        <button type="button" class="btn btn-primary btn-sm" id="btnProspNextPage" ${!data.hasNextPage ? 'disabled' : ''}>Următorul lot →</button>
      </div>` : ''}
    `;

    function checkLotCompleted() {
      remainingInLot--;
      if (remainingInLot <= 0) {
        document.getElementById('prospLotDoneBox')?.classList.remove('hidden');
      }
    }

    document.getElementById('btnLoadNextFreshLot')?.addEventListener('click', () => executeNationalSearch(1));
    document.getElementById('btnProspPrevPage')?.addEventListener('click', () => executeNationalSearch(Math.max(1, (data.page || 1) - 1)));
    document.getElementById('btnProspNextPage')?.addEventListener('click', () => executeNationalSearch((data.page || 1) + 1));

    area.querySelectorAll('[data-import-one]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const idx = Number(btn.dataset.importOne);
        const item = lastNationalResults[idx];
        if (!item) return;
        const tag = document.getElementById(`prospTag_${idx}`)?.value || 'De sunat / Standard';
        btn.disabled = true;
        try {
          const res = await apiJson('/api/leads/bulk-import', {
            method: 'POST',
            body: JSON.stringify({ leads: [{ ...item, eticheta: tag }] })
          });
          document.getElementById(`prospRow_${idx}`)?.remove();
          checkLotCompleted();
          if (window.AtelierBridge) await window.AtelierBridge.loadLeads();
          toast(res.added ? `✓ În CRM [${tag}]: ${item.numeFirma}` : `${item.numeFirma} exista deja în CRM.`, 'success');
        } catch (err) {
          btn.disabled = false;
          toast(err.message, 'error');
        }
      });
    });

    area.querySelectorAll('[data-discard-one]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const idx = Number(btn.dataset.discardOne);
        const item = lastNationalResults[idx];
        if (!item) return;
        btn.disabled = true;
        try {
          const res = await apiJson('/api/prospect/discard', {
            method: 'POST',
            body: JSON.stringify({
              osmId: item.osmId || '',
              numeFirma: item.numeFirma,
              judet: item.judet,
              localitate: item.localitate,
              telefon: item.telefon,
              reason: 'Aruncată la verificare'
            })
          });
          document.getElementById(`prospRow_${idx}`)?.remove();
          const bEl = document.getElementById('discardedCountBadge');
          if (bEl) bEl.textContent = String(res.count || 0);
          checkLotCompleted();
          toast(`Aruncată permanent (nu va mai reapărea): ${item.numeFirma}`);
        } catch (err) {
          btn.disabled = false;
          toast(err.message, 'error');
        }
      });
    });
  }

  document.getElementById('btnOpenDiscardedModal')?.addEventListener('click', openDiscardedModal);
  document.getElementById('discardedModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'discardedModal') e.target.classList.add('hidden');
  });
  document.getElementById('btnRunNationalSearch')?.addEventListener('click', () => executeNationalSearch(1));

  document.getElementById('btnImportAllProspects')?.addEventListener('click', async () => {
    const remaining = lastNationalResults
      .map((item, idx) => ({ item, row: document.getElementById(`prospRow_${idx}`), tag: document.getElementById(`prospTag_${idx}`)?.value || 'Fierbinte · Fără Site' }))
      .filter(x => x.row)
      .map(x => ({ ...x.item, eticheta: x.tag }));
    if (!remaining.length) return toast('Nu mai sunt firme rămase în lot.');
    const btn = document.getElementById('btnImportAllProspects');
    btn.disabled = true;
    try {
      const res = await apiJson('/api/leads/bulk-import', {
        method: 'POST',
        body: JSON.stringify({ leads: remaining })
      });
      if (window.AtelierBridge) await window.AtelierBridge.loadLeads();
      toast(`Importate ${res.added} firme în CRM cu etichetele alese!`, 'success');
      executeNationalSearch(1);
    } catch (err) {
      toast('Eroare import: ' + err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });

  // Comutator rapid pe telefon în Constructor (Configurator vs Previzualizare Live)
  document.querySelectorAll('[data-mob-builder]').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mobBuilder;
      document.querySelectorAll('[data-mob-builder]').forEach(b => b.classList.toggle('active', b === btn));
      const ws = document.getElementById('builderWorkspaceMain');
      if (ws) ws.classList.toggle('mob-show-preview', mode === 'preview');
    });
  });

  // =========================================================================
  // AUTOPILOT ZILNIC & KIT BOT WHATSAPP (n8n JSON + META TEMPLATES + PROFORMĂ)
  // =========================================================================
  async function loadAutopilotToday() {
    const sumEl = document.getElementById('autopilotSummaryLine');
    const listEl = document.getElementById('autopilotItemsList');
    if (!sumEl || !listEl) return;
    try {
      const data = await apiJson('/api/autopilot/today');
      const s = data.summary || {};
      const items = Array.isArray(data.items) ? data.items : [];
      if (!items.length) {
        sumEl.textContent = '✓ Zero urgențe restante azi! Toate ofertele, încasările MRR și materialele SLA sunt la zi.';
        listEl.innerHTML = '';
        return;
      }
      sumEl.innerHTML = `<strong>${s.totalActions} acțiuni prioritare azi</strong> · 🔥 Oferte deschise: ${s.hotOffers} · 💳 Avansuri: ${s.unpaidAdvances} · 💰 MRR scadent: ${s.billingDue} (${(s.mrrDueLei || 0).toLocaleString('ro-RO')} LEI) · ⏳ SLA: ${s.slaBlocked} · 📞 Follow-up: ${s.followupsToday}`;
      listEl.innerHTML = items.slice(0, 12).map((it, idx) => `
        <div class="autopilot-row">
          <div class="autopilot-row-main">
            <span class="autopilot-tag">${esc(it.bucketLabel)}</span>
            <div>
              <strong>${esc(it.title)}</strong>
              <div class="hint">${esc(it.detail)}</div>
            </div>
          </div>
          <div class="autopilot-row-actions">
            ${it.whatsappUrl ? `<a class="btn btn-primary btn-sm" href="${esc(it.whatsappUrl)}" target="_blank" rel="noopener">↗ WhatsApp Pre-Scris</a>` : ''}
            <button type="button" class="btn btn-ghost btn-sm" data-ap-copy="${idx}">Copiază Mesaj</button>
            ${it.actionType === 'confirm_payment' ? `<button type="button" class="btn btn-outline-win btn-sm" data-ap-pay="${esc(it.entityId)}">✓ Confirmă Plată</button>` : ''}
            ${it.actionType === 'mark_mrr_paid' ? `<button type="button" class="btn btn-outline-win btn-sm" data-ap-mrr="${esc(it.entityId)}">✓ Încasat +30z</button>` : ''}
            ${it.entityType === 'client' ? `<button type="button" class="btn btn-secondary btn-sm" data-ap-cli="${esc(it.entityId)}">Fișă Client</button>` : ''}
          </div>
        </div>
      `).join('');

      listEl.querySelectorAll('[data-ap-copy]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const it = items[Number(btn.dataset.apCopy)];
          if (!it) return;
          try { await navigator.clipboard.writeText(it.whatsappText || ''); toast('Mesaj WhatsApp copiat!', 'success'); } catch {}
        });
      });
      listEl.querySelectorAll('[data-ap-pay]').forEach(btn => {
        btn.addEventListener('click', async () => {
          try {
            const res = await apiJson(`/api/clients/${encodeURIComponent(btn.dataset.apPay)}/confirm-payment`, { method: 'POST', body: '{}' });
            toast('Plată confirmată și portal deblocat!', 'success');
            await loadClients();
            loadAutopilotToday();
            if (res.welcomeWhatsappUrl && confirm('Deschizi WhatsApp cu mesajul de Bun-Venit + Link Portal?')) {
              window.open(res.welcomeWhatsappUrl, '_blank', 'noopener');
            }
          } catch (e) { toast(e.message, 'error'); }
        });
      });
      listEl.querySelectorAll('[data-ap-mrr]').forEach(btn => {
        btn.addEventListener('click', async () => {
          try {
            const res = await apiJson(`/api/clients/${encodeURIComponent(btn.dataset.apMrr)}/mark-mrr-paid`, { method: 'POST', body: '{}' });
            toast(`MRR încasat! Următoarea scadență: ${res.nextBillingDate}`, 'success');
            await loadClients();
            loadAutopilotToday();
          } catch (e) { toast(e.message, 'error'); }
        });
      });
      listEl.querySelectorAll('[data-ap-cli]').forEach(btn => {
        btn.addEventListener('click', () => {
          selectedClientId = btn.dataset.apCli;
          setSplitMode('gestionare', false);
          if (window.AtelierBridge) window.AtelierBridge.switchModule('clients');
          renderClientsView();
        });
      });
    } catch { /* silent */ }
  }

  document.getElementById('btnRefreshAutopilot')?.addEventListener('click', loadAutopilotToday);

  async function openClientAutomationKit(client) {
    const modal = document.getElementById('automationKitModal');
    const body = document.getElementById('automationKitBody');
    const title = document.getElementById('automationKitTitle');
    if (!modal || !body) return;
    if (title) title.textContent = `🤖 KIT BOT WHATSAPP & AUTOMATIZARE — ${client.numeFirma}`;
    body.innerHTML = '<div class="empty-state"><p>Se generează kitul n8n JSON, template-urile Meta și proforma...</p></div>';
    modal.classList.remove('hidden');
    try {
      const res = await apiJson(`/api/clients/${encodeURIComponent(client.id)}/automation-kit`);
      const kit = res.kit;
      body.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px">
          <a class="btn btn-primary" href="/api/clients/${encodeURIComponent(client.id)}/automation-kit?download=n8n" download>⬇ Descarcă Workflow n8n (.json gata de import)</a>
          ${kit.welcomeWhatsappUrl ? `<a class="btn btn-secondary" href="${esc(kit.welcomeWhatsappUrl)}" target="_blank" rel="noopener">↗ Trimite Bun-Venit &amp; Portal pe WhatsApp</a>` : ''}
          <button type="button" class="btn btn-ghost" id="btnCopyKitProforma">Copiază Proformă Avans</button>
        </div>
        <div class="kit-grid">
          <div class="card-block">
            <h4 style="margin-bottom:6px">1. Mesaj Bun-Venit Bot (Conform EU AI Act Art. 50${kit.isMedical ? ' + Art. 9 Medical' : ''})</h4>
            <pre class="kit-pre">${esc(kit.aiWelcomeMessage)}</pre>
          </div>
          <div class="card-block">
            <h4 style="margin-bottom:6px">2. Proformă Avans 50% (Gata de trimis pe WhatsApp)</h4>
            <pre class="kit-pre">${esc(kit.proformaText)}</pre>
          </div>
        </div>
        <div class="card-block" style="margin-top:12px">
          <h4 style="margin-bottom:8px">3. Template-uri Meta WhatsApp Cloud API (Copy-Paste în Meta Business)</h4>
          ${(kit.metaTemplates || []).map(t => `
            <div style="padding:8px 10px;border:1px solid var(--hair);background:var(--soft);margin-bottom:8px">
              <div style="font-size:12px;font-weight:700">${esc(t.name)} <span class="hint">(${esc(t.category)} · ${esc(t.language)})</span></div>
              <div style="font-size:12.5px;margin-top:4px">${esc(t.body)}</div>
            </div>
          `).join('')}
        </div>
        <div class="card-block" style="margin-top:12px">
          <h4 style="margin-bottom:8px">4. Plan Livrare Automat (4 Zile)</h4>
          <ul style="margin-left:18px;font-size:12.5px;line-height:1.6">
            ${(kit.deliveryTasks || []).map(t => `<li><strong>${esc(t.day)} (${esc(t.due)}):</strong> ${esc(t.title)}</li>`).join('')}
          </ul>
        </div>
      `;
      document.getElementById('btnCopyKitProforma')?.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(kit.proformaText); toast('Proforma copiată în clipboard!', 'success'); } catch {}
      });
    } catch (err) {
      body.innerHTML = `<div class="empty-state"><p>${esc(err.message)}</p></div>`;
    }
  }

  // Inițializare Split Mode & module noi
  bindPitchEvents();
  bindClientsEvents();
  initNationalProspector();
  refreshDiscardedBadge();
  loadSalesCatalog();
  loadClients().then(loadUpsellRadar);
  loadLiveRadar();
  loadAutopilotToday();
  setInterval(loadLiveRadar, 25000);
  setInterval(loadAutopilotToday, 60000);
  // Pornim pe 01 / VÂNZARE (Pipeline & Lead-uri) pentru un flux comercial imediat
  setSplitMode('vanzare', true);
});
