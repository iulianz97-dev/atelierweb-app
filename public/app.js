// Logica principală Atelierul Web v2.0 — Constructor Site-uri, Verificator Conformitate & Lead-uri

document.addEventListener('DOMContentLoaded', () => {
  const STORAGE_KEY = 'atelierul_web_projects_v1';
  const DRAFT_KEY = 'atelierul_web_current_draft_v2';
  const IMM_CHECKS_KEY = 'atelierul_web_imm_checks_v1';

  let serverAvailable = false;
  let savedProjects = [];
  let leadsList = [];
  let currentProjectId = null;
  let currentPublishedUrl = null;
  let lastGeneratedHtml = '';
  let lastAuditReport = null;
  let previewTimer = null;
  let xrayMode = false;
  let inlineSansAiFontCss = '';

  async function ensureInlineFontCss() {
    if (inlineSansAiFontCss) return inlineSansAiFontCss;
    try {
      const res = await fetch('/api/sans-ai/font-bundle');
      const data = await res.json();
      if (data && data.ok && data.css) {
        inlineSansAiFontCss = data.css;
      }
    } catch {}
    return inlineSansAiFontCss;
  }

  const IMM_COMPLIANCE_ITEMS = [
    { id: 'c_gdpr_doc', text: 'Documentație GDPR internă & informare clienți / angajați' },
    { id: 'c_anpc', text: 'Linkuri oficiale ANPC (SAL) și SOL afișate vizibil pe site' },
    { id: 'c_efactura', text: 'Integrare RO e-Factura (ANAF) activă și verificată' },
    { id: 'c_ssl', text: 'Certificat SSL (HTTPS) activ pe domeniul firmei' },
    { id: 'c_cui', text: 'Date identificare firmă (Denumire SRL/PFA, CUI, Reg. Com.) publice pe site' },
    { id: 'c_cookies', text: 'Banner de consimțământ Cookie-uri + Politică Confidențialitate' },
    { id: 'c_backup', text: 'Backup periodic al datelor firmei și parole securizate' },
    { id: 'c_terms', text: 'Termeni și Condiții actualizate pentru servicii / vânzări online' }
  ];

  function createDefaultConfig(presetId = 'clinica') {
    const preset = window.ATELIER_PRESETS.find(p => p.id === presetId) || window.ATELIER_PRESETS[0];
    const theme = window.ATELIER_THEMES.find(t => t.id === preset.themeId) || window.ATELIER_THEMES[0];
    return {
      presetId: preset.id,
      businessName: preset.data.businessName,
      legalName: `SC ${preset.data.businessName} SRL`,
      companyCui: 'CUI RO12345678, J39/100/2024',
      tagline: preset.data.tagline,
      subtitle: preset.data.subtitle,
      ctaText: preset.data.ctaText,
      employeeName: '',
      logoDataUrl: '',
      phone: preset.data.phone,
      whatsapp: preset.data.whatsapp,
      email: preset.data.email,
      schedule: preset.data.schedule,
      address: preset.data.address,
      facebookUrl: '',
      instagramUrl: '',
      themeId: theme.id,
      accentColor: theme.colors.accent,
      fontStyle: theme.defaultFont || 'modern',
      radiusStyle: 'rotunjit',
      heroLayout: 'impartit',
      aboutText: preset.data.aboutText,
      stats: JSON.parse(JSON.stringify(preset.data.stats)),
      services: JSON.parse(JSON.stringify(preset.data.services)),
      reviews: JSON.parse(JSON.stringify(preset.data.reviews)),
      faqs: JSON.parse(JSON.stringify(preset.data.faqs)),
      gallery: [],
      domainName: preset.data.domainName,
      seoTitle: '',
      seoDescription: '',
      seoKeywords: '',
      ogImageUrl: '',
      ga4Id: '',
      metaPixelId: '',
      gscVerification: '',
      apps: {
        servicii: true,
        programari: true,
        whatsapp: true,
        formularContact: true,
        apelRapid: true,
        hartaProgram: true,
        statistici: true,
        galerie: false,
        recenzii: true,
        faq: true,
        gdprCookie: true
      }
    };
  }

  let state = loadDraft() || createDefaultConfig('clinica');

  const els = {
    moduleBtns: document.querySelectorAll('.module-btn'),
    moduleViews: document.querySelectorAll('.module-view'),
    stepTabs: document.querySelectorAll('.step-tab'),
    tabPanels: document.querySelectorAll('.tab-panel'),
    industryPresets: document.getElementById('industryPresets'),
    themesGrid: document.getElementById('themesGrid'),
    appsList: document.getElementById('appsList'),
    servicesEditor: document.getElementById('servicesEditor'),
    reviewsEditor: document.getElementById('reviewsEditor'),
    faqsEditor: document.getElementById('faqsEditor'),
    galleryThumbs: document.getElementById('galleryThumbs'),
    previewFrame: document.getElementById('livePreviewFrame'),
    previewFrameShell: document.getElementById('previewFrameShell'),
    previewUrlText: document.getElementById('previewUrlText'),
    topbarProjectName: document.getElementById('topbarProjectName'),
    saveStatusDot: document.getElementById('saveStatusDot'),
    saveStatusText: document.getElementById('saveStatusText'),
    projectsCount: document.getElementById('projectsCount'),
    leadsNavCount: document.getElementById('leadsNavCount'),
    statusThemeName: document.getElementById('statusThemeName'),
    statusAppsCount: document.getElementById('statusAppsCount'),
    statusHtmlSize: document.getElementById('statusHtmlSize'),
    serverDot: document.getElementById('serverDot'),
    serverModeLabel: document.getElementById('serverModeLabel'),
    githubStatusLabel: document.getElementById('githubStatusLabel'),
    checklistScore: document.getElementById('checklistScore'),
    checklistBar: document.getElementById('checklistBar'),
    checklistItems: document.getElementById('checklistItems'),
    logoPreview: document.getElementById('logoPreview'),
    projectsModal: document.getElementById('projectsModal'),
    projectsModalList: document.getElementById('projectsModalList'),
    codeModal: document.getElementById('codeModal'),
    codeViewer: document.getElementById('codeViewer'),
    addLeadModal: document.getElementById('addLeadModal'),
    auditUrlInput: document.getElementById('auditUrlInput'),
    auditResultArea: document.getElementById('auditResultArea'),
    btnPrintAuditReport: document.getElementById('btnPrintAuditReport'),
    recentAuditsList: document.getElementById('recentAuditsList'),
    immChecksList: document.getElementById('immChecksList'),
    immScoreLabel: document.getElementById('immScoreLabel'),
    immScoreBar: document.getElementById('immScoreBar'),
    leadsTableBody: document.getElementById('leadsTableBody'),
    leadSearchInput: document.getElementById('leadSearchInput'),
    leadCountyFilter: document.getElementById('leadCountyFilter'),
    leadStatusFilter: document.getElementById('leadStatusFilter'),
    leadsSummaryStats: document.getElementById('leadsSummaryStats'),
    toastContainer: document.getElementById('toastContainer')
  };

  const textFields = [
    'businessName', 'legalName', 'companyCui', 'tagline', 'subtitle', 'ctaText', 'employeeName',
    'phone', 'whatsapp', 'email', 'schedule', 'address',
    'facebookUrl', 'instagramUrl', 'aboutText', 'domainName',
    'seoTitle', 'seoDescription', 'seoKeywords', 'ogImageUrl', 'ga4Id', 'metaPixelId', 'gscVerification'
  ];

  // ====== UTILITARE ======
  function showToast(message, type = 'info') {
    const div = document.createElement('div');
    div.className = `toast ${type}`;
    div.textContent = message;
    els.toastContainer.appendChild(div);
    setTimeout(() => div.remove(), 3400);
  }

  function escapeAttr(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function slugify(str) {
    return String(str || 'site-atelier')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'site-atelier';
  }

  // Compresie automată imagini (evită blocarea localStorage și site-uri grele)
  function compressImageFile(file, maxDim = 1100, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Nu s-a putut citi imaginea'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve(reader.result);
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          resolve(canvas.toDataURL(mime, quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function switchModule(modName) {
    els.moduleBtns.forEach(b => {
      const active = b.dataset.module === modName;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    els.moduleViews.forEach(v => {
      v.classList.toggle('active', v.id === `view-${modName}`);
    });
    if (modName === 'compliance') loadRecentAudits();
    if (modName === 'leads') loadLeads();
  }

  function saveDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ id: currentProjectId, publishedUrl: currentPublishedUrl, state }));
    } catch {
      // Dacă depășește quota, salvăm fără imaginile de galerie în draft
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ id: currentProjectId, publishedUrl: currentPublishedUrl, state: { ...state, gallery: [] } }));
      } catch {}
    }
  }

  function loadDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.state && parsed.state.businessName) {
        currentProjectId = parsed.id || null;
        currentPublishedUrl = parsed.publishedUrl || null;
        return { ...createDefaultConfig('clinica'), ...parsed.state };
      }
    } catch {}
    return null;
  }

  function markDirty() {
    els.saveStatusDot.classList.add('dirty');
    els.saveStatusText.textContent = 'Nesalvat';
    saveDraft();
    schedulePreview();
  }

  function markSaved() {
    els.saveStatusDot.classList.remove('dirty');
    els.saveStatusText.textContent = 'Salvat';
  }

  // ====== CONSTRUCTOR UI ======
  function renderIndustryPresets() {
    els.industryPresets.innerHTML = window.ATELIER_PRESETS.map(p => `
      <button type="button" class="preset-chip ${state.presetId === p.id ? 'active' : ''}" data-preset="${p.id}">
        <span class="preset-icon">${p.icon}</span>
        <span>${p.label}</span>
      </button>
    `).join('');

    els.industryPresets.querySelectorAll('.preset-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const presetObj = window.ATELIER_PRESETS.find(p => p.id === btn.dataset.preset);
        const fresh = createDefaultConfig(btn.dataset.preset);
        fresh.employeeName = state.employeeName;
        state = fresh;
        currentProjectId = null;
        currentPublishedUrl = null;
        syncFormFromState();
        markDirty();
        showToast(`Șablon „${presetObj ? presetObj.label : btn.dataset.preset}” aplicat!`);
      });
    });
  }

  function renderThemesGrid() {
    els.themesGrid.innerHTML = window.ATELIER_THEMES.map(t => `
      <button type="button" class="theme-card ${state.themeId === t.id ? 'active' : ''}" data-theme="${t.id}">
        <div class="theme-swatch-bar">
          <span style="background:${t.colors.bg}"></span>
          <span style="background:${t.colors.surfaceAlt}"></span>
          <span style="background:${t.colors.accent}"></span>
          <span style="background:${t.colors.text}"></span>
        </div>
        <div class="theme-name">${t.name}</div>
        <div class="theme-desc">${t.description}</div>
      </button>
    `).join('');

    els.themesGrid.querySelectorAll('.theme-card').forEach(card => {
      card.addEventListener('click', () => {
        const theme = window.ATELIER_THEMES.find(t => t.id === card.dataset.theme);
        if (!theme) return;
        state.themeId = theme.id;
        state.accentColor = theme.colors.accent;
        state.fontStyle = theme.defaultFont || 'modern';
        syncStyleControls();
        renderThemesGrid();
        markDirty();
        showToast(`Tema „${theme.name}” activată`);
      });
    });
  }

  function renderAppsList() {
    els.appsList.innerHTML = window.ATELIER_BASIC_APPS.map(app => {
      const checked = Boolean(state.apps[app.id]);
      return `
        <label class="app-toggle-item ${checked ? 'enabled' : ''}">
          <div class="app-info">
            <span class="app-emoji">${app.emoji}</span>
            <div>
              <div class="app-title">${app.title}</div>
              <div class="app-desc">${app.description}</div>
            </div>
          </div>
          <span class="switch">
            <input type="checkbox" data-app-id="${app.id}" ${checked ? 'checked' : ''} />
            <span class="switch-slider"></span>
          </span>
        </label>
      `;
    }).join('');

    els.appsList.querySelectorAll('input[data-app-id]').forEach(input => {
      input.addEventListener('change', () => {
        state.apps[input.dataset.appId] = input.checked;
        input.closest('.app-toggle-item').classList.toggle('enabled', input.checked);
        markDirty();
      });
    });
  }

  function renderServicesEditor() {
    if (!state.services.length) {
      els.servicesEditor.innerHTML = '<p class="small-note">Nu ai adăugat încă niciun serviciu. Apasă „+ Adaugă”.</p>';
      return;
    }
    els.servicesEditor.innerHTML = state.services.map((svc, idx) => `
      <div class="service-item-box" data-svc-idx="${idx}">
        <div class="service-item-head">
          <span>SERVICIU #${idx + 1}</span>
          <button type="button" class="btn-remove-svc" data-remove-svc="${idx}">Șterge</button>
        </div>
        <div class="field-row">
          <div class="field"><input type="text" data-svc-field="title" value="${escapeAttr(svc.title)}" placeholder="Denumire serviciu" /></div>
          <div class="field"><input type="text" data-svc-field="price" value="${escapeAttr(svc.price)}" placeholder="Ex: 250 LEI" /></div>
        </div>
        <div class="field"><input type="text" data-svc-field="desc" value="${escapeAttr(svc.desc)}" placeholder="Scurtă descriere..." /></div>
      </div>
    `).join('');

    els.servicesEditor.querySelectorAll('.service-item-box').forEach(box => {
      const idx = Number(box.dataset.svcIdx);
      box.querySelectorAll('input[data-svc-field]').forEach(inp => {
        inp.addEventListener('input', () => {
          state.services[idx][inp.dataset.svcField] = inp.value;
          markDirty();
        });
      });
    });
    els.servicesEditor.querySelectorAll('[data-remove-svc]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.services.splice(Number(btn.dataset.removeSvc), 1);
        renderServicesEditor();
        markDirty();
      });
    });
  }

  function renderReviewsEditor() {
    const reviews = state.reviews || [];
    if (!reviews.length) {
      els.reviewsEditor.innerHTML = '<p class="small-note">Nicio recenzie. Apasă „+ Adaugă”.</p>';
      return;
    }
    els.reviewsEditor.innerHTML = reviews.map((r, idx) => `
      <div class="service-item-box" data-rev-idx="${idx}">
        <div class="service-item-head">
          <span>RECENZIE #${idx + 1}</span>
          <button type="button" class="btn-remove-svc" data-remove-rev="${idx}">Șterge</button>
        </div>
        <div class="field-row">
          <div class="field"><input type="text" data-rev-field="author" value="${escapeAttr(r.author)}" placeholder="Nume client" /></div>
          <div class="field"><input type="text" data-rev-field="role" value="${escapeAttr(r.role)}" placeholder="Ex: Client fidel" /></div>
        </div>
        <div class="field"><input type="text" data-rev-field="text" value="${escapeAttr(r.text)}" placeholder="Text recenzie..." /></div>
      </div>
    `).join('');

    els.reviewsEditor.querySelectorAll('.service-item-box').forEach(box => {
      const idx = Number(box.dataset.revIdx);
      box.querySelectorAll('input[data-rev-field]').forEach(inp => {
        inp.addEventListener('input', () => {
          state.reviews[idx][inp.dataset.revField] = inp.value;
          markDirty();
        });
      });
    });
    els.reviewsEditor.querySelectorAll('[data-remove-rev]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.reviews.splice(Number(btn.dataset.removeRev), 1);
        renderReviewsEditor();
        markDirty();
      });
    });
  }

  function renderFaqsEditor() {
    const faqs = state.faqs || [];
    if (!faqs.length) {
      els.faqsEditor.innerHTML = '<p class="small-note">Nicio întrebare frecventă. Apasă „+ Adaugă”.</p>';
      return;
    }
    els.faqsEditor.innerHTML = faqs.map((f, idx) => `
      <div class="service-item-box" data-faq-idx="${idx}">
        <div class="service-item-head">
          <span>ÎNTREBARE #${idx + 1}</span>
          <button type="button" class="btn-remove-svc" data-remove-faq="${idx}">Șterge</button>
        </div>
        <div class="field"><input type="text" data-faq-field="q" value="${escapeAttr(f.q)}" placeholder="Întrebare..." /></div>
        <div class="field"><input type="text" data-faq-field="a" value="${escapeAttr(f.a)}" placeholder="Răspuns..." /></div>
      </div>
    `).join('');

    els.faqsEditor.querySelectorAll('.service-item-box').forEach(box => {
      const idx = Number(box.dataset.faqIdx);
      box.querySelectorAll('input[data-faq-field]').forEach(inp => {
        inp.addEventListener('input', () => {
          state.faqs[idx][inp.dataset.faqField] = inp.value;
          markDirty();
        });
      });
    });
    els.faqsEditor.querySelectorAll('[data-remove-faq]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.faqs.splice(Number(btn.dataset.removeFaq), 1);
        renderFaqsEditor();
        markDirty();
      });
    });
  }

  function renderGalleryThumbs() {
    if (!state.gallery.length) {
      els.galleryThumbs.innerHTML = '';
      return;
    }
    els.galleryThumbs.innerHTML = state.gallery.map((src, idx) => `
      <div class="gallery-thumb">
        <img src="${src}" alt="Imagine ${idx + 1}" />
        <button type="button" data-remove-img="${idx}" title="Șterge imaginea">&times;</button>
      </div>
    `).join('');

    els.galleryThumbs.querySelectorAll('[data-remove-img]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.gallery.splice(Number(btn.dataset.removeImg), 1);
        renderGalleryThumbs();
        markDirty();
      });
    });
  }

  function updateLogoPreview() {
    if (state.logoDataUrl) {
      els.logoPreview.innerHTML = `<img src="${state.logoDataUrl}" alt="Logo" />`;
    } else {
      const words = String(state.businessName || 'AW').trim().split(/\s+/).filter(Boolean);
      const init = words.length > 1 ? (words[0][0] + words[1][0]) : (words[0] || 'AW').slice(0, 2);
      els.logoPreview.textContent = init.toUpperCase();
    }
  }

  function syncStyleControls() {
    document.getElementById('accentColor').value = state.accentColor || '#2563eb';
    document.getElementById('accentColorHex').value = state.accentColor || '#2563eb';
    syncSegmented('fontStyleGroup', state.fontStyle);
    syncSegmented('radiusStyleGroup', state.radiusStyle);
    syncSegmented('heroLayoutGroup', state.heroLayout);
  }

  function syncSegmented(groupId, activeVal) {
    document.querySelectorAll(`#${groupId} .seg-btn`).forEach(btn => {
      btn.classList.toggle('active', btn.dataset.value === activeVal);
    });
  }

  function syncFormFromState() {
    textFields.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = state[id] || '';
    });
    for (let i = 0; i < 3; i++) {
      const st = (state.stats && state.stats[i]) || { val: '', label: '' };
      document.getElementById(`stat${i + 1}Val`).value = st.val || '';
      document.getElementById(`stat${i + 1}Label`).value = st.label || '';
    }
    updateLogoPreview();
    renderIndustryPresets();
    renderThemesGrid();
    syncStyleControls();
    renderAppsList();
    renderServicesEditor();
    renderReviewsEditor();
    renderFaqsEditor();
    renderGalleryThumbs();
    updatePreview();
  }

  function updateChecklist() {
    const checks = [
      { label: 'Nume & CUI firmă', ok: Boolean(state.businessName && state.businessName.trim().length > 2 && (state.companyCui || state.legalName)) },
      { label: 'Telefon contact', ok: Boolean(state.phone && state.phone.trim().length >= 6) },
      { label: 'Email & adresă', ok: Boolean(state.email && state.address) },
      { label: 'Minim 2 servicii', ok: (state.services || []).filter(s => s.title && s.title.trim()).length >= 2 },
      { label: 'Titlu / Domeniu', ok: Boolean(state.tagline && state.domainName) },
      { label: 'GDPR & ANPC activ', ok: Boolean(state.apps && state.apps.gdprCookie) }
    ];
    const passed = checks.filter(c => c.ok).length;
    const pct = Math.round((passed / checks.length) * 100);
    els.checklistScore.textContent = `${pct}%`;
    els.checklistBar.style.width = `${pct}%`;
    els.checklistItems.innerHTML = checks.map(c => `
      <li class="${c.ok ? 'ok' : ''}">
        <span class="chk-mark">${c.ok ? '✓' : '·'}</span>
        <span>${c.label}</span>
      </li>
    `).join('');
  }

  function schedulePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(updatePreview, 120);
  }

  function updatePreview() {
    lastGeneratedHtml = window.generateSiteHtml(state, { xrayMode });
    els.previewFrame.srcdoc = lastGeneratedHtml;

    const theme = window.ATELIER_THEMES.find(t => t.id === state.themeId) || window.ATELIER_THEMES[0];
    const activeApps = Object.values(state.apps || {}).filter(Boolean).length;
    const kb = (new Blob([lastGeneratedHtml]).size / 1024).toFixed(1);

    els.topbarProjectName.textContent = state.businessName || 'Site nou';
    const domainClean = (state.domainName || 'www.afacereamea.ro').replace(/^https?:\/\//, '');
    els.previewUrlText.textContent = `https://${domainClean}`;
    els.statusThemeName.textContent = theme.name;
    els.statusAppsCount.textContent = String(activeApps);
    els.statusHtmlSize.textContent = `${kb} KB`;
    updateLogoPreview();
    updateChecklist();
  }

  // ====== PROIECTE & SERVER ======
  async function loadServerStatusAndProjects() {
    try {
      const [prjRes, ghRes] = await Promise.all([
        fetch('/api/projects'),
        fetch('/api/github/status').catch(() => null)
      ]);
      if (!prjRes.ok) throw new Error('HTTP error');
      const data = await prjRes.json();
      serverAvailable = true;
      savedProjects = data.projects || [];
      els.serverDot.classList.remove('offline');
      els.serverModeLabel.textContent = 'Server activ';

      if (ghRes && ghRes.ok) {
        const gh = await ghRes.json();
        els.githubStatusLabel.textContent = gh.isConfigured
          ? `GitHub: ${gh.owner}/${gh.repo} (${gh.lastSyncStatus})`
          : 'GitHub: local (setează GITHUB_TOKEN pe Render)';
      }
    } catch {
      serverAvailable = false;
      els.serverDot.classList.add('offline');
      els.serverModeLabel.textContent = 'Mod local (browser)';
      els.githubStatusLabel.textContent = 'GitHub: offline';
      try {
        savedProjects = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      } catch {
        savedProjects = [];
      }
    }
    els.projectsCount.textContent = String(savedProjects.length);
  }

  async function saveCurrentProject() {
    if (!state.businessName || !state.businessName.trim()) {
      showToast('Completează numele afacerii înainte să salvezi.');
      return;
    }
    updatePreview();
    const cleanPublishHtml = window.generateSiteHtml(state, { xrayMode: false });

    if (serverAvailable) {
      try {
        const res = await fetch('/api/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: currentProjectId, config: state, html: cleanPublishHtml })
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error || 'Eroare la salvare');
        currentProjectId = data.project.id;
        currentPublishedUrl = data.project.publishedUrl;
        await loadServerStatusAndProjects();
        markSaved();
        saveDraft();
        showToast(`Proiectul „${state.businessName}” a fost salvat și publicat local!`, 'success');
        return;
      } catch (err) {
        showToast('Eroare server: ' + err.message);
      }
    }

    const id = currentProjectId || 'local_' + Date.now();
    const entry = {
      id,
      slug: slugify(state.businessName),
      name: state.businessName,
      themeId: state.themeId,
      employeeName: state.employeeName || '',
      updatedAt: new Date().toISOString(),
      config: JSON.parse(JSON.stringify(state))
    };
    const idx = savedProjects.findIndex(p => p.id === id);
    if (idx >= 0) savedProjects[idx] = entry;
    else savedProjects.unshift(entry);
    currentProjectId = id;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedProjects));
    els.projectsCount.textContent = String(savedProjects.length);
    markSaved();
    saveDraft();
    showToast(`Proiect salvat local: „${state.businessName}”`, 'success');
  }

  async function deleteProject(id) {
    if (serverAvailable) {
      await fetch(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
      await loadServerStatusAndProjects();
    } else {
      savedProjects = savedProjects.filter(p => p.id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedProjects));
      els.projectsCount.textContent = String(savedProjects.length);
    }
    if (currentProjectId === id) {
      currentProjectId = null;
      currentPublishedUrl = null;
    }
    renderProjectsModal();
    showToast('Proiect șters.');
  }

  function renderProjectsModal() {
    if (!savedProjects.length) {
      els.projectsModalList.innerHTML = `<div class="empty-state"><p>Nu există încă proiecte salvate.</p></div>`;
      return;
    }
    els.projectsModalList.innerHTML = `<div class="project-list">
      ${savedProjects.map(p => {
        const theme = window.ATELIER_THEMES.find(t => t.id === p.themeId);
        const dt = p.updatedAt ? new Date(p.updatedAt).toLocaleString('ro-RO') : '';
        return `
          <div class="project-row">
            <div class="project-row-info">
              <h4>${escapeAttr(p.name)}</h4>
              <div class="project-row-meta">
                Temă: ${theme ? theme.name : p.themeId}
                ${p.employeeName ? ` • Angajat: ${escapeAttr(p.employeeName)}` : ''}
                ${dt ? ` • ${dt}` : ''}
              </div>
            </div>
            <div class="project-row-actions">
              <button type="button" class="btn btn-primary btn-sm" data-open-prj="${p.id}">Editează</button>
              ${p.publishedUrl ? `<a class="btn btn-secondary btn-sm" href="${p.publishedUrl}" target="_blank" rel="noopener">Vezi live</a>` : ''}
              <button type="button" class="btn btn-danger btn-sm" data-del-prj="${p.id}">Șterge</button>
            </div>
          </div>`;
      }).join('')}
    </div>`;

    els.projectsModalList.querySelectorAll('[data-open-prj]').forEach(btn => {
      btn.addEventListener('click', () => {
        const prj = savedProjects.find(p => p.id === btn.dataset.openPrj);
        if (!prj || !prj.config) return;
        currentProjectId = prj.id;
        currentPublishedUrl = prj.publishedUrl || null;
        state = { ...createDefaultConfig('clinica'), ...JSON.parse(JSON.stringify(prj.config)) };
        syncFormFromState();
        markSaved();
        els.projectsModal.classList.add('hidden');
        switchModule('builder');
        showToast(`Proiectul „${prj.name}” a fost încărcat.`);
      });
    });

    els.projectsModalList.querySelectorAll('[data-del-prj]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (confirm('Sigur dorești să ștergi acest proiect?')) deleteProject(btn.dataset.delPrj);
      });
    });
  }

  // ====== MODUL 2: VERIFICARE CONFORMITATE ======
  function renderImmChecklist() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(IMM_CHECKS_KEY) || '{}'); } catch {}

    els.immChecksList.innerHTML = IMM_COMPLIANCE_ITEMS.map(item => `
      <label class="imm-check-item">
        <input type="checkbox" data-imm-id="${item.id}" ${saved[item.id] ? 'checked' : ''} />
        <span>${item.text}</span>
      </label>
    `).join('');

    const updateImmScore = () => {
      const inputs = Array.from(els.immChecksList.querySelectorAll('input[data-imm-id]'));
      const checkedCount = inputs.filter(i => i.checked).length;
      const pct = Math.round((checkedCount / inputs.length) * 100);
      els.immScoreLabel.textContent = `${pct}%`;
      els.immScoreBar.style.width = `${pct}%`;
    };

    els.immChecksList.querySelectorAll('input[data-imm-id]').forEach(inp => {
      inp.addEventListener('change', () => {
        saved[inp.dataset.immId] = inp.checked;
        try { localStorage.setItem(IMM_CHECKS_KEY, JSON.stringify(saved)); } catch {}
        updateImmScore();
      });
    });
    updateImmScore();
  }

  async function loadRecentAudits() {
    if (!serverAvailable) {
      els.recentAuditsList.innerHTML = '<p class="small-note">Pornește serverul local pentru istoric audituri.</p>';
      return;
    }
    try {
      const res = await fetch('/api/audits');
      const data = await res.json();
      const audits = (data.audits || []).slice(0, 8);
      if (!audits.length) {
        els.recentAuditsList.innerHTML = '<p class="small-note">Niciun audit rulat încă.</p>';
        return;
      }
      els.recentAuditsList.innerHTML = audits.map(a => {
        const cls = a.score >= 85 ? 'pass' : (a.score >= 60 ? 'warn' : 'fail');
        return `
          <div class="recent-audit-row">
            <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:210px" title="${escapeAttr(a.target)}">
              <strong>${escapeAttr(a.target)}</strong>
            </div>
            <span class="audit-badge ${cls}">${a.score}%</span>
          </div>`;
      }).join('');
    } catch {}
  }

  function renderAuditReport(report) {
    lastAuditReport = report;
    els.btnPrintAuditReport.classList.remove('hidden');
    const scoreCls = report.score >= 85 ? '' : (report.score >= 60 ? 'warn' : 'fail');

    els.auditResultArea.innerHTML = `
      <div class="audit-score-banner">
        <div style="display:flex;align-items:center;gap:14px">
          <div class="audit-score-circle ${scoreCls}">${report.score}%</div>
          <div>
            <h4 style="font-size:15px;margin-bottom:3px">${escapeAttr(report.verdictLabel)}</h4>
            <div class="modal-sub">Țintă: <strong>${escapeAttr(report.target)}</strong></div>
            <div class="modal-sub">
              ✅ ${report.summary.pass} ok • ⚠️ ${report.summary.warn} atenționări • ❌ ${report.summary.fail} neconformități
              ${report.summary.responseMs ? ` • ${report.summary.responseMs} ms` : ''}
            </div>
          </div>
        </div>
      </div>
      <div class="audit-checks-list">
        ${report.checks.map(c => `
          <div class="audit-check-row ${c.status}">
            <div class="audit-check-top">
              <span class="audit-check-title">[${escapeAttr(c.category)}] ${escapeAttr(c.title)}</span>
              <span class="audit-badge ${c.status}">${c.status === 'pass' ? 'OK' : (c.status === 'warn' ? 'Atenție' : 'Lipsă')}</span>
            </div>
            <div class="audit-check-detail">${escapeAttr(c.detail)}</div>
            ${c.status !== 'pass' ? `<div class="audit-check-fix">💡 Recomandare: ${escapeAttr(c.fix)}</div>` : ''}
          </div>
        `).join('')}
      </div>
    `;
  }

  async function runSiteAudit(payload) {
    if (!serverAvailable) {
      showToast('Auditul automat necesită pornirea serverului Atelierul Web (node server.js).');
      return;
    }
    els.auditResultArea.innerHTML = '<div class="empty-state"><p>Se scanează și se verifică criteriile de conformitate...</p></div>';
    try {
      const res = await fetch('/api/audit-site', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Eroare la audit');
      renderAuditReport(data.report);
      loadRecentAudits();
      showToast(`Audit finalizat: scor ${data.report.score}%`, data.report.score >= 85 ? 'success' : 'info');
    } catch (err) {
      els.auditResultArea.innerHTML = `<div class="empty-state"><p style="color:#fca5a5">${escapeAttr(err.message)}</p></div>`;
      showToast(err.message);
    }
  }

  function openPrintableAuditReport() {
    if (!lastAuditReport) return;
    const r = lastAuditReport;
    const html = `<!DOCTYPE html><html lang="ro"><head><meta charset="UTF-8"><title>Raport Conformitate - ${escapeAttr(r.target)}</title>
    <style>body{font-family:Segoe UI,Arial,sans-serif;max-width:820px;margin:32px auto;color:#0f172a;padding:0 20px}
    h1{font-size:22px;margin-bottom:4px}.meta{color:#475569;font-size:13px;margin-bottom:20px}
    .score{padding:16px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;margin-bottom:20px}
    .row{border:1px solid #e2e8f0;border-left:4px solid #16a34a;border-radius:8px;padding:12px;margin-bottom:10px}
    .row.warn{border-left-color:#d97706}.row.fail{border-left-color:#dc2626}
    .fix{font-size:12.5px;color:#0369a1;margin-top:4px}@media print{.noprint{display:none}}</style></head><body>
    <button class="noprint" onclick="window.print()" style="float:right;padding:8px 14px;cursor:pointer">🖨️ Printează / Salvează PDF</button>
    <h1>Raport Audit Conformitate Site Web</h1>
    <div class="meta">Generat cu Atelierul Web • Data: ${new Date(r.auditedAt).toLocaleString('ro-RO')} • Țintă: ${escapeAttr(r.target)}</div>
    <div class="score"><strong>Scor conformitate: ${r.score}% — ${escapeAttr(r.verdictLabel)}</strong><br/>
    OK: ${r.summary.pass} | Atenționări: ${r.summary.warn} | Neconformități: ${r.summary.fail}</div>
    ${r.checks.map(c => `<div class="row ${c.status}"><strong>[${escapeAttr(c.category)}] ${escapeAttr(c.title)} — ${c.status.toUpperCase()}</strong>
      <div>${escapeAttr(c.detail)}</div>${c.status !== 'pass' ? `<div class="fix">Recomandare: ${escapeAttr(c.fix)}</div>` : ''}</div>`).join('')}
    </body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  // ====== MODUL 3: LEAD-URI FIRME ======
  function detectPresetForLead(domeniu = '') {
    const d = domeniu.toLowerCase();
    if (d.includes('stomatolog') || d.includes('cabinet') || d.includes('clinic')) return 'clinica';
    if (d.includes('salon') || d.includes('coafor') || d.includes('estet') || d.includes('frumuse')) return 'salon';
    if (d.includes('restaurant') || d.includes('bistro') || d.includes('cafe') || d.includes('pizza')) return 'restaurant';
    if (d.includes('service') || d.includes('auto') || d.includes('itp') || d.includes('construct')) return 'constructii';
    return 'magazin';
  }

  function findThemeIdByName(name = '') {
    const found = (window.ATELIER_THEMES || []).find(t => t.name.toLowerCase() === String(name).toLowerCase());
    return found ? found.id : null;
  }

  async function loadLeads() {
    if (!serverAvailable) return;
    try {
      const res = await fetch('/api/leads');
      if (!res.ok) return;
      const data = await res.json();
      leadsList = data.leads || [];
      els.leadsNavCount.textContent = String(leadsList.length);
      renderLeadsTable();
    } catch {}
  }

  function renderLeadsTable() {
    const q = (els.leadSearchInput.value || '').trim().toLowerCase();
    const county = els.leadCountyFilter.value;
    const status = els.leadStatusFilter.value;

    const filtered = leadsList.filter(l => {
      if (county && l.judet !== county) return false;
      if (status && l.statusLead !== status) return false;
      if (q) {
        const hay = `${l.numeFirma} ${l.domeniu} ${l.telefon} ${l.adresa} ${l.localitate} ${l.judet}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    els.leadsSummaryStats.textContent = `${filtered.length} din ${leadsList.length} firme`;

    if (!filtered.length) {
      els.leadsTableBody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:28px;color:#94a3b8">Nicio firmă găsită pentru filtrele alese.</td></tr>';
      return;
    }

    const statuses = ['De sunat', 'Contactat', 'Site Trimis', 'Interesat', 'Client', 'Refuzat'];
    els.leadsTableBody.innerHTML = filtered.map(l => {
      const digits = String(l.telefon || '').replace(/[^\d]/g, '');
      const waNum = digits.startsWith('0') ? '4' + digits : digits;
      const waMsg = encodeURIComponent(`Bună ziua! Sunt de la Atelierul Web. Am observat că ${l.numeFirma} nu are încă un site web propriu și v-am pregătit o propunere simplă de prezentare + programări/WhatsApp. Vi-o pot trimite să aruncați o privire?`);
      return `
        <tr>
          <td>
            <div class="lead-firm-name">${escapeAttr(l.numeFirma)}</div>
            <div class="lead-firm-addr">${escapeAttr(l.adresa)} • ${escapeAttr(l.statusSite)}</div>
          </td>
          <td><strong>${escapeAttr(l.judet)}</strong><div class="lead-firm-addr">${escapeAttr(l.localitate)}</div></td>
          <td>${escapeAttr(l.domeniu)}</td>
          <td><a href="tel:${escapeAttr(digits)}" style="color:#38bdf8;font-family:var(--font-mono)">${escapeAttr(l.telefon)}</a></td>
          <td>
            <select class="lead-status-select" data-lead-status="${l.id}">
              ${statuses.map(s => `<option value="${s}" ${l.statusLead === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </td>
          <td>
            <div class="lead-row-actions">
              <button type="button" class="btn btn-primary btn-sm" data-build-lead="${l.id}">🏗️ Site Demo</button>
              ${waNum.length >= 10 ? `<a class="btn btn-secondary btn-sm" href="https://wa.me/${waNum}?text=${waMsg}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ''}
            </div>
          </td>
        </tr>`;
    }).join('');

    els.leadsTableBody.querySelectorAll('[data-lead-status]').forEach(sel => {
      sel.addEventListener('change', async () => {
        const id = sel.dataset.leadStatus;
        const newStatus = sel.value;
        const target = leadsList.find(x => x.id === id);
        if (target) target.statusLead = newStatus;
        if (serverAvailable) {
          await fetch(`/api/leads/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ statusLead: newStatus })
          });
        }
        showToast(`Status actualizat: ${newStatus}`, 'success');
      });
    });

    els.leadsTableBody.querySelectorAll('[data-build-lead]').forEach(btn => {
      btn.addEventListener('click', () => {
        const lead = leadsList.find(x => x.id === btn.dataset.buildLead);
        if (!lead) return;
        const presetId = detectPresetForLead(lead.domeniu);
        const fresh = createDefaultConfig(presetId);
        const recTheme = findThemeIdByName(lead.temaRecomandata);
        if (recTheme) {
          const tObj = window.ATELIER_THEMES.find(t => t.id === recTheme);
          fresh.themeId = recTheme;
          if (tObj) fresh.accentColor = tObj.colors.accent;
        }
        const digits = String(lead.telefon || '').replace(/[^\d]/g, '');
        const cleanSlug = slugify(lead.numeFirma);
        fresh.businessName = lead.numeFirma;
        fresh.legalName = lead.numeFirma.toLowerCase().includes('srl') ? lead.numeFirma : `${lead.numeFirma} SRL`;
        fresh.phone = lead.telefon || fresh.phone;
        fresh.whatsapp = digits.startsWith('0') ? '4' + digits : digits;
        fresh.address = lead.adresa || `${lead.localitate}, ${lead.judet}`;
        fresh.domainName = `www.${cleanSlug}.ro`;
        fresh.email = `contact@${cleanSlug}.ro`;
        fresh.employeeName = state.employeeName;

        state = fresh;
        currentProjectId = null;
        currentPublishedUrl = null;
        syncFormFromState();
        markDirty();
        switchModule('builder');
        showToast(`Site demo pregătit pentru „${lead.numeFirma}”! Apasă „Salvează” sau „Descarcă site”.`, 'success');
      });
    });
  }

  function exportLeadsCsv() {
    if (!leadsList.length) return;
    const header = ['Judet', 'Localitate', 'Nume Firma', 'Domeniu', 'Telefon', 'Adresa', 'Status Site', 'Status Lead'];
    const escCsv = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const rows = [header.join(','), ...leadsList.map(l =>
      [l.judet, l.localitate, l.numeFirma, l.domeniu, l.telefon, l.adresa, l.statusSite, l.statusLead].map(escCsv).join(',')
    )];
    const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'atelierul_web_leaduri.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 15000);
  }

  // ====== EVENIMENTE UI ======
  els.moduleBtns.forEach(btn => btn.addEventListener('click', () => switchModule(btn.dataset.module)));

  els.stepTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      els.stepTabs.forEach(t => {
        const active = t.dataset.tab === target;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      els.tabPanels.forEach(panel => panel.classList.toggle('active', panel.id === `tab-${target}`));
    });
  });

  textFields.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', () => {
      state[id] = el.value;
      markDirty();
    });
  });

  for (let i = 0; i < 3; i++) {
    const valEl = document.getElementById(`stat${i + 1}Val`);
    const lblEl = document.getElementById(`stat${i + 1}Label`);
    valEl.addEventListener('input', () => {
      state.stats[i] = state.stats[i] || { val: '', label: '' };
      state.stats[i].val = valEl.value;
      markDirty();
    });
    lblEl.addEventListener('input', () => {
      state.stats[i] = state.stats[i] || { val: '', label: '' };
      state.stats[i].label = lblEl.value;
      markDirty();
    });
  }

  const accentColorEl = document.getElementById('accentColor');
  const accentHexEl = document.getElementById('accentColorHex');
  accentColorEl.addEventListener('input', () => {
    state.accentColor = accentColorEl.value;
    accentHexEl.value = accentColorEl.value;
    markDirty();
  });
  accentHexEl.addEventListener('input', () => {
    if (/^#[0-9a-fA-F]{6}$/.test(accentHexEl.value)) {
      state.accentColor = accentHexEl.value;
      accentColorEl.value = accentHexEl.value;
      markDirty();
    }
  });
  document.getElementById('btnResetAccent').addEventListener('click', () => {
    const theme = window.ATELIER_THEMES.find(t => t.id === state.themeId) || window.ATELIER_THEMES[0];
    state.accentColor = theme.colors.accent;
    syncStyleControls();
    markDirty();
  });

  function bindSegmented(groupId, prop) {
    document.querySelectorAll(`#${groupId} .seg-btn`).forEach(btn => {
      btn.addEventListener('click', () => {
        state[prop] = btn.dataset.value;
        syncSegmented(groupId, state[prop]);
        markDirty();
      });
    });
  }
  bindSegmented('fontStyleGroup', 'fontStyle');
  bindSegmented('radiusStyleGroup', 'radiusStyle');
  bindSegmented('heroLayoutGroup', 'heroLayout');

  document.getElementById('btnAddService').addEventListener('click', () => {
    state.services.push({ title: 'Serviciu nou', price: '200 LEI', desc: 'Descriere scurtă a serviciului oferit.' });
    renderServicesEditor();
    markDirty();
  });

  document.getElementById('btnAddReview').addEventListener('click', () => {
    state.reviews = state.reviews || [];
    state.reviews.push({ author: 'Client mulțumit', role: 'Client verificat', text: 'Servicii excelente, recomand cu încredere!' });
    renderReviewsEditor();
    markDirty();
  });

  document.getElementById('btnAddFaq').addEventListener('click', () => {
    state.faqs = state.faqs || [];
    state.faqs.push({ q: 'Întrebare frecventă nouă?', a: 'Răspuns clar și concis pentru clienți.' });
    renderFaqsEditor();
    markDirty();
  });

  document.getElementById('logoUpload').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      state.logoDataUrl = await compressImageFile(file, 320, 0.88);
      updateLogoPreview();
      markDirty();
      showToast('Logo optimizat și încărcat!', 'success');
    } catch {
      showToast('Nu s-a putut încărca imaginea.');
    }
    e.target.value = '';
  });
  document.getElementById('btnClearLogo').addEventListener('click', () => {
    state.logoDataUrl = '';
    updateLogoPreview();
    markDirty();
  });

  document.getElementById('galleryUpload').addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 8);
    if (!files.length) return;
    for (const file of files) {
      try {
        const compressed = await compressImageFile(file, 1100, 0.82);
        state.gallery.push(compressed);
      } catch {}
    }
    state.apps.galerie = true;
    renderGalleryThumbs();
    renderAppsList();
    markDirty();
    showToast(`${files.length} imagine(i) optimizate și adăugate în galerie.`, 'success');
    e.target.value = '';
  });

  document.querySelectorAll('.device-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.device-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      els.previewFrameShell.className = `preview-frame-shell device-${btn.dataset.device}`;
    });
  });

  // Topbar actions
  document.getElementById('btnNewProject').addEventListener('click', () => {
    if (confirm('Începi un site nou? Modificările nesalvate se vor pierde.')) {
      currentProjectId = null;
      currentPublishedUrl = null;
      state = createDefaultConfig('clinica');
      syncFormFromState();
      markDirty();
      switchModule('builder');
      showToast('Site nou inițializat.');
    }
  });

  document.getElementById('btnSaveProject').addEventListener('click', saveCurrentProject);
  document.getElementById('btnProjects').addEventListener('click', async () => {
    await loadServerStatusAndProjects();
    renderProjectsModal();
    els.projectsModal.classList.remove('hidden');
  });

  document.getElementById('btnOpenSite').addEventListener('click', async () => {
    updatePreview();
    if (serverAvailable && currentPublishedUrl && !els.saveStatusDot.classList.contains('dirty')) {
      window.open(currentPublishedUrl, '_blank', 'noopener');
      return;
    }
    const fontCss = await ensureInlineFontCss();
    const standaloneHtml = window.generateSiteHtml(state, { inlineFontCss: fontCss });
    const blob = new Blob([standaloneHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  });

  document.getElementById('btnExportHtml').addEventListener('click', async () => {
    updatePreview();
    const fontCss = await ensureInlineFontCss();
    const standaloneHtml = window.generateSiteHtml(state, { inlineFontCss: fontCss });
    const fileName = `${slugify(state.businessName)}-sans-ai.html`;
    const blob = new Blob([standaloneHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
    showToast(`Site autonom Sans AI descărcat: ${fileName}`, 'success');
  });

  // Mod X-Ray: arată instant ce vede un scraper AI (caractere PUA ilizibile) vs un om
  const xrayBtn = document.getElementById('btnToggleXray');
  if (xrayBtn) {
    xrayBtn.addEventListener('click', () => {
      xrayMode = !xrayMode;
      document.body.classList.toggle('sans-ai-xray', xrayMode);
      xrayBtn.textContent = xrayMode ? '👤 Vezi ca om' : '👁️ Ce vede AI-ul';
      updatePreview();
      showToast(xrayMode ? 'Mod AI Scraper activ: vezi caracterele PUA pe care le citesc boții!' : 'Mod normal activ: text lizibil prin fontul Sans AI.');
    });
  }

  // Compliance actions (folosim mereu HTML curat, fără xrayMode)
  document.getElementById('btnAuditCurrentSite').addEventListener('click', () => {
    updatePreview();
    const cleanHtml = window.generateSiteHtml(state, { xrayMode: false });
    switchModule('compliance');
    runSiteAudit({ mode: 'html', html: cleanHtml, targetName: `${state.businessName} (Site generat Sans AI)` });
  });
  document.getElementById('btnRunBuilderAudit').addEventListener('click', () => {
    updatePreview();
    const cleanHtml = window.generateSiteHtml(state, { xrayMode: false });
    runSiteAudit({ mode: 'html', html: cleanHtml, targetName: `${state.businessName} (Site generat Sans AI)` });
  });
  document.getElementById('btnRunUrlAudit').addEventListener('click', () => {
    const url = els.auditUrlInput.value.trim();
    if (!url) return showToast('Introdu adresa web a site-ului (ex: exemplu.ro).');
    runSiteAudit({ url });
  });
  els.auditUrlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') document.getElementById('btnRunUrlAudit').click();
  });
  els.btnPrintAuditReport.addEventListener('click', openPrintableAuditReport);

  // Leads actions
  els.leadSearchInput.addEventListener('input', renderLeadsTable);
  els.leadCountyFilter.addEventListener('change', renderLeadsTable);
  els.leadStatusFilter.addEventListener('change', renderLeadsTable);
  document.getElementById('btnExportLeadsCsv').addEventListener('click', exportLeadsCsv);
  document.getElementById('btnOpenAddLead').addEventListener('click', () => {
    els.addLeadModal.classList.remove('hidden');
  });
  document.getElementById('addLeadForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      numeFirma: document.getElementById('newLeadName').value.trim(),
      judet: document.getElementById('newLeadCounty').value,
      localitate: document.getElementById('newLeadCity').value.trim(),
      domeniu: document.getElementById('newLeadDomain').value.trim(),
      telefon: document.getElementById('newLeadPhone').value.trim(),
      adresa: document.getElementById('newLeadAddress').value.trim()
    };
    if (!payload.numeFirma) return;
    if (serverAvailable) {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) await loadLeads();
    } else {
      leadsList.unshift({ id: 'lead_' + Date.now(), statusSite: 'Fără site propriu', statusLead: 'De sunat', ...payload });
      renderLeadsTable();
    }
    e.target.reset();
    els.addLeadModal.classList.add('hidden');
    showToast(`Lead adăugat: ${payload.numeFirma}`, 'success');
  });

  // GitHub Sync manual trigger (/actualizeaza)
  document.getElementById('btnTriggerGithubSync').addEventListener('click', async () => {
    if (!serverAvailable) return showToast('Serverul local nu este pornit.');
    try {
      const res = await fetch('/actualizeaza', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Sincronizare manuală din Atelierul Web' })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast('Backup actualizat pe GitHub cu succes!', 'success');
        loadServerStatusAndProjects();
      } else {
        showToast(data.error || 'Setează GITHUB_TOKEN, GITHUB_OWNER și GITHUB_REPO pe Render.');
      }
    } catch (err) {
      showToast('Eroare sync GitHub: ' + err.message);
    }
  });

  // Cod HTML modal (afișează HTML-ul real protejat Sans AI, fără xrayMode)
  document.getElementById('btnViewCode').addEventListener('click', () => {
    updatePreview();
    els.codeViewer.textContent = window.generateSiteHtml(state, { xrayMode: false });
    els.codeModal.classList.remove('hidden');
  });
  document.getElementById('btnCopyCode').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(window.generateSiteHtml(state, { xrayMode: false }));
      showToast('Codul HTML protejat Sans AI a fost copiat!', 'success');
    } catch {
      showToast('Selectează manual codul și apasă Ctrl+C.');
    }
  });

  // Închidere modale
  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.closeModal).classList.add('hidden');
    });
  });
  [els.projectsModal, els.codeModal, els.addLeadModal].forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
  });

  // ====== MODUL 4: CATALOG AUTOMATIZĂRI (EXEMPLE CONCRETE) ======
  let activeAutoCategory = '';

  function renderAutosCatalog() {
    const grid = document.getElementById('autosCatalogGrid');
    const navCount = document.getElementById('autosNavCount');
    const list = window.ATELIER_AUTOMATIONS || [];
    if (navCount) navCount.textContent = String(list.length);
    if (!grid) return;

    const q = (document.getElementById('autoSearchInput')?.value || '').trim().toLowerCase();
    const filtered = list.filter(ex => {
      if (activeAutoCategory && ex.category !== activeAutoCategory) return false;
      if (!q) return true;
      const hay = `${ex.title} ${ex.categoryLabel} ${ex.before} ${ex.after} ${ex.neverLost} ${ex.idealFor}`.toLowerCase();
      return hay.includes(q);
    });

    if (!filtered.length) {
      grid.innerHTML = '<div class="empty-state"><p>Niciun exemplu de automatizare nu corespunde filtrului.</p></div>';
      return;
    }

    grid.innerHTML = filtered.map(ex => `
      <article class="auto-example-card">
        <div class="catalog-card-top">
          <span class="audit-badge pass">${escapeAttr(ex.categoryLabel)}</span>
          <span class="audit-badge warn">⏱️ ${escapeAttr(ex.timeSaved)}</span>
        </div>
        <h4>${escapeAttr(ex.title)}</h4>
        <div class="auto-compare">
          <div class="auto-before"><strong>Înainte (manual):</strong> ${escapeAttr(ex.before)}</div>
          <div class="auto-after"><strong>După (automat):</strong> ${escapeAttr(ex.after)}</div>
          <div class="auto-safe"><strong>✓ Nu mai pierzi info:</strong> ${escapeAttr(ex.neverLost)}</div>
        </div>
        <div class="auto-meta-line">
          <span><strong>Ideal pt:</strong> ${escapeAttr(ex.idealFor)}</span>
          <span>${escapeAttr(ex.priceHint)}</span>
        </div>
        <div class="auto-card-actions">
          <button type="button" class="btn btn-primary btn-sm" data-add-auto-site="${escapeAttr(ex.id)}">+ Adaugă în Site</button>
          <button type="button" class="btn btn-secondary btn-sm" data-copy-auto-ex="${escapeAttr(ex.id)}">📋 Copiază pt. client</button>
        </div>
      </article>
    `).join('');

    grid.querySelectorAll('[data-add-auto-site]').forEach(btn => {
      btn.addEventListener('click', () => {
        const ex = list.find(x => x.id === btn.dataset.addAutoSite);
        if (!ex) return;
        state.services = state.services || [];
        state.services.push({ title: ex.title, price: ex.priceHint, desc: ex.serviceDesc || ex.after });
        state.apps.servicii = true;
        renderServicesEditor();
        renderAppsList();
        markDirty();
        showToast(`Adăugat în site: „${ex.title.slice(0, 40)}...”`, 'success');
      });
    });

    grid.querySelectorAll('[data-copy-auto-ex]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const ex = list.find(x => x.id === btn.dataset.copyAutoEx);
        if (!ex) return;
        const msg = `⚡ Exemplu automatizare: ${ex.title}\n• Înainte: ${ex.before}\n• După (automat): ${ex.after}\n• Ce nu mai pierzi: ${ex.neverLost}\n• Timp economisit: ${ex.timeSaved} (${ex.priceHint})`;
        try {
          await navigator.clipboard.writeText(msg);
          showToast('Exemplul a fost copiat pentru client (WhatsApp/Email)!', 'success');
        } catch {
          showToast('Nu s-a putut copia automat.');
        }
      });
    });
  }

  document.getElementById('autoSearchInput')?.addEventListener('input', renderAutosCatalog);
  document.getElementById('autoCategoryFilters')?.querySelectorAll('[data-auto-cat]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeAutoCategory = btn.dataset.autoCat || '';
      document.querySelectorAll('#autoCategoryFilters [data-auto-cat]').forEach(b => b.classList.toggle('active', b === btn));
      renderAutosCatalog();
    });
  });
  document.getElementById('btnAddAllAutosToSite')?.addEventListener('click', () => {
    const top3 = (window.ATELIER_AUTOMATIONS || []).slice(0, 3);
    if (!top3.length) return;
    state.services = top3.map(ex => ({ title: ex.title, price: ex.priceHint, desc: ex.serviceDesc || ex.after }));
    state.apps.servicii = true;
    renderServicesEditor();
    renderAppsList();
    markDirty();
    switchModule('builder');
    showToast('Top 3 exemple de automatizări au fost adăugate în site!', 'success');
  });

  // Inițializare completă + protecție Sans AI pe întregul DOM al aplicației
  syncFormFromState();
  renderImmChecklist();
  renderAutosCatalog();
  if (typeof window.SANS_AI_PROTECT_DOM === 'function') {
    window.SANS_AI_PROTECT_DOM(document.body);
    let moTimer = null;
    const observer = new MutationObserver(() => {
      clearTimeout(moTimer);
      moTimer = setTimeout(() => window.SANS_AI_PROTECT_DOM(document.body), 40);
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  loadServerStatusAndProjects().then(() => {
    loadLeads();
    loadRecentAudits();
  });
});
