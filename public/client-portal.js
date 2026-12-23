// Atelier Web — Portal Client Interactiv (Acasă Rotator, Servicii, Marketing Editor, Studio Foto/Placement/Video, Apps Lab, Contul Meu)
(function () {
  const BOOT = window.__CP_BOOT__ || {};
  const TOKEN = BOOT.token || '';

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmt(n) {
    return Math.round(Number(n) || 0).toLocaleString('ro-RO');
  }

  function fmt2(n) {
    return (Number(n) || 0).toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function openPrintDoc(title, text) {
    const html = `<!DOCTYPE html><html lang="ro"><head><meta charset="UTF-8"><title>${esc(title)}</title>
      <style>body{font-family:Inter,Arial,sans-serif;max-width:740px;margin:36px auto;line-height:1.65;font-size:13.5px;color:#111;white-space:pre-wrap}@media print{body{margin:15mm}}</style>
      </head><body>${esc(text)}</body></html>`;
    const w = window.open('', '_blank');
    if (w) {
      w.document.write(html);
      w.document.close();
      w.focus();
      setTimeout(() => w.print(), 200);
      return;
    }
    // Fallback sigur fără pop-up (funcționează chiar și când browserul blochează window.open!)
    let frame = document.getElementById('__awPrintFrame');
    if (!frame) {
      frame = document.createElement('iframe');
      frame.id = '__awPrintFrame';
      frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
      document.body.appendChild(frame);
    }
    frame.srcdoc = html;
    frame.onload = () => {
      try {
        frame.contentWindow.focus();
        frame.contentWindow.print();
      } catch {}
    };
  }

  // =========================================================================
  // 1. NAVIGARE PRINCIPALĂ & DROPDOWN CONTUL MEU
  // =========================================================================
  function switchPage(pageId) {
    if (BOOT.isGuest && pageId !== 'home') {
      location.href = '/client?mode=register';
      return;
    }
    document.querySelectorAll('[data-cp-nav]').forEach(b => b.classList.toggle('active', b.dataset.cpNav === pageId));
    document.querySelectorAll('[data-cp-page]').forEach(p => p.classList.toggle('active', p.dataset.cpPage === pageId));
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (pageId === 'studio') {
      renderPhotoEditor();
      renderProductPlacement();
      drawVideoFrame(0, 0);
    }
    if (pageId === 'marketing') {
      renderLiveSitePreview();
    }
  }

  document.getElementById('btnCopyMyInsLink')?.addEventListener('click', (e) => {
    const rel = e.currentTarget.dataset.insUrl || '/asigurari';
    const full = location.origin + rel;
    navigator.clipboard?.writeText(full);
    e.currentTarget.textContent = 'Link Copiat ✓';
    setTimeout(() => { e.currentTarget.textContent = 'Copiază Link'; }, 1600);
  });

  // Încarcă cererile de asigurări primite direct pe Acasă (cu alertă WhatsApp completă)
  async function loadMyInsuranceLeads() {
    const box = document.getElementById('cpMyInsLeadsList');
    if (!box || BOOT.isGuest) return;
    try {
      const r = await fetch(`/api/public/portal/${encodeURIComponent(TOKEN)}/insurance-leads`);
      const d = await r.json();
      if (!r.ok || !d.success) throw new Error(d.error || 'Eroare');
      const rows = d.leads || [];
      if (!rows.length) {
        box.innerHTML = '<div style="font-size:12.5px;color:#52525b">Încă nu ai cereri completate. Testează pagina ta de asigurări (butonul verde de sus) și fiecare lead apare instant aici + cu alertă WhatsApp completă!</div>';
        return;
      }
      box.innerHTML = `<div style="display:flex;flex-direction:column;gap:8px">` + rows.slice(0, 10).map(item => `
        <div style="background:#fff;border:1px solid #bbf7d0;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <div>
            <strong>${esc(item.nume)}</strong> · <span class="pill-ok">${esc(item.policyType)}</span>
            <div style="font-size:12px;color:#52525b;margin-top:3px">
              Tel: <strong>${esc(item.telefon)}</strong>
              ${item.plateOrAsset ? ' · Auto/Bun: <strong>' + esc(item.plateOrAsset) + '</strong>' : ''}
              ${item.expiryDate ? ' · Expiră: <strong>' + esc(item.expiryDate) + '</strong>' : ''}
              ${item.county ? ' · ' + esc(item.county) : ''}
              ${item.notes ? ' · ' + esc(item.notes) : ''}
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${item.whatsappUrl ? `<a class="btn btn-sm" style="background:#166534;border-color:#166534" href="${esc(item.whatsappUrl)}" target="_blank" rel="noopener">↗ Răspunde Client WA</a>` : ''}
            ${item.agentAlertWaUrl ? `<a class="btn btn-out btn-sm" href="${esc(item.agentAlertWaUrl)}" target="_blank" rel="noopener">↗ Alertă WA (${esc(BOOT.telefon || 'eu')})</a>` : ''}
          </div>
        </div>
      `).join('') + `</div>`;
    } catch {
      box.textContent = 'Nu s-au putut încărca cererile.';
    }
  }
  loadMyInsuranceLeads();

  document.querySelectorAll('[data-cp-nav]').forEach(btn => {
    btn.addEventListener('click', () => switchPage(btn.dataset.cpNav));
  });
  document.querySelectorAll('[data-jump-nav]').forEach(btn => {
    btn.addEventListener('click', () => switchPage(btn.dataset.jumpNav));
  });

  // Dropdown Contul Meu
  const btnAcct = document.getElementById('btnAcctMenu');
  const ddAcct = document.getElementById('acctDropdown');
  btnAcct?.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = ddAcct.classList.toggle('open');
    btnAcct.classList.toggle('open', open);
  });
  document.addEventListener('click', () => {
    ddAcct?.classList.remove('open');
    btnAcct?.classList.remove('open');
  });

  const ACCT_TITLES = {
    info: 'Contul Meu — Informații Cont',
    email: 'Contul Meu — Asociază Adresă de Mail',
    password: 'Contul Meu — Schimbă Parola',
    delete: 'Contul Meu — Șterge Contul'
  };
  document.querySelectorAll('[data-acct-sec]').forEach(item => {
    item.addEventListener('click', () => {
      const sec = item.dataset.acctSec;
      ddAcct?.classList.remove('open');
      btnAcct?.classList.remove('open');
      switchPage('account');
      document.querySelectorAll('[data-acct-panel]').forEach(p => p.classList.toggle('active', p.dataset.acctPanel === sec));
      const t = document.getElementById('acctPageTitle');
      if (t) t.textContent = ACCT_TITLES[sec] || 'Contul Meu';
    });
  });

  // Sub-tabs helper (Studio + Apps Lab)
  function bindSubTabs(tabAttr, panelAttr, onSwitch) {
    const tabs = document.querySelectorAll(`[${tabAttr}]`);
    const panels = document.querySelectorAll(`[${panelAttr}]`);
    tabs.forEach(t => {
      t.addEventListener('click', () => {
        const val = t.getAttribute(tabAttr);
        tabs.forEach(x => x.classList.toggle('active', x === t));
        panels.forEach(p => p.classList.toggle('active', p.getAttribute(panelAttr) === val));
        if (onSwitch) onSwitch(val);
      });
    });
  }
  bindSubTabs('data-st-tab', 'data-st-panel', (tab) => {
    if (tab === 'photo') renderPhotoEditor();
    if (tab === 'placement') renderProductPlacement();
    if (tab === 'video') drawVideoFrame(0, 0);
  });
  bindSubTabs('data-app-tab', 'data-app-panel');

  // =========================================================================
  // 2. ACASĂ — WINDOW ROTATIV (NOUTĂȚI, ALERTE & AUTOMATIZĂRI)
  // =========================================================================
  const rotSlides = Array.from(document.querySelectorAll('[data-rot-slide]'));
  const rotDots = Array.from(document.querySelectorAll('[data-rot-go]'));
  const rotCounter = document.getElementById('rotCounter');
  let rotIndex = 0;
  let rotPaused = false;

  function showSlide(i) {
    if (!rotSlides.length) return;
    rotIndex = (i + rotSlides.length) % rotSlides.length;
    rotSlides.forEach((s, idx) => s.classList.toggle('active', idx === rotIndex));
    rotDots.forEach((d, idx) => d.classList.toggle('active', idx === rotIndex));
    if (rotCounter) rotCounter.textContent = `${rotIndex + 1} / ${rotSlides.length} · Rotire automată`;
  }

  document.getElementById('btnRotPrev')?.addEventListener('click', () => showSlide(rotIndex - 1));
  document.getElementById('btnRotNext')?.addEventListener('click', () => showSlide(rotIndex + 1));
  rotDots.forEach(d => d.addEventListener('click', () => showSlide(Number(d.dataset.rotGo))));
  const rotWrap = document.getElementById('homeRotator');
  rotWrap?.addEventListener('mouseenter', () => { rotPaused = true; });
  rotWrap?.addEventListener('mouseleave', () => { rotPaused = false; });
  setInterval(() => { if (!rotPaused) showSlide(rotIndex + 1); }, 6500);

  document.querySelectorAll('[data-rot-act]').forEach(btn => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.rotAct || '';
      if (act.startsWith('nav:')) switchPage(act.slice(4));
      else if (act.startsWith('scroll:')) {
        document.getElementById(act.slice(7))?.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  // Formular materiale & Feedback & Upsell
  document.getElementById('portalMatForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('pmSubmitBtn');
    const msg = document.getElementById('pmMsg');
    btn.disabled = true; btn.textContent = 'Se trimite...';
    try {
      const r = await fetch(`/api/public/portal/${encodeURIComponent(TOKEN)}/materials`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cui: document.getElementById('pmCui').value.trim(),
          schedule: document.getElementById('pmSchedule').value.trim(),
          whatsappDedicated: document.getElementById('pmWaDedicated').value.trim(),
          calendarEmail: document.getElementById('pmCalEmail').value.trim(),
          servicesText: document.getElementById('pmServices').value.trim(),
          notes: document.getElementById('pmNotes').value.trim()
        })
      });
      const d = await r.json();
      if (!r.ok || !d.success) throw new Error(d.error || 'Eroare salvare');
      msg.style.color = '#166534';
      msg.textContent = '✓ Materialele au fost salvate și echipa a fost notificată instant!';
    } catch (err) {
      msg.style.color = '#991B1B'; msg.textContent = err.message;
    }
    btn.disabled = false; btn.textContent = 'Trimite în Studio →';
  });

  document.querySelectorAll('[data-rate-stars]').forEach(b => {
    b.addEventListener('click', async () => {
      const stars = Number(b.dataset.rateStars);
      const msg = document.getElementById('rateMsg');
      try {
        const r = await fetch(`/api/public/portal/${encodeURIComponent(TOKEN)}/feedback`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stars })
        });
        const d = await r.json();
        if (r.ok && d.success && msg) {
          msg.style.color = '#166534';
          msg.textContent = stars >= 4
            ? `Mulțumim pentru cele ${stars}★! Ne ajută enorm o recenzie scurtă pe Google Maps.`
            : 'Mulțumim sincer pentru feedback — echipa a primit alerta și revine azi la tine.';
        }
      } catch {}
    });
  });

  document.querySelectorAll('[data-req-upsell]').forEach(b => {
    b.addEventListener('click', async () => {
      b.disabled = true; b.textContent = 'Trimis ✓';
      const msg = b.closest('.card')?.querySelector('.msg') || document.getElementById('upMsg');
      try {
        const r = await fetch(`/api/public/portal/${encodeURIComponent(TOKEN)}/upsell`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ serviceId: b.dataset.reqUpsell, serviceName: b.dataset.reqName })
        });
        const d = await r.json();
        if (r.ok && d.success && msg) {
          msg.style.color = '#166534';
          msg.textContent = `✓ Solicitarea pentru „${b.dataset.reqName}” a fost înregistrată! Te contactăm azi.`;
        }
      } catch {}
    });
  });

  // =========================================================================
  // 3. MARKETING — EDITOR SITE LIVE DIRECT ÎN CONT + WHATSAPP
  // =========================================================================
  function getSiteEditorData() {
    return {
      heroTitle: document.getElementById('msHeroTitle')?.value.trim() || BOOT.numeFirma,
      heroSubtitle: document.getElementById('msHeroSub')?.value.trim() || '',
      ctaText: document.getElementById('msCta')?.value.trim() || 'Contactează-ne',
      accentColor: document.getElementById('msColor')?.value || '#141414',
      phone: document.getElementById('msPhone')?.value.trim() || '',
      schedule: document.getElementById('msSchedule')?.value.trim() || '',
      address: document.getElementById('msAddress')?.value.trim() || '',
      servicesText: document.getElementById('msServices')?.value.trim() || ''
    };
  }

  function renderLiveSitePreview() {
    const frame = document.getElementById('msPreviewFrame');
    if (!frame) return;
    const d = getSiteEditorData();
    const lines = d.servicesText.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    const cardsHtml = lines.map(line => {
      const parts = line.split(/\s+[—–-]\s+/);
      return `<div style="border:1px solid #e4e4e7;padding:12px 14px;background:#fff;display:flex;justify-content:space-between;gap:8px"><strong>${esc(parts[0])}</strong><span style="font-weight:700;color:${esc(d.accentColor)}">${esc(parts[1] || '')}</span></div>`;
    }).join('');
    const digits = d.phone.replace(/\D/g, '');
    const wa = digits.length >= 9 ? `https://wa.me/${digits.startsWith('0') ? '4' + digits : digits}` : '#';
    frame.srcdoc = `<!DOCTYPE html><html lang="ro"><head><meta charset="UTF-8"><style>
      *{box-sizing:border-box;margin:0;padding:0}body{font-family:Inter,Arial,sans-serif;color:#141414;background:#faf9f7;line-height:1.5}
      header{padding:16px 22px;background:#fff;border-bottom:1px solid #e4e4e7;display:flex;justify-content:space-between;align-items:center}
      .hero{padding:36px 22px;background:#fff;border-bottom:1px solid #e4e4e7}
      .hero h1{font-size:26px;margin-bottom:8px;letter-spacing:-0.02em}
      .btn{display:inline-block;margin-top:14px;padding:10px 18px;background:${esc(d.accentColor)};color:#fff;text-decoration:none;font-size:13px;font-weight:600}
      .sec{padding:24px 22px}.list{display:flex;flex-direction:column;gap:8px;margin-top:10px}
      footer{padding:16px 22px;background:#141414;color:#d4d4d8;font-size:12px;margin-top:16px}
    </style></head><body>
      <header><strong>${esc(BOOT.numeFirma)}</strong><span style="font-size:12px;color:#666">${esc(d.phone)}</span></header>
      <section class="hero">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:.12em;color:${esc(d.accentColor)};margin-bottom:6px">${esc(BOOT.domeniu || 'Prezentare Oficială')}</div>
        <h1>${esc(d.heroTitle)}</h1>
        <p style="font-size:14px;color:#52525b">${esc(d.heroSubtitle)}</p>
        <a class="btn" href="${esc(wa)}" target="_blank">${esc(d.ctaText)} →</a>
      </section>
      <section class="sec">
        <h2 style="font-size:16px;text-transform:uppercase;letter-spacing:.08em">Servicii &amp; Tarife</h2>
        <div class="list">${cardsHtml || '<div style="font-size:13px;color:#666">Adaugă servicii în stânga...</div>'}</div>
      </section>
      <footer>
        <div><strong>${esc(BOOT.numeFirma)}</strong> · CUI ${esc(BOOT.cui || '—')}</div>
        <div style="margin-top:4px">${esc(d.address)} · ${esc(d.schedule)} · Tel: ${esc(d.phone)}</div>
      </footer>
    </body></html>`;
  }

  ['msHeroTitle', 'msHeroSub', 'msCta', 'msColor', 'msPhone', 'msSchedule', 'msAddress', 'msServices'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', renderLiveSitePreview);
  });
  renderLiveSitePreview();

  document.getElementById('btnSiteSaveDirect')?.addEventListener('click', async () => {
    const btn = document.getElementById('btnSiteSaveDirect');
    const msg = document.getElementById('msSaveMsg');
    btn.disabled = true; btn.textContent = 'Se salvează...';
    try {
      const r = await fetch(`/api/public/portal/${encodeURIComponent(TOKEN)}/site-edit`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(getSiteEditorData())
      });
      const d = await r.json();
      if (!r.ok || !d.success) throw new Error(d.error || 'Eroare salvare site');
      msg.style.color = '#166534';
      msg.innerHTML = `✓ Site actualizat și publicat! ${d.liveSiteUrl ? `<a href="${esc(d.liveSiteUrl)}" target="_blank" style="color:#166534;font-weight:700">Deschide site live ↗</a>` : ''}`;
    } catch (err) {
      msg.style.color = '#991B1B'; msg.textContent = err.message;
    }
    btn.disabled = false; btn.textContent = '✓ Salvează & Publică Site-ul';
  });

  // WhatsApp Marketing
  function recalcWa() {
    const digits = (document.getElementById('cdWaPhone')?.value || '').replace(/\D/g, '');
    const wa = digits.startsWith('0') ? '4' + digits : digits;
    const txt = document.getElementById('cdWaText')?.value.trim() || '';
    const url = wa.length >= 10 ? `https://wa.me/${wa}${txt ? '?text=' + encodeURIComponent(txt) : ''}` : 'Introdu un număr valid';
    const out = document.getElementById('cdWaLinkOut');
    const a = document.getElementById('btnCdTestWaLink');
    if (out) out.value = url;
    if (a) a.href = wa.length >= 10 ? url : '#';
  }
  ['cdWaPhone', 'cdWaText'].forEach(id => document.getElementById(id)?.addEventListener('input', recalcWa));
  recalcWa();
  document.getElementById('btnCdCopyWaLink')?.addEventListener('click', () => {
    const v = document.getElementById('cdWaLinkOut')?.value || '';
    if (v.startsWith('http')) navigator.clipboard?.writeText(v);
  });
  const quickMsgs = [
    { t: 'Confirmare programare / comandă', m: `Bună ziua! Vă confirmăm programarea / comanda la ${BOOT.numeFirma}. Dacă intervine ceva, vă rugăm să ne anunțați din timp.` },
    { t: 'Solicitare recenzie Google', m: `Bună ziua! Vă mulțumim că ați ales ${BOOT.numeFirma}! Ne-ar ajuta mult o recenzie scurtă de 10 secunde pe Google Maps.` },
    { t: 'Reminder prietenos factură scadentă', m: `Bună ziua! Un scurt reminder din partea ${BOOT.numeFirma} privind factura scadentă. Ne puteți confirma data plății? Mulțumim!` }
  ];
  const qBox = document.getElementById('cdQuickMsgs');
  if (qBox) {
    qBox.innerHTML = quickMsgs.map((q, i) => `
      <div style="background:var(--soft);border:1px solid var(--hair);padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <div><strong style="font-size:12.5px">${esc(q.t)}</strong><div style="font-size:12px;color:var(--muted);margin-top:2px">${esc(q.m)}</div></div>
        <button type="button" class="btn btn-out btn-sm" data-copy-qm="${i}">Copiază</button>
      </div>`).join('');
    qBox.querySelectorAll('[data-copy-qm]').forEach(b => {
      b.addEventListener('click', () => {
        navigator.clipboard?.writeText(quickMsgs[Number(b.dataset.copyQm)].m);
        b.textContent = 'Copiat ✓';
        setTimeout(() => { b.textContent = 'Copiază'; }, 1400);
      });
    });
  }

  // =========================================================================
  // 4A. STUDIO — PHOTO EDITOR (RANDARE HD .PNG DIRECT ÎN BROWSER)
  // =========================================================================
  let peImg = null;

  function drawCover(ctx, img, w, h, zoom = 1) {
    const ir = img.width / img.height;
    const cr = w / h;
    let dw, dh;
    if (ir > cr) { dh = h * zoom; dw = dh * ir; }
    else { dw = w * zoom; dh = dw / ir; }
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }

  function renderPhotoEditor() {
    const canvas = document.getElementById('peCanvas');
    if (!canvas) return;
    const fmtStr = document.getElementById('peFormat')?.value || '1080x1080';
    const [W, H] = fmtStr.split('x').map(Number);
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    const br = Number(document.getElementById('peBright')?.value || 100);
    const co = Number(document.getElementById('peContrast')?.value || 100);
    const sa = Number(document.getElementById('peSat')?.value || 100);
    const preset = document.getElementById('pePreset')?.value || 'none';
    const setV = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setV('peBrVal', br); setV('peCoVal', co); setV('peSatVal', sa);

    let filter = `brightness(${br}%) contrast(${co}%) saturate(${sa}%)`;
    if (preset === 'bw') filter += ' grayscale(100%) contrast(115%)';
    else if (preset === 'warm') filter += ' sepia(24%) saturate(118%)';
    else if (preset === 'editorial') filter += ' contrast(108%) saturate(88%)';
    else if (preset === 'vivid') filter += ' contrast(120%) saturate(135%)';

    ctx.save();
    ctx.filter = filter;
    if (peImg) {
      drawCover(ctx, peImg, W, H, 1);
    } else {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#E8E5E0');
      grad.addColorStop(1, '#CFC9BF');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(20,20,20,0.12)';
      ctx.lineWidth = 3;
      ctx.strokeRect(W * 0.08, H * 0.08, W * 0.84, H * 0.84);
      ctx.fillStyle = 'rgba(20,20,20,0.35)';
      ctx.font = `500 ${Math.round(W * 0.032)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('ÎNCARCĂ O POZĂ DIN STÂNGA PENTRU EDITARE HD', W / 2, H * 0.48);
    }
    ctx.restore();

    // Text overlay
    const title = document.getElementById('peTitle')?.value.trim() || '';
    const sub = document.getElementById('peSub')?.value.trim() || '';
    const pos = document.getElementById('pePos')?.value || 'bottom';
    const ov = document.getElementById('peOverlay')?.value || 'dark';
    if (title || sub) {
      const bandH = Math.round(H * 0.2);
      const bandY = pos === 'top' ? 0 : (pos === 'center' ? Math.round((H - bandH) / 2) : H - bandH);
      if (ov === 'dark') {
        ctx.fillStyle = 'rgba(20,20,20,0.78)';
        ctx.fillRect(0, bandY, W, bandH);
      } else if (ov === 'light') {
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.fillRect(0, bandY, W, bandH);
      }
      ctx.fillStyle = ov === 'light' ? '#141414' : '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = `600 ${Math.round(W * 0.052)}px "Barlow Condensed", Inter, sans-serif`;
      ctx.fillText(title.toUpperCase(), W / 2, bandY + Math.round(bandH * 0.48));
      if (sub) {
        ctx.font = `400 ${Math.round(W * 0.028)}px Inter, sans-serif`;
        ctx.fillStyle = ov === 'light' ? '#52525b' : '#e4e4e7';
        ctx.fillText(sub, W / 2, bandY + Math.round(bandH * 0.76));
      }
    }
  }

  document.getElementById('peFile')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => { peImg = img; renderPhotoEditor(); };
    img.src = URL.createObjectURL(file);
  });
  ['peFormat', 'pePreset', 'peBright', 'peContrast', 'peSat', 'peTitle', 'peSub', 'pePos', 'peOverlay'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', renderPhotoEditor);
    document.getElementById(id)?.addEventListener('change', renderPhotoEditor);
  });
  document.getElementById('btnPeDownload')?.addEventListener('click', () => {
    const canvas = document.getElementById('peCanvas');
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `atelier-photo-${Date.now()}.png`;
    a.click();
  });

  // =========================================================================
  // 4B. STUDIO — PRODUCT PLACEMENT (SCENĂ EDITORIALĂ + ELIMINARE FUNDAL ALB)
  // =========================================================================
  let ppBgImg = null;
  let ppProdImg = null;

  function makeCleanProductCanvas(img, removeWhite) {
    const off = document.createElement('canvas');
    off.width = img.width; off.height = img.height;
    const octx = off.getContext('2d');
    octx.drawImage(img, 0, 0);
    if (removeWhite) {
      const idata = octx.getImageData(0, 0, off.width, off.height);
      const px = idata.data;
      for (let i = 0; i < px.length; i += 4) {
        if (px[i] > 236 && px[i + 1] > 236 && px[i + 2] > 236) {
          px[i + 3] = 0;
        }
      }
      octx.putImageData(idata, 0, 0);
    }
    return off;
  }

  function renderProductPlacement() {
    const canvas = document.getElementById('ppCanvas');
    if (!canvas) return;
    const W = 1080, H = 1080;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const scene = document.getElementById('ppScene')?.value || 'stone';

    // 1. Fundal scenă editorială
    if (ppBgImg && scene === 'custom') {
      drawCover(ctx, ppBgImg, W, H, 1);
    } else if (ppBgImg && document.getElementById('ppBgFile')?.files?.length) {
      drawCover(ctx, ppBgImg, W, H, 1);
    } else {
      const palettes = {
        stone: ['#EAE6DF', '#D6D0C6', '#C2BBB0'],
        marble: ['#F7F5F0', '#E7E2D8', '#D3CCC0'],
        dark: ['#1E1E21', '#121214', '#26262A'],
        beige: ['#F2ECE1', '#DFD5C5', '#CBBFA9']
      };
      const pal = palettes[scene] || palettes.stone;
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, pal[0]); g.addColorStop(0.68, pal[1]); g.addColorStop(1, pal[2]);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // Podium minimalist arhitectural
      ctx.fillStyle = scene === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.52)';
      ctx.fillRect(W * 0.14, H * 0.68, W * 0.72, H * 0.18);
      ctx.strokeStyle = scene === 'dark' ? 'rgba(255,255,255,0.16)' : 'rgba(20,20,20,0.12)';
      ctx.lineWidth = 2;
      ctx.strokeRect(W * 0.14, H * 0.68, W * 0.72, H * 0.18);
    }

    // 2. Produs plasat
    const pxPct = Number(document.getElementById('ppX')?.value || 50);
    const pyPct = Number(document.getElementById('ppY')?.value || 54);
    const scPct = Number(document.getElementById('ppScale')?.value || 52);
    const shVal = Number(document.getElementById('ppShadow')?.value || 35);
    const rmWhite = Boolean(document.getElementById('ppRemoveWhite')?.checked);
    document.getElementById('ppXVal').textContent = pxPct;
    document.getElementById('ppYVal').textContent = pyPct;
    document.getElementById('ppScaleVal').textContent = scPct;
    document.getElementById('ppShVal').textContent = shVal;

    if (ppProdImg) {
      const cleanProd = makeCleanProductCanvas(ppProdImg, rmWhite);
      const maxDim = W * (scPct / 100);
      const ratio = Math.min(maxDim / cleanProd.width, maxDim / cleanProd.height);
      const pw = cleanProd.width * ratio;
      const ph = cleanProd.height * ratio;
      const cx = W * (pxPct / 100);
      const cy = H * (pyPct / 100);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.42)';
      ctx.shadowBlur = shVal;
      ctx.shadowOffsetY = Math.round(shVal * 0.45);
      ctx.drawImage(cleanProd, cx - pw / 2, cy - ph / 2, pw, ph);
      ctx.restore();
    } else {
      ctx.fillStyle = scene === 'dark' ? 'rgba(255,255,255,0.45)' : 'rgba(20,20,20,0.4)';
      ctx.font = '500 28px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ÎNCARCĂ POZA PRODUSULUI / LOGO-ULUI', W / 2, H * 0.52);
    }

    // 3. Semnătură brand + Etichetă produs
    ctx.fillStyle = scene === 'dark' ? '#fff' : '#141414';
    ctx.font = '600 28px "Barlow Condensed", Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(BOOT.numeFirma.toUpperCase(), 54, 72);

    const lbl = document.getElementById('ppLabel')?.value.trim() || '';
    if (lbl) {
      ctx.font = '600 34px "Barlow Condensed", Inter, sans-serif';
      const tw = ctx.measureText(lbl.toUpperCase()).width + 52;
      ctx.fillStyle = '#141414';
      ctx.fillRect(W - tw - 48, H - 118, tw, 68);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(lbl.toUpperCase(), W - 48 - tw / 2, H - 72);
    }
  }

  document.getElementById('ppBgFile')?.addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const img = new Image();
    img.onload = () => { ppBgImg = img; document.getElementById('ppScene').value = 'custom'; renderProductPlacement(); };
    img.src = URL.createObjectURL(f);
  });
  document.getElementById('ppProdFile')?.addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const img = new Image();
    img.onload = () => { ppProdImg = img; renderProductPlacement(); };
    img.src = URL.createObjectURL(f);
  });
  ['ppScene', 'ppRemoveWhite', 'ppX', 'ppY', 'ppScale', 'ppShadow', 'ppLabel'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', renderProductPlacement);
    document.getElementById(id)?.addEventListener('change', renderProductPlacement);
  });
  document.getElementById('btnPpDownload')?.addEventListener('click', () => {
    const canvas = document.getElementById('ppCanvas');
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `atelier-product-placement-${Date.now()}.png`;
    a.click();
  });

  // =========================================================================
  // 4C. STUDIO — VIDEO CREATOR & RENDERER (.WEBM 30 FPS DIRECT ÎN BROWSER)
  // =========================================================================
  let vdImages = [];
  let vdRaf = null;

  function getVdScenes() {
    return [
      { tag: '01 / ATELIER STUDIO', text: document.getElementById('vdHook')?.value.trim() || BOOT.numeFirma },
      { tag: '02 / DE CE NOI', text: document.getElementById('vdBody')?.value.trim() || 'Servicii rapide și clare' },
      { tag: '03 / CONTACT RAPID', text: document.getElementById('vdCta')?.value.trim() || BOOT.telefon }
    ];
  }

  function wrapLines(ctx, text, maxW) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; }
      else cur = test;
    }
    if (cur) lines.push(cur);
    return lines.slice(0, 4);
  }

  function drawVideoFrame(sceneIdx, prog) {
    const canvas = document.getElementById('vdCanvas');
    if (!canvas) return;
    const [W, H] = (document.getElementById('vdFormat')?.value || '720x1280').split('x').map(Number);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const ctx = canvas.getContext('2d');
    const accent = document.getElementById('vdAccent')?.value || '#141414';
    const scenes = getVdScenes();
    const sc = scenes[sceneIdx % scenes.length];

    // Fundal (poză cu zoom Ken Burns sau gradient minimalist animat)
    const img = vdImages.length ? vdImages[sceneIdx % vdImages.length] : null;
    if (img) {
      drawCover(ctx, img, W, H, 1.0 + prog * 0.09);
      ctx.fillStyle = 'rgba(14,14,16,0.52)';
      ctx.fillRect(0, 0, W, H);
    } else {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, sceneIdx % 2 === 0 ? '#141414' : '#232220');
      g.addColorStop(1, accent);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    // Cadru minimalist + text animat
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, W - 72, H - 72);

    const alpha = Math.min(1, prog * 3.5);
    const slideY = (1 - alpha) * 28;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = `600 ${Math.round(W * 0.032)}px "Barlow Condensed", Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(sc.tag, W / 2, H * 0.42 + slideY);

    ctx.fillStyle = '#ffffff';
    const fSize = Math.round(W * 0.072);
    ctx.font = `600 ${fSize}px "Barlow Condensed", Inter, sans-serif`;
    const lines = wrapLines(ctx, sc.text.toUpperCase(), W - 120);
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, W / 2, H * 0.5 + idx * (fSize * 1.15) + slideY);
    });
    ctx.restore();

    // Bară progres jos
    const totalProg = (sceneIdx + prog) / scenes.length;
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(54, H - 62, W - 108, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(54, H - 62, (W - 108) * totalProg, 6);
  }

  document.getElementById('vdFiles')?.addEventListener('change', (e) => {
    const files = Array.from(e.target.files || []).slice(0, 5);
    vdImages = [];
    files.forEach(f => {
      const img = new Image();
      img.onload = () => { vdImages.push(img); drawVideoFrame(0, 0.3); };
      img.src = URL.createObjectURL(f);
    });
  });

  function playVideoLoop(record = false) {
    if (vdRaf) cancelAnimationFrame(vdRaf);
    const canvas = document.getElementById('vdCanvas');
    const msg = document.getElementById('vdMsg');
    const secPerScene = Math.max(2, Math.min(6, Number(document.getElementById('vdSec')?.value) || 3));
    const totalMs = secPerScene * 3 * 1000;
    const start = performance.now();

    let recorder = null;
    const chunks = [];
    if (record) {
      if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
        if (msg) { msg.style.color = '#991B1B'; msg.textContent = 'Browserul nu suportă MediaRecorder — folosește Chrome/Edge.'; }
        return;
      }
      const stream = canvas.captureStream(30);
      recorder = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm' });
      recorder.ondataavailable = (ev) => { if (ev.data && ev.data.size) chunks.push(ev.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `atelier-video-${Date.now()}.webm`;
        a.click();
        if (msg) { msg.style.color = '#166534'; msg.textContent = `✓ Video randat și descărcat (${Math.round(blob.size / 1024)} KB .WEBM)!`; }
      };
      recorder.start();
      if (msg) { msg.style.color = '#141414'; msg.textContent = `🎬 Se randează video (${Math.round(totalMs / 1000)} sec)...`; }
    }

    const tick = (now) => {
      const elapsed = now - start;
      if (elapsed >= totalMs) {
        drawVideoFrame(2, 1);
        if (recorder && recorder.state === 'recording') recorder.stop();
        return;
      }
      const sceneIdx = Math.min(2, Math.floor(elapsed / (secPerScene * 1000)));
      const prog = (elapsed % (secPerScene * 1000)) / (secPerScene * 1000);
      drawVideoFrame(sceneIdx, prog);
      vdRaf = requestAnimationFrame(tick);
    };
    vdRaf = requestAnimationFrame(tick);
  }

  document.getElementById('btnVdPreview')?.addEventListener('click', () => playVideoLoop(false));
  document.getElementById('btnVdRender')?.addEventListener('click', () => playVideoLoop(true));
  ['vdFormat', 'vdHook', 'vdBody', 'vdCta', 'vdAccent'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', () => drawVideoFrame(0, 0.35));
    document.getElementById(id)?.addEventListener('change', () => drawVideoFrame(0, 0.35));
  });

  // =========================================================================
  // 5. APPS LAB — ACTE TIP, ANAF, LEGEA 72, ART. 460, TVA, FNUASS/ART. 78
  // =========================================================================
  const DOC_FIELDS = {
    'imputernicire': [
      { k: 'nume', l: 'Nume persoană împuternicită', p: 'Ex: Popescu Andrei' },
      { k: 'act_identitate', l: 'CI / Serie & Număr', p: 'Ex: CI seria VN nr. 123456' },
      { k: 'institutie', l: 'Instituție / Partener', p: 'Ex: Primăria / ANAF / Bancă' },
      { k: 'actiuni', l: 'Pentru ce este împuternicit', p: 'Ex: depunere și ridicare documente' },
      { k: 'valabila_pana', l: 'Valabilă până la data', p: 'Ex: 31.12.2026' }
    ],
    'adeverinta-salariat': [
      { k: 'nume', l: 'Nume salariat', p: 'Ex: Ionescu Maria' },
      { k: 'act_identitate', l: 'CI / CNP', p: 'Ex: CI seria VN nr. 654321' },
      { k: 'functie', l: 'Funcția', p: 'Ex: Consilier / Tehnician' },
      { k: 'data_angajare', l: 'Data angajării', p: 'Ex: 01.03.2024' },
      { k: 'durata_cim', l: 'Durată CIM', p: 'nedeterminată' },
      { k: 'scop', l: 'Îi servește la', p: 'Ex: medic / bancă / grădiniță' }
    ],
    'cerere-concediu': [
      { k: 'nume', l: 'Nume angajat', p: 'Ex: Ionescu Maria' },
      { k: 'functie', l: 'Funcția', p: 'Ex: Operator' },
      { k: 'nr_zile', l: 'Nr. zile lucrătoare', p: 'Ex: 5' },
      { k: 'perioada', l: 'Perioada', p: 'Ex: 10.01.2027 – 14.01.2027' },
      { k: 'inlocuitor', l: 'Înlocuitor', p: 'Ex: Popescu Elena' }
    ],
    'pv-predare-primire': [
      { k: 'nume', l: 'Nume / Firmă primitor', p: 'Ex: SC Client SRL' },
      { k: 'cui', l: 'CUI / CNP primitor', p: 'Ex: RO12345678' },
      { k: 'reprezentant', l: 'Reprezentant primitor', p: 'Ex: Ionescu Vlad' },
      { k: 'ce_se_preda', l: 'Ce se predă', p: 'Ex: Echipamente / acte / chei' },
      { k: 'stare', l: 'Starea la predare', p: 'Bună, conformă' }
    ],
    'oferta-comerciala': [
      { k: 'nume', l: 'Nume client / firmă', p: 'Ex: SC Beneficiar SRL' },
      { k: 'reprezentant', l: 'În atenția (persoană contact)', p: 'Ex: Director Popescu' },
      { k: 'descriere_oferta', l: 'Descriere servicii ofertate', p: 'Ex: Servicii complete conform cererii' },
      { k: 'pret', l: 'Preț total', p: 'Ex: 1.450 LEI' },
      { k: 'termen_livrare', l: 'Termen livrare', p: 'Ex: 3 zile lucrătoare' },
      { k: 'valabilitate_zile', l: 'Valabilitate ofertă (zile)', p: '15' }
    ],
    'notificare-plata': [
      { k: 'nume', l: 'Firmă / Client restant', p: 'Ex: SC Debitor SRL' },
      { k: 'adresa', l: 'Adresa debitorului', p: 'Ex: Str. Unirii nr. 10, Focșani' },
      { k: 'nr_factura', l: 'Număr factură', p: 'Ex: FAC-2026-108' },
      { k: 'data_factura', l: 'Data emiterii facturii', p: 'Ex: 15.10.2026' },
      { k: 'suma', l: 'Sumă restantă', p: 'Ex: 3.400 LEI' },
      { k: 'scadenta', l: 'Data scadenței', p: 'Ex: 30.10.2026' },
      { k: 'zile_plata', l: 'Termen plată (zile)', p: '5' },
      { k: 'firma_iban', l: 'IBAN-ul firmei tale', p: 'Ex: RO49 BTRL ...' },
      { k: 'firma_banca', l: 'Banca firmei tale', p: 'Ex: Banca Transilvania' }
    ],
    'notificare-legea-9': [
      { k: 'institutie', l: 'Instituție publică vizată', p: 'Ex: Primăria / DSP / ONRC' },
      { k: 'nr_dosar', l: 'Nr. dosar / solicitare', p: 'Ex: Dosar nr. 1420 / 2026' },
      { k: 'zile_raspuns', l: 'Termen răspuns (zile lucrătoare)', p: '5' }
    ],
    'ordin-deplasare': [
      { k: 'nume', l: 'Persoană delegată', p: 'Ex: Marinescu Vlad' },
      { k: 'functie', l: 'Funcția', p: 'Ex: Manager' },
      { k: 'act_identitate', l: 'CI / Serie & Număr', p: 'Ex: CI seria VN nr. 445566' },
      { k: 'destinatie', l: 'Destinație', p: 'Ex: București' },
      { k: 'perioada', l: 'Perioada', p: 'Ex: 24.12.2026 – 25.12.2026' },
      { k: 'scop', l: 'Scop', p: 'Ex: Întâlnire furnizori' },
      { k: 'transport', l: 'Mijloc transport', p: 'Ex: Auto firmă' }
    ],
    'acord-marketing': [
      { k: 'nume', l: 'Nume client', p: 'Ex: Georgescu Ana' },
      { k: 'telefon', l: 'Telefon', p: 'Ex: 07xx xxx xxx' },
      { k: 'email', l: 'Email', p: 'Ex: ana@email.ro' }
    ],
    'nota-informare-gdpr': [
      { k: 'nume', l: 'Nume client', p: 'Ex: Georgescu Ana' },
      { k: 'ani_pastrare', l: 'Durată păstrare (ani)', p: '5' }
    ]
  };

  function renderDocFields() {
    const key = document.getElementById('cdDocKey')?.value || 'imputernicire';
    const box = document.getElementById('cdDynamicFields');
    if (!box) return;
    box.innerHTML = (DOC_FIELDS[key] || []).map(f =>
      `<div class="field"><label>${esc(f.l)}</label><input type="text" data-cd-field="${esc(f.k)}" placeholder="${esc(f.p)}" /></div>`
    ).join('');
  }
  document.getElementById('cdDocKey')?.addEventListener('change', renderDocFields);
  renderDocFields();

  let lastDoc = { name: '', text: '' };
  document.getElementById('btnCdGenerate')?.addEventListener('click', async () => {
    const btn = document.getElementById('btnCdGenerate');
    const msg = document.getElementById('cdMsg');
    const values = {};
    document.querySelectorAll('[data-cd-field]').forEach(inp => { values[inp.dataset.cdField] = inp.value.trim(); });
    btn.disabled = true; btn.textContent = 'Se generează...';
    try {
      const r = await fetch(`/api/public/portal/${encodeURIComponent(TOKEN)}/render-doc`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: document.getElementById('cdDocKey').value,
          reprezentantFirma: document.getElementById('cdFirmRep').value.trim(),
          values
        })
      });
      const d = await r.json();
      if (!r.ok || !d.success) throw new Error(d.error || 'Eroare generare');
      lastDoc = { name: d.name, text: d.text };
      document.getElementById('cdOutputText').textContent = d.text;
      document.getElementById('cdOutputWrap').style.display = 'block';
      msg.style.color = '#166534'; msg.textContent = `✓ Act generat (Nr. ${d.nr}) — gata de printat PDF!`;
    } catch (err) { msg.style.color = '#991B1B'; msg.textContent = err.message; }
    btn.disabled = false; btn.textContent = 'Generează Act →';
  });
  document.getElementById('btnCdCopy')?.addEventListener('click', () => {
    if (lastDoc.text) { navigator.clipboard?.writeText(lastDoc.text); document.getElementById('cdMsg').textContent = '✓ Copiat!'; }
  });
  document.getElementById('btnCdPrint')?.addEventListener('click', () => {
    if (lastDoc.text) openPrintDoc(lastDoc.name, lastDoc.text);
  });

  // ANAF Check
  document.getElementById('btnCdAnafCheck')?.addEventListener('click', async () => {
    const btn = document.getElementById('btnCdAnafCheck');
    const out = document.getElementById('cdAnafOut');
    const cui = document.getElementById('cdAnafCui')?.value.trim();
    if (!cui) return;
    btn.disabled = true; btn.textContent = 'Verific...';
    out.innerHTML = '<div style="font-size:13px;color:var(--muted)">Se interoghează registrul oficial ANAF v9...</div>';
    try {
      const r = await fetch(`/api/public/portal/${encodeURIComponent(TOKEN)}/anaf-check`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cui })
      });
      const d = await r.json();
      if (!r.ok || !d.success) throw new Error(d.error || 'Eroare ANAF');
      const c = d.company;
      const badge = (c.inactive || c.isRadiat)
        ? '<span class="pill-bad">ATENȚIE: INACTIV / RADIAT (ART. 11)</span>'
        : '<span class="pill-ok">ACTIV FISCAL</span>';
      out.innerHTML = `<div style="border:1px solid var(--hair);padding:14px;background:var(--soft)">
        <div style="margin-bottom:8px">${badge} <strong style="margin-left:8px">${esc(c.name)}</strong> (CUI ${esc(c.cui)})</div>
        <div class="kv">
          <div><span>Plătitor TVA</span><strong>${c.vatPayer ? 'DA' : 'NU (Neplătitor)'}</strong></div>
          <div><span>TVA la încasare</span><strong>${c.vatOnCollection ? 'DA (la plată)' : 'NU'}</strong></div>
          <div><span>RO e-Factura</span><strong>${c.eFactura ? 'Înscris ✓' : 'Neînscris'}</strong></div>
          <div><span>Reg. Com. / Județ</span><strong>${esc(c.regCom || '—')} · ${esc(c.county || '')}</strong></div>
        </div>
        <div style="font-size:12px;color:var(--muted);margin-top:8px">${esc(c.address || '')}</div>
      </div>`;
    } catch (err) { out.innerHTML = `<div style="color:#991B1B;font-size:13px">${esc(err.message)}</div>`; }
    btn.disabled = false; btn.textContent = 'Verifică în ANAF →';
  });

  // Legea 72/2013 (Client Apps Lab)
  let lastCl72Notice = '';
  function buildCl72NoticeText() {
    const v = recalcL72();
    const debt = document.getElementById('cl72Debt')?.value.trim() || 'SC DEBITOR SRL';
    const debtCui = document.getElementById('cl72DebtCui')?.value.trim() || 'RO........';
    const invNo = document.getElementById('cl72InvNo')?.value.trim() || 'Factura restantă';
    const iban = document.getElementById('cl72Iban')?.value.trim() || 'RO00 XXXX XXXX XXXX XXXX XXXX';
    lastCl72Notice = [
      `SOMAȚIE COMERCIALĂ OFICIALĂ DE PLATĂ — LEGEA NR. 72/2013 (ORDONANȚĂ DE PLATĂ)`,
      `Temei legal: Legea nr. 72/2013 (Art. 3, Art. 8, Art. 10), OG nr. 13/2011 (Art. 3 alin. 2¹), Art. 1.014–1.025 CPC`,
      `Data emiterii: ${new Date().toLocaleDateString('ro-RO')}`,
      ``,
      `CREDITOR: ${BOOT.numeFirma} | CUI: ${BOOT.cui || '—'}${BOOT.adresa ? ' | Sediu: ' + BOOT.adresa : ''}`,
      `DEBITOR:  ${debt} | CUI: ${debtCui}`,
      ``,
      `Prin prezenta vă somăm oficial să achitați în termen de 15 zile calendaristice (Art. 1.015 CPC) suma totală de ${fmt2(v.total)} LEI:`,
      `- Factura ${invNo} — Debit principal (${v.days} zile întârziere): ${fmt2(v.sum)} LEI`,
      `- Daune-interese minimale fixe Art. 10 Legea 72/2013 (40 EUR): ${fmt2(v.fixed40)} LEI`,
      `- Dobândă legală penalizatoare (BNR + 8% = 14,5%/an): ${fmt2(v.interest)} LEI`,
      `- TOTAL DE PLATĂ: ${fmt2(v.total)} LEI`,
      ``,
      `Plata se efectuează în contul IBAN: ${iban} (titular: ${BOOT.numeFirma}).`,
      `În lipsa plății integrale în termenul de 15 zile, vom demara procedura de Ordonanță de Plată (Art. 1.014 CPC) cu solicitarea cheltuielilor de judecată și executare.`,
      ``,
      `Cu stimă,`,
      `${BOOT.numeFirma} — Semnătura: ..............................`
    ].join('\n');
    return { debt, text: lastCl72Notice };
  }

  function recalcL72() {
    const sum = Math.max(0, Number(document.getElementById('cl72Sum')?.value) || 0);
    const days = Math.max(0, Number(document.getElementById('cl72Days')?.value) || 0);
    const fixed40 = days > 0 ? 40 * 4.977 : 0;
    const interest = sum * (0.145 / 365) * days;
    const total = sum + fixed40 + interest;
    const out = document.getElementById('cl72Out');
    if (out) {
      out.innerHTML = `
        <div><span>Debit Principal</span><strong>${fmt2(sum)} LEI</strong></div>
        <div><span>Daune Minime Art. 10 (40€)</span><strong style="color:#166534">+${fmt2(fixed40)} LEI</strong></div>
        <div><span>Dobândă Penalizatoare (14,5%/an)</span><strong style="color:#166534">+${fmt2(interest)} LEI</strong></div>
        <div><span>TOTAL DE RECUPERAT</span><strong style="color:#166534">${fmt2(total)} LEI</strong></div>`;
    }
    return { sum, days, fixed40, interest, total };
  }
  ['cl72Sum', 'cl72Days', 'cl72Debt', 'cl72DebtCui', 'cl72InvNo', 'cl72Iban'].forEach(id => document.getElementById(id)?.addEventListener('input', recalcL72));
  recalcL72();

  document.getElementById('btnCl72Gen')?.addEventListener('click', () => {
    const built = buildCl72NoticeText();
    const pv = document.getElementById('cl72Preview');
    const wrap = document.getElementById('cl72PreviewWrap');
    const msg = document.getElementById('cl72Msg');
    if (pv) pv.textContent = built.text;
    if (wrap) wrap.style.display = 'block';
    if (msg) { msg.style.color = '#166534'; msg.textContent = '✓ Somație Legea 72/2013 generată — gata de copiat sau printat PDF!'; }
  });
  document.getElementById('btnCl72Copy')?.addEventListener('click', () => {
    const built = buildCl72NoticeText();
    navigator.clipboard?.writeText(built.text);
    const msg = document.getElementById('cl72Msg');
    if (msg) { msg.style.color = '#166534'; msg.textContent = '✓ Somația a fost copiată în clipboard!'; }
  });
  document.getElementById('btnCl72Print')?.addEventListener('click', () => {
    const built = buildCl72NoticeText();
    const pv = document.getElementById('cl72Preview');
    const wrap = document.getElementById('cl72PreviewWrap');
    if (pv) pv.textContent = built.text;
    if (wrap) wrap.style.display = 'block';
    openPrintDoc(`Somație Legea 72/2013 — ${built.debt}`, built.text);
  });

  // Art. 460 (5% -> 1.3%)
  function recalc460() {
    const val = Math.max(0, Number(document.getElementById('cl460Val')?.value) || 0);
    const norm = Math.max(0.2, Number(document.getElementById('cl460Norm')?.value) || 1.3);
    const pen = Math.max(norm, Number(document.getElementById('cl460Pen')?.value) || 5.0);
    const tPen = val * pen / 100, tNorm = val * norm / 100, save = tPen - tNorm;
    const out = document.getElementById('cl460Out');
    if (out) {
      out.innerHTML = `
        <div><span>Impozit penalizat (${pen}%)</span><strong style="color:#991B1B">${fmt(tPen)} LEI/an</strong></div>
        <div><span>Impozit normal cu ANEVAR (${norm}%)</span><strong>${fmt(tNorm)} LEI/an</strong></div>
        <div><span>ECONOMIE ANUALĂ</span><strong style="color:#166534">+${fmt(save)} LEI/an</strong></div>
        <div><span>ECONOMIE PE 5 ANI</span><strong style="color:#166534">+${fmt(save * 5)} LEI</strong></div>`;
    }
  }
  ['cl460Val', 'cl460Norm', 'cl460Pen'].forEach(id => document.getElementById(id)?.addEventListener('input', recalc460));
  recalc460();

  // TVA & Adaos
  function recalcTva() {
    const sum = Math.max(0, Number(document.getElementById('cdTvaSum')?.value) || 0);
    const rate = Math.max(0, Number(document.getElementById('cdTvaRate')?.value) || 0);
    const dir = document.getElementById('cdTvaDir')?.value || 'add';
    const mk = Math.max(0, Number(document.getElementById('cdMarkup')?.value) || 0);
    const fara = dir === 'add' ? sum : sum / (1 + rate / 100);
    const cu = dir === 'add' ? sum * (1 + rate / 100) : sum;
    const tva = cu - fara;
    const cuMk = fara * (1 + mk / 100) * (1 + rate / 100);
    const out = document.getElementById('cdTvaOut');
    if (out) {
      out.innerHTML = `
        <div><span>Fără TVA</span><strong>${fmt2(fara)} LEI</strong></div>
        <div><span>TVA (${rate}%)</span><strong>${fmt2(tva)} LEI</strong></div>
        <div><span>Cu TVA</span><strong>${fmt2(cu)} LEI</strong></div>
        <div><span>Preț vânzare (+${mk}% adaos, cu TVA)</span><strong style="color:#166534">${fmt2(cuMk)} LEI</strong></div>`;
    }
  }
  ['cdTvaSum', 'cdTvaRate', 'cdTvaDir', 'cdMarkup'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', recalcTva);
    document.getElementById(id)?.addEventListener('change', recalcTva);
  });
  recalcTva();

  // FNUASS & Art. 78
  const fnDateEl = document.getElementById('clFnDate');
  if (fnDateEl && !fnDateEl.value) fnDateEl.value = new Date(Date.now() - 72 * 86400000).toISOString().slice(0, 10);
  function recalcHr() {
    const dt = document.getElementById('clFnDate')?.value;
    const fSum = Number(document.getElementById('clFnSum')?.value) || 0;
    const fnOut = document.getElementById('clFnOut');
    if (dt && fnOut) {
      const diff = Math.floor((Date.now() - new Date(dt).getTime()) / 86400000);
      const left = 90 - diff;
      fnOut.innerHTML = left < 0
        ? `<span class="pill-bad">EXPIRAT (${Math.abs(left)} zile peste pragul de 90z)</span>`
        : (left <= 15
          ? `<span class="pill-bad">URGENT: Mai ai doar ${left} zile să ceri ${fmt(fSum)} LEI de la CAS!</span>`
          : `<span class="pill-ok">În termen: mai ai ${left} zile din pragul de 90 zile (${fmt(fSum)} LEI).</span>`);
    }
    const emp = Math.max(0, Number(document.getElementById('cl78Emp')?.value) || 0);
    const wage = Math.max(2000, Number(document.getElementById('cl78Wage')?.value) || 4050);
    const out78 = document.getElementById('cl78Out');
    if (out78) {
      if (emp < 50) out78.innerHTML = '<span class="pill-ok">Sub 50 angajați: 0 LEI taxă Fond Handicap.</span>';
      else {
        const yTax = Math.round(emp * 0.04 * wage * 12);
        const yUpa = Math.round(yTax * 0.5);
        out78.innerHTML = `Taxă stat: <strong>${fmt(yTax)} LEI/an</strong> → <strong style="color:#166534">${fmt(yUpa)} LEI/an (50%)</strong> redirecționabil legal prin Unități Protejate (Art. 78).`;
      }
    }
  }
  ['clFnDate', 'clFnSum', 'cl78Emp', 'cl78Wage'].forEach(id => document.getElementById(id)?.addEventListener('input', recalcHr));
  recalcHr();

  // =========================================================================
  // 6. CONTUL MEU — INFORMAȚII, ASOCIAZĂ EMAIL, SCHIMBĂ PAROLA, ȘTERGE CONTUL
  // =========================================================================
  document.getElementById('acctInfoForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('acInfoMsg');
    try {
      const r = await fetch(`/api/public/portal/${encodeURIComponent(TOKEN)}/account/profile`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          numeFirma: document.getElementById('acFirm').value.trim(),
          cui: document.getElementById('acCui').value.trim(),
          persoanaContact: document.getElementById('acContact').value.trim(),
          telefon: document.getElementById('acPhone').value.trim(),
          domeniu: document.getElementById('acDomain').value.trim(),
          adresa: document.getElementById('acAddr').value.trim()
        })
      });
      const d = await r.json();
      if (!r.ok || !d.success) throw new Error(d.error || 'Eroare salvare');
      document.getElementById('cpTopFirmName').textContent = d.client.numeFirma;
      msg.style.color = '#166534'; msg.textContent = '✓ Informațiile contului au fost actualizate!';
    } catch (err) { msg.style.color = '#991B1B'; msg.textContent = err.message; }
  });

  document.getElementById('acctEmailForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('acEmailMsg');
    try {
      const r = await fetch(`/api/public/portal/${encodeURIComponent(TOKEN)}/account/email`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: document.getElementById('acEmail').value.trim() })
      });
      const d = await r.json();
      if (!r.ok || !d.success) throw new Error(d.error || 'Eroare asociere email');
      document.getElementById('cpDdEmail').textContent = d.email;
      msg.style.color = '#166534'; msg.textContent = `✓ Adresa ${d.email} a fost asociată contului tău!`;
    } catch (err) { msg.style.color = '#991B1B'; msg.textContent = err.message; }
  });

  document.getElementById('acctPassForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('acPassMsg');
    const oldPassword = document.getElementById('acOldPass').value.trim();
    const newPassword = document.getElementById('acNewPass').value.trim();
    const confirmPassword = document.getElementById('acNewPass2').value.trim();
    if (newPassword !== confirmPassword) {
      msg.style.color = '#991B1B'; msg.textContent = 'Parola nouă și confirmarea nu coincid.';
      return;
    }
    try {
      const r = await fetch(`/api/public/portal/${encodeURIComponent(TOKEN)}/account/password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPassword, newPassword })
      });
      const d = await r.json();
      if (!r.ok || !d.success) throw new Error(d.error || 'Eroare schimbare parolă');
      e.target.reset();
      msg.style.color = '#166534'; msg.textContent = '✓ Parola / codul de acces a fost actualizat!';
    } catch (err) { msg.style.color = '#991B1B'; msg.textContent = err.message; }
  });

  document.getElementById('acctDeleteForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('acDelMsg');
    const password = document.getElementById('acDelPass').value.trim();
    const confirmWord = document.getElementById('acDelConfirm').value.trim().toUpperCase();
    if (confirmWord !== 'STERGE') {
      msg.style.color = '#991B1B'; msg.textContent = 'Scrie exact cuvântul STERGE pentru a confirma.';
      return;
    }
    try {
      const r = await fetch(`/api/public/portal/${encodeURIComponent(TOKEN)}/account/delete`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, confirmWord })
      });
      const d = await r.json();
      if (!r.ok || !d.success) throw new Error(d.error || 'Eroare ștergere cont');
      msg.style.color = '#166534'; msg.textContent = 'Contul a fost șters. Redirecționare...';
      setTimeout(() => { location.href = '/client'; }, 1000);
    } catch (err) { msg.style.color = '#991B1B'; msg.textContent = err.message; }
  });
})();
