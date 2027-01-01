/* ==========================================================================
   PCT × Xiaomi Fleet Hub V2 — Style #07 Porcelain Card & Orange Enamel Icons
   Bespoke realistic layered SVG icon engine + Custom Image Upload processor
   ========================================================================== */
(function () {
  'use strict';
  window.PCT = window.PCT || {};

  let svgUid = 0;
  function nextUid() {
    svgUid += 1;
    return 'p7_' + svgUid;
  }

  function shapeRadiusCss(shape, size) {
    if (shape === 'circle') return '999px';
    if (shape === 'rounded') return `${Math.max(4, Math.round(size * 0.16))}px`;
    return `${Math.max(6, Math.round(size * 0.25))}px`; // squircle default
  }

  // ---- Bespoke Style #07 Porcelain Card & Orange Enamel Vector Artworks (56x56) ----
  function getCategoryArtwork(name, u) {
    const o = `url(#po_${u})`;
    const d = `url(#pd_${u})`;
    const m = '#4B5563';
    const art = {
      home: `
        <rect x="13" y="13" width="30" height="30" rx="8" fill="${o}"/>
        <text x="28" y="33.5" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-weight="900" font-size="14" letter-spacing="-0.4" fill="#FFFFFF">MI</text>
      `,
      layers: `
        <polygon points="28,12 44,20 28,28 12,20" fill="${o}"/>
        <path d="M12 28l16 8 16-8" fill="none" stroke="#181A1F" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M12 36l16 8 16-8" fill="none" stroke="${m}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
      `,
      briefcase: `
        <path d="M21 18v-2.5a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3V18" fill="none" stroke="#181A1F" stroke-width="3" stroke-linecap="round"/>
        <rect x="11" y="18" width="34" height="25" rx="6" fill="${d}"/>
        <path d="M11 27h34" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1.5"/>
        <rect x="23" y="24" width="10" height="7" rx="2.5" fill="${o}"/>
      `,
      shield: `
        <path d="M28 10l15 5.5v11.2c0 9.4-6.4 16.5-15 19.3-8.6-2.8-15-9.9-15-19.3V15.5L28 10Z" fill="${d}"/>
        <path d="M28 15.5l9.5 3.6v7.1c0 6-4 10.6-9.5 12.6-5.5-2-9.5-6.6-9.5-12.6v-7.1l9.5-3.6Z" fill="${o}"/>
        <path d="M24 27.5l3 3 5.5-6" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      `,
      headset: `
        <rect x="11" y="14" width="25" height="20" rx="6.5" fill="${d}"/>
        <path d="M16 33l-3 5 7-3" fill="#181A1F"/>
        <rect x="21" y="23" width="24" height="18" rx="6" fill="${o}"/>
        <circle cx="28" cy="32" r="1.8" fill="#FFFFFF"/>
        <circle cx="33" cy="32" r="1.8" fill="#FFFFFF"/>
        <circle cx="38" cy="32" r="1.8" fill="#FFFFFF"/>
      `,
      'map-pin': `
        <rect x="11" y="23" width="34" height="21" rx="5.5" fill="#E2E8F0"/>
        <path d="M22 23v21M34 23v21" stroke="#CBD5E1" stroke-width="1.6"/>
        <path d="M28 10c-5.4 0-9.6 4.1-9.6 9.3 0 7.3 9.6 17.5 9.6 17.5s9.6-10.2 9.6-17.5C37.6 14.1 33.4 10 28 10Z" fill="${o}"/>
        <circle cx="28" cy="19.3" r="3.4" fill="#FFFFFF"/>
      `,
      'bar-chart-3': `
        <rect x="13" y="29" width="7" height="14" rx="2.4" fill="${d}"/>
        <rect x="24.5" y="21" width="7" height="22" rx="2.4" fill="${m}"/>
        <rect x="36" y="13" width="7" height="30" rx="2.4" fill="${o}"/>
        <rect x="11" y="43" width="34" height="2.4" rx="1.2" fill="#CBD5E1"/>
      `,
      'book-open': `
        <path d="M11 16c5 0 11 1.2 15 4.2V42c-4-2.4-10-3.4-15-3.4V16Z" fill="${d}"/>
        <path d="M45 16c-5 0-11 1.2-15 4.2V42c4-2.4 10-3.4 15-3.4V16Z" fill="#374151"/>
        <path d="M35 16.5v13l3.2-2.2 3.2 2.2v-13" fill="${o}"/>
        <path d="M15 23h7M15 28h7M15 33h5" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="1.8" stroke-linecap="round"/>
      `,
      wrench: `
        <path d="M37.5 14.5a7.5 7.5 0 0 0-9.8 9.8L15 37a3.2 3.2 0 0 0 4.5 4.5l12.7-12.7a7.5 7.5 0 0 0 9.8-9.8l-4.2 4.2-3.5-1-1-3.5 4.2-4.2Z" fill="${d}"/>
        <circle cx="17.5" cy="39" r="2.2" fill="${o}"/>
        <circle cx="38" cy="18" r="3.2" fill="${o}"/>
      `,
      'phone-call': `
        <rect x="13" y="13" width="30" height="30" rx="9" fill="${d}"/>
        <path d="M21 20.5c0 8.6 6.9 15.5 15.5 15.5l2.2-3.8-4.4-2.4-2 2a10.5 10.5 0 0 1-5.1-5.1l2-2-2.4-4.4-3.8 2.2Z" fill="${o}"/>
        <path d="M31 19a6 6 0 0 1 6 6" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>
      `,
      users: `
        <circle cx="35.5" cy="21" r="5" fill="${m}"/>
        <path d="M27.5 39c.6-5.2 4-8 8.5-8 4.4 0 7.6 2.8 8 8" fill="${m}"/>
        <circle cx="23.5" cy="20" r="6" fill="${o}"/>
        <path d="M11.5 41c.6-6.8 5.2-10.5 12-10.5S34.9 34.2 35.5 41" fill="${d}"/>
      `,
      truck: `
        <rect x="10" y="18" width="22" height="17" rx="4" fill="${d}"/>
        <path d="M32 22h7.5l4.5 5.5V35H32z" fill="${o}"/>
        <path d="M34 24.5h4.8l2.6 3.2H34z" fill="#FFFFFF" opacity="0.85"/>
        <circle cx="18" cy="37.5" r="3.8" fill="#FFFFFF" stroke="#181A1F" stroke-width="2.4"/>
        <circle cx="38" cy="37.5" r="3.8" fill="#FFFFFF" stroke="#181A1F" stroke-width="2.4"/>
      `,
      package: `
        <polygon points="28,11 44,19 28,27 12,19" fill="${o}"/>
        <polygon points="12,19 28,27 28,44 12,36" fill="${d}"/>
        <polygon points="44,19 28,27 28,44 44,36" fill="#374151"/>
        <polygon points="21,14.6 37,22.6 33.5,24.4 17.5,16.4" fill="#FFFFFF" opacity="0.82"/>
      `,
      car: `
        <path d="M12 29l3.2-9a4 4 0 0 1 3.8-2.7h18a4 4 0 0 1 3.8 2.7l3.2 9v8.5a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V36H19v1.5a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V29Z" fill="${d}"/>
        <path d="M17.5 21.5h21l2.2 6H15.3l2.2-6Z" fill="${o}"/>
        <circle cx="18" cy="32" r="2.2" fill="#FFFFFF"/>
        <circle cx="38" cy="32" r="2.2" fill="#FFFFFF"/>
      `,
      sparkles: `
        <path d="M26 11l3.6 11.4L41 26l-11.4 3.6L26 41l-3.6-11.4L11 26l11.4-3.6L26 11Z" fill="${o}"/>
        <path d="M41 12l1.4 4.2L46.6 17.6l-4.2 1.4L41 23.2l-1.4-4.2-4.2-1.4 4.2-1.4L41 12Z" fill="${d}"/>
        <circle cx="40.5" cy="39" r="2.6" fill="${d}"/>
      `,
      lock: `
        <path d="M20 25v-4.5a8 8 0 0 1 16 0V25" fill="none" stroke="#181A1F" stroke-width="3.6" stroke-linecap="round"/>
        <rect x="14" y="24" width="28" height="20" rx="6" fill="${d}"/>
        <circle cx="28" cy="33" r="3.5" fill="${o}"/>
        <rect x="26.5" y="34.5" width="3" height="5" rx="1.4" fill="${o}"/>
      `,
      folder: `
        <path d="M11 18a4 4 0 0 1 4-4h9l3.5 4H41a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4V18Z" fill="${d}"/>
        <rect x="11" y="22" width="34" height="20" rx="4.5" fill="${o}"/>
        <rect x="16" y="26.5" width="12" height="2.6" rx="1.3" fill="#FFFFFF" opacity="0.75"/>
      `,
      globe: `
        <circle cx="28" cy="28" r="15.5" fill="${d}"/>
        <ellipse cx="28" cy="28" rx="7.2" ry="15.5" fill="none" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1.8"/>
        <path d="M13 28h30M15.5 21h25M15.5 35h25" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1.6"/>
        <circle cx="36" cy="20" r="5" fill="${o}" stroke="#FFFFFF" stroke-width="1.8"/>
      `,
      star: `
        <polygon points="28,11 33.2,21.5 44.8,23.2 36.4,31.3 38.4,42.8 28,37.3 17.6,42.8 19.6,31.3 11.2,23.2 22.8,21.5" fill="${o}"/>
        <circle cx="28" cy="28" r="3.6" fill="#FFFFFF" opacity="0.8"/>
      `,
      bookmark: `
        <path d="M16 12a4 4 0 0 1 4-4h16a4 4 0 0 1 4 4v33l-12-8-12 8V12Z" fill="${o}"/>
        <rect x="21" y="15" width="14" height="3.2" rx="1.6" fill="#FFFFFF" opacity="0.8"/>
      `,
      tag: `
        <path d="M14 14h13.5l16 16a3 3 0 0 1 0 4.2l-9.3 9.3a3 3 0 0 1-4.2 0l-16-16V14Z" fill="${d}"/>
        <circle cx="22" cy="22" r="3.6" fill="${o}"/>
      `,
      database: `
        <path d="M13 21v17c0 3.3 6.7 6 15 6s15-2.7 15-6V21" fill="${d}"/>
        <path d="M13 29.5c0 3.3 6.7 6 15 6s15-2.7 15-6" fill="none" stroke="#FFFFFF" stroke-opacity="0.28" stroke-width="2"/>
        <ellipse cx="28" cy="18.5" rx="15" ry="6" fill="${o}"/>
      `,
      'file-text': `
        <path d="M16 11h17l9 9v24a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3V14a3 3 0 0 1 3-3Z" fill="${d}"/>
        <polygon points="33,11 42,20 33,20" fill="${o}"/>
        <rect x="18" y="25" width="18" height="3" rx="1.5" fill="${o}"/>
        <rect x="18" y="31.5" width="18" height="2.6" rx="1.3" fill="#FFFFFF" opacity="0.65"/>
        <rect x="18" y="37" width="12" height="2.6" rx="1.3" fill="#FFFFFF" opacity="0.65"/>
      `,
      'message-circle': `
        <path d="M28 12c-9.4 0-17 6.7-17 15 0 3.7 1.5 7 4 9.6L12 44l8.8-2.4c2.2.7 4.7 1.1 7.2 1.1 9.4 0 17-6.7 17-15s-7.6-15.7-17-15.7Z" fill="${d}"/>
        <circle cx="21.5" cy="27.5" r="2.5" fill="${o}"/>
        <circle cx="28" cy="27.5" r="2.5" fill="${o}"/>
        <circle cx="34.5" cy="27.5" r="2.5" fill="${o}"/>
      `,
      compass: `
        <circle cx="28" cy="28" r="16" fill="${d}"/>
        <polygon points="35.5,20.5 30.5,30.5 20.5,35.5 25.5,25.5" fill="${o}"/>
        <circle cx="28" cy="28" r="2.3" fill="#FFFFFF"/>
      `,
      award: `
        <path d="M21 32l-3 13 10-4.5 10 4.5-3-13" fill="${d}"/>
        <circle cx="28" cy="23" r="11.5" fill="${o}"/>
        <circle cx="28" cy="23" r="5" fill="#FFFFFF" opacity="0.88"/>
      `,
      bell: `
        <path d="M28 11c-6.5 0-11 4.8-11 11.2V31l-3.5 4.5h29L39 31v-8.8C39 15.8 34.5 11 28 11Z" fill="${d}"/>
        <circle cx="28" cy="40.5" r="4" fill="${o}"/>
        <circle cx="37.5" cy="16" r="4.2" fill="${o}" stroke="#FFFFFF" stroke-width="1.8"/>
      `,
      cpu: `
        <path d="M20 10v5M28 10v5M36 10v5M20 41v5M28 41v5M36 41v5M10 20h5M10 28h5M10 36h5M41 20h5M41 28h5M41 36h5" stroke="#64748B" stroke-width="2.6" stroke-linecap="round"/>
        <rect x="15" y="15" width="26" height="26" rx="5.5" fill="${d}"/>
        <rect x="21.5" y="21.5" width="13" height="13" rx="3" fill="${o}"/>
      `,
      grid: `
        <rect x="12" y="12" width="14" height="14" rx="4" fill="${o}"/>
        <rect x="30" y="12" width="14" height="14" rx="4" fill="${d}"/>
        <rect x="12" y="30" width="14" height="14" rx="4" fill="${d}"/>
        <rect x="30" y="30" width="14" height="14" rx="4" fill="${m}"/>
      `,
      zap: `
        <polygon points="31,10 14,31 27,31 24.5,46 42,24.5 29,24.5" fill="${o}"/>
      `
    };
    return art[name] || art.folder;
  }

  // ---- Porcelain Tile Wrapper SVG (Style #07 Signature Surface) ----
  function renderPorcelainTileSvg(innerSvg, size, shape = 'squircle', u = null) {
    const uid = u || nextUid();
    const rx = shape === 'circle' ? 26 : shape === 'rounded' ? 9 : 14;
    return `<svg class="porcelain-svg" width="${size}" height="${size}" viewBox="0 0 56 56" aria-hidden="true">
      <defs>
        <linearGradient id="pw_${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#FFFFFF"/>
          <stop offset="100%" stop-color="#EAEEF4"/>
        </linearGradient>
        <linearGradient id="po_${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FF8C38"/>
          <stop offset="100%" stop-color="#E65200"/>
        </linearGradient>
        <linearGradient id="pd_${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#2B303A"/>
          <stop offset="100%" stop-color="#14161A"/>
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="53" height="53" rx="${rx}" fill="url(#pw_${uid})" stroke="#D2D8E1" stroke-width="1.4"/>
      <rect x="2.6" y="2.6" width="50.8" height="50.8" rx="${Math.max(rx - 1, 6)}" fill="none" stroke="#FFFFFF" stroke-opacity="0.82" stroke-width="1"/>
      ${innerSvg}
    </svg>`;
  }

  function renderCustomImageBadge(dataUrl, size, shape = 'squircle', title = '') {
    const r = shapeRadiusCss(shape, size);
    const safeUrl = window.PCT.config.escapeHtml(dataUrl);
    const safeTitle = window.PCT.config.escapeHtml(title);
    return `<span class="porcelain-icon-wrap is-custom-img" style="width:${size}px;height:${size}px;border-radius:${r};" title="${safeTitle}">
      <img src="${safeUrl}" alt="${safeTitle}" loading="lazy" />
    </span>`;
  }

  // Render any of the 30 category icons (or custom image) in Style #07 Porcelain!
  function porcelainIcon(name, size = 34, opts = {}) {
    if (opts && opts.customIcon && /^data:image\//i.test(opts.customIcon)) {
      return renderCustomImageBadge(opts.customIcon, size, opts.iconShape || 'squircle', opts.title || name || '');
    }
    const uid = nextUid();
    const inner = getCategoryArtwork(name || 'folder', uid);
    const r = shapeRadiusCss((opts && opts.iconShape) || 'squircle', size);
    return `<span class="porcelain-icon-wrap" style="width:${size}px;height:${size}px;border-radius:${r};" title="${window.PCT.config.escapeHtml((opts && opts.title) || '')}">
      ${renderPorcelainTileSvg(inner, size, (opts && opts.iconShape) || 'squircle', uid)}
    </span>`;
  }

  // ---- Platform / Brand Detection + Bespoke #07 Porcelain Brand Artworks ----
  function detectPlatform(url, title) {
    const u = String(url || '').toLowerCase();
    const t = String(title || '').toLowerCase();

    if (!u || !/^https?:\/\//i.test(u)) {
      if (t.includes('แอร์') || t.includes('air')) {
        return { id: 'tpl-ac', label: 'Template แอร์' };
      }
      if (t.includes('ซักผ้า') || t.includes('wm') || t.includes('washer')) {
        return { id: 'tpl-wm', label: 'Template ซักผ้า' };
      }
      if (t.includes('ที่อยู่') || t.includes('warehouse')) {
        return { id: 'tpl-addr', label: 'ที่อยู่จัดส่ง' };
      }
      if (t.includes('ทะเบียนรถ')) {
        return { id: 'tpl-car', label: 'ข้อมูลรถบริการ' };
      }
      return { id: 'template', label: 'เทมเพลตข้อความ' };
    }

    if (u.includes('docs.google.com/forms')) return { id: 'gforms', label: 'Google Forms' };
    if (u.includes('docs.google.com')) return { id: 'gsheets', label: 'Google Sheets' };
    if (u.includes('feishu.cn') || u.includes('larksuite.com')) return { id: 'feishu', label: 'Feishu / Lark' };
    if (u.includes('asp.mi.com')) return { id: 'xiaomi', label: 'Xiaomi XMS' };
    if (u.includes('line.biz') || u.includes('line.me') || u.includes('lin.ee')) return { id: 'line', label: 'LINE OA' };
    if (u.includes('thaieasypass')) return { id: 'easypass', label: 'EXAT Easy Pass' };
    if (u.includes('github.io')) return { id: 'webapp', label: 'Web Helper' };
    return { id: 'web', label: 'Web Portal' };
  }

  function getPlatformArtwork(platId, u) {
    const o = `url(#po_${u})`;
    const d = `url(#pd_${u})`;
    const map = {
      xiaomi: `
        <rect x="13" y="13" width="30" height="30" rx="8" fill="${o}"/>
        <text x="28" y="33.5" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-weight="900" font-size="14" fill="#FFFFFF">MI</text>
      `,
      gsheets: `
        <path d="M16 11h17l9 9v24a3.5 3.5 0 0 1-3.5 3.5h-22.5A3.5 3.5 0 0 1 12.5 44V14.5A3.5 3.5 0 0 1 16 11Z" fill="#16A34A"/>
        <polygon points="33,11 42,20 33,20" fill="#14532D" opacity="0.45"/>
        <rect x="18" y="25" width="20" height="14" rx="2" fill="none" stroke="#FFFFFF" stroke-width="2"/>
        <path d="M18 30h20M18 34.5h20M25.5 25v14" stroke="#FFFFFF" stroke-width="1.8"/>
      `,
      gforms: `
        <path d="M16 11h17l9 9v24a3.5 3.5 0 0 1-3.5 3.5h-22.5A3.5 3.5 0 0 1 12.5 44V14.5A3.5 3.5 0 0 1 16 11Z" fill="#7C3AED"/>
        <polygon points="33,11 42,20 33,20" fill="#4C1D95" opacity="0.45"/>
        <circle cx="20.5" cy="27" r="1.9" fill="#FFFFFF"/><rect x="24.5" y="25.6" width="12" height="2.8" rx="1.4" fill="#FFFFFF"/>
        <circle cx="20.5" cy="33.5" r="1.9" fill="#FFFFFF"/><rect x="24.5" y="32.1" width="12" height="2.8" rx="1.4" fill="#FFFFFF"/>
        <circle cx="20.5" cy="39.5" r="1.9" fill="#FFFFFF"/><rect x="24.5" y="38.1" width="8.5" height="2.8" rx="1.4" fill="#FFFFFF"/>
      `,
      feishu: `
        <path d="M12 19.5L42 12l-11 16.5L41 42l-20-7-9 7.5 6-15L12 19.5Z" fill="#2563EB"/>
        <path d="M22 25.5L42 12l-11 16.5-9-3Z" fill="#38BDF8"/>
      `,
      line: `
        <path d="M28 12C18.2 12 10.5 18.6 10.5 26.8c0 4.8 2.8 9 7.2 11.7-.3 1.7-1.1 4.6-1.3 5.2-.2.7.5.9 1 .5.6-.4 5.2-3.5 7.3-4.9 1.1.2 2.2.3 3.3.3 9.8 0 17.5-6.6 17.5-14.8S37.8 12 28 12Z" fill="#06C755"/>
        <text x="28" y="30.5" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-weight="900" font-size="10.5" letter-spacing="0.4" fill="#FFFFFF">LINE</text>
      `,
      easypass: `
        <rect x="12" y="13" width="32" height="30" rx="7" fill="${d}"/>
        <path d="M19 39l5-22h8l5 22" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M28 21v4M28 29v5" stroke="${o}" stroke-width="3" stroke-linecap="round"/>
      `,
      webapp: `
        <rect x="11" y="14" width="34" height="28" rx="6" fill="${d}"/>
        <path d="M22 24l-4.5 4.5L22 33M34 24l4.5 4.5L34 33" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M30 22l-4 13" stroke="${o}" stroke-width="2.6" stroke-linecap="round"/>
      `,
      web: getCategoryArtwork('globe', u),
      'tpl-ac': `
        <rect x="10" y="14" width="36" height="16" rx="5" fill="${d}"/>
        <rect x="15" y="23" width="26" height="3.2" rx="1.6" fill="${o}"/>
        <path d="M18 35c0 4-3 6-3 7M28 35v7M38 35c0 4 3 6 3 7" fill="none" stroke="${o}" stroke-width="2.8" stroke-linecap="round"/>
      `,
      'tpl-wm': `
        <rect x="13" y="11" width="30" height="34" rx="5.5" fill="${d}"/>
        <circle cx="19.5" cy="17" r="1.8" fill="${o}"/>
        <circle cx="24.5" cy="17" r="1.8" fill="#FFFFFF" opacity="0.7"/>
        <circle cx="28" cy="31.5" r="8.5" fill="#FFFFFF" opacity="0.16" stroke="${o}" stroke-width="2.8"/>
        <path d="M23 32c2-2.2 4 2.2 6 0s4-2.2 4 0" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
      `,
      'tpl-addr': getCategoryArtwork('map-pin', u),
      'tpl-car': getCategoryArtwork('car', u),
      template: getCategoryArtwork('file-text', u)
    };
    return map[platId] || map.web;
  }

  // Brand / Card Porcelain Icon — supports optional custom uploaded image or custom vector icon!
  function brandAppIcon(url, title, size = 38, customOpts = null) {
    if (customOpts && customOpts.customIcon && /^data:image\//i.test(customOpts.customIcon)) {
      return renderCustomImageBadge(customOpts.customIcon, size, customOpts.iconShape || 'squircle', title || '');
    }
    if (customOpts && customOpts.icon) {
      return porcelainIcon(customOpts.icon, size, { iconShape: customOpts.iconShape || 'squircle', title: title || '' });
    }
    const p = detectPlatform(url, title);
    const uid = nextUid();
    const inner = getPlatformArtwork(p.id, uid);
    const shape = (customOpts && customOpts.iconShape) || 'squircle';
    const r = shapeRadiusCss(shape, size);
    return `<span class="porcelain-icon-wrap" style="width:${size}px;height:${size}px;border-radius:${r};" title="${window.PCT.config.escapeHtml(p.label)}">
      ${renderPorcelainTileSvg(inner, size, shape, uid)}
    </span>`;
  }

  // Reads live customizable icon & custom uploaded image from navTree (Hero, Sidebar, Peek, Organizer!)
  function categorySquircle(id, size = 42, explicitIcon = null, explicitCustom = null) {
    let icName = explicitIcon;
    let customImg = explicitCustom && explicitCustom.customIcon ? explicitCustom.customIcon : (typeof explicitCustom === 'string' ? explicitCustom : '');
    let shape = (explicitCustom && explicitCustom.iconShape) || 'squircle';

    if (window.PCT.store && typeof window.PCT.store.findSubItemLocation === 'function') {
      const loc = window.PCT.store.findSubItemLocation(id);
      if (loc && loc.item) {
        if (!icName && loc.item.icon) icName = loc.item.icon;
        if (!customImg && loc.item.customIcon) customImg = loc.item.customIcon;
        if (loc.item.iconShape) shape = loc.item.iconShape;
      } else {
        const grp = window.PCT.store.findGroupById(id);
        if (grp) {
          if (!icName && grp.icon) icName = grp.icon;
          if (!customImg && grp.customIcon) customImg = grp.customIcon;
          if (grp.iconShape) shape = grp.iconShape;
        }
      }
    }

    if (!icName) {
      const fallbackMap = {
        logi: 'home', cust: 'headset', ops: 'map-pin', claims: 'bar-chart-3',
        cat_1ysw82rn: 'book-open', cat_68od6fap: 'phone-call', people: 'users',
        logistics: 'truck', cat_w4u74o7a: 'sparkles', cat_esfziig5: 'lock'
      };
      icName = fallbackMap[id] || 'folder';
    }

    return porcelainIcon(icName, size, { customIcon: customImg, iconShape: shape });
  }

  // Client-side Canvas Image Processor: auto center-crop + resize to 128x128 WebP/PNG (<12KB!)
  function processImageFile(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type || !file.type.startsWith('image/')) {
        return reject(new Error('กรุณาเลือกไฟล์รูปภาพ (PNG / JPG / WebP / SVG)'));
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
      reader.onload = ev => {
        const srcUrl = ev.target && ev.target.result;
        const img = new Image();
        img.onerror = () => reject(new Error('ไฟล์รูปภาพไม่ถูกต้อง'));
        img.onload = () => {
          try {
            const dim = 128;
            const canvas = document.createElement('canvas');
            canvas.width = dim;
            canvas.height = dim;
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, dim, dim);

            const sw = img.naturalWidth || img.width || dim;
            const sh = img.naturalHeight || img.height || dim;
            const side = Math.min(sw, sh);
            const sx = Math.max(0, (sw - side) / 2);
            const sy = Math.max(0, (sh - side) / 2);
            ctx.drawImage(img, sx, sy, side, side, 0, 0, dim, dim);

            let out = '';
            try {
              out = canvas.toDataURL('image/webp', 0.86);
            } catch (_) {}
            if (!out || !out.startsWith('data:image/webp')) {
              out = canvas.toDataURL('image/png');
            }
            resolve(out);
          } catch (err) {
            resolve(srcUrl);
          }
        };
        img.src = srcUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  window.PCT.icons = {
    detectPlatform,
    brandAppIcon,
    categorySquircle,
    porcelainIcon,
    processImageFile
  };
})();
