// Generator de site HTML complet autonom (responsive, SEO, GDPR/ANPC conform RO, module interactive)

(function () {
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeUrl(url) {
    const raw = String(url || '').trim();
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw)) return raw;
    if (/^[\w.-]+\.[a-z]{2,}/i.test(raw)) return 'https://' + raw;
    return '';
  }

  function cleanPhone(phone) {
    return String(phone || '').replace(/[^\d+]/g, '');
  }

  function getInitials(name) {
    const parts = String(name || 'AW').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'AW';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function getFontsConfig(fontStyle) {
    if (fontStyle === 'editorial') {
      return {
        importUrl: 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Playfair+Display:wght@600;700&display=swap',
        heading: "'Playfair Display', Georgia, serif",
        body: "'DM Sans', system-ui, -apple-system, sans-serif"
      };
    }
    if (fontStyle === 'tehnic') {
      return {
        importUrl: 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600&family=Space+Grotesk:wght@400;500;600;700&display=swap',
        heading: "'Space Grotesk', system-ui, sans-serif",
        body: "'Space Grotesk', system-ui, sans-serif"
      };
    }
    return {
      importUrl: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap',
      heading: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
      body: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
    };
  }

  function getRadiusConfig(radiusStyle) {
    if (radiusStyle === 'drept') return { card: '4px', btn: '4px', pill: '6px' };
    if (radiusStyle === 'moale') return { card: '24px', btn: '999px', pill: '999px' };
    return { card: '14px', btn: '10px', pill: '999px' };
  }

  const DEFAULT_SECTION_ORDER = ['hero', 'statistici', 'servicii', 'despre', 'galerie', 'programari', 'recenzii', 'faq', 'contact'];

  function renderCustomBlockHtml(blk) {
    if (!blk || !blk.id) return '';
    const align = blk.align === 'center' ? 'text-align:center;margin-left:auto;margin-right:auto;' : '';
    const imgHtml = blk.imageUrl ? `<div style="margin-top:20px;border-radius:var(--r-card);overflow:hidden;border:1px solid var(--border)"><img src="${esc(blk.imageUrl)}" alt="${esc(blk.title || '')}" style="width:100%;max-height:420px;object-fit:cover;display:block" /></div>` : '';
    const btnHtml = blk.btnText ? `<div style="margin-top:18px"><a href="${esc(blk.btnUrl || '#contact')}" class="btn-main">${esc(blk.btnText)}</a></div>` : '';
    return `
      <section class="section" id="sec-${esc(blk.id)}">
        <div class="container">
          <div style="max-width:780px;${align}">
            ${blk.eyebrow ? `<span class="eyebrow">${esc(blk.eyebrow)}</span>` : ''}
            <h2 style="font-family:var(--f-head);font-size:clamp(24px,3.2vw,34px);margin:8px 0 12px">${esc(blk.title || 'Secțiune nouă')}</h2>
            <p style="color:var(--muted);font-size:15.5px;line-height:1.7;white-space:pre-line">${esc(blk.body || 'Scrie aici orice text, ofertă specială sau informație pentru clienți.')}</p>
            ${btnHtml}
            ${imgHtml}
          </div>
        </div>
      </section>`;
  }

  function generateSiteHtml(config, renderOpts = {}) {
    const theme = (window.ATELIER_THEMES || []).find(t => t.id === config.themeId) || window.ATELIER_THEMES[0];
    const colors = { ...theme.colors };
    if (config.accentColor) {
      colors.accent = config.accentColor;
    }

    const fonts = getFontsConfig(config.fontStyle || theme.defaultFont || 'modern');
    const radius = getRadiusConfig(config.radiusStyle || 'rotunjit');
    const apps = config.apps || {};

    const bizName = config.businessName || 'Afacerea Mea';
    const legalEntity = (config.legalName || '').trim() || `${bizName} SRL`;
    const companyCui = (config.companyCui || '').trim();
    const seoTitle = config.seoTitle || `${bizName} — ${config.tagline || 'Site oficial'}`;
    const seoDesc = config.seoDescription || config.subtitle || `${bizName} — servicii profesionale și contact rapid.`;
    const telHref = cleanPhone(config.phone);
    const waDigits = String(config.whatsapp || config.phone || '').replace(/[^\d]/g, '');
    const waNumber = waDigits.startsWith('0') ? '4' + waDigits : waDigits;
    const mapsQuery = encodeURIComponent(config.address || bizName);
    const safeFb = sanitizeUrl(config.facebookUrl);
    const safeIg = sanitizeUrl(config.instagramUrl);

    const services = Array.isArray(config.services) ? config.services.filter(s => s && (s.title || s.desc)) : [];
    const stats = Array.isArray(config.stats) ? config.stats : [];
    const reviews = Array.isArray(config.reviews) ? config.reviews.filter(r => r && (r.author || r.text)) : [];
    const faqs = Array.isArray(config.faqs) ? config.faqs.filter(f => f && (f.q || f.a)) : [];
    const gallery = Array.isArray(config.gallery) ? config.gallery : [];

    const navLinks = [];
    if (apps.servicii && services.length) navLinks.push({ href: '#servicii', label: 'Servicii' });
    navLinks.push({ href: '#despre', label: 'Despre noi' });
    if (apps.galerie) navLinks.push({ href: '#galerie', label: 'Galerie' });
    if (apps.programari) navLinks.push({ href: '#programari', label: 'Programări' });
    if (apps.recenzii && reviews.length) navLinks.push({ href: '#recenzii', label: 'Recenzii' });
    if (apps.faq && faqs.length) navLinks.push({ href: '#faq', label: 'Întrebări' });
    if (apps.formularContact || apps.hartaProgram) navLinks.push({ href: '#contact', label: 'Contact' });

    const ctaTarget = apps.programari ? '#programari' : (apps.formularContact ? '#contact' : (telHref ? `tel:${telHref}` : '#despre'));

    const logoHtml = config.logoDataUrl
      ? `<img src="${esc(config.logoDataUrl)}" alt="${esc(bizName)}" class="site-logo-img" />`
      : `<span class="site-logo-badge">${esc(getInitials(bizName))}</span>`;

    const heroLayout = config.heroLayout || 'impartit';
    const heroIsDark = theme.isDark || Boolean(colors.heroDarkText);
    const heroTextColor = heroIsDark ? '#f8fafc' : colors.text;
    const heroMutedColor = heroIsDark ? 'rgba(241,245,249,0.78)' : colors.muted;
    const heroCardBg = heroIsDark ? 'rgba(255,255,255,0.07)' : colors.surface;
    const heroCardBorder = heroIsDark ? 'rgba(255,255,255,0.14)' : colors.border;

    const heroPhoto = gallery.length && gallery[0] && gallery[0].dataUrl ? gallery[0].dataUrl : '';
    const heroAsideHtml = heroLayout === 'impartit'
      ? `
        <div class="hero-card">
          ${heroPhoto ? `<div style="margin:-24px -24px 18px;aspect-ratio:16/10;overflow:hidden;border-bottom:1px solid ${heroCardBorder}"><img src="${esc(heroPhoto)}" alt="${esc(bizName)}" style="width:100%;height:100%;object-fit:cover;display:block" /></div>` : ''}
          <div class="hero-card-badge">Informații rapide</div>
          <h3>${esc(bizName)}</h3>
          <ul class="hero-info-list">
            ${config.address ? `<li><span>📍</span><div><strong>Adresă</strong><small>${esc(config.address)}</small></div></li>` : ''}
            ${config.schedule ? `<li><span>🕒</span><div><strong>Program</strong><small>${esc(config.schedule)}</small></div></li>` : ''}
            ${config.phone ? `<li><span>📞</span><div><strong>Telefon</strong><small>${esc(config.phone)}</small></div></li>` : ''}
          </ul>
          ${services.length ? `<div class="hero-card-footer"><span>${services.length} servicii disponibile</span><a href="#servicii">Vezi lista →</a></div>` : ''}
        </div>`
      : '';

    const statsHtml = apps.statistici && stats.some(s => s.val || s.label)
      ? `
      <section class="stats-strip">
        <div class="container stats-grid">
          ${stats.map(s => `
            <div class="stat-item">
              <div class="stat-val">${esc(s.val)}</div>
              <div class="stat-label">${esc(s.label)}</div>
            </div>
          `).join('')}
        </div>
      </section>`
      : '';

    const servicesHtml = apps.servicii && services.length
      ? `
      <section id="servicii" class="section">
        <div class="container">
          <div class="section-head">
            <span class="eyebrow">Servicii & Tarife</span>
            <h2>Ce oferim clienților noștri</h2>
            <p>Soluții clare, transparente și adaptate nevoilor tale.</p>
          </div>
          <div class="cards-grid">
            ${services.map(s => `
              <article class="card service-card">
                <div class="service-top">
                  <h3>${esc(s.title)}</h3>
                  ${s.price ? `<span class="price-tag">${esc(s.price)}</span>` : ''}
                </div>
                <p>${esc(s.desc)}</p>
                <a href="${ctaTarget}" class="card-link">Solicită acest serviciu →</a>
              </article>
            `).join('')}
          </div>
        </div>
      </section>`
      : '';

    const aboutHtml = `
      <section id="despre" class="section section-alt">
        <div class="container about-grid">
          <div>
            <span class="eyebrow">Despre noi</span>
            <h2>De ce să alegi ${esc(bizName)}</h2>
            <p class="about-lead">${esc(config.aboutText || config.subtitle || '')}</p>
            <div class="about-badges">
              <span>✓ Comunicare directă</span>
              <span>✓ Seriozitate & transparență</span>
              <span>✓ Atenție la detalii</span>
            </div>
          </div>
          <div class="about-highlight-card">
            <div class="about-quote">„Fiecare client merită o experiență simplă, clară și un rezultat de care să fie mândru.”</div>
            <div class="about-sign">— Echipa ${esc(bizName)}</div>
          </div>
        </div>
      </section>`;

    const defaultGalleryLabels = ['Calitate & detalii', 'Echipă dedicată', 'Rezultate reale', 'Spațiu primitor'];
    const galleryItemsHtml = gallery.length
      ? gallery.map((src, idx) => `
          <div class="gallery-card has-img">
            <img src="${esc(src)}" alt="${esc(bizName)} imagine ${idx + 1}" loading="lazy" />
          </div>
        `).join('')
      : defaultGalleryLabels.map((lbl, idx) => `
          <div class="gallery-card placeholder g-${(idx % 4) + 1}">
            <div class="gallery-ph-inner">
              <span class="gallery-ph-num">0${idx + 1}</span>
              <strong>${esc(lbl)}</strong>
              <small>${esc(bizName)}</small>
            </div>
          </div>
        `).join('');

    const galleryHtml = apps.galerie
      ? `
      <section id="galerie" class="section">
        <div class="container">
          <div class="section-head">
            <span class="eyebrow">Portofoliu & Imagini</span>
            <h2>Galerie</h2>
            <p>O privire rapidă asupra atmosferei și rezultatelor noastre.</p>
          </div>
          <div class="gallery-grid">${galleryItemsHtml}</div>
        </div>
      </section>`
      : '';

    const bookingHtml = apps.programari
      ? `
      <section id="programari" class="section section-alt">
        <div class="container booking-wrap">
          <div class="booking-copy">
            <span class="eyebrow">Programări Online</span>
            <h2>Rezervă un loc în mai puțin de 1 minut</h2>
            <p>Alege serviciul dorit, data și ora potrivită pentru tine. Confirmăm programarea rapid prin telefon sau WhatsApp.</p>
            <ul class="booking-perks">
              <li>✓ Fără timp pierdut la telefon</li>
              <li>✓ Confirmare rapidă din partea echipei</li>
              <li>✓ Posibilitate simplă de reprogramare</li>
            </ul>
          </div>
          <form class="card interactive-form" id="bookingForm">
            <h3>Solicită programare</h3>
            <div class="form-row">
              <label>Numele tău
                <input type="text" name="nume" required placeholder="Ex: Maria Ionescu" />
              </label>
              <label>Telefon
                <input type="tel" name="telefon" required placeholder="07xx xxx xxx" />
              </label>
            </div>
            <label>Serviciul dorit
              <select name="serviciu">
                ${services.length
                  ? services.map(s => `<option value="${esc(s.title)}">${esc(s.title)}${s.price ? ` (${esc(s.price)})` : ''}</option>`).join('')
                  : '<option value="Consultanță generală">Consultanță generală</option>'}
              </select>
            </label>
            <div class="form-row">
              <label>Data dorită
                <input type="date" name="data" id="bookingDateInput" required />
              </label>
              <label>Interval orar
                <select name="ora">
                  <option>09:00 – 11:00</option>
                  <option>11:00 – 13:00</option>
                  <option>13:00 – 16:00</option>
                  <option>16:00 – 19:00</option>
                </select>
              </label>
            </div>
            <button type="submit" class="btn-main btn-full">Trimite cererea de programare</button>
            <div class="form-feedback" aria-live="polite"></div>
          </form>
        </div>
      </section>`
      : '';

    const reviewsHtml = apps.recenzii && reviews.length
      ? `
      <section id="recenzii" class="section">
        <div class="container">
          <div class="section-head">
            <span class="eyebrow">Păreri reale</span>
            <h2>Ce spun clienții noștri</h2>
          </div>
          <div class="cards-grid">
            ${reviews.map(r => `
              <article class="card review-card">
                <div class="stars" aria-label="5 din 5 stele">★★★★★</div>
                <p class="review-text">„${esc(r.text)}”</p>
                <div class="review-author">
                  <strong>${esc(r.author)}</strong>
                  <span>${esc(r.role || 'Client verificat')}</span>
                </div>
              </article>
            `).join('')}
          </div>
        </div>
      </section>`
      : '';

    const faqHtml = apps.faq && faqs.length
      ? `
      <section id="faq" class="section section-alt">
        <div class="container faq-container">
          <div class="section-head">
            <span class="eyebrow">Informații utile</span>
            <h2>Întrebări frecvente</h2>
          </div>
          <div class="faq-list">
            ${faqs.map((f, idx) => `
              <details class="faq-item"${idx === 0 ? ' open' : ''}>
                <summary>${esc(f.q)}</summary>
                <p>${esc(f.a)}</p>
              </details>
            `).join('')}
          </div>
        </div>
      </section>`
      : '';

    const contactHtml = (apps.formularContact || apps.hartaProgram)
      ? `
      <section id="contact" class="section">
        <div class="container">
          <div class="section-head">
            <span class="eyebrow">Contact</span>
            <h2>Suntem aici să te ajutăm</h2>
            <p>Scrie-ne un mesaj sau contactează-ne direct prin telefon.</p>
          </div>
          <div class="contact-grid ${apps.formularContact && apps.hartaProgram ? 'two-col' : 'one-col'}">
            ${apps.hartaProgram ? `
              <div class="card contact-info-card">
                <h3>Date de contact & Program</h3>
                <ul class="contact-list">
                  ${config.phone ? `<li><strong>Telefon:</strong> <a href="tel:${esc(telHref)}">${esc(config.phone)}</a></li>` : ''}
                  ${config.email ? `<li><strong>Email:</strong> <a href="mailto:${esc(config.email)}">${esc(config.email)}</a></li>` : ''}
                  ${config.address ? `<li><strong>Adresă:</strong> ${esc(config.address)}</li>` : ''}
                  ${config.schedule ? `<li><strong>Program:</strong> ${esc(config.schedule)}</li>` : ''}
                </ul>
                <div class="map-box">
                  <div class="map-pin">📍</div>
                  <div>
                    <strong>${esc(config.address || bizName)}</strong>
                    <p>Deschide traseul direct pe telefon sau computer.</p>
                  </div>
                  <a class="btn-outline" href="https://www.google.com/maps/search/?api=1&query=${mapsQuery}" target="_blank" rel="noopener">Deschide în Google Maps</a>
                </div>
                ${(safeFb || safeIg) ? `
                  <div class="social-links">
                    ${safeFb ? `<a href="${esc(safeFb)}" target="_blank" rel="noopener">Facebook</a>` : ''}
                    ${safeIg ? `<a href="${esc(safeIg)}" target="_blank" rel="noopener">Instagram</a>` : ''}
                  </div>
                ` : ''}
              </div>
            ` : ''}

            ${apps.formularContact ? `
              <form class="card interactive-form" id="contactForm">
                <h3>Trimite un mesaj</h3>
                <div class="form-row">
                  <label>Nume
                    <input type="text" name="nume" required placeholder="Numele tău" />
                  </label>
                  <label>Telefon sau Email
                    <input type="text" name="contact" required placeholder="Cum te putem contacta?" />
                  </label>
                </div>
                <label>Mesajul tău
                  <textarea name="mesaj" rows="4" required placeholder="Spune-ne cu ce te putem ajuta..."></textarea>
                </label>
                <button type="submit" class="btn-main btn-full">Trimite mesajul</button>
                <div class="form-feedback" aria-live="polite"></div>
              </form>
            ` : ''}
          </div>
        </div>
      </section>`
      : '';

    const waFloatHtml = apps.whatsapp && waNumber
      ? `<a class="fab-whatsapp" href="https://wa.me/${esc(waNumber)}?text=${encodeURIComponent('Bună ziua! Am văzut site-ul ' + bizName + ' și aș dori mai multe detalii.')}" target="_blank" rel="noopener" aria-label="Scrie pe WhatsApp">
          <span>💬</span><strong>WhatsApp</strong>
        </a>`
      : '';

    const callFloatHtml = apps.apelRapid && telHref
      ? `<a class="fab-call" href="tel:${esc(telHref)}" aria-label="Sună acum">📞 Sună acum</a>`
      : '';

    const cookieBannerHtml = apps.gdprCookie
      ? `<div class="cookie-banner" id="cookieBanner" role="region" aria-label="Notificare cookie-uri">
          <p>Acest site folosește cookie-uri esențiale pentru o experiență sigură și rapidă, în conformitate cu Regulamentul (UE) 2016/679 (GDPR).</p>
          <div class="cookie-actions">
            <button type="button" class="btn-outline btn-sm-site" data-open-legal="gdpr">Detalii GDPR</button>
            <button type="button" class="btn-main btn-sm-site" id="acceptCookieBtn">Acceptă</button>
          </div>
        </div>`
      : '';

    const legalLinksHtml = apps.gdprCookie
      ? `<div class="footer-legal">
          <a href="#gdpr" data-open-legal="gdpr">Politică de Confidențialitate (GDPR)</a>
          <span>•</span>
          <a href="#termeni" data-open-legal="termeni">Termeni și Condiții</a>
          <span>•</span>
          <a href="https://anpc.ro/ce-este-sal/" target="_blank" rel="noopener">ANPC — SAL</a>
          <span>•</span>
          <a href="https://ec.europa.eu/consumers/odr" target="_blank" rel="noopener">SOL (Soluționare Online Litigii)</a>
        </div>`
      : '';

    const legalModalHtml = apps.gdprCookie
      ? `<div class="legal-modal-bg" id="legalModalBg" hidden>
          <div class="legal-modal" role="dialog" aria-modal="true" aria-labelledby="legalModalTitle">
            <div class="legal-modal-head">
              <h3 id="legalModalTitle">Informații Legale</h3>
              <button type="button" id="legalModalClose" aria-label="Închide">&times;</button>
            </div>
            <div class="legal-modal-body" id="legalModalBody"></div>
          </div>
        </div>`
      : '';

    const companyIdentityLine = `${esc(legalEntity)}${companyCui ? ` • ${esc(companyCui)}` : ''}${config.address ? ` • ${esc(config.address)}` : ''}`;

    const cleanDomain = String(config.domainName || 'www.afacereamea.ro').replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    const canonicalUrl = `https://${cleanDomain}/`;
    const safeOgImg = sanitizeUrl(config.ogImageUrl);
    const seoKeywords = String(config.seoKeywords || '').trim();
    const gscCode = String(config.gscVerification || '').trim();
    const ga4Clean = /^[A-Z0-9-]{4,24}$/i.test(String(config.ga4Id || '').trim()) ? String(config.ga4Id).trim() : '';
    const pixelClean = /^\d{6,20}$/.test(String(config.metaPixelId || '').trim()) ? String(config.metaPixelId).trim() : '';
    const faviconSvg = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${colors.accent}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="${colors.accentContrast}" font-family="Arial,sans-serif" font-weight="700" font-size="26">${getInitials(bizName)}</text></svg>`)}`;

    const ldBusiness = {
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      name: bizName,
      legalName: legalEntity,
      description: seoDesc,
      url: canonicalUrl,
      telephone: config.phone || undefined,
      email: config.email || undefined,
      address: config.address ? { '@type': 'PostalAddress', streetAddress: config.address, addressCountry: 'RO' } : undefined,
      openingHours: config.schedule || undefined,
      sameAs: [safeFb, safeIg].filter(Boolean)
    };
    const ldGraph = [ldBusiness];
    if (apps.faq && faqs.length) {
      ldGraph.push({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqs.map(f => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a }
        }))
      });
    }
    const jsonLdStr = JSON.stringify(ldGraph.length === 1 ? ldGraph[0] : ldGraph).replace(/<\//g, '<\\/');

    const heroFlippedCss = config.heroFlipped
      ? '.hero-grid > .hero-copy { order: 2; } .hero-grid > .hero-card { order: 1; }'
      : '';
    const heroSectionHtml = `
    <section class="hero">
      <div class="container hero-grid">
        <div class="hero-copy">
          ${config.address ? `<div class="hero-pill">📍 ${esc(config.address)}</div>` : ''}
          <h1>${esc(config.tagline || bizName)}</h1>
          <p class="hero-sub">${esc(config.subtitle || '')}</p>
          <div class="hero-cta-row">
            <a href="${ctaTarget}" class="btn-main">${esc(config.ctaText || 'Contactează-ne')}</a>
            ${apps.servicii && services.length ? `<a href="#servicii" class="btn-outline">Vezi serviciile</a>` : ''}
          </div>
        </div>
        ${heroAsideHtml}
      </div>
    </section>`;

    const customBlocks = Array.isArray(config.customBlocks) ? config.customBlocks : [];
    const sectionMap = {
      hero: heroSectionHtml,
      statistici: statsHtml,
      servicii: servicesHtml,
      despre: aboutHtml,
      galerie: galleryHtml,
      programari: bookingHtml,
      recenzii: reviewsHtml,
      faq: faqHtml,
      contact: contactHtml
    };
    customBlocks.forEach(blk => {
      if (blk && blk.id) sectionMap[`custom_${blk.id}`] = renderCustomBlockHtml(blk);
    });

    const hiddenSet = new Set(Array.isArray(config.hiddenSections) ? config.hiddenSections : []);
    const baseOrder = Array.isArray(config.sectionOrder) && config.sectionOrder.length
      ? [...config.sectionOrder]
      : [...DEFAULT_SECTION_ORDER];
    Object.keys(sectionMap).forEach(k => {
      if (!baseOrder.includes(k)) baseOrder.push(k);
    });

    const renderedSectionsHtml = baseOrder
      .filter(k => !hiddenSet.has(k) && sectionMap[k] && String(sectionMap[k]).trim())
      .map(k => `<div class="aw-sec-wrap" data-aw-sec="${esc(k)}">${sectionMap[k]}</div>`)
      .join('\n');

    const overridesJson = JSON.stringify(config.directTextOverrides || {}).replace(/</g, '\\u003c');
    const visualEditMode = Boolean(renderOpts && renderOpts.visualEdit);
    const visualEditorBoot = `
      (function () {
        var OVERRIDES = ${overridesJson};
        var EDIT_MODE = ${visualEditMode ? 'true' : 'false'};
        var EDITABLE_SEL = 'h1,h2,h3,h4,p,.hero-pill,.eyebrow,.btn-main,.btn-outline,.price-tag,.stat-val,.stat-label,.card-link';
        var secLabels = {
          hero: 'Hero (Principal)', statistici: 'Cifre cheie', servicii: 'Servicii & Prețuri',
          despre: 'Despre noi', galerie: 'Galerie foto', programari: 'Programări',
          recenzii: 'Recenzii', faq: 'Întrebări FAQ', contact: 'Contact & Hartă'
        };

        document.querySelectorAll('.aw-sec-wrap').forEach(function (wrap) {
          var secId = wrap.getAttribute('data-aw-sec') || 'sec';
          wrap.querySelectorAll(EDITABLE_SEL).forEach(function (el, idx) {
            var key = secId + '__' + idx;
            el.setAttribute('data-aw-key', key);
            if (OVERRIDES[key] !== undefined && OVERRIDES[key] !== null) {
              el.textContent = OVERRIDES[key];
            }
          });
        });

        if (!EDIT_MODE) return;

        var st = document.createElement('style');
        st.textContent =
          '.aw-sec-wrap{position:relative;transition:outline .15s}' +
          '.aw-sec-wrap:hover{outline:2px dashed #141414;outline-offset:-2px}' +
          '.aw-sec-bar{position:absolute;top:8px;right:12px;z-index:999;display:flex;flex-wrap:wrap;gap:4px;background:#141414;padding:4px 6px;box-shadow:0 8px 20px rgba(0,0,0,.22);opacity:.92}' +
          '.aw-sec-bar span{color:#d4d0c8;font:600 10.5px/1 Inter,sans-serif;letter-spacing:.08em;text-transform:uppercase;padding:4px 6px}' +
          '.aw-sec-bar button{border:1px solid rgba(255,255,255,.3);background:#27272a;color:#fff;font:600 10.5px/1 Inter,sans-serif;padding:5px 7px;cursor:pointer}' +
          '.aw-sec-bar button:hover{background:#fff;color:#111}' +
          '[data-aw-key]{cursor:text;transition:background .12s,outline .12s}' +
          '[data-aw-key]:hover{outline:1px dashed rgba(20,20,20,.55);outline-offset:2px}' +
          '[data-aw-key]:focus{outline:2px solid #2563eb;outline-offset:2px;background:rgba(37,99,235,.07)}';
        document.head.appendChild(st);

        document.querySelectorAll('.aw-sec-wrap').forEach(function (wrap) {
          var secId = wrap.getAttribute('data-aw-sec');
          var bar = document.createElement('div');
          bar.className = 'aw-sec-bar';
          bar.innerHTML =
            '<span>' + (secLabels[secId] || 'Secțiune liberă') + '</span>' +
            '<button type="button" data-act="up">▲ Sus</button>' +
            '<button type="button" data-act="down">▼ Jos</button>' +
            (secId === 'hero' ? '<button type="button" data-act="flip">⇄ Stânga/Dreapta</button>' : '') +
            '<button type="button" data-act="hide">✕ Ascunde</button>';
          bar.querySelectorAll('button').forEach(function (b) {
            b.addEventListener('click', function (ev) {
              ev.preventDefault();
              ev.stopPropagation();
              window.parent.postMessage({ type: 'AW_SECTION_ACTION', secId: secId, action: b.dataset.act }, '*');
            });
          });
          wrap.insertBefore(bar, wrap.firstChild);

          wrap.querySelectorAll('[data-aw-key]').forEach(function (el) {
            el.setAttribute('contenteditable', 'true');
            el.setAttribute('spellcheck', 'false');
            el.addEventListener('click', function (ev) {
              if (el.tagName === 'A' || el.closest('a')) ev.preventDefault();
            });
            el.addEventListener('blur', function () {
              window.parent.postMessage({
                type: 'AW_TEXT_EDIT',
                key: el.getAttribute('data-aw-key'),
                value: el.textContent
              }, '*');
            });
          });
        });
      })();
    `;

    return `<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(seoTitle)}</title>
  <meta name="description" content="${esc(seoDesc)}" />
  ${seoKeywords ? `<meta name="keywords" content="${esc(seoKeywords)}" />` : ''}
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <meta name="theme-color" content="${esc(colors.accent)}" />
  <link rel="canonical" href="${esc(canonicalUrl)}" />
  <link rel="icon" type="image/svg+xml" href="${esc(faviconSvg)}" />
  ${gscCode ? `<meta name="google-site-verification" content="${esc(gscCode)}" />` : ''}
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="ro_RO" />
  <meta property="og:site_name" content="${esc(bizName)}" />
  <meta property="og:title" content="${esc(seoTitle)}" />
  <meta property="og:description" content="${esc(seoDesc)}" />
  <meta property="og:url" content="${esc(canonicalUrl)}" />
  ${safeOgImg ? `<meta property="og:image" content="${esc(safeOgImg)}" />` : ''}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(seoTitle)}" />
  <meta name="twitter:description" content="${esc(seoDesc)}" />
  <script type="application/ld+json">${jsonLdStr}</script>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="${fonts.importUrl}" rel="stylesheet" />
  <style>
    ${heroFlippedCss}
    :root {
      --bg: ${colors.bg};
      --surface: ${colors.surface};
      --surface-alt: ${colors.surfaceAlt};
      --text: ${colors.text};
      --muted: ${colors.muted};
      --border: ${colors.border};
      --accent: ${colors.accent};
      --accent-contrast: ${colors.accentContrast};
      --r-card: ${radius.card};
      --r-btn: ${radius.btn};
      --r-pill: ${radius.pill};
      --font-head: ${fonts.heading};
      --font-body: ${fonts.body};
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html { scroll-behavior: smooth; }
    body {
      background: var(--bg);
      color: var(--text);
      font-family: var(--font-body);
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }
    img { max-width: 100%; display: block; }
    a { color: inherit; text-decoration: none; }
    .container { width: 100%; max-width: 1120px; margin: 0 auto; padding: 0 22px; }

    .site-header {
      position: sticky;
      top: 0;
      z-index: 40;
      background: ${theme.isDark ? 'rgba(9, 13, 22, 0.88)' : 'rgba(255, 255, 255, 0.88)'};
      backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--border);
    }
    .nav-inner { height: 68px; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    .site-brand { display: flex; align-items: center; gap: 10px; font-family: var(--font-head); font-weight: 700; font-size: 18px; }
    .site-logo-badge {
      width: 38px; height: 38px; border-radius: var(--r-btn);
      background: var(--accent); color: var(--accent-contrast);
      display: grid; place-items: center; font-size: 14px; font-weight: 800;
    }
    .site-logo-img { width: 38px; height: 38px; border-radius: var(--r-btn); object-fit: cover; }
    .site-nav { display: flex; align-items: center; gap: 20px; font-size: 14px; font-weight: 500; color: var(--muted); }
    .site-nav a:hover { color: var(--accent); }
    .nav-actions { display: flex; align-items: center; gap: 10px; }
    .menu-toggle {
      display: none; border: 1px solid var(--border); background: var(--surface); color: var(--text);
      padding: 6px 10px; border-radius: var(--r-btn); font-size: 18px; cursor: pointer;
    }

    .btn-main, .btn-outline {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      padding: 12px 22px; border-radius: var(--r-btn); font-weight: 600; font-size: 14.5px;
      cursor: pointer; transition: transform 0.16s ease, filter 0.16s ease, border-color 0.16s ease;
      border: 1px solid transparent; font-family: inherit;
    }
    .btn-main { background: var(--accent); color: var(--accent-contrast); }
    .btn-main:hover { filter: brightness(1.06); transform: translateY(-1px); }
    .btn-outline { background: transparent; border-color: var(--border); color: var(--text); }
    .btn-outline:hover { border-color: var(--accent); color: var(--accent); }
    .btn-sm-site { padding: 8px 16px; font-size: 13.5px; }
    .btn-full { width: 100%; }

    .hero {
      background: ${colors.heroBg}; color: ${heroTextColor};
      padding: ${heroLayout === 'compact' ? '56px 0' : '82px 0'};
      border-bottom: 1px solid var(--border);
    }
    .hero-grid {
      display: grid; grid-template-columns: ${heroLayout === 'impartit' ? '1.25fr 0.85fr' : '1fr'};
      gap: 40px; align-items: center; text-align: ${heroLayout === 'centrat' ? 'center' : 'left'};
    }
    .hero-copy { max-width: ${heroLayout === 'centrat' ? '740px' : '100%'}; margin: ${heroLayout === 'centrat' ? '0 auto' : '0'}; }
    .hero-pill {
      display: inline-flex; align-items: center; gap: 8px; padding: 6px 14px; border-radius: var(--r-pill);
      font-size: 12.5px; font-weight: 600; margin-bottom: 18px;
      background: ${heroIsDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.06)'};
      color: ${heroIsDark ? '#ffffff' : colors.accent}; border: 1px solid ${heroCardBorder};
    }
    .hero h1 { font-family: var(--font-head); font-size: clamp(30px, 4.5vw, 48px); line-height: 1.15; letter-spacing: -0.02em; margin-bottom: 18px; }
    .hero p.hero-sub { font-size: 17px; color: ${heroMutedColor}; margin-bottom: 28px; max-width: 600px; ${heroLayout === 'centrat' ? 'margin-left:auto;margin-right:auto;' : ''} }
    .hero-cta-row { display: flex; flex-wrap: wrap; gap: 12px; justify-content: ${heroLayout === 'centrat' ? 'center' : 'flex-start'}; }
    .hero .btn-outline { color: ${heroTextColor}; border-color: ${heroCardBorder}; }
    .hero-card {
      background: ${heroCardBg}; border: 1px solid ${heroCardBorder}; border-radius: var(--r-card);
      padding: 24px; backdrop-filter: blur(10px); box-shadow: 0 20px 45px rgba(0, 0, 0, ${heroIsDark ? '0.28' : '0.07'});
    }
    .hero-card-badge { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); font-weight: 700; margin-bottom: 6px; }
    .hero-card h3 { font-family: var(--font-head); font-size: 20px; margin-bottom: 16px; }
    .hero-info-list { list-style: none; display: flex; flex-direction: column; gap: 12px; margin-bottom: 18px; }
    .hero-info-list li { display: flex; align-items: flex-start; gap: 10px; font-size: 13.5px; }
    .hero-info-list strong { display: block; font-size: 12px; color: ${heroMutedColor}; }
    .hero-info-list small { font-size: 13.5px; color: ${heroTextColor}; }
    .hero-card-footer { padding-top: 14px; border-top: 1px solid ${heroCardBorder}; display: flex; justify-content: space-between; font-size: 13px; }
    .hero-card-footer a { color: var(--accent); font-weight: 600; }

    .stats-strip { background: var(--surface); border-bottom: 1px solid var(--border); padding: 28px 0; }
    .stats-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; text-align: center; }
    .stat-val { font-family: var(--font-head); font-size: clamp(24px, 3vw, 34px); font-weight: 800; color: var(--accent); }
    .stat-label { font-size: 13.5px; color: var(--muted); }

    .section { padding: 72px 0; }
    .section-alt { background: var(--surface-alt); border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); }
    .section-head { text-align: center; max-width: 640px; margin: 0 auto 42px; }
    .eyebrow { display: inline-block; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); margin-bottom: 8px; }
    .section-head h2, .about-grid h2, .booking-copy h2 { font-family: var(--font-head); font-size: clamp(24px, 3.2vw, 34px); line-height: 1.2; margin-bottom: 10px; }
    .section-head p { color: var(--muted); }

    .cards-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 20px; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-card); padding: 24px; }
    .service-card { display: flex; flex-direction: column; gap: 12px; transition: transform 0.18s ease, border-color 0.18s ease; }
    .service-card:hover { transform: translateY(-3px); border-color: var(--accent); }
    .service-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
    .service-top h3 { font-family: var(--font-head); font-size: 18px; line-height: 1.3; }
    .price-tag { background: var(--surface-alt); color: var(--accent); border: 1px solid var(--border); padding: 4px 10px; border-radius: var(--r-pill); font-weight: 700; font-size: 12.5px; white-space: nowrap; }
    .service-card p { color: var(--muted); font-size: 14.5px; flex: 1; }
    .card-link { color: var(--accent); font-weight: 600; font-size: 14px; }

    .about-grid { display: grid; grid-template-columns: 1.2fr 0.8fr; gap: 36px; align-items: center; }
    .about-lead { color: var(--muted); font-size: 16px; margin: 14px 0 22px; }
    .about-badges { display: flex; flex-wrap: wrap; gap: 10px; }
    .about-badges span { background: var(--surface); border: 1px solid var(--border); padding: 6px 12px; border-radius: var(--r-pill); font-size: 13px; font-weight: 500; }
    .about-highlight-card { background: var(--surface); border: 1px solid var(--border); border-left: 4px solid var(--accent); border-radius: var(--r-card); padding: 26px; }
    .about-quote { font-family: var(--font-head); font-size: 19px; line-height: 1.45; margin-bottom: 12px; }
    .about-sign { color: var(--muted); font-size: 13.5px; font-weight: 600; }

    .gallery-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }
    .gallery-card { aspect-ratio: 4/3; border-radius: var(--r-card); overflow: hidden; border: 1px solid var(--border); }
    .gallery-card img { width: 100%; height: 100%; object-fit: cover; }
    .gallery-card.placeholder { display: flex; align-items: flex-end; padding: 20px; color: #fff; }
    .gallery-card.g-1 { background: linear-gradient(135deg, var(--accent), #1e293b); }
    .gallery-card.g-2 { background: linear-gradient(135deg, #334155, var(--accent)); }
    .gallery-card.g-3 { background: linear-gradient(135deg, #0f172a, #475569); }
    .gallery-card.g-4 { background: linear-gradient(135deg, var(--accent), #0f172a); }
    .gallery-ph-num { font-size: 12px; opacity: 0.75; display: block; margin-bottom: 4px; }
    .gallery-ph-inner strong { display: block; font-size: 16px; }
    .gallery-ph-inner small { opacity: 0.85; font-size: 12.5px; }

    .booking-wrap { display: grid; grid-template-columns: 1fr 1.1fr; gap: 36px; align-items: center; }
    .booking-copy p { color: var(--muted); margin: 12px 0 18px; }
    .booking-perks { list-style: none; display: flex; flex-direction: column; gap: 8px; font-weight: 500; }
    .interactive-form { display: flex; flex-direction: column; gap: 14px; }
    .interactive-form h3 { font-family: var(--font-head); font-size: 20px; }
    .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .interactive-form label { display: flex; flex-direction: column; gap: 6px; font-size: 13px; font-weight: 500; color: var(--muted); }
    .interactive-form input, .interactive-form select, .interactive-form textarea {
      width: 100%; padding: 10px 12px; border-radius: var(--r-btn); border: 1px solid var(--border);
      background: var(--bg); color: var(--text); font-family: inherit; font-size: 14px; outline: none;
    }
    .interactive-form input:focus, .interactive-form select:focus, .interactive-form textarea:focus { border-color: var(--accent); }
    .form-feedback { font-size: 13.5px; font-weight: 600; color: #16a34a; min-height: 20px; }

    .stars { color: #f59e0b; font-size: 16px; letter-spacing: 2px; margin-bottom: 10px; }
    .review-text { color: var(--text); margin-bottom: 16px; font-size: 14.5px; }
    .review-author strong { display: block; font-size: 14px; }
    .review-author span { font-size: 12.5px; color: var(--muted); }

    .faq-container { max-width: 760px; }
    .faq-list { display: flex; flex-direction: column; gap: 10px; }
    .faq-item { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-card); padding: 16px 20px; }
    .faq-item summary { font-weight: 600; cursor: pointer; list-style: none; display: flex; justify-content: space-between; align-items: center; }
    .faq-item summary::after { content: '+'; font-size: 20px; color: var(--accent); }
    .faq-item[open] summary::after { content: '−'; }
    .faq-item p { margin-top: 10px; color: var(--muted); font-size: 14.5px; }

    .contact-grid.two-col { display: grid; grid-template-columns: 1fr 1.1fr; gap: 24px; }
    .contact-grid.one-col { max-width: 680px; margin: 0 auto; }
    .contact-list { list-style: none; display: flex; flex-direction: column; gap: 10px; margin: 16px 0 20px; font-size: 14.5px; }
    .contact-list a { color: var(--accent); font-weight: 600; }
    .map-box { background: var(--surface-alt); border: 1px solid var(--border); border-radius: var(--r-card); padding: 18px; display: flex; flex-direction: column; gap: 10px; align-items: flex-start; }
    .map-pin { font-size: 24px; }
    .map-box p { font-size: 13px; color: var(--muted); }
    .social-links { display: flex; gap: 10px; margin-top: 16px; }
    .social-links a { padding: 6px 14px; border: 1px solid var(--border); border-radius: var(--r-pill); font-size: 13px; font-weight: 600; }

    .site-footer { border-top: 1px solid var(--border); background: var(--surface); padding: 34px 0 84px; font-size: 13.5px; color: var(--muted); }
    .footer-inner { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .footer-company-id { font-size: 12px; margin-top: 4px; opacity: 0.85; }
    .footer-legal { display: flex; flex-wrap: wrap; gap: 8px; font-size: 12.5px; align-items: center; }
    .footer-legal a:hover { color: var(--accent); text-decoration: underline; }

    .fab-whatsapp {
      position: fixed; right: 18px; bottom: 18px; z-index: 60;
      display: inline-flex; align-items: center; gap: 8px; background: #25D366; color: #fff;
      padding: 11px 18px; border-radius: 999px; font-weight: 700; font-size: 14px;
      box-shadow: 0 10px 26px rgba(37, 211, 102, 0.38);
    }
    .fab-call {
      position: fixed; left: 18px; bottom: 18px; z-index: 60;
      display: inline-flex; align-items: center; gap: 6px; background: var(--accent); color: var(--accent-contrast);
      padding: 11px 16px; border-radius: 999px; font-weight: 700; font-size: 13.5px;
      box-shadow: 0 10px 24px rgba(0, 0, 0, 0.25);
    }

    .cookie-banner {
      position: fixed; left: 50%; transform: translateX(-50%); bottom: 76px; z-index: 55;
      width: min(720px, calc(100% - 32px)); background: var(--surface); border: 1px solid var(--border);
      border-radius: var(--r-card); padding: 14px 18px; display: flex; align-items: center;
      justify-content: space-between; gap: 14px; box-shadow: 0 16px 40px rgba(0, 0, 0, 0.25); font-size: 13px;
    }
    .cookie-actions { display: flex; gap: 8px; flex-shrink: 0; }

    .legal-modal-bg {
      position: fixed; inset: 0; z-index: 90; background: rgba(0, 0, 0, 0.65);
      display: flex; align-items: center; justify-content: center; padding: 20px;
    }
    .legal-modal-bg[hidden] { display: none; }
    .legal-modal {
      width: min(640px, 100%); max-height: 82vh; overflow: hidden; display: flex; flex-direction: column;
      background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: var(--r-card);
    }
    .legal-modal-head { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid var(--border); }
    .legal-modal-head button { border: none; background: transparent; color: var(--text); font-size: 24px; cursor: pointer; line-height: 1; }
    .legal-modal-body { padding: 18px 20px; overflow-y: auto; font-size: 14px; display: flex; flex-direction: column; gap: 12px; color: var(--muted); }
    .legal-modal-body strong { color: var(--text); }

    @media (max-width: 820px) {
      .site-nav {
        display: none; position: absolute; top: 68px; left: 0; right: 0;
        background: var(--surface); border-bottom: 1px solid var(--border);
        flex-direction: column; padding: 16px 22px; align-items: flex-start;
      }
      .site-nav.open { display: flex; }
      .menu-toggle { display: inline-block; }
      .hero-grid, .about-grid, .booking-wrap, .contact-grid.two-col, .form-row { grid-template-columns: 1fr; }
      .stats-grid { grid-template-columns: 1fr; gap: 14px; }
      .cookie-banner { flex-direction: column; align-items: stretch; bottom: 82px; }
      .cookie-actions { justify-content: flex-end; }
    }
  </style>
</head>
<body>
  <header class="site-header">
    <div class="container nav-inner">
      <a href="#" class="site-brand">
        ${logoHtml}
        <span>${esc(bizName)}</span>
      </a>
      <nav class="site-nav" id="siteNav">
        ${navLinks.map(l => `<a href="${l.href}">${esc(l.label)}</a>`).join('')}
      </nav>
      <div class="nav-actions">
        ${config.phone ? `<a href="tel:${esc(telHref)}" class="btn-outline btn-sm-site">${esc(config.phone)}</a>` : ''}
        <button type="button" class="menu-toggle" id="menuToggle" aria-label="Meniu">☰</button>
      </div>
    </div>
  </header>

  <main>
    ${renderedSectionsHtml}
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div>
        <div>© ${new Date().getFullYear()} <strong>${esc(bizName)}</strong>. Toate drepturile rezervate.</div>
        <div class="footer-company-id">Operator: ${companyIdentityLine}</div>
      </div>
      ${legalLinksHtml}
    </div>
  </footer>

  ${waFloatHtml}
  ${callFloatHtml}
  ${cookieBannerHtml}
  ${legalModalHtml}

  <script>
    (function () {
      var toggle = document.getElementById('menuToggle');
      var nav = document.getElementById('siteNav');
      if (toggle && nav) {
        toggle.addEventListener('click', function () { nav.classList.toggle('open'); });
        nav.querySelectorAll('a').forEach(function (a) {
          a.addEventListener('click', function () { nav.classList.remove('open'); });
        });
      }

      var dateInput = document.getElementById('bookingDateInput');
      if (dateInput) {
        dateInput.min = new Date().toISOString().split('T')[0];
      }

      var bookingForm = document.getElementById('bookingForm');
      if (bookingForm) {
        bookingForm.addEventListener('submit', function (e) {
          e.preventDefault();
          var nume = bookingForm.elements.nume.value.trim();
          var data = bookingForm.elements.data.value;
          var ora = bookingForm.elements.ora.value;
          var fb = bookingForm.querySelector('.form-feedback');
          fb.textContent = 'Mulțumim, ' + nume + '! Cererea ta pentru ' + data + ' (' + ora + ') a fost înregistrată. Te contactăm în scurt timp.';
          bookingForm.reset();
        });
      }

      var contactForm = document.getElementById('contactForm');
      if (contactForm) {
        contactForm.addEventListener('submit', function (e) {
          e.preventDefault();
          var nume = contactForm.elements.nume.value.trim();
          var fb = contactForm.querySelector('.form-feedback');
          fb.textContent = 'Mulțumim, ' + nume + '! Mesajul tău a fost trimis cu succes.';
          contactForm.reset();
        });
      }

      function loadConsentedTrackers() {
        var gaId = '${esc(ga4Clean)}';
        var pxId = '${esc(pixelClean)}';
        if (gaId && !window.__awGaLoaded) {
          window.__awGaLoaded = true;
          var s1 = document.createElement('script');
          s1.async = true;
          s1.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(gaId);
          document.head.appendChild(s1);
          window.dataLayer = window.dataLayer || [];
          function gtag(){window.dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', gaId, { anonymize_ip: true });
        }
        if (pxId && !window.__awPxLoaded) {
          window.__awPxLoaded = true;
          !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
          window.fbq('init', pxId);
          window.fbq('track', 'PageView');
        }
      }

      var cookieBanner = document.getElementById('cookieBanner');
      var cookieBtn = document.getElementById('acceptCookieBtn');
      try {
        if (localStorage.getItem('site_cookie_ok') === '1') {
          if (cookieBanner) cookieBanner.style.display = 'none';
          loadConsentedTrackers();
        }
      } catch (e) {}
      if (cookieBtn && cookieBanner) {
        cookieBtn.addEventListener('click', function () {
          cookieBanner.style.display = 'none';
          try { localStorage.setItem('site_cookie_ok', '1'); } catch (e) {}
          loadConsentedTrackers();
        });
      }

      var legalBg = document.getElementById('legalModalBg');
      var legalTitle = document.getElementById('legalModalTitle');
      var legalBody = document.getElementById('legalModalBody');
      var legalClose = document.getElementById('legalModalClose');
      var legalTexts = {
        gdpr: {
          title: 'Politică de Confidențialitate (GDPR)',
          html: '<p><strong>Operator date:</strong> ${esc(legalEntity)}${companyCui ? ' (' + esc(companyCui) + ')' : ''}, ${esc(config.address || 'România')}.</p>' +
                '<p><strong>Scopul prelucrării:</strong> Datele furnizate prin formularele de contact sau programări (nume, telefon, email) sunt utilizate exclusiv pentru a răspunde solicitărilor tale, conform Regulamentului (UE) 2016/679 (GDPR).</p>' +
                '<p><strong>Drepturile tale:</strong> Ai dreptul de acces, rectificare, ștergere și opoziție. Pentru solicitări GDPR, scrie-ne la <strong>${esc(config.email || config.phone || 'datele de contact afișate')}</strong>.</p>'
        },
        termeni: {
          title: 'Termeni și Condiții',
          html: '<p>Prezentul site este administrat de <strong>${esc(legalEntity)}</strong>${companyCui ? ' (' + esc(companyCui) + ')' : ''}.</p>' +
                '<p>Informațiile și tarifele afișate au rol orientativ și pot fi actualizate periodic. Solicitările trimise prin formulare nu constituie un contract până la confirmarea echipei noastre.</p>' +
                '<p>Pentru eventuale sesizări sau litigii, consumatorii pot apela la <a href="https://anpc.ro/ce-este-sal/" target="_blank" rel="noopener" style="text-decoration:underline">ANPC — SAL</a> sau platforma europeană <a href="https://ec.europa.eu/consumers/odr" target="_blank" rel="noopener" style="text-decoration:underline">SOL</a>.</p>'
        }
      };

      document.querySelectorAll('[data-open-legal]').forEach(function (el) {
        el.addEventListener('click', function (e) {
          e.preventDefault();
          var key = el.getAttribute('data-open-legal');
          if (!legalBg || !legalTexts[key]) return;
          legalTitle.textContent = legalTexts[key].title;
          legalBody.innerHTML = legalTexts[key].html;
          legalBg.hidden = false;
        });
      });
      if (legalClose && legalBg) {
        legalClose.addEventListener('click', function () { legalBg.hidden = true; });
        legalBg.addEventListener('click', function (e) { if (e.target === legalBg) legalBg.hidden = true; });
      }
      ${visualEditorBoot}
    })();
  </script>
</body>
</html>`;
  }

  window.generateSiteHtml = generateSiteHtml;
})();
