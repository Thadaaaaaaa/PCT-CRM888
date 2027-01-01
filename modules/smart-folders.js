/* ==========================================================================
   PCT Smart Folder Groups & Minimal Card Enhancer (modules/smart-folders.js)
   - Preserves all 12 original categories & 57 cards (0 deletions!)
   - Auto-organizes scattered monthly/version/address cards into clean folders
   - Replaces raw URLs with crisp iOS source chips + single "เปิด ↗" button
   - Deduplicates 4 copy buttons into 1 clean SVG copy icon + 1 pin star
   ========================================================================== */
(function () {
  'use strict';

  const SMART_SEED_KEY = 'pctSmartFoldersSeed_v2';
  const PIN_STORAGE_KEY = 'pctPinnedCards_v1';

  const SVG_COPY = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  const SVG_CHECK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
  const SVG_STAR = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
  const SVG_STAR_FILLED = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';

  const SMART_GROUP_RULES = [
    {
      id: 'sg_staff_attendance',
      category: 'people',
      name: 'Attendance & พิมพ์ใบลงเวลา',
      description: 'รวมใบลงเวลา Attendance รายวัน / รายสัปดาห์ / รายเดือนสำหรับสั่งพิมพ์',
      match: t => /attendance/i.test(t)
    },
    {
      id: 'sg_staff_hr',
      category: 'people',
      name: 'HR & ประเมินบุคลากร',
      description: 'แบบประเมินทีมงานและข้อมูลสัมภาษณ์',
      match: t => /feedback|interview/i.test(t)
    },
    {
      id: 'sg_wh_addresses',
      category: 'cat_129pbvny',
      name: 'ที่อยู่จัดส่งคลังสินค้า (Warehouse C / Return / DOA)',
      description: 'รวมที่อยู่จัดส่งรับสินค้าใหม่ คืนสินค้า Return และคืนสินค้า DOA',
      match: t => /ที่อยู่จัดส่ง/i.test(t)
    },
    {
      id: 'sg_kol_archive',
      category: 'cat_w4u74o7a',
      name: 'KOL Archive (V1–V4)',
      description: 'ไฟล์นัดหมาย KOL เวอร์ชันเก่า V1–V4',
      match: t => /youtuber.*\bV[1-4]\b/i.test(t)
    },
    {
      id: 'sg_nss_satisfied',
      category: 'cat_68od6fap',
      name: 'ข้อมูลผลประเมินความพึงพอใจ (AC / WM / Xiaomi)',
      description: 'รวมตารางคะแนน NSS from Xiaomi, Data satisfied AC และ Satisfied WM',
      match: t => /satisfied|nss\s*from\s*xiaomi/i.test(t)
    },
    {
      id: 'sg_xms_guides',
      category: 'logi',
      name: 'คู่มือพื้นที่ & ข้อความอัปเดต XMS',
      description: 'รวม Area Bangkok CS และข้อความอัปเดต XMS',
      match: t => /area\s*bangkok|update\s*message/i.test(t)
    },
    {
      id: 'sg_report_sheets',
      category: 'claims',
      name: 'ลิงก์ชีทต้นฉบับ & รายงาน Xiaomi',
      description: 'รวมชีท Daily Report, Cancel/Reschedule และ Report Dashboard',
      match: t => /daily\s*report|cancel\/reschedule|report\s*dashboard/i.test(t)
    }
  ];

  function getPinnedSet() {
    try {
      const arr = JSON.parse(localStorage.getItem(PIN_STORAGE_KEY) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (_) {
      return new Set();
    }
  }

  function savePinnedSet(set) {
    try {
      localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(Array.from(set)));
    } catch (_) {}
  }

  function getSourceLabel(urlStr) {
    try {
      const u = new URL(urlStr);
      const h = u.hostname.toLowerCase();
      if (h.includes('docs.google.com')) {
        if (u.pathname.includes('/spreadsheets')) return 'Google Sheets';
        if (u.pathname.includes('/document')) return 'Google Docs';
        if (u.pathname.includes('/forms')) return 'Google Forms';
        return 'Google Docs';
      }
      if (h.includes('drive.google.com')) return 'Google Drive';
      if (h.includes('feishu.cn') || h.includes('larksuite.com')) return 'Feishu';
      if (h.includes('asp.mi.com')) return 'Xiaomi XMS';
      if (h.includes('github.io')) return 'PCT Web';
      if (h.includes('line.me')) return 'LINE';
      return h.replace(/^www\./, '');
    } catch (_) {
      return 'ลิงก์ภายนอก';
    }
  }

  function seedSmartFoldersOnce() {
    if (typeof DATA === 'undefined' || typeof CATALOG_GROUPS === 'undefined') return;
    try {
      if (localStorage.getItem(SMART_SEED_KEY) === '1') return;
    } catch (_) {}

    const usedMembers = new Set(CATALOG_GROUPS.flatMap(g => g.memberIds || []));
    const existingIds = new Set(CATALOG_GROUPS.map(g => g.id));
    let changed = false;

    SMART_GROUP_RULES.forEach(rule => {
      if (existingIds.has(rule.id)) return;
      const matched = DATA.filter(item =>
        item &&
        item.category === rule.category &&
        !usedMembers.has(item.id) &&
        rule.match(String(item.title || ''))
      ).map(item => item.id);

      if (matched.length >= 2) {
        CATALOG_GROUPS.push({
          id: rule.id,
          category: rule.category,
          name: rule.name,
          description: rule.description,
          memberIds: matched
        });
        matched.forEach(id => usedMembers.add(id));
        changed = true;
      }
    });

    if (changed) {
      if (typeof sanitizeCatalogGroups === 'function') {
        CATALOG_GROUPS = sanitizeCatalogGroups(CATALOG_GROUPS);
      }
      if (typeof saveAll === 'function') saveAll();
    }
    try { localStorage.setItem(SMART_SEED_KEY, '1'); } catch (_) {}
  }

  function copyQuick(text, btn) {
    const val = String(text || '').trim();
    if (!val) return;
    const done = () => {
      btn.innerHTML = SVG_CHECK;
      btn.classList.add('is-copied');
      setTimeout(() => {
        btn.innerHTML = SVG_COPY;
        btn.classList.remove('is-copied');
      }, 1200);
      if (typeof showToast === 'function') showToast('คัดลอกแล้ว');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(val).then(done).catch(() => {});
    } else {
      const ta = document.createElement('textarea');
      ta.value = val;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      done();
    }
  }

  function enhanceFoldersAndCards() {
    const main = document.getElementById('main');
    if (!main || typeof DATA === 'undefined' || typeof CATALOG_GROUPS === 'undefined') return;

    const itemMap = new Map(DATA.map(it => [it.id, it]));
    const pinned = getPinnedSet();

    // 1. Clean 1-click "เปิดล่าสุด ↗" pill on folder cards
    main.querySelectorAll('.cg-group-card[data-group-id]').forEach(cardEl => {
      if (cardEl.querySelector('.pct-folder-latest-btn')) return;
      const gId = cardEl.dataset.groupId;
      const grp = CATALOG_GROUPS.find(g => g.id === gId);
      if (!grp) return;
      const items = (grp.memberIds || []).map(id => itemMap.get(id)).filter(Boolean);
      const periodFn = (window.PCTCatalogGroups && window.PCTCatalogGroups.period) || (() => '');
      const urlFn = (window.PCTCatalogGroups && window.PCTCatalogGroups.linkUrl) || (u => u || '');
      const sorted = items.slice().sort((a, b) =>
        String(periodFn(b)).localeCompare(String(periodFn(a))) ||
        String(b.title || '').localeCompare(String(a.title || ''), 'th')
      );
      const latestWithUrl = sorted.find(it => urlFn(it.url));
      if (!latestWithUrl) return;

      const a = document.createElement('a');
      a.className = 'pct-folder-latest-btn';
      a.href = urlFn(latestWithUrl.url);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.title = 'เปิดล่าสุด: ' + latestWithUrl.title;
      a.textContent = 'เปิดล่าสุด ↗';
      a.addEventListener('click', ev => ev.stopPropagation());
      cardEl.appendChild(a);
    });

    // 2. Minimal iOS Single Cards: hide raw URL clutter, keep 1 Copy icon + 1 Pin star + 1 Open pill
    const rows = Array.from(main.querySelectorAll('.row-flex'));
    rows.forEach(row => {
      const cards = Array.from(row.querySelectorAll(':scope > .card[data-id]'));
      cards.forEach(cardEl => {
        const id = cardEl.dataset.id;
        const item = itemMap.get(id);
        if (!item) return;

        const isPinned = pinned.has(id);
        cardEl.classList.toggle('pct-is-pinned', isPinned);

        const cleanUrl = (item.url && /^https?:\/\//i.test(String(item.url).trim()))
          ? String(item.url).trim()
          : '';

        // Replace ugly raw URL text with crisp source chip
        const rawLink = cardEl.querySelector('a.link');
        if (rawLink && cleanUrl) {
          rawLink.classList.add('pct-url-clean');
          if (!cardEl.querySelector('.pct-source-chip')) {
            const chip = document.createElement('a');
            chip.className = 'pct-source-chip';
            chip.href = cleanUrl;
            chip.target = '_blank';
            chip.rel = 'noopener noreferrer';
            chip.textContent = getSourceLabel(cleanUrl);
            rawLink.insertAdjacentElement('afterend', chip);
          }
        }

        if (!cardEl.querySelector('.pct-card-quick-tools')) {
          const footer = cardEl.querySelector('.card-footer') || cardEl;
          const wrap = document.createElement('span');
          wrap.className = 'pct-card-quick-tools';

          // Single Pin Star icon
          const pBtn = document.createElement('button');
          pBtn.type = 'button';
          pBtn.className = 'pct-icon-pill' + (isPinned ? ' is-pinned' : '');
          pBtn.innerHTML = isPinned ? SVG_STAR_FILLED : SVG_STAR;
          pBtn.title = isPinned ? 'เลิกปักหมุด' : 'ปักหมุดไว้ด้านบน';
          pBtn.setAttribute('aria-label', pBtn.title);
          pBtn.addEventListener('click', ev => {
            ev.stopPropagation();
            const next = getPinnedSet();
            if (next.has(id)) next.delete(id);
            else next.add(id);
            savePinnedSet(next);
            if (typeof window.render === 'function') window.render();
          });
          wrap.appendChild(pBtn);

          // Single Copy icon (copies URL if link card, otherwise full text)
          const copyPayload = cleanUrl || [item.title, item.desc].filter(Boolean).join('\n');
          if (copyPayload) {
            const cBtn = document.createElement('button');
            cBtn.type = 'button';
            cBtn.className = 'pct-icon-pill';
            cBtn.innerHTML = SVG_COPY;
            cBtn.title = cleanUrl ? 'คัดลอกลิงก์' : 'คัดลอกข้อความ';
            cBtn.setAttribute('aria-label', cBtn.title);
            cBtn.addEventListener('click', ev => {
              ev.stopPropagation();
              copyQuick(copyPayload, cBtn);
            });
            wrap.appendChild(cBtn);
          }

          // Primary Open button (only when URL exists)
          if (cleanUrl) {
            const openA = document.createElement('a');
            openA.className = 'pct-open-pill';
            openA.href = cleanUrl;
            openA.target = '_blank';
            openA.rel = 'noopener noreferrer';
            openA.textContent = 'เปิด ↗';
            openA.addEventListener('click', ev => ev.stopPropagation());
            wrap.appendChild(openA);
          }

          footer.appendChild(wrap);
        }
      });

      // Float pinned cards to the front of their row
      const pinnedCards = cards.filter(c => pinned.has(c.dataset.id));
      pinnedCards.reverse().forEach(c => row.prepend(c));
    });
  }

  function bootSmartFolders() {
    seedSmartFoldersOnce();
    const prevRender = window.render;
    if (typeof prevRender === 'function') {
      window.render = function () {
        const out = prevRender.apply(this, arguments);
        enhanceFoldersAndCards();
        return out;
      };
    }
    enhanceFoldersAndCards();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootSmartFolders);
  } else {
    bootSmartFolders();
  }

  window.PCTSmartFolders = {
    enhance: enhanceFoldersAndCards,
    resetSmartSeed() {
      try { localStorage.removeItem(SMART_SEED_KEY); } catch (_) {}
      seedSmartFoldersOnce();
      if (typeof window.render === 'function') window.render();
    }
  };
})();
