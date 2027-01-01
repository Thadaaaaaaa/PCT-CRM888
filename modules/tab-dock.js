/* ==========================================================================
   PCT Modular Tab Dock (modules/tab-dock.js)
   - Plug-and-Play Tab Registry: window.PCTModule
   - Standalone Single-Tab URL Mode: ?standalone=claims#claims (or any tabId)
   - Compact iOS "•••" Banner Popover + Consolidated Settings Menu Wiring
   ========================================================================== */
(function () {
  'use strict';

  const registry = new Map();
  let standaloneTabId = null;

  const SVG_MORE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';

  function detectStandaloneMode() {
    try {
      const qs = new URLSearchParams(location.search);
      const st = (qs.get('standalone') || qs.get('module') || '').trim();
      return st || null;
    } catch (_) {
      return null;
    }
  }

  function applyStandaloneModeIfRequested() {
    standaloneTabId = detectStandaloneMode();
    if (!standaloneTabId) return;
    document.body.classList.add('pct-standalone-mode');

    if (typeof CATS !== 'undefined' && CATS.some(c => c.id === standaloneTabId)) {
      if (typeof activeCategory !== 'undefined') activeCategory = standaloneTabId;
      if (location.hash !== '#' + standaloneTabId) {
        try { history.replaceState(null, '', location.pathname + location.search + '#' + standaloneTabId); } catch (_) {}
      }
    }

    if (!document.getElementById('pctStandaloneRibbon')) {
      const cat = (typeof CATS !== 'undefined' ? CATS.find(c => c.id === standaloneTabId) : null);
      const ribbon = document.createElement('div');
      ribbon.id = 'pctStandaloneRibbon';
      ribbon.className = 'pct-standalone-ribbon';
      ribbon.innerHTML = `
        <div><strong>โหมดแท็บเดี่ยว:</strong> ${cat ? cat.name : standaloneTabId}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="pctSaExportBtn">Export แท็บนี้</button>
          <a href="${location.pathname}#${encodeURIComponent(standaloneTabId)}">เปิดโหมดเต็ม</a>
        </div>
      `;
      const mainCol = document.querySelector('.main-col') || document.body;
      mainCol.prepend(ribbon);
      ribbon.querySelector('#pctSaExportBtn')?.addEventListener('click', () => exportTabJson(standaloneTabId));
    }
  }

  function downloadJsonFile(obj, filename) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 1000);
  }

  function buildStandaloneUrl(tabId) {
    const base = location.origin + location.pathname;
    return `${base}?standalone=${encodeURIComponent(tabId)}#${encodeURIComponent(tabId)}`;
  }

  function copyStandaloneUrl(tabId) {
    const id = tabId || (typeof activeCategory !== 'undefined' ? activeCategory : '');
    if (!id) return;
    const url = buildStandaloneUrl(id);
    navigator.clipboard?.writeText(url).catch(() => {});
    if (typeof showToast === 'function') showToast('คัดลอกลิงก์เฉพาะแท็บนี้แล้ว');
  }

  function exportTabJson(tabId) {
    const id = tabId || (typeof activeCategory !== 'undefined' ? activeCategory : '');
    const cat = (typeof CATS !== 'undefined' ? CATS.find(c => c.id === id) : null);
    if (!cat) return;
    const items = (typeof DATA !== 'undefined' ? DATA.filter(x => x.category === id) : []).map(it => ({
      id: it.id, category: it.category, title: it.title, desc: it.desc || '',
      url: it.url || '', color: it.color || null, bgColor: it.bgColor || null,
      linkMonth: it.linkMonth || ''
    }));
    const groups = (typeof CATALOG_GROUPS !== 'undefined' ? CATALOG_GROUPS.filter(g => g.category === id) : []);
    const payload = {
      schema: 'pct-modular-tab-v1',
      exportedAt: new Date().toISOString(),
      standaloneUrl: buildStandaloneUrl(id),
      tab: { id: cat.id, name: cat.name, icon: cat.icon || '📁', color: cat.color || '#007AFF', desc: cat.desc || '' },
      items,
      catalogGroups: groups
    };
    if (id === 'claims' && typeof SHEET_CONFIG !== 'undefined') {
      payload.reportConfig = {
        appsScriptUrl: SHEET_CONFIG.url || SHEET_CONFIG.scriptUrl || '',
        note: 'เปลี่ยน appsScriptUrl เป็นลิงก์ Web App ของชีททีมคุณได้ทันทีเมื่อนำไปใช้ต่อ'
      };
    }
    downloadJsonFile(payload, `pct-tab-${id}.json`);
    if (typeof showToast === 'function') showToast(`ส่งออกแท็บ "${cat.name}" แล้ว`);
  }

  function exportBlankHubTemplate() {
    if (typeof CATS === 'undefined') return;
    const blankCats = CATS
      .filter(c => typeof isManagerCategory !== 'function' || !isManagerCategory(c.id))
      .map(c => ({ id: c.id, name: c.name, icon: c.icon || '📁', color: c.color || '#007AFF', desc: c.desc || '' }));
    const blankGroups = (typeof CATALOG_GROUPS !== 'undefined' ? CATALOG_GROUPS : [])
      .filter(g => typeof isManagerCategory !== 'function' || !isManagerCategory(g.category))
      .map(g => ({ id: g.id, category: g.category, name: g.name, description: g.description || '', memberIds: [] }));
    const payload = {
      schema: 'pct-blank-hub-template-v1',
      exportedAt: new Date().toISOString(),
      note: 'โครงสร้างแท็บและโฟรเดอร์เปล่า (ล้างลิงก์ภายในออกทั้งหมดแล้ว)',
      categories: blankCats,
      catalogGroups: blankGroups,
      items: []
    };
    downloadJsonFile(payload, 'pct-blank-hub-template.json');
    if (typeof showToast === 'function') showToast('ส่งออกโครงเปล่าเรียบร้อย');
  }

  function importTabJsonFromFile() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (parsed.schema === 'pct-modular-tab-v1' && parsed.tab) {
          const t = parsed.tab;
          const newCatId = CATS.some(c => c.id === t.id) ? (t.id + '_' + Date.now().toString(36).slice(-4)) : t.id;
          CATS.push({ id: newCatId, name: t.name + (newCatId !== t.id ? ' (Imported)' : ''), icon: t.icon || '📁', color: t.color || '#007AFF', desc: t.desc || '' });
          const idMap = {};
          (parsed.items || []).forEach(it => {
            const nid = 'imp_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
            idMap[it.id] = nid;
            DATA.push(Object.assign({}, it, { id: nid, category: newCatId, lastEditedAt: Date.now() }));
          });
          (parsed.catalogGroups || []).forEach(g => {
            CATALOG_GROUPS.push({
              id: 'grp_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
              category: newCatId,
              name: g.name,
              description: g.description || '',
              memberIds: (g.memberIds || []).map(oldId => idMap[oldId]).filter(Boolean)
            });
          });
          if (typeof ensureLayout === 'function') ensureLayout(newCatId);
          activeCategory = newCatId;
          if (typeof saveAll === 'function') saveAll();
          if (typeof window.render === 'function') window.render();
          if (typeof showToast === 'function') showToast(`นำเข้าแท็บ "${t.name}" เรียบร้อย`);
        } else {
          if (typeof showToast === 'function') showToast('ไฟล์ JSON ไม่ใช่รูปแบบ PCT Tab Template');
        }
      } catch (err) {
        if (typeof showToast === 'function') showToast('อ่านไฟล์ JSON ไม่สำเร็จ: ' + err.message);
      }
    };
    input.click();
  }

  function openReportSourceSettings() {
    const curUrl = (typeof SHEET_CONFIG !== 'undefined' && (SHEET_CONFIG.url || SHEET_CONFIG.scriptUrl)) || '';
    const next = window.prompt(
      'ตั้งค่าลิงก์ Google Apps Script Web App (/exec) สำหรับหน้า Report:',
      curUrl
    );
    if (next === null) return;
    const clean = String(next).trim();
    if (clean && typeof SHEET_CONFIG !== 'undefined') {
      SHEET_CONFIG.url = clean;
      if ('scriptUrl' in SHEET_CONFIG) SHEET_CONFIG.scriptUrl = clean;
      if (typeof saveAll === 'function') saveAll();
      if (typeof showToast === 'function') showToast('อัปเดตแหล่งข้อมูล Report แล้ว — รีเฟรชเพื่อโหลดข้อมูลใหม่');
    }
  }

  function closeAllMorePopovers() {
    document.querySelectorAll('.pct-more-popover.open').forEach(p => {
      p.classList.remove('open');
      const btn = p.previousElementSibling;
      if (btn) btn.setAttribute('aria-expanded', 'false');
    });
  }

  function injectBannerMoreMenu() {
    const main = document.getElementById('main');
    if (!main || typeof activeCategory === 'undefined') return;
    const banner = main.querySelector('.page-banner') || main.querySelector('.pct-report-header');
    if (!banner || banner.querySelector('.pct-banner-more-wrap')) return;

    const tabId = activeCategory;
    const wrap = document.createElement('div');
    wrap.className = 'pct-banner-more-wrap';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'pct-more-trigger';
    trigger.setAttribute('aria-label', 'ตัวเลือกเพิ่มเติม');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.title = 'ตัวเลือกเพิ่มเติม';
    trigger.innerHTML = SVG_MORE;

    const pop = document.createElement('div');
    pop.className = 'pct-more-popover';
    pop.setAttribute('role', 'menu');

    const addItem = (label, onClick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pct-more-item';
      b.textContent = label;
      b.addEventListener('click', ev => {
        ev.stopPropagation();
        closeAllMorePopovers();
        onClick();
      });
      pop.appendChild(b);
    };

    const addSep = () => {
      const d = document.createElement('div');
      d.className = 'pct-more-sep';
      pop.appendChild(d);
    };

    if (window.PCTCatalogGroups && typeof window.PCTCatalogGroups.create === 'function') {
      addItem('สร้างโฟรเดอร์กลุ่ม', () => window.PCTCatalogGroups.create(tabId, null));
    }
    addItem('คัดลอกลิงก์เฉพาะแท็บนี้', () => copyStandaloneUrl(tabId));
    addSep();
    addItem('Export แท็บนี้ (.json)', () => exportTabJson(tabId));
    addItem('Import แท็บ (.json)', () => importTabJsonFromFile());
    if (tabId === 'claims') {
      addSep();
      addItem('แหล่งข้อมูล Report', () => openReportSourceSettings());
    }

    // Trigger existing edit-category action if present in hidden right-actions
    const legacyEditBtn = banner.querySelector('.right-actions button');
    if (legacyEditBtn && /แก้ไขหมวดหมู่/.test(legacyEditBtn.textContent || '')) {
      addSep();
      addItem('แก้ไขหมวดหมู่', () => legacyEditBtn.click());
    }

    trigger.addEventListener('click', ev => {
      ev.stopPropagation();
      const willOpen = !pop.classList.contains('open');
      closeAllMorePopovers();
      if (willOpen) {
        pop.classList.add('open');
        trigger.setAttribute('aria-expanded', 'true');
      }
    });

    wrap.appendChild(trigger);
    wrap.appendChild(pop);
    banner.appendChild(wrap);
  }

  function wireSettingsMenu() {
    const closeTopMenu = () => {
      const m = document.getElementById('topbarMenu');
      const b = document.getElementById('topbarMoreBtn');
      if (m) m.classList.remove('open');
      if (b) b.setAttribute('aria-expanded', 'false');
    };
    document.getElementById('menuShareTabBtn')?.addEventListener('click', () => {
      closeTopMenu();
      copyStandaloneUrl();
    });
    document.getElementById('menuExportTabBtn')?.addEventListener('click', () => {
      closeTopMenu();
      exportTabJson();
    });
    document.getElementById('menuImportTabBtn')?.addEventListener('click', () => {
      closeTopMenu();
      importTabJsonFromFile();
    });
    document.getElementById('menuBlankTemplateBtn')?.addEventListener('click', () => {
      closeTopMenu();
      exportBlankHubTemplate();
    });
  }

  function registerTab(def) {
    if (def && def.id) registry.set(def.id, def);
  }

  function bootTabDock() {
    applyStandaloneModeIfRequested();
    wireSettingsMenu();
    document.addEventListener('click', closeAllMorePopovers);

    const prevRender = window.render;
    if (typeof prevRender === 'function') {
      window.render = function () {
        const out = prevRender.apply(this, arguments);
        injectBannerMoreMenu();
        return out;
      };
    }
    if (standaloneTabId && typeof window.render === 'function') {
      window.render();
    } else {
      injectBannerMoreMenu();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootTabDock);
  } else {
    bootTabDock();
  }

  window.PCTModule = {
    registerTab,
    getTabs: () => Array.from(registry.values()),
    openStandaloneUrl: buildStandaloneUrl,
    copyStandaloneUrl,
    exportTabJson,
    exportBlankHubTemplate,
    importTabJson: importTabJsonFromFile,
    openReportSourceSettings
  };
})();
