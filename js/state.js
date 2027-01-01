/* ==========================================================================
   PCT × Xiaomi Fleet Hub V2 — State, Owner Mode, Per-Zone Colors & Shortcuts
   ========================================================================== */
(function () {
  'use strict';
  window.PCT = window.PCT || {};

  const KEYS = {
    THEME: 'pct_v2_owb_theme',
    CUSTOM_COLORS: 'pct_v2_custom_zone_colors',
    DENSITY: 'pct_v2_density',
    RADIUS: 'pct_v2_radius',
    API_URL: 'pct_v2_api_url',
    OWNER_PASS: 'pct_v2_owner_pass',
    SHORTCUTS: 'pct_v2_personal_shortcuts',
    RECENT: 'pct_v2_recent_links',
    CATALOG: 'pct_v2_catalog_override',
    NAV_TREE: 'pct_v2_nav_tree_v1',
    CRM_CASES: 'pct_v2_crm_cases',
    CRM_REASONS: 'pct_v2_crm_reason_codes'
  };

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  function hexLuminance(hex) {
    const clean = String(hex || '').replace('#', '').trim();
    if (!/^[0-9a-f]{6}$/i.test(clean)) return 0.5;
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return 0.299 * r + 0.587 * g + 0.114 * b;
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || '').replace('#', '').trim();
    if (!/^[0-9a-f]{6}$/i.test(clean)) return `rgba(255, 105, 0, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function initCatalog() {
    const override = loadJson(KEYS.CATALOG, null);
    const base = window.PCT_LATEST_SITE_DATA || { categories: [], items: [], catalogGroups: [] };
    if (override && Array.isArray(override.items)) {
      if (!Array.isArray(override.catalogGroups)) {
        override.catalogGroups = JSON.parse(JSON.stringify(base.catalogGroups || []));
      }
      return override;
    }
    return {
      categories: JSON.parse(JSON.stringify(base.categories || [])),
      items: JSON.parse(JSON.stringify(base.items || [])),
      catalogGroups: JSON.parse(JSON.stringify(base.catalogGroups || []))
    };
  }

  function initNavTree() {
    const saved = loadJson(KEYS.NAV_TREE, null);
    if (Array.isArray(saved) && saved.length) return saved;
    return JSON.parse(JSON.stringify(window.PCT.config.NAV_GROUPS || []));
  }

  // SHA-256 hash of Manager/Owner password ("Precision888!") — matches PCT-CRM888 MANAGER_GATE_HASH!
  const DEFAULT_OWNER_PASS_HASH = '865fcecb2290b95a3799ed4cbae210fdf0fa4068187ffb42f6a5d75fa6801547';

  function sha256Hex(str) {
    const bytes = new TextEncoder().encode(String(str == null ? '' : str));
    const K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const bitLen = bytes.length * 8;
    const padLen = ((bytes.length + 9 + 63) >> 6) << 6;
    const msg = new Uint8Array(padLen);
    msg.set(bytes);
    msg[bytes.length] = 0x80;
    const dv = new DataView(msg.buffer);
    dv.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
    dv.setUint32(padLen - 4, bitLen >>> 0, false);
    const w = new Uint32Array(64);
    for (let off = 0; off < padLen; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
        const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7].map(n => n.toString(16).padStart(8, '0')).join('');
  }

  function initOwnerPassHash() {
    try {
      const saved = localStorage.getItem(KEYS.OWNER_PASS) || '';
      if (!saved || saved === 'pct888' || saved === 'PCT888') {
        localStorage.removeItem(KEYS.OWNER_PASS);
        return DEFAULT_OWNER_PASS_HASH;
      }
      if (saved.startsWith('sha256:')) return saved.slice(7);
      return sha256Hex(saved);
    } catch (_) {
      return DEFAULT_OWNER_PASS_HASH;
    }
  }

  const defaultReasons = (window.PCT_CRM_LOGIC && window.PCT_CRM_LOGIC.REASON_CODES_DEFAULT) || [];

  const state = {
    route: 'logi',
    ownerMode: false, // STRICT: only Owner/Manager (via password) can edit/move/delete global catalog & open Manager!
    ownerPassHash: initOwnerPassHash(),
    navTree: initNavTree(),
    theme: localStorage.getItem(KEYS.THEME) || 'owb', // owb (Orange-White-Black) | full-dark | full-light
    customColors: loadJson(KEYS.CUSTOM_COLORS, {
      topbar: '',
      sidebar: '',
      bg: '',
      surface: '',
      brand: ''
    }),
    density: localStorage.getItem(KEYS.DENSITY) || 'comfortable',
    radius: Number(localStorage.getItem(KEYS.RADIUS) || 13),
    apiUrl: localStorage.getItem(KEYS.API_URL) || window.PCT.config.DEFAULT_APPS_SCRIPT_URL,
    // Personal Machine Shortcuts (100% free for every staff member on their own computer!)
    shortcuts: loadJson(KEYS.SHORTCUTS, [
      { id: 'sc_xms', title: 'Xiaomi XMS', url: 'https://sg2.asp.mi.com/workbench/index#/', route: 'logi' },
      { id: 'sc_line', title: 'LINE OA Chat', url: 'https://chat.line.biz/', route: 'cat_68od6fap' },
      { id: 'sc_crm', title: 'รับเคส & แปลภาษา', route: 'cust' },
      { id: 'sc_rep', title: 'Daily Report', route: 'claims' },
      { id: 'sc_kb', title: 'ค้นหา Error Code', route: 'cat_1ysw82rn' }
    ]),
    recentLinks: loadJson(KEYS.RECENT, []),
    catalog: initCatalog(),
    syncStatus: 'live',
    lastSyncAt: null,
    home: { platformFilter: 'all', search: '' },
    logistics: { subtab: 'cat_129pbvny' },
    crm: {
      subtab: 'workspace',
      draft: window.PCT_CRM_LOGIC ? window.PCT_CRM_LOGIC.blankCase() : { productType: 'air', answers: new Array(10).fill(''), lineLanguage: 'th', lineMessages: {} },
      editingId: null,
      savedCases: loadJson(KEYS.CRM_CASES, []),
      reasonCodes: loadJson(KEYS.CRM_REASONS, defaultReasons.slice()),
      caseSearch: ''
    },
    report: { items: [], metric: 'total' },
    kb: { selectedProduct: null, tab: 'qa', search: '' }
  };

  function applyZoneCustomColors() {
    const root = document.documentElement.style;
    const c = state.customColors || {};

    // Clear previous inline overrides first
    [
      '--topbar-bg', '--topbar-text', '--topbar-muted', '--topbar-pill', '--topbar-pill-hover', '--topbar-border',
      '--sidebar-bg', '--sidebar-text', '--sidebar-muted', '--sidebar-hover', '--sidebar-active-text', '--sidebar-border',
      '--bg', '--bg-subtle', '--surface', '--surface-elevated', '--surface-hover', '--text', '--text-secondary', '--text-muted', '--border', '--pill-bg',
      '--brand', '--brand-hover', '--brand-soft', '--brand-soft-strong', '--brand-border', '--brand-gradient'
    ].forEach(p => root.removeProperty(p));

    if (c.topbar) {
      const dark = hexLuminance(c.topbar) < 0.52;
      root.setProperty('--topbar-bg', c.topbar);
      root.setProperty('--topbar-text', dark ? '#F3F4F6' : '#111827');
      root.setProperty('--topbar-muted', dark ? '#9CA3AF' : '#6B7280');
      root.setProperty('--topbar-pill', dark ? 'rgba(255,255,255,0.09)' : 'rgba(17,24,39,0.06)');
      root.setProperty('--topbar-pill-hover', dark ? 'rgba(255,255,255,0.16)' : 'rgba(17,24,39,0.11)');
      root.setProperty('--topbar-border', dark ? 'rgba(255,255,255,0.10)' : 'rgba(17,24,39,0.10)');
    }
    if (c.sidebar) {
      const dark = hexLuminance(c.sidebar) < 0.52;
      root.setProperty('--sidebar-bg', c.sidebar);
      root.setProperty('--sidebar-text', dark ? '#D1D5DB' : '#374151');
      root.setProperty('--sidebar-muted', dark ? '#8B94A5' : '#6B7280');
      root.setProperty('--sidebar-hover', dark ? 'rgba(255,255,255,0.07)' : 'rgba(17,24,39,0.05)');
      root.setProperty('--sidebar-active-text', dark ? '#FFFFFF' : '#111827');
      root.setProperty('--sidebar-border', dark ? 'rgba(255,255,255,0.08)' : 'rgba(17,24,39,0.09)');
    }
    if (c.bg) {
      root.setProperty('--bg', c.bg);
    }
    if (c.surface) {
      const dark = hexLuminance(c.surface) < 0.48;
      root.setProperty('--surface', c.surface);
      root.setProperty('--surface-elevated', c.surface);
      root.setProperty('--surface-hover', dark ? 'rgba(255,255,255,0.06)' : '#F3F5F8');
      root.setProperty('--text', dark ? '#ECEFF6' : '#111827');
      root.setProperty('--text-secondary', dark ? '#A1A9BA' : '#4B5563');
      root.setProperty('--text-muted', dark ? '#868F9F' : '#6B7280');
      root.setProperty('--border', dark ? 'rgba(255,255,255,0.10)' : '#E5E7EB');
      root.setProperty('--pill-bg', dark ? 'rgba(255,255,255,0.08)' : '#EEF0F4');
    }
    if (c.brand) {
      root.setProperty('--brand', c.brand);
      root.setProperty('--brand-hover', c.brand);
      root.setProperty('--brand-soft', hexToRgba(c.brand, 0.12));
      root.setProperty('--brand-soft-strong', hexToRgba(c.brand, 0.20));
      root.setProperty('--brand-border', hexToRgba(c.brand, 0.34));
      root.setProperty('--brand-gradient', `linear-gradient(135deg, ${c.brand} 0%, ${c.brand} 100%)`);
    }
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    document.documentElement.setAttribute('data-density', state.density);
    document.documentElement.style.setProperty('--radius', `${state.radius}px`);
    document.documentElement.style.setProperty('--radius-lg', `${Math.min(state.radius + 4, 22)}px`);
    document.body.classList.toggle('is-owner-mode', state.ownerMode);
    applyZoneCustomColors();
  }

  function setTheme(theme) {
    state.theme = theme;
    state.customColors = { topbar: '', sidebar: '', bg: '', surface: '', brand: '' };
    localStorage.setItem(KEYS.THEME, theme);
    saveJson(KEYS.CUSTOM_COLORS, state.customColors);
    applyTheme();
  }

  function setZoneColor(zone, hex) {
    state.customColors[zone] = hex || '';
    saveJson(KEYS.CUSTOM_COLORS, state.customColors);
    applyTheme();
  }

  function resetColors() {
    setTheme('owb');
  }

  function setDensity(density) {
    state.density = density;
    localStorage.setItem(KEYS.DENSITY, density);
    applyTheme();
  }

  function setRadius(radius) {
    state.radius = Math.max(8, Math.min(20, Number(radius) || 13));
    localStorage.setItem(KEYS.RADIUS, String(state.radius));
    applyTheme();
  }

  function setApiUrl(url) {
    state.apiUrl = (url || '').trim() || window.PCT.config.DEFAULT_APPS_SCRIPT_URL;
    localStorage.setItem(KEYS.API_URL, state.apiUrl);
  }

  function setOwnerPassword(newPass) {
    const clean = String(newPass || '');
    if (clean.length < 4) return false;
    const hash = sha256Hex(clean);
    state.ownerPassHash = hash;
    localStorage.setItem(KEYS.OWNER_PASS, 'sha256:' + hash);
    return true;
  }

  function unlockOwner(pass) {
    const p = String(pass == null ? '' : pass);
    if (!p) return false;
    const digest = sha256Hex(p);
    if (digest === state.ownerPassHash || digest === DEFAULT_OWNER_PASS_HASH) {
      state.ownerMode = true;
      applyTheme();
      return true;
    }
    return false;
  }

  function lockOwner() {
    state.ownerMode = false;
    applyTheme();
  }

  // Owner Catalog Reordering & Cross-Category Movement
  function reorderCatalogItem(sourceId, targetId) {
    if (!state.ownerMode || !sourceId || !targetId || sourceId === targetId) return false;
    const arr = state.catalog.items;
    const fromIdx = arr.findIndex(x => x.id === sourceId);
    const toIdx = arr.findIndex(x => x.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return false;
    const [moved] = arr.splice(fromIdx, 1);
    arr.splice(toIdx, 0, moved);
    saveCatalog();
    return true;
  }

  function stepCatalogItem(itemId, direction) {
    if (!state.ownerMode) return false;
    const arr = state.catalog.items;
    const idx = arr.findIndex(x => x.id === itemId);
    if (idx < 0) return false;
    const cat = arr[idx].category;
    const sameCatIndices = [];
    arr.forEach((it, i) => { if (it.category === cat) sameCatIndices.push(i); });
    const pos = sameCatIndices.indexOf(idx);
    const targetPos = pos + direction;
    if (targetPos < 0 || targetPos >= sameCatIndices.length) return false;
    const swapIdx = sameCatIndices[targetPos];
    const tmp = arr[idx];
    arr[idx] = arr[swapIdx];
    arr[swapIdx] = tmp;
    saveCatalog();
    return true;
  }

  function moveCatalogItemToCategory(itemId, newCatId) {
    if (!state.ownerMode) return false;
    const item = state.catalog.items.find(x => x.id === itemId);
    if (!item || !newCatId) return false;
    item.category = newCatId;
    saveCatalog();
    return true;
  }

  function recordRecentLink(item) {
    if (!item || !item.title) return;
    const entry = {
      id: item.id || item.url || item.title,
      title: item.title,
      url: item.url || '',
      category: item.category || '',
      customIcon: item.customIcon || '',
      icon: item.icon || '',
      iconShape: item.iconShape || 'squircle',
      ts: Date.now()
    };
    state.recentLinks = [entry, ...state.recentLinks.filter(r => r.id !== entry.id && r.title !== entry.title)].slice(0, 8);
    saveJson(KEYS.RECENT, state.recentLinks);
    if (window.PCT.app && typeof window.PCT.app.renderRightRail === 'function') {
      window.PCT.app.renderRightRail();
    }
  }

  function movePersonalShortcut(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= state.shortcuts.length) return;
    const [moved] = state.shortcuts.splice(index, 1);
    state.shortcuts.splice(target, 0, moved);
    saveShortcuts();
  }

  function saveCatalog() { saveJson(KEYS.CATALOG, state.catalog); }
  function resetCatalog() {
    localStorage.removeItem(KEYS.CATALOG);
    state.catalog = initCatalog();
  }
  function saveShortcuts() {
    saveJson(KEYS.SHORTCUTS, state.shortcuts);
    if (window.PCT.app && typeof window.PCT.app.renderRightRail === 'function') {
      window.PCT.app.renderRightRail();
    }
  }
  function saveCrmCases() { saveJson(KEYS.CRM_CASES, state.crm.savedCases); }
  function saveReasonCodes() { saveJson(KEYS.CRM_REASONS, state.crm.reasonCodes); }

  // ---- Primary Category & Sub-Category Tree Management (Owner Mode) ----
  function saveNavTree() { saveJson(KEYS.NAV_TREE, state.navTree); }
  function resetNavTree() {
    localStorage.removeItem(KEYS.NAV_TREE);
    state.navTree = initNavTree();
  }

  function findGroupById(gid) {
    return (state.navTree || []).find(g => g.id === gid) || null;
  }

  function findSubItemLocation(subId) {
    for (let gi = 0; gi < state.navTree.length; gi++) {
      const grp = state.navTree[gi];
      const si = (grp.items || []).findIndex(it => it.id === subId);
      if (si >= 0) return { group: grp, groupIdx: gi, item: grp.items[si], itemIdx: si };
    }
    return null;
  }

  function toggleGroupCollapse(gid) {
    const g = findGroupById(gid);
    if (!g) return;
    g.collapsed = !g.collapsed;
    saveNavTree();
  }

  function moveGroup(gid, delta) {
    if (!state.ownerMode) return false;
    const idx = state.navTree.findIndex(g => g.id === gid);
    const target = idx + delta;
    if (idx < 0 || target < 0 || target >= state.navTree.length) return false;
    const [moved] = state.navTree.splice(idx, 1);
    state.navTree.splice(target, 0, moved);
    saveNavTree();
    return true;
  }

  function reorderGroupTo(sourceGid, targetGid) {
    if (!state.ownerMode || !sourceGid || !targetGid || sourceGid === targetGid) return false;
    const from = state.navTree.findIndex(g => g.id === sourceGid);
    const to = state.navTree.findIndex(g => g.id === targetGid);
    if (from < 0 || to < 0) return false;
    const [moved] = state.navTree.splice(from, 1);
    state.navTree.splice(to, 0, moved);
    saveNavTree();
    return true;
  }

  function moveSubItem(subId, delta) {
    if (!state.ownerMode) return false;
    const loc = findSubItemLocation(subId);
    if (!loc) return false;
    const target = loc.itemIdx + delta;
    if (target < 0 || target >= loc.group.items.length) return false;
    const [moved] = loc.group.items.splice(loc.itemIdx, 1);
    loc.group.items.splice(target, 0, moved);
    saveNavTree();
    return true;
  }

  function moveSubItemToGroup(subId, targetGroupId, beforeSubId = null) {
    if (!state.ownerMode || !subId || !targetGroupId) return false;
    const loc = findSubItemLocation(subId);
    const targetGroup = findGroupById(targetGroupId);
    if (!loc || !targetGroup) return false;
    if (beforeSubId === subId) return false;
    const [moved] = loc.group.items.splice(loc.itemIdx, 1);
    if (beforeSubId) {
      const insertIdx = targetGroup.items.findIndex(x => x.id === beforeSubId);
      if (insertIdx >= 0) targetGroup.items.splice(insertIdx, 0, moved);
      else targetGroup.items.push(moved);
    } else {
      targetGroup.items.push(moved);
    }
    targetGroup.collapsed = false;
    saveNavTree();
    return true;
  }

  function updateGroupMeta(gid, { label, icon, desc, customIcon, iconShape }) {
    if (!state.ownerMode) return false;
    const g = findGroupById(gid);
    if (!g) return false;
    if (label) g.label = label;
    if (icon) g.icon = icon;
    if (desc !== undefined) g.desc = desc;
    if (customIcon !== undefined) g.customIcon = customIcon || '';
    if (iconShape !== undefined) g.iconShape = iconShape || 'squircle';
    saveNavTree();
    return true;
  }

  function updateSubMeta(subId, { label, icon, desc, groupId, customIcon, iconShape }) {
    if (!state.ownerMode) return false;
    const loc = findSubItemLocation(subId);
    if (!loc) return false;
    if (label) loc.item.label = label;
    if (icon) loc.item.icon = icon;
    if (desc !== undefined) loc.item.desc = desc;
    if (customIcon !== undefined) loc.item.customIcon = customIcon || '';
    if (iconShape !== undefined) loc.item.iconShape = iconShape || 'squircle';
    // Sync category name in catalog if present
    const cat = (state.catalog.categories || []).find(c => c.id === subId);
    if (cat && label) { cat.name = label; saveCatalog(); }
    if (groupId && groupId !== loc.group.id) {
      moveSubItemToGroup(subId, groupId);
    } else {
      saveNavTree();
    }
    return true;
  }

  function addPrimaryGroup({ label, icon, desc, customIcon, iconShape }) {
    if (!state.ownerMode || !label) return null;
    const grp = {
      id: 'grp_' + Math.random().toString(36).slice(2, 8),
      label: label.trim(),
      icon: icon || 'layers',
      customIcon: customIcon || '',
      iconShape: iconShape || 'squircle',
      desc: (desc || '').trim(),
      collapsed: false,
      items: []
    };
    state.navTree.push(grp);
    saveNavTree();
    return grp;
  }

  function addSubCategory({ groupId, label, icon, desc, customIcon, iconShape }) {
    if (!state.ownerMode || !label) return null;
    const grp = findGroupById(groupId) || state.navTree[0];
    if (!grp) return null;
    const id = 'sub_' + Math.random().toString(36).slice(2, 9);
    const sub = {
      id,
      label: label.trim(),
      icon: icon || 'folder',
      customIcon: customIcon || '',
      iconShape: iconShape || 'squircle',
      catId: id,
      desc: (desc || '').trim(),
      custom: true
    };
    grp.items.push(sub);
    grp.collapsed = false;
    state.catalog.categories = state.catalog.categories || [];
    state.catalog.categories.push({ id, name: sub.label, icon: '', color: '#FF6900' });
    saveCatalog();
    saveNavTree();
    return sub;
  }

  function deletePrimaryGroup(gid) {
    if (!state.ownerMode) return false;
    const g = findGroupById(gid);
    if (!g || (g.items && g.items.length > 0)) return false;
    state.navTree = state.navTree.filter(x => x.id !== gid);
    saveNavTree();
    return true;
  }

  function deleteSubCategory(subId) {
    if (!state.ownerMode) return false;
    const loc = findSubItemLocation(subId);
    if (!loc || !loc.item.custom) return false;
    loc.group.items.splice(loc.itemIdx, 1);
    state.catalog.categories = (state.catalog.categories || []).filter(c => c.id !== subId);
    saveCatalog();
    saveNavTree();
    return true;
  }

  function resolveShortcut(sc) {
    if (!sc) return sc;
    if (sc.itemId) {
      const live = (state.catalog.items || []).find(it => it.id === sc.itemId);
      if (live) {
        return Object.assign({}, sc, {
          title: live.title,
          url: live.url || '',
          desc: live.desc || '',
          route: live.category || sc.route || '',
          customIcon: live.customIcon || '',
          icon: live.icon || '',
          iconShape: live.iconShape || 'squircle'
        });
      }
    }
    return sc;
  }

  window.PCT.state = state;
  window.PCT.store = {
    KEYS,
    applyTheme,
    setTheme,
    setZoneColor,
    resetColors,
    setDensity,
    setRadius,
    setApiUrl,
    setOwnerPassword,
    unlockOwner,
    lockOwner,
    reorderCatalogItem,
    stepCatalogItem,
    moveCatalogItemToCategory,
    recordRecentLink,
    movePersonalShortcut,
    resolveShortcut,
    saveNavTree,
    resetNavTree,
    findGroupById,
    findSubItemLocation,
    toggleGroupCollapse,
    moveGroup,
    reorderGroupTo,
    moveSubItem,
    moveSubItemToGroup,
    updateGroupMeta,
    updateSubMeta,
    addPrimaryGroup,
    addSubCategory,
    deletePrimaryGroup,
    deleteSubCategory,
    saveCatalog,
    resetCatalog,
    saveShortcuts,
    saveCrmCases,
    saveReasonCodes
  };
})();
