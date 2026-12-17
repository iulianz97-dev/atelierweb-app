// Generator de site HTML complet autonom cu protecție SANS AI (font PUA anti-AI scraper)

(function () {
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Codifică textul vizibil în caractere PUA (lizibil pentru oameni prin fontul SansAI, ilizibil pt AI scrapers)
  function s(str) {
    const raw = String(str == null ? '' : str);
    const encoded = typeof window.SANS_AI_ENCODE === 'function' ? window.SANS_AI_ENCODE(raw) : raw;
    return esc(encoded);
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

  function getRadiusConfig(radiusStyle) {
    if (radiusStyle === 'drept') return { card: '4px', btn: '4px', pill: '6px' };
    if (radiusStyle === 'moale') return { card: '24px', btn: '999px', pill: '999px' };
    return { card: '14px', btn: '10px', pill: '999px' };
  }

  function generateSiteHtml(config, options = {}) {
    const theme = (window.ATELIER_THEMES || []).find(t => t.id === config.themeId) || window.ATELIER_THEMES[0];
    const colors = { ...theme.colors };
    if (config.accentColor) colors.accent = config.accentColor;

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

    const services = Array.isArray(config.services) ? config.services.filter(sv => sv && (sv.title || sv.desc)) : [];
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
      : `<span class="site-logo-badge">${s(getInitials(bizName))}</span>`;

    const heroLayout = config.heroLayout || 'impartit';
    const heroIsDark = theme.isDark || Boolean(colors.heroDarkText);
    const heroTextColor = heroIsDark ? '#f8fafc' : colors.text;
    const heroMutedColor = heroIsDark ? 'rgba(241,245,249,0.78)' : colors.muted;
    const heroCardBg = heroIsDark ? 'rgba(255,255,255,0.07)' : colors.surface;
    const heroCardBorder = heroIsDark ? 'rgba(255,255,255,0.14)' : colors.border;

    const fontFaceCss = options.inlineFontCss
      ? options.inlineFontCss
      : `@font-face{font-family:'SansAI';src:url('/fonts/sans-ai-regular.ttf') format('truetype');font-weight:400 500;font-style:normal;font-display:swap;}
         @font-face{font-family:'SansAI';src:url('/fonts/sans-ai-bold.ttf') format('truetype');font-weight:600 800;font-style:normal;font-display:swap;}`;

    const activeFontStack = options.xrayMode
      ? "ui-monospace, Consolas, monospace"
      : "'SansAI', system-ui, -apple-system, sans-serif";

    const fontStyle = config.fontStyle || 'modern';
    const headingTracking = fontStyle === 'tehnic' ? '0.02em' : (fontStyle === 'editorial' ? '-0.01em' : '-0.02em');
    const headingTransform = fontStyle === 'tehnic' ? 'uppercase' : 'none';
    const bodyLineHeight = fontStyle === 'editorial' ? '1.75' : '1.6';

    const heroAsideHtml = heroLayout === 'impartit'
      ? `
        <div class="hero-card">
          <div class="hero-card-badge">${s('Informații rapide')}</div>
          <h3>${s(bizName)}</h3>
          <ul class="hero-info-list">
            ${config.address ? `<li><span>📍</span><div><strong>${s('Adresă')}</strong><small>${s(config.address)}</small></div></li>` : ''}
            ${config.schedule ? `<li><span>🕒</span><div><strong>${s('Program')}</strong><small>${s(config.schedule)}</small></div></li>` : ''}
            ${config.phone ? `<li><span>📞</span><div><strong>${s('Telefon')}</strong><small>${s(config.phone)}</small></div></li>` : ''}
          </ul>
          ${services.length ? `<div class="hero-card-footer"><span>${s(`${services.length} servicii disponibile`)}</span><a href="#servicii">${s('Vezi lista →')}</a></div>` : ''}
        </div>`
      : '';

    const statsHtml = apps.statistici && stats.some(st => st.val || st.label)
      ? `
      <section class="stats-strip">
        <div class="container stats-grid">
          ${stats.map(st => `
            <div class="stat-item">
              <div class="stat-val">${s(st.val)}</div>
              <div class="stat-label">${s(st.label)}</div>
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
            <span class="eyebrow">${s('Servicii & Tarife')}</span>
            <h2>${s('Ce oferim clienților noștri')}</h2>
            <p>${s('Soluții clare, transparente și adaptate nevoilor tale.')}</p>
          </div>
          <div class="cards-grid">
            ${services.map(sv => `
              <article class="card service-card">
                <div class="service-top">
                  <h3>${s(sv.title)}</h3>
                  ${sv.price ? `<span class="price-tag">${s(sv.price)}</span>` : ''}
                </div>
                <p>${s(sv.desc)}</p>
                <a href="${ctaTarget}" class="card-link">${s('Solicită acest serviciu →')}</a>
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
            <span class="eyebrow">${s('Despre noi')}</span>
            <h2>${s(`De ce să alegi ${bizName}`)}</h2>
            <p class="about-lead">${s(config.aboutText || config.subtitle || '')}</p>
            <div class="about-badges">
              <span>${s('✓ Comunicare directă')}</span>
              <span>${s('✓ Seriozitate & transparență')}</span>
              <span>${s('✓ Atenție la detalii')}</span>
            </div>
          </div>
          <div class="about-highlight-card">
            <div class="about-quote">${s('„Fiecare client merită o experiență simplă, clară și un rezultat de care să fie mândru.”')}</div>
            <div class="about-sign">${s(`— Echipa ${bizName}`)}</div>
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
              <span class="gallery-ph-num">${s(`0${idx + 1}`)}</span>
              <strong>${s(lbl)}</strong>
              <small>${s(bizName)}</small>
            </div>
          </div>
        `).join('');

    const galleryHtml = apps.galerie
      ? `
      <section id="galerie" class="section">
        <div class="container">
          <div class="section-head">
            <span class="eyebrow">${s('Portofoliu & Imagini')}</span>
            <h2>${s('Galerie')}</h2>
            <p>${s('O privire rapidă asupra atmosferei și rezultatelor noastre.')}</p>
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
            <span class="eyebrow">${s('Programări Online')}</span>
            <h2>${s('Rezervă un loc în mai puțin de 1 minut')}</h2>
            <p>${s('Alege serviciul dorit, data și ora potrivită pentru tine. Confirmăm programarea rapid prin telefon sau WhatsApp.')}</p>
            <ul class="booking-perks">
              <li>${s('✓ Fără timp pierdut la telefon')}</li>
              <li>${s('✓ Confirmare rapidă din partea echipei')}</li>
              <li>${s('✓ Posibilitate simplă de reprogramare')}</li>
            </ul>
          </div>
          <form class="card interactive-form" id="bookingForm">
            <h3>${s('Solicită programare')}</h3>
            <div class="form-row">
              <label><span>${s('Numele tău')}</span>
                <input type="text" name="nume" required placeholder="Ex: Maria Ionescu" />
              </label>
              <label><span>${s('Telefon')}</span>
                <input type="tel" name="telefon" required placeholder="07xx xxx xxx" />
              </label>
            </div>
            <label><span>${s('Serviciul dorit')}</span>
              <select name="serviciu">
                ${services.length
                  ? services.map(sv => `<option value="${esc(sv.title)}">${esc(sv.title)}${sv.price ? ` (${esc(sv.price)})` : ''}</option>`).join('')
                  : '<option value="Consultanță generală">Consultanță generală</option>'}
              </select>
            </label>
            <div class="form-row">
              <label><span>${s('Data dorită')}</span>
                <input type="date" name="data" id="bookingDateInput" required />
              </label>
              <label><span>${s('Interval orar')}</span>
                <select name="ora">
                  <option>09:00 – 11:00</option>
                  <option>11:00 – 13:00</option>
                  <option>13:00 – 16:00</option>
                  <option>16:00 – 19:00</option>
                </select>
              </label>
            </div>
            <button type="submit" class="btn-main btn-full">${s('Trimite cererea de programare')}</button>
            <div class="form-feedback plain-ui" aria-live="polite"></div>
          </form>
        </div>
      </section>`
      : '';

    const reviewsHtml = apps.recenzii && reviews.length
      ? `
      <section id="recenzii" class="section">
        <div class="container">
          <div class="section-head">
            <span class="eyebrow">${s('Păreri reale')}</span>
            <h2>${s('Ce spun clienții noștri')}</h2>
          </div>
          <div class="cards-grid">
            ${reviews.map(r => `
              <article class="card review-card">
                <div class="stars" aria-label="5 din 5 stele">${s('★★★★★')}</div>
                <p class="review-text">${s(`„${r.text}”`)}</p>
                <div class="review-author">
                  <strong>${s(r.author)}</strong>
                  <span>${s(r.role || 'Client verificat')}</span>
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
            <span class="eyebrow">${s('Informații utile')}</span>
            <h2>${s('Întrebări frecvente')}</h2>
          </div>
          <div class="faq-list">
            ${faqs.map((f, idx) => `
              <details class="faq-item"${idx === 0 ? ' open' : ''}>
                <summary>${s(f.q)}</summary>
                <p>${s(f.a)}</p>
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
            <span class="eyebrow">${s('Contact')}</span>
            <h2>${s('Suntem aici să te ajutăm')}</h2>
            <p>${s('Scrie-ne un mesaj sau contactează-ne direct prin telefon.')}</p>
          </div>
          <div class="contact-grid ${apps.formularContact && apps.hartaProgram ? 'two-col' : 'one-col'}">
            ${apps.hartaProgram ? `
              <div class="card contact-info-card">
                <h3>${s('Date de contact & Program')}</h3>
                <ul class="contact-list">
                  ${config.phone ? `<li><strong>${s('Telefon:')}</strong> <a href="tel:${esc(telHref)}">${s(config.phone)}</a></li>` : ''}
                  ${config.email ? `<li><strong>${s('Email:')}</strong> <a href="mailto:${esc(config.email)}">${s(config.email)}</a></li>` : ''}
                  ${config.address ? `<li><strong>${s('Adresă:')}</strong> ${s(config.address)}</li>` : ''}
                  ${config.schedule ? `<li><strong>${s('Program:')}</strong> ${s(config.schedule)}</li>` : ''}
                </ul>
                <div class="map-box">
                  <div class="map-pin">📍</div>
                  <div>
                    <strong>${s(config.address || bizName)}</strong>
                    <p>${s('Deschide traseul direct pe telefon sau computer.')}</p>
                  </div>
                  <a class="btn-outline" href="https://www.google.com/maps/search/?api=1&query=${mapsQuery}" target="_blank" rel="noopener">${s('Deschide în Google Maps')}</a>
                </div>
                ${(safeFb || safeIg) ? `
                  <div class="social-links">
                    ${safeFb ? `<a href="${esc(safeFb)}" target="_blank" rel="noopener">${s('Facebook')}</a>` : ''}
                    ${safeIg ? `<a href="${esc(safeIg)}" target="_blank" rel="noopener">${s('Instagram')}</a>` : ''}
                  </div>
                ` : ''}
              </div>
            ` : ''}

            ${apps.formularContact ? `
              <form class="card interactive-form" id="contactForm">
                <h3>${s('Trimite un mesaj')}</h3>
                <div class="form-row">
                  <label><span>${s('Nume')}</span>
                    <input type="text" name="nume" required placeholder="Numele tău" />
                  </label>
                  <label><span>${s('Telefon sau Email')}</span>
                    <input type="text" name="contact" required placeholder="Cum te putem contacta?" />
                  </label>
                </div>
                <label><span>${s('Mesajul tău')}</span>
                  <textarea name="mesaj" rows="4" required placeholder="Spune-ne cu ce te putem ajuta..."></textarea>
                </label>
                <button type="submit" class="btn-main btn-full">${s('Trimite mesajul')}</button>
                <div class="form-feedback plain-ui" aria-live="polite"></div>
              </form>
            ` : ''}
          </div>
        </div>
      </section>`
      : '';

    const waFloatHtml = apps.whatsapp && waNumber
      ? `<a class="fab-whatsapp" href="https://wa.me/${esc(waNumber)}?text=${encodeURIComponent('Bună ziua! Am văzut site-ul ' + bizName + ' și aș dori mai multe detalii.')}" target="_blank" rel="noopener" aria-label="WhatsApp">
          <span>💬</span><strong>${s('WhatsApp')}</strong>
        </a>`
      : '';

    const callFloatHtml = apps.apelRapid && telHref
      ? `<a class="fab-call" href="tel:${esc(telHref)}" aria-label="Sună acum">📞 ${s('Sună acum')}</a>`
      : '';

    const cookieBannerHtml = apps.gdprCookie
      ? `<div class="cookie-banner" id="cookieBanner" role="region" aria-label="Cookie">
          <p>${s('Acest site folosește cookie-uri esențiale pentru o experiență sigură și rapidă, în conformitate cu Regulamentul (UE) 2016/679 (GDPR).')}</p>
          <div class="cookie-actions">
            <button type="button" class="btn-outline btn-sm-site" data-open-legal="gdpr">${s('Detalii GDPR')}</button>
            <button type="button" class="btn-main btn-sm-site" id="acceptCookieBtn">${s('Acceptă')}</button>
          </div>
        </div>`
      : '';

    const legalLinksHtml = apps.gdprCookie
      ? `<div class="footer-legal">
          <a href="#gdpr" data-open-legal="gdpr">${s('Politică de Confidențialitate (GDPR)')}</a>
          <span>${s('•')}</span>
          <a href="#termeni" data-open-legal="termeni">${s('Termeni și Condiții')}</a>
          <span>${s('•')}</span>
          <a href="https://anpc.ro/ce-este-sal/" target="_blank" rel="noopener">${s('ANPC — SAL')}</a>
          <span>${s('•')}</span>
          <a href="https://ec.europa.eu/consumers/odr" target="_blank" rel="noopener">${s('SOL (Soluționare Online Litigii)')}</a>
        </div>`
      : '';

    const legalModalHtml = apps.gdprCookie
      ? `<div class="legal-modal-bg" id="legalModalBg" hidden>
          <div class="legal-modal" role="dialog" aria-modal="true" aria-labelledby="legalModalTitle">
            <div class="legal-modal-head">
              <h3 id="legalModalTitle">${s('Informații Legale')}</h3>
              <button type="button" id="legalModalClose" class="plain-ui" aria-label="Închide">&times;</button>
            </div>
            <div class="legal-modal-body" id="legalModalBody"></div>
          </div>
        </div>`
      : '';

    const companyIdentityLine = `${legalEntity}${companyCui ? ` • ${companyCui}` : ''}${config.address ? ` • ${config.address}` : ''}`;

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

    return `<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(seoTitle)}</title>
  <meta name="description" content="${esc(seoDesc)}" />
  ${seoKeywords ? `<meta name="keywords" content="${esc(seoKeywords)}" />` : ''}
  <meta name="robots" content="noai, noimageai" />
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
  <style id="sansAiFontStyle">
    ${fontFaceCss}
  </style>
  <style>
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
      --font-head: ${activeFontStack};
      --font-body: ${activeFontStack};
      --font-plain: system-ui, -apple-system, 'Segoe UI', sans-serif;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html { scroll-behavior: smooth; }
    body {
      background: var(--bg);
      color: var(--text);
      font-family: var(--font-body);
      line-height: ${bodyLineHeight};
      -webkit-font-smoothing: antialiased;
    }
    input, select, textarea, option, .plain-ui { font-family: var(--font-plain) !important; }
    img { max-width: 100%; display: block; }
    a { color: inherit; text-decoration: none; }
    .container { width: 100%; max-width: 1120px; margin: 0 auto; padding: 0 22px; }

    .site-header {
      position: sticky; top: 0; z-index: 40;
      background: ${theme.isDark ? 'rgba(9, 13, 22, 0.88)' : 'rgba(255, 255, 255, 0.88)'};
      backdrop-filter: blur(12px); border-bottom: 1px solid var(--border);
    }
    .nav-inner { height: 68px; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    .site-brand { display: flex; align-items: center; gap: 10px; font-family: var(--font-head); font-weight: 700; font-size: 18px; }
    .site-logo-badge {
      width: 38px; height: 38px; border-radius: var(--r-btn);
      background: var(--accent); color: var(--accent-contrast);
      display: grid; place-items: center; font-size: 14px; font-weight: 700;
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
    .hero h1 { font-family: var(--font-head); font-size: clamp(30px, 4.5vw, 48px); line-height: 1.15; letter-spacing: ${headingTracking}; text-transform: ${headingTransform}; margin-bottom: 18px; }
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
    .stat-val { font-family: var(--font-head); font-size: clamp(24px, 3vw, 34px); font-weight: 700; color: var(--accent); }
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
      background: var(--bg); color: var(--text); font-size: 14px; outline: none;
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
    .faq-item summary::after { content: '+'; font-size: 20px; color: var(--accent); font-family: var(--font-plain); }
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
        <span>${s(bizName)}</span>
      </a>
      <nav class="site-nav" id="siteNav">
        ${navLinks.map(l => `<a href="${l.href}">${s(l.label)}</a>`).join('')}
      </nav>
      <div class="nav-actions">
        ${config.phone ? `<a href="tel:${esc(telHref)}" class="btn-outline btn-sm-site">${s(config.phone)}</a>` : ''}
        <button type="button" class="menu-toggle plain-ui" id="menuToggle" aria-label="Meniu">☰</button>
      </div>
    </div>
  </header>

  <main>
    <section class="hero">
      <div class="container hero-grid">
        <div class="hero-copy">
          ${config.address ? `<div class="hero-pill">📍 ${s(config.address)}</div>` : ''}
          <h1>${s(config.tagline || bizName)}</h1>
          <p class="hero-sub">${s(config.subtitle || '')}</p>
          <div class="hero-cta-row">
            <a href="${ctaTarget}" class="btn-main">${s(config.ctaText || 'Contactează-ne')}</a>
            ${apps.servicii && services.length ? `<a href="#servicii" class="btn-outline">${s('Vezi serviciile')}</a>` : ''}
          </div>
        </div>
        ${heroAsideHtml}
      </div>
    </section>

    ${statsHtml}
    ${servicesHtml}
    ${aboutHtml}
    ${galleryHtml}
    ${bookingHtml}
    ${reviewsHtml}
    ${faqHtml}
    ${contactHtml}
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div>
        <div>${s(`© ${new Date().getFullYear()} `)}<strong>${s(bizName)}</strong>${s('. Toate drepturile rezervate.')}</div>
        <div class="footer-company-id">${s(`Operator: ${companyIdentityLine} • Protejat Sans AI`)}</div>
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
          fb.textContent = 'Mulțumim, ' + nume + '! Cererea ta pentru ' + data + ' (' + ora + ') a fost înregistrată.';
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
          title: '${s('Politică de Confidențialitate (GDPR)')}',
          html: '<p><strong>${s('Operator date:')}</strong> ${s(legalEntity)}${companyCui ? s(' (' + companyCui + ')') : ''}, ${s(config.address || 'România')}.</p>' +
                '<p><strong>${s('Scopul prelucrării:')}</strong> ${s('Datele furnizate prin formularele de contact sau programări sunt utilizate exclusiv pentru a răspunde solicitărilor tale, conform GDPR.')}</p>' +
                '<p><strong>${s('Drepturile tale:')}</strong> ${s('Ai dreptul de acces, rectificare, ștergere și opoziție. Contact: ')}<strong>${s(config.email || config.phone || 'datele de contact afișate')}</strong>.</p>'
        },
        termeni: {
          title: '${s('Termeni și Condiții')}',
          html: '<p>${s('Prezentul site este administrat de ')}<strong>${s(legalEntity)}</strong>${companyCui ? s(' (' + companyCui + ')') : ''}.</p>' +
                '<p>${s('Informațiile și tarifele afișate au rol orientativ și pot fi actualizate periodic.')}</p>' +
                '<p>${s('Pentru litigii: ')}<a href="https://anpc.ro/ce-este-sal/" target="_blank" rel="noopener" style="text-decoration:underline">${s('ANPC — SAL')}</a> ${s('sau')} <a href="https://ec.europa.eu/consumers/odr" target="_blank" rel="noopener" style="text-decoration:underline">${s('SOL')}</a>.</p>'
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
    })();
  </script>
</body>
</html>`;
  }

  window.generateSiteHtml = generateSiteHtml;
})();
