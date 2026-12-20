// Studio Reclame Video Minimaliste — Zero-Chatbot Employee UI + Live HD Canvas Player & 0€ Video Exporter
document.addEventListener('DOMContentLoaded', () => {
  const state = {
    status: null,
    leads: [],
    clients: [],
    variants: [],
    selectedVariantIdx: 0,
    format: '9:16', // '9:16' | '16:9'
    mood: 'obsidian', // 'obsidian' | 'stone'
    brollResultsByScene: {}, // { [sceneIdx]: items[] }
    mediaCache: new Map(), // url -> { img, video, corsSafe, failed }
    playing: true,
    recording: false,
    playElapsedSec: 0,
    lastFrameTs: 0,
    rafId: null,
    activePollTimer: null,
    jobs: []
  };

  const els = {
    view: document.getElementById('view-video'),
    statusBar: document.getElementById('vidEngineStatusBar'),
    sourcePick: document.getElementById('vidSourcePick'),
    firmName: document.getElementById('vidFirmName'),
    city: document.getElementById('vidCity'),
    niche: document.getElementById('vidNiche'),
    cta: document.getElementById('vidCta'),
    prompt: document.getElementById('vidGeneralPrompt'),
    formatBtns: document.querySelectorAll('[data-vid-format]'),
    moodBtns: document.querySelectorAll('[data-vid-mood]'),
    btnGenerate: document.getElementById('btnVidGenerateVariants'),
    variantsGrid: document.getElementById('vidVariantsGrid'),
    scenesList: document.getElementById('vidScenesList'),
    canvas: document.getElementById('vidPreviewCanvas'),
    stageWrap: document.getElementById('vidStageWrap'),
    btnPlayPause: document.getElementById('btnVidPlayPause'),
    btnRestart: document.getElementById('btnVidRestart'),
    sceneJumpBar: document.getElementById('vidSceneJumpBar'),
    timeLabel: document.getElementById('vidTimeLabel'),
    btnExportBrowser: document.getElementById('btnVidExportBrowser'),
    btnRenderServer: document.getElementById('btnVidRenderServer'),
    exportStatus: document.getElementById('vidExportStatus'),
    jobsList: document.getElementById('vidJobsList'),
    adAuditBadge: document.getElementById('vidAdAuditBadge'),
    adAuditBox: document.getElementById('vidAdAuditBox'),
    btnAutoFixAnpc: document.getElementById('btnVidAutoFixAnpc')
  };

  let adAuditTimer = null;
  let lastAdReport = null;

  if (!els.view || !els.canvas) return;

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

  function currentVariant() {
    return state.variants[state.selectedVariantIdx] || null;
  }

  function totalDurationSec() {
    const v = currentVariant();
    if (!v || !Array.isArray(v.scenes) || !v.scenes.length) return 12;
    return v.scenes.reduce((s, sc) => s + Math.max(1.5, Number(sc.durationSec) || 3), 0);
  }

  function slugify(str) {
    return String(str || 'reclama')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'reclama';
  }

  // =========================================================================
  // 1. STATUS MOTOR & POPULARE LEAD-URI / CLIENȚI
  // =========================================================================
  async function loadStatusAndSources() {
    try {
      const [statusData, leadsData, clientsData] = await Promise.all([
        apiJson('/api/video/status'),
        apiJson('/api/leads').catch(() => ({ leads: [] })),
        apiJson('/api/clients').catch(() => ({ clients: [] }))
      ]);
      state.status = statusData;
      state.jobs = Array.isArray(statusData.jobs) ? statusData.jobs : [];
      state.leads = Array.isArray(leadsData.leads) ? leadsData.leads : [];
      state.clients = Array.isArray(clientsData.clients) ? clientsData.clients : [];

      renderStatusBar();
      populateSourceDropdown();
      renderJobsList();
    } catch (err) {
      if (els.statusBar) {
        els.statusBar.innerHTML = `<span class="vid-pill">Eroare status: ${esc(err.message)}</span>`;
      }
    }
  }

  function renderStatusBar() {
    if (!els.statusBar || !state.status) return;
    const p = state.status.providers || {};
    const llmLabel = p.llm === 'gemini' ? 'AI: Gemini' : (p.llm === 'openai' ? 'AI: OpenAI' : 'AI: Motor Minimalist Integrat');
    const stockProviders = [p.hasPixabay ? 'Pixabay' : '', p.hasCoverr ? 'Coverr' : '', p.hasPexels ? 'Pexels' : ''].filter(Boolean);
    const stockLabel = stockProviders.length
      ? `Stock Video: ${stockProviders.join(' + ')}`
      : 'Stock: Openverse HD (0 chei) + Poze Locație';
    const rendererMap = {
      creatomate: 'Randare: Creatomate Cloud MP4',
      shotstack: 'Randare: Shotstack Cloud MP4',
      ffmpeg: 'Randare: FFmpeg Server MP4',
      browser_canvas: 'Randare: Browser HD (0 €) + gata pt. Cloud API'
    };
    const rLabel = rendererMap[state.status.activeRenderer] || state.status.activeRenderer;
    els.statusBar.innerHTML = `
      <span class="vid-pill ${p.llm !== 'builtin-minimalist' ? 'vid-pill-ok' : ''}">${esc(llmLabel)}</span>
      <span class="vid-pill vid-pill-ok">${esc(stockLabel)}</span>
      <span class="vid-pill vid-pill-ok">${esc(rLabel)}</span>
    `;
  }

  function populateSourceDropdown() {
    if (!els.sourcePick) return;
    const prev = els.sourcePick.value;
    let html = '<option value="">— Completează manual sau preia un Lead / Client —</option>';
    if (state.clients.length) {
      html += '<optgroup label="Clienți Activi (Gestionare)">';
      state.clients.slice(0, 60).forEach(c => {
        html += `<option value="client:${esc(c.id)}">${esc(c.numeFirma)} · ${esc(c.localitate || c.judet || '')}</option>`;
      });
      html += '</optgroup>';
    }
    if (state.leads.length) {
      html += '<optgroup label="Lead-uri CRM (Vânzare)">';
      state.leads.slice(0, 80).forEach(l => {
        html += `<option value="lead:${esc(l.id)}">${esc(l.numeFirma)} · ${esc(l.localitate || l.judet || '')} (${esc(l.domeniu || 'Servicii')})</option>`;
      });
      html += '</optgroup>';
    }
    els.sourcePick.innerHTML = html;
    if (prev) els.sourcePick.value = prev;
  }

  if (els.sourcePick) {
    els.sourcePick.addEventListener('change', () => {
      const val = els.sourcePick.value;
      if (!val) return;
      const [kind, id] = val.split(':');
      const rec = kind === 'client'
        ? state.clients.find(c => c.id === id)
        : state.leads.find(l => l.id === id);
      if (!rec) return;
      if (els.firmName) els.firmName.value = rec.numeFirma || '';
      if (els.city) els.city.value = rec.localitate || rec.judet || '';
      if (els.niche) els.niche.value = rec.domeniu || 'Servicii locale';
      if (els.cta) {
        els.cta.value = rec.telefon
          ? `Programează-te acum · ${rec.telefon}`
          : 'Programează-te acum · Link în bio';
      }
      toast(`Date preluate din ${kind === 'client' ? 'Client' : 'Lead'}: ${rec.numeFirma}`, 'success');
    });
  }

  // =========================================================================
  // 2. GENERARE 3 VARIANTE MINIMALISTE + SELECȚIE
  // =========================================================================
  async function generateVariants(autoSilent = false) {
    const firmName = (els.firmName && els.firmName.value.trim()) || 'Atelier Studio';
    const city = (els.city && els.city.value.trim()) || 'România';
    const niche = (els.niche && els.niche.value.trim()) || 'Servicii premium';
    const cta = (els.cta && els.cta.value.trim()) || 'Programează-te acum';
    const generalPrompt = (els.prompt && els.prompt.value.trim()) || '';

    if (els.btnGenerate) {
      els.btnGenerate.disabled = true;
      els.btnGenerate.textContent = 'Se generează 3 variante...';
    }
    try {
      const data = await apiJson('/api/video/variants', {
        method: 'POST',
        body: JSON.stringify({
          firmName,
          city,
          niche,
          cta,
          prompt: generalPrompt,
          format: state.format
        })
      });
      state.variants = Array.isArray(data.variants) ? data.variants : [];
      state.selectedVariantIdx = 0;
      state.brollResultsByScene = {};
      state.playElapsedSec = 0;
      // Populează opțiunile B-Roll pre-încărcate de server (dacă Pexels/Pixabay e configurat)
      const activeVar = state.variants[0];
      if (activeVar && Array.isArray(activeVar.scenes)) {
        activeVar.scenes.forEach((sc, i) => {
          if (Array.isArray(sc.brollOptions) && sc.brollOptions.length) {
            state.brollResultsByScene[i] = sc.brollOptions;
          }
        });
      }
      renderVariants();
      renderScenes();
      renderSceneJumpBar();
      preloadVariantMedia();
      scheduleVideoAdAudit();
      if (!autoSilent) {
        const srcTag = data.aiUsed ? 'Director Creativ AI' : 'motor minimalist integrat';
        toast(`3 variante minimaliste create (${srcTag}). Alege varianta preferată!`, 'success');
      }
    } catch (err) {
      toast('Eroare generare variante: ' + err.message, 'error');
    } finally {
      if (els.btnGenerate) {
        els.btnGenerate.disabled = false;
        els.btnGenerate.textContent = '✦ Propune 3 Variante Minimaliste';
      }
    }
  }

  if (els.btnGenerate) {
    els.btnGenerate.addEventListener('click', () => generateVariants(false));
  }

  function renderVariants() {
    if (!els.variantsGrid) return;
    if (!state.variants.length) {
      els.variantsGrid.innerHTML = '<div class="hint">Apasă „Propune 3 Variante Minimaliste” pentru a genera instant 3 concepte video curate.</div>';
      return;
    }
    els.variantsGrid.innerHTML = state.variants.map((v, idx) => {
      const isSel = idx === state.selectedVariantIdx;
      const tot = (v.scenes || []).reduce((s, sc) => s + (Number(sc.durationSec) || 3), 0);
      const hook = (v.scenes && v.scenes[0] && v.scenes[0].text) || '';
      return `
        <button type="button" class="vid-variant-card ${isSel ? 'active' : ''}" data-pick-variant="${idx}">
          <div class="vid-variant-top">
            <span class="micro-eyebrow">0${idx + 1} / VARIANTĂ</span>
            <span class="vid-dur-tag">${tot}s</span>
          </div>
          <div class="vid-variant-title">${esc(v.name || v.title || `Varianta ${idx + 1}`)}</div>
          <div class="vid-variant-vibe">${esc(v.style || v.vibe || 'Minimalist editorial')}</div>
          <div class="vid-variant-hook">„${esc(hook)}”</div>
        </button>
      `;
    }).join('');

    els.variantsGrid.querySelectorAll('[data-pick-variant]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedVariantIdx = Number(btn.dataset.pickVariant) || 0;
        state.brollResultsByScene = {};
        const picked = currentVariant();
        if (picked && Array.isArray(picked.scenes)) {
          picked.scenes.forEach((sc, i) => {
            if (Array.isArray(sc.brollOptions) && sc.brollOptions.length) {
              state.brollResultsByScene[i] = sc.brollOptions;
            }
          });
        }
        state.playElapsedSec = 0;
        renderVariants();
        renderScenes();
        renderSceneJumpBar();
        preloadVariantMedia();
      });
    });
  }

  // =========================================================================
  // 3. EDITOR SCENE + CĂUTARE B-ROLL LIBER + UPLOAD POZĂ LOCALĂ
  // =========================================================================
  function renderScenes() {
    if (!els.scenesList) return;
    const v = currentVariant();
    if (!v || !Array.isArray(v.scenes)) {
      els.scenesList.innerHTML = '';
      return;
    }

    const defaultRoles = ['HOOK', 'VALOARE', 'DOVADĂ', 'CTA'];
    els.scenesList.innerHTML = v.scenes.map((sc, idx) => {
      const brollItems = state.brollResultsByScene[idx] || sc.brollOptions || [];
      const selBroll = sc.selectedBroll || null;
      const hasMedia = Boolean((selBroll && (selBroll.thumbUrl || selBroll.videoUrl)) || sc.localImageDataUrl);
      const previewThumb = sc.localImageDataUrl || (selBroll && selBroll.thumbUrl) || '';
      const mediaBadge = sc.localImageDataUrl
        ? 'Poză locație încărcată'
        : (selBroll && (selBroll.videoUrl || selBroll.thumbUrl) ? `Media: ${selBroll.source || 'Stock'}` : 'Fundal Editorial Minimalist');
      const roleLabel = sc.role || defaultRoles[idx] || `SCENA ${idx + 1}`;

      return `
        <div class="vid-scene-card" data-scene-idx="${idx}">
          <div class="vid-scene-head">
            <div style="display:flex;align-items:center;gap:8px">
              <span class="vid-scene-num">0${idx + 1}</span>
              <span class="vid-scene-role">${esc(roleLabel)}</span>
              <span class="vid-media-badge ${hasMedia ? 'has-media' : ''}">${esc(mediaBadge)}</span>
            </div>
            <div style="display:flex;align-items:center;gap:6px">
              <label class="hint" style="font-size:11px">Durată (s)</label>
              <input type="number" min="1.5" max="10" step="0.5" value="${Number(sc.durationSec) || 3}" data-sc-field="durationSec" style="width:62px;height:30px;padding:0 6px" />
            </div>
          </div>

          <div class="vid-scene-body">
            <div class="field">
              <label>Text principal (mare, scurt, impact)</label>
              <input type="text" value="${esc(sc.text || '')}" data-sc-field="text" maxlength="70" />
            </div>
            <div class="field">
              <label>Subtext (opțional)</label>
              <input type="text" value="${esc(sc.subtext || '')}" data-sc-field="subtext" maxlength="90" />
            </div>

            <div class="vid-broll-controls">
              <input type="text" value="${esc(sc.brollQueryEn || '')}" data-sc-field="brollQueryEn" placeholder="Cuvinte B-Roll engleză (ex: minimal barber salon)" />
              <button type="button" class="btn btn-secondary btn-sm" data-btn-broll="${idx}">🔍 Caută B-Roll Liber</button>
              <label class="btn btn-ghost btn-sm" style="cursor:pointer;margin:0">
                📷 Poză Locație
                <input type="file" accept="image/*" data-file-scene="${idx}" style="display:none" />
              </label>
              ${hasMedia ? `<button type="button" class="btn btn-ghost btn-sm" data-clear-media="${idx}" title="Revino la fundal minimalist">✕</button>` : ''}
            </div>

            ${previewThumb ? `
              <div class="vid-active-thumb-row">
                <img src="${esc(previewThumb)}" alt="Fundal scenă" />
                <span class="hint">${sc.localImageDataUrl ? 'Imagine locală atașată (HD Ken Burns pe export)' : `Clip stock selectat (${esc((selBroll && selBroll.source) || 'stock')})`}</span>
              </div>
            ` : ''}

            ${brollItems.length ? `
              <div class="vid-broll-strip">
                ${brollItems.map((it, bIdx) => {
                  const sel = selBroll && (selBroll.id === it.id || (it.videoUrl && selBroll.videoUrl === it.videoUrl));
                  return `
                    <button type="button" class="vid-broll-item ${sel ? 'selected' : ''}" data-pick-broll="${idx}:${bIdx}" title="${esc(it.source || 'Stock')} · ${it.duration || 5}s">
                      <img src="${esc(it.thumbUrl || '')}" alt="B-Roll" loading="lazy" />
                      <span class="vid-broll-tag">${esc((it.source || 'stock').split(' ')[0])} · ${it.duration || 5}s</span>
                    </button>
                  `;
                }).join('')}
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');

    // Legare evenimente pe câmpurile fiecărei scene
    els.scenesList.querySelectorAll('.vid-scene-card').forEach(card => {
      const idx = Number(card.dataset.sceneIdx);
      card.querySelectorAll('[data-sc-field]').forEach(inp => {
        inp.addEventListener('input', () => {
          const sc = v.scenes[idx];
          if (!sc) return;
          const f = inp.dataset.scField;
          sc[f] = f === 'durationSec' ? Math.max(1.5, Math.min(10, Number(inp.value) || 3)) : inp.value;
          renderVariants();
          if (f === 'text' || f === 'subtext') scheduleVideoAdAudit();
        });
      });
    });

    // Căutare B-Roll liber (Pexels / Pixabay)
    els.scenesList.querySelectorAll('[data-btn-broll]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const idx = Number(btn.dataset.btnBroll);
        const sc = v.scenes[idx];
        if (!sc) return;
        const q = (sc.brollQueryEn || '').trim() || 'minimalist modern business';
        btn.disabled = true;
        btn.textContent = 'Caut...';
        try {
          const data = await apiJson('/api/video/broll', {
            method: 'POST',
            body: JSON.stringify({ query: q, format: state.format, perPage: 6 })
          });
          const clips = Array.isArray(data.clips) ? data.clips : [];
          state.brollResultsByScene[idx] = clips;
          if (!clips.length) {
            toast('Nu sunt chei Pexels/Pixabay setate în .env (sau nu s-au găsit clipuri). Poți adăuga PEXELS_API_KEY gratuit sau urca o poză locală!', 'info');
          } else {
            toast(`${clips.length} clipuri B-Roll libere găsite (${data.source}). Click pe unul pentru a-l aplica!`, 'success');
          }
          renderScenes();
        } catch (err) {
          toast('Eroare căutare B-Roll: ' + err.message, 'error');
          btn.disabled = false;
          btn.textContent = '🔍 Caută B-Roll Liber';
        }
      });
    });

    // Selectare clip B-Roll
    els.scenesList.querySelectorAll('[data-pick-broll]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [sIdx, bIdx] = btn.dataset.pickBroll.split(':').map(Number);
        const sc = v.scenes[sIdx];
        const list = state.brollResultsByScene[sIdx] || sc.brollOptions || [];
        const item = list[bIdx];
        if (!sc || !item) return;
        sc.selectedBroll = item;
        sc.localImageDataUrl = '';
        if (item.thumbUrl) preloadImage(item.thumbUrl);
        renderScenes();
        toast(`B-Roll aplicat pe scena 0${sIdx + 1}.`, 'success');
      });
    });

    // Încărcare poză locală locație (0€ și fără chei API!)
    els.scenesList.querySelectorAll('[data-file-scene]').forEach(fileInp => {
      fileInp.addEventListener('change', async () => {
        const idx = Number(fileInp.dataset.fileScene);
        const file = fileInp.files && fileInp.files[0];
        if (!file) return;
        try {
          let dataUrl = '';
          if (window.AtelierBridge && window.AtelierBridge.compressImageFile) {
            dataUrl = await window.AtelierBridge.compressImageFile(file, 1280, 0.85);
          } else {
            dataUrl = await new Promise((resolve, reject) => {
              const r = new FileReader();
              r.onload = () => resolve(String(r.result || ''));
              r.onerror = reject;
              r.readAsDataURL(file);
            });
          }
          v.scenes[idx].localImageDataUrl = dataUrl;
          v.scenes[idx].selectedBroll = null;
          preloadImage(dataUrl);
          renderScenes();
          toast(`Poză locație aplicată pe scena 0${idx + 1}.`, 'success');
        } catch (err) {
          toast('Nu am putut citi imaginea: ' + err.message, 'error');
        }
      });
    });

    // Ștergere media din scenă
    els.scenesList.querySelectorAll('[data-clear-media]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.clearMedia);
        const sc = v.scenes[idx];
        if (!sc) return;
        sc.localImageDataUrl = '';
        sc.selectedBroll = null;
        renderScenes();
      });
    });
  }

  function preloadImage(url) {
    if (!url || state.mediaCache.has(url)) return;
    const entry = { img: null, corsSafe: false, loaded: false, failed: false };
    state.mediaCache.set(url, entry);

    const img = new Image();
    if (!url.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      entry.img = img;
      entry.loaded = true;
      entry.corsSafe = true;
    };
    img.onerror = () => {
      entry.failed = true;
    };
    img.src = url;
  }

  function preloadVariantMedia() {
    const v = currentVariant();
    if (!v || !Array.isArray(v.scenes)) return;
    v.scenes.forEach(sc => {
      if (sc.localImageDataUrl) preloadImage(sc.localImageDataUrl);
      else if (sc.selectedBroll && sc.selectedBroll.thumbUrl) preloadImage(sc.selectedBroll.thumbUrl);
    });
  }

  // =========================================================================
  // 4. FORMAT (9:16 vs 16:9), MOOD & CONTROALE PLAYER
  // =========================================================================
  function syncCanvasResolution() {
    const isVert = state.format === '9:16';
    els.canvas.width = isVert ? 540 : 960;
    els.canvas.height = isVert ? 960 : 540;
    if (els.stageWrap) {
      els.stageWrap.classList.toggle('is-vertical', isVert);
      els.stageWrap.classList.toggle('is-horizontal', !isVert);
    }
  }

  els.formatBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      state.format = btn.dataset.vidFormat === '16:9' ? '16:9' : '9:16';
      els.formatBtns.forEach(b => b.classList.toggle('active', b === btn));
      syncCanvasResolution();
    });
  });

  els.moodBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      state.mood = btn.dataset.vidMood === 'stone' ? 'stone' : 'obsidian';
      els.moodBtns.forEach(b => b.classList.toggle('active', b === btn));
    });
  });

  if (els.btnPlayPause) {
    els.btnPlayPause.addEventListener('click', () => {
      state.playing = !state.playing;
      els.btnPlayPause.textContent = state.playing ? '⏸ Pauză' : '▶ Redă';
    });
  }

  if (els.btnRestart) {
    els.btnRestart.addEventListener('click', () => {
      state.playElapsedSec = 0;
      state.playing = true;
      if (els.btnPlayPause) els.btnPlayPause.textContent = '⏸ Pauză';
    });
  }

  function renderSceneJumpBar() {
    if (!els.sceneJumpBar) return;
    const v = currentVariant();
    if (!v || !Array.isArray(v.scenes)) {
      els.sceneJumpBar.innerHTML = '';
      return;
    }
    let acc = 0;
    els.sceneJumpBar.innerHTML = v.scenes.map((sc, idx) => {
      const start = acc;
      acc += Math.max(1.5, Number(sc.durationSec) || 3);
      return `<button type="button" class="device-btn" data-jump-sec="${start}">0${idx + 1}</button>`;
    }).join('');
    els.sceneJumpBar.querySelectorAll('[data-jump-sec]').forEach(b => {
      b.addEventListener('click', () => {
        state.playElapsedSec = Number(b.dataset.jumpSec) || 0;
      });
    });
  }

  // =========================================================================
  // 5. MOTOR RANDARE LIVE PE CANVAS (MINIMALIST EDITORIAL + KEN BURNS)
  // =========================================================================
  function wrapTextLines(ctx, text, maxWidth) {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const lines = [];
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = current + ' ' + words[i];
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
    return lines;
  }

  function easeOutCubic(t) {
    const clamped = Math.max(0, Math.min(1, t));
    return 1 - Math.pow(1 - clamped, 3);
  }

  function drawMinimalistFrame(elapsedSec) {
    const ctx = els.canvas.getContext('2d');
    if (!ctx) return;
    const W = els.canvas.width;
    const H = els.canvas.height;
    const isVert = state.format === '9:16';
    const v = currentVariant();
    const firmName = (els.firmName && els.firmName.value.trim()) || 'ATELIER WEB';
    const city = (els.city && els.city.value.trim()) || '';

    const scenes = (v && Array.isArray(v.scenes) && v.scenes.length)
      ? v.scenes
      : [{ role: 'HOOK', durationSec: 4, text: 'RECLAMĂ MINIMALISTĂ', subtext: 'Alege o firmă și apasă Propune 3 Variante' }];

    const total = scenes.reduce((s, sc) => s + Math.max(1.5, Number(sc.durationSec) || 3), 0);
    const tLoop = total > 0 ? (elapsedSec % total) : 0;

    let acc = 0;
    let scIdx = 0;
    let localT = 0;
    let scDur = 3;
    for (let i = 0; i < scenes.length; i++) {
      const d = Math.max(1.5, Number(scenes[i].durationSec) || 3);
      if (tLoop >= acc && tLoop < acc + d) {
        scIdx = i;
        localT = tLoop - acc;
        scDur = d;
        break;
      }
      acc += d;
    }
    const sc = scenes[scIdx] || scenes[0];
    const progress = Math.max(0, Math.min(1, localT / scDur));
    const fadeIn = easeOutCubic(Math.min(1, localT / 0.45));
    const fadeOut = localT > scDur - 0.35 ? Math.max(0, (scDur - localT) / 0.35) : 1;
    const alpha = Math.min(fadeIn, fadeOut);

    const isLight = state.mood === 'stone';
    const bgHex = isLight ? '#E8E5E0' : '#111111';
    const inkHex = isLight ? '#141414' : '#F6F4F0';
    const mutedHex = isLight ? 'rgba(20,20,20,0.68)' : 'rgba(246,244,240,0.74)';
    const hairlineHex = isLight ? 'rgba(20,20,20,0.22)' : 'rgba(255,255,255,0.20)';

    // 1. Fundal de bază
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, W, H);

    // 2. Imagine/B-Roll cu Ken Burns lent sau fundal editorial animat
    const mediaUrl = sc.localImageDataUrl || (sc.selectedBroll && sc.selectedBroll.thumbUrl) || '';
    const cached = mediaUrl ? state.mediaCache.get(mediaUrl) : null;
    let drewPhoto = false;
    if (cached && cached.loaded && cached.img && cached.corsSafe) {
      try {
        const img = cached.img;
        const zoom = 1.0 + progress * 0.08;
        const scale = Math.max(W / img.width, H / img.height) * zoom;
        const dw = img.width * scale;
        const dh = img.height * scale;
        const dx = (W - dw) / 2;
        const dy = (H - dh) / 2;
        ctx.save();
        ctx.drawImage(img, dx, dy, dw, dh);
        // Scrim editorial pentru lizibilitate impecabilă a textului
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        if (isLight) {
          grad.addColorStop(0, 'rgba(232,229,224,0.52)');
          grad.addColorStop(0.5, 'rgba(232,229,224,0.72)');
          grad.addColorStop(1, 'rgba(232,229,224,0.86)');
        } else {
          grad.addColorStop(0, 'rgba(12,12,12,0.48)');
          grad.addColorStop(0.5, 'rgba(12,12,12,0.62)');
          grad.addColorStop(1, 'rgba(12,12,12,0.82)');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
        drewPhoto = true;
      } catch {
        drewPhoto = false;
      }
    }

    if (!drewPhoto) {
      // Fundal arhitectural minimalist animat (fără kitsch, linii subțiri + lumină discretă)
      ctx.save();
      const drift = (elapsedSec * 14) % 90;
      const rad = ctx.createRadialGradient(
        W * (0.25 + 0.5 * Math.sin(elapsedSec * 0.35)),
        H * (0.30 + 0.2 * Math.cos(elapsedSec * 0.28)),
        20,
        W * 0.5,
        H * 0.5,
        Math.max(W, H) * 0.85
      );
      if (isLight) {
        rad.addColorStop(0, '#F5F3EF');
        rad.addColorStop(1, '#DDD8D0');
      } else {
        rad.addColorStop(0, '#222120');
        rad.addColorStop(1, '#0C0C0C');
      }
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, W, H);

      // Grilă arhitecturală foarte discretă
      ctx.strokeStyle = isLight ? 'rgba(20,20,20,0.055)' : 'rgba(255,255,255,0.045)';
      ctx.lineWidth = 1;
      for (let x = -90 + drift; x < W + 90; x += 90) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Ramă arhitecturală 1px + antet minimalist
    const pad = isVert ? 34 : 38;
    ctx.save();
    ctx.strokeStyle = hairlineHex;
    ctx.lineWidth = 1;
    ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

    // Header sus: index scenă + nume firmă
    ctx.fillStyle = mutedHex;
    ctx.font = `600 ${isVert ? 13 : 14}px "Inter", system-ui, sans-serif`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    const topLeft = `0${scIdx + 1} / 0${scenes.length}  ·  ${String(sc.role || 'SCENĂ').toUpperCase()}`;
    ctx.fillText(topLeft, pad + 20, pad + 18);

    ctx.textAlign = 'right';
    ctx.fillText(firmName.toUpperCase().slice(0, 26), W - pad - 20, pad + 18);

    // Linie separator sus
    ctx.beginPath();
    ctx.moveTo(pad, pad + 48);
    ctx.lineTo(W - pad, pad + 48);
    ctx.stroke();
    ctx.restore();

    // 4. Tipografie centrală cu slide-up smooth
    ctx.save();
    ctx.globalAlpha = alpha;
    const yOffset = (1 - fadeIn) * 26;
    const maxTextW = W - pad * 2 - 56;
    const headlineSize = isVert ? 58 : 54;
    ctx.font = `700 ${headlineSize}px "Barlow Condensed", "Inter", system-ui, sans-serif`;
    ctx.fillStyle = inkHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const headLines = wrapTextLines(ctx, String(sc.text || '').toUpperCase(), maxTextW).slice(0, 4);
    const lineH = headlineSize * 1.08;
    const blockH = headLines.length * lineH;
    const centerY = H * 0.48 + yOffset;
    const startY = centerY - blockH / 2 + lineH / 2;

    // Accent geometric minimal deasupra titlului
    ctx.fillStyle = inkHex;
    ctx.fillRect(W / 2 - 22, startY - lineH * 0.85, 44, 2);

    headLines.forEach((line, i) => {
      ctx.fillText(line, W / 2, startY + i * lineH);
    });

    // Subtext curat
    if (sc.subtext && String(sc.subtext).trim()) {
      const subSize = isVert ? 20 : 21;
      ctx.font = `400 ${subSize}px "Inter", system-ui, sans-serif`;
      ctx.fillStyle = mutedHex;
      const subLines = wrapTextLines(ctx, sc.subtext, maxTextW * 0.92).slice(0, 3);
      const subStart = startY + headLines.length * lineH + 18;
      subLines.forEach((line, i) => {
        ctx.fillText(line, W / 2, subStart + i * (subSize * 1.38));
      });
    }

    // Ultima scenă (CTA): buton editorial încadrat
    if (scIdx === scenes.length - 1) {
      const btnW = Math.min(maxTextW, isVert ? 320 : 360);
      const btnH = 48;
      const btnX = (W - btnW) / 2;
      const btnY = H - pad - 104;
      ctx.fillStyle = inkHex;
      ctx.fillRect(btnX, btnY, btnW, btnH);
      ctx.fillStyle = isLight ? '#FFFFFF' : '#111111';
      ctx.font = `700 15px "Inter", system-ui, sans-serif`;
      ctx.fillText(firmName.toUpperCase().slice(0, 28) + (city ? ` · ${city.toUpperCase()}` : ''), W / 2, btnY + btnH / 2 + 1);
    }
    ctx.restore();

    // 5. Bară de progres fină jos
    ctx.save();
    const barY = H - pad - 24;
    const barX = pad + 20;
    const barW = W - (pad + 20) * 2;
    ctx.fillStyle = hairlineHex;
    ctx.fillRect(barX, barY, barW, 2);
    ctx.fillStyle = inkHex;
    ctx.fillRect(barX, barY, barW * (total > 0 ? (tLoop / total) : 0), 2);
    ctx.restore();

    if (els.timeLabel) {
      els.timeLabel.textContent = `${tLoop.toFixed(1)}s / ${total.toFixed(1)}s · Scena 0${scIdx + 1}`;
    }
  }

  function tickLoop(ts) {
    if (!state.lastFrameTs) state.lastFrameTs = ts;
    const dt = Math.min(0.1, (ts - state.lastFrameTs) / 1000);
    state.lastFrameTs = ts;

    const isVisible = els.view.classList.contains('active');
    if (isVisible || state.recording) {
      if (state.playing || state.recording) {
        state.playElapsedSec += dt;
      }
      drawMinimalistFrame(state.playElapsedSec);
    }
    state.rafId = requestAnimationFrame(tickLoop);
  }

  // =========================================================================
  // 6. EXPORT INSTANT ÎN BROWSER (.WEBM HD — 0 €, ZERO LOAD PE SERVER)
  // =========================================================================
  async function exportBrowserVideo() {
    if (state.recording) return;
    if (typeof MediaRecorder === 'undefined' || !els.canvas.captureStream) {
      toast('Browserul curent nu suportă înregistrare Canvas (încearcă Chrome/Edge).', 'error');
      return;
    }
    const v = currentVariant();
    if (!v || !v.scenes || !v.scenes.length) {
      toast('Generează mai întâi cele 3 variante minimaliste.', 'error');
      return;
    }

    const total = totalDurationSec();
    const mimeCandidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mimeType = mimeCandidates.find(m => MediaRecorder.isTypeSupported(m)) || 'video/webm';

    state.recording = true;
    state.playing = false;
    state.playElapsedSec = 0;

    if (els.btnExportBrowser) {
      els.btnExportBrowser.disabled = true;
      els.btnExportBrowser.textContent = `Se înregistrează (${total.toFixed(0)}s)...`;
    }
    if (els.exportStatus) {
      els.exportStatus.textContent = `Se randează în timp real ${total.toFixed(1)}s la 30 FPS (${els.canvas.width}×${els.canvas.height})...`;
    }

    try {
      const stream = els.canvas.captureStream(30);
      const chunks = [];
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_500_000 });
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });

      recorder.start(250);
      const startedAt = performance.now();

      await new Promise((resolve) => {
        const step = () => {
          const elapsed = (performance.now() - startedAt) / 1000;
          state.playElapsedSec = Math.min(total - 0.01, elapsed);
          drawMinimalistFrame(state.playElapsedSec);
          if (els.exportStatus) {
            const pct = Math.min(100, Math.round((elapsed / total) * 100));
            els.exportStatus.textContent = `Randare HD în browser: ${pct}% (${elapsed.toFixed(1)}s / ${total.toFixed(1)}s)`;
          }
          if (elapsed >= total) {
            resolve();
          } else {
            requestAnimationFrame(step);
          }
        };
        requestAnimationFrame(step);
      });

      recorder.stop();
      const blob = await donePromise;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const fname = `${slugify(els.firmName ? els.firmName.value : 'reclama')}-${state.format.replace(':', 'x')}.webm`;
      a.href = url;
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 15000);

      if (els.exportStatus) {
        els.exportStatus.textContent = `✅ Descărcat: ${fname} (${(blob.size / (1024 * 1024)).toFixed(2)} MB)`;
      }
      toast(`Video HD descărcat: ${fname}`, 'success');
    } catch (err) {
      if (els.exportStatus) els.exportStatus.textContent = `Eroare export: ${err.message}`;
      toast('Eroare export browser: ' + err.message, 'error');
    } finally {
      state.recording = false;
      state.playing = true;
      if (els.btnExportBrowser) {
        els.btnExportBrowser.disabled = false;
        els.btnExportBrowser.textContent = '⬇ Exportă Video HD (0 € · Browser)';
      }
    }
  }

  if (els.btnExportBrowser) {
    els.btnExportBrowser.addEventListener('click', exportBrowserVideo);
  }

  // =========================================================================
  // 7. RANDARE MP4 PE SERVER (CREATOMATE / SHOTSTACK / FFMPEG WORKER)
  // =========================================================================
  async function startServerRender() {
    const v = currentVariant();
    if (!v || !v.scenes || !v.scenes.length) {
      toast('Generează mai întâi cele 3 variante minimaliste.', 'error');
      return;
    }

    if (els.btnRenderServer) {
      els.btnRenderServer.disabled = true;
      els.btnRenderServer.textContent = 'Se trimite jobul...';
    }
    try {
      const data = await apiJson('/api/video/render', {
        method: 'POST',
        body: JSON.stringify({
          firmName: (els.firmName && els.firmName.value.trim()) || 'Atelier Web',
          format: state.format,
          variantName: v.name || v.title || 'Variantă Minimalistă',
          scenes: v.scenes.map(sc => ({
            id: sc.id,
            durationSec: sc.durationSec,
            text: sc.text,
            subtext: sc.subtext,
            selectedBroll: sc.selectedBroll || null
          }))
        })
      });
      const job = data.job;
      if (job.renderer === 'browser_canvas') {
        if (els.exportStatus) {
          els.exportStatus.textContent = 'Serverul nu are cheie Cloud API / FFmpeg instalat — pornim automat Exportul HD direct din Browser (0 €)!';
        }
        toast('Export HD în browser pornit automat (0 €).', 'info');
        await loadJobs();
        await exportBrowserVideo();
        return;
      }

      toast(`Job randare MP4 pornit (${job.renderer}): ${job.id}`, 'success');
      if (els.exportStatus) {
        els.exportStatus.textContent = `Job ${job.id} (${job.renderer}): ${job.status}...`;
      }
      await loadJobs();
      pollJob(job.id);
    } catch (err) {
      toast('Eroare randare server: ' + err.message, 'error');
    } finally {
      if (els.btnRenderServer) {
        els.btnRenderServer.disabled = false;
        els.btnRenderServer.textContent = '⚡ Randează MP4 pe Server (Cloud / FFmpeg)';
      }
    }
  }

  function pollJob(jobId) {
    if (state.activePollTimer) clearInterval(state.activePollTimer);
    let ticks = 0;
    state.activePollTimer = setInterval(async () => {
      ticks++;
      if (ticks > 45) {
        clearInterval(state.activePollTimer);
        return;
      }
      try {
        const res = await apiJson(`/api/video/jobs/${encodeURIComponent(jobId)}`);
        const job = res.job;
        if (!job) return;
        if (els.exportStatus) {
          els.exportStatus.innerHTML = job.status === 'DONE' && job.videoUrl
            ? `✅ MP4 gata: <a href="${esc(job.videoUrl)}" target="_blank" rel="noopener" style="text-decoration:underline;font-weight:600">Descarcă MP4</a>`
            : `Job ${esc(job.id)} (${esc(job.renderer)}): ${esc(job.status)} ${job.error ? '— ' + esc(job.error) : ''}`;
        }
        await loadJobs();
        if (job.status === 'DONE' || job.status === 'FAILED') {
          clearInterval(state.activePollTimer);
          if (job.status === 'DONE') toast('Videoclipul MP4 a fost randat cu succes!', 'success');
        }
      } catch { /* ignore poll glitch */ }
    }, 2200);
  }

  async function loadJobs() {
    try {
      const data = await apiJson('/api/video/jobs');
      state.jobs = Array.isArray(data.jobs) ? data.jobs : [];
      renderJobsList();
    } catch { /* ignore */ }
  }

  function renderJobsList() {
    if (!els.jobsList) return;
    if (!state.jobs.length) {
      els.jobsList.innerHTML = '<div class="hint">Nu există încă randări salvate pe server.</div>';
      return;
    }
    els.jobsList.innerHTML = state.jobs.slice(0, 8).map(j => {
      const stCls = j.status === 'DONE' ? 'vid-pill-ok' : (j.status === 'FAILED' ? 'vid-pill-err' : '');
      const dl = j.videoUrl
        ? `<a href="${esc(j.videoUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">⬇ Descarcă</a>`
        : '';
      return `
        <div class="vid-job-row">
          <div>
            <strong>${esc(j.firmName)}</strong>
            <span class="hint"> · ${esc(j.format)} · ${esc(j.renderer)}</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px">
            <span class="vid-pill ${stCls}">${esc(j.status)}</span>
            ${dl}
          </div>
        </div>
      `;
    }).join('');
  }

  if (els.btnRenderServer) {
    els.btnRenderServer.addEventListener('click', startServerRender);
  }

  // =========================================================================
  // 7B. AUDIT LIVE ANTI-RECLAME MINCINOASE (LEGEA 363/2007 ANPC & 158/2008)
  // =========================================================================
  function scheduleVideoAdAudit() {
    clearTimeout(adAuditTimer);
    adAuditTimer = setTimeout(runVideoAdAudit, 250);
  }

  async function runVideoAdAudit() {
    const v = currentVariant();
    if (!v || !Array.isArray(v.scenes) || !els.adAuditBox) return;
    try {
      const res = await apiJson('/api/audit/ad-copy', {
        method: 'POST',
        body: JSON.stringify({ scenes: v.scenes })
      });
      const r = res.report;
      lastAdReport = r;
      if (els.adAuditBadge) {
        els.adAuditBadge.textContent = `${r.score}/100 · ${r.riskLevel === 'safe' ? 'CONFORM' : (r.riskLevel === 'danger' ? 'RISC ANPC' : 'ATENȚIE')}`;
        els.adAuditBadge.className = `vid-pill ${r.riskLevel === 'safe' ? 'vid-pill-ok' : (r.riskLevel === 'danger' ? 'vid-pill-err' : '')}`;
      }
      if (!r.issues.length) {
        els.adAuditBox.innerHTML = `<div class="ad-risk-banner ad-risk-safe"><strong>✓ ${esc(r.verdict)}</strong><div>Textele scenelor nu conțin superlative nedovedite, urgență falsă sau promisiuni înșelătoare.</div></div>`;
        if (els.btnAutoFixAnpc) els.btnAutoFixAnpc.classList.add('hidden');
      } else {
        els.adAuditBox.innerHTML = `
          <div class="ad-risk-banner ad-risk-${esc(r.riskLevel)}">
            <strong>⚠ ${esc(r.verdict)}</strong>
            <div>${r.issues.length} risc(uri) detectat(e) în scenele curente:</div>
          </div>
          <div class="ad-issues-list">
            ${r.issues.map(i => `
              <div class="ad-issue-row">
                <div class="ad-issue-head"><strong>${esc(i.category)}</strong> <span class="ad-law-tag">${esc(i.law)}</span></div>
                <div class="ad-issue-match">Detectat: <code>${esc(i.matches.join(', '))}</code> · ${esc(i.fineRange)}</div>
                <div class="hint">${esc(i.fix)}</div>
              </div>
            `).join('')}
          </div>
        `;
        if (els.btnAutoFixAnpc) els.btnAutoFixAnpc.classList.remove('hidden');
      }
    } catch { /* silent */ }
  }

  if (els.btnAutoFixAnpc) {
    els.btnAutoFixAnpc.addEventListener('click', () => {
      const v = currentVariant();
      if (!v || !lastAdReport || !Array.isArray(lastAdReport.safeScenes)) return;
      v.scenes.forEach((sc, idx) => {
        const fixed = lastAdReport.safeScenes[idx];
        if (fixed) {
          sc.text = fixed.text;
          sc.subtext = fixed.subtext;
        }
      });
      renderScenes();
      renderVariants();
      runVideoAdAudit();
      toast('Textele scenelor au fost reformulate automat conform Legii 363/2007 ANPC!', 'success');
    });
  }

  // =========================================================================
  // 8. INIȚIALIZARE LA DESCHIDEREA MODULULUI
  // =========================================================================
  syncCanvasResolution();
  state.rafId = requestAnimationFrame(tickLoop);

  let initialized = false;
  window.addEventListener('atelier:module-changed', (e) => {
    if (e.detail && e.detail.module === 'video') {
      loadStatusAndSources();
      if (!initialized) {
        initialized = true;
        if (!state.variants.length) generateVariants(true);
      }
    }
  });

  window.addEventListener('atelier:open-video-client', (e) => {
    const c = e.detail && e.detail.client;
    if (!c) return;
    if (els.firmName) els.firmName.value = c.numeFirma || '';
    if (els.city) els.city.value = c.localitate || c.judet || '';
    if (els.niche) els.niche.value = c.domeniu || 'Servicii profesionale';
    if (els.cta) els.cta.value = c.telefon ? `Programează-te acum · ${c.telefon}` : 'Programează-te acum';
    initialized = true;
    loadStatusAndSources();
    generateVariants(false);
  });
});
