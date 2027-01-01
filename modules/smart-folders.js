/* ==========================================================================
   PCT Smart Folder Groups Module (modules/smart-folders.js)
   - Preserves all 12 original categories & 57 cards (0 deletions!)
   - Auto-organizes scattered monthly/version/address cards into clean folders
   - Adds 1-click "⚡ เปิดไฟล์ล่าสุด ↗" on folder cards
   - Adds "⭐ ปักหมุด" (Pin to Top) & "📋 คัดลอก" on single cards
   ========================================================================== */
(function () {
  'use strict';

  const SMART_SEED_KEY = 'pctSmartFoldersSeed_v2';
  const PIN_STORAGE_KEY = 'pctPinnedCards_v1';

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
      description: 'รวมที่อยู่จัดส่งรับสินค้าใหม่ คืนสินค้า Return และคืนสินค้า DOA (กดคัดลอกได้ทันที)',
      match: t => /ที่อยู่จัดส่ง/i.test(t)
    },
    {
      id: 'sg_kol_archive',
      category: 'cat_w4u74o7a',
      name: 'KOL Archive (V1–V4)',
      description: 'ไฟล์นัดหมาย KOL เวอร์ชันเก่า V1–V4 (แยกเก็บจาก KOL V5 ปัจจุบัน)',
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
      description: 'รวมชีท Daily Report, Cancel/Reschedule และ Report Dashboard จาก Xiaomi',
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
      const old = btn.textContent;
      btn.textContent = '✓ คัดลอกแล้ว';
      setTimeout(() => { btn.textContent = old; }, 1200);
      if (typeof showToast === 'function') showToast('คัดลอกข้อความเรียบร้อย');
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

    // 1. Add 1-click "⚡ เปิดล่าสุด ↗" button on folder cards with URLs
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
      a.title = 'เปิดไฟล์ล่าสุด: ' + latestWithUrl.title;
      a.textContent = '⚡ เปิดล่าสุด ↗';
      a.addEventListener('click', ev => ev.stopPropagation());
      cardEl.appendChild(a);
    });

    // 2. Add Pin-to-Top (⭐) & Quick Copy (📋) to single cards, and float pinned cards first
    const rows = Array.from(main.querySelectorAll('.row-flex'));
    rows.forEach(row => {
      const cards = Array.from(row.querySelectorAll(':scope > .card[data-id]'));
      cards.forEach(cardEl => {
        const id = cardEl.dataset.id;
        const item = itemMap.get(id);
        if (!item) return;

        const isPinned = pinned.has(id);
        cardEl.classList.toggle('pct-is-pinned', isPinned);

        if (!cardEl.querySelector('.pct-card-quick-tools')) {
          const footer = cardEl.querySelector('.card-footer') || cardEl;
          const wrap = document.createElement('span');
          wrap.className = 'pct-card-quick-tools';

          if (item.desc && String(item.desc).trim().length >= 8) {
            const cBtn = document.createElement('button');
            cBtn.type = 'button';
            cBtn.className = 'pct-qcopy-btn';
            cBtn.textContent = '📋 คัดลอก';
            cBtn.title = 'คัดลอกเนื้อหาการ์ดนี้ทันที';
            cBtn.addEventListener('click', ev => {
              ev.stopPropagation();
              copyQuick([item.title, item.desc, item.url].filter(Boolean).join('\n'), cBtn);
            });
            wrap.appendChild(cBtn);
          }

          const pBtn = document.createElement('button');
          pBtn.type = 'button';
          pBtn.className = 'pct-pin-btn' + (isPinned ? ' is-pinned' : '');
          pBtn.textContent = isPinned ? '⭐ ปักหมุดแล้ว' : '☆ ปักหมุด';
          pBtn.title = 'ปักหมุดการ์ดนี้ไว้แถวบนสุดของหมวด';
          pBtn.addEventListener('click', ev => {
            ev.stopPropagation();
            const next = getPinnedSet();
            if (next.has(id)) next.delete(id);
            else next.add(id);
            savePinnedSet(next);
            if (typeof window.render === 'function') window.render();
          });
          wrap.appendChild(pBtn);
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
