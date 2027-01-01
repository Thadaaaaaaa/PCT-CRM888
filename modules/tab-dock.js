/* ==========================================================================
   PCT Modular Tab Dock (modules/tab-dock.js)
   - Plug-and-Play Tab Registry: window.PCTModule
   - Standalone Single-Tab URL Mode: ?standalone=claims#claims (or any tabId)
   - Per-Tab Toolbar: [+ สร้างโฟรเดอร์] [🔗 ลิงก์เฉพาะแท็บนี้] [📤 Export แท็บ]
                      [📥 Import แท็บ] [📦 โครงเปล่าให้ทีมอื่น]
   - On Report (#claims): [⚙️ ตั้งค่าแหล่งข้อมูล Report] for zero-code reuse
   ========================================================================== */
(function () {
  'use strict';

  const registry = new Map();
  let standaloneTabId = null;

  function detectStandaloneMode() {
    try {
      const qs = new URLSearchParams(location.search);
      const st = (qs.get('standalone') || qs.get('module') || '').trim();
      if (!st) return null;
      return st;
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
        <div><strong>🧩 โหมดแท็บเดี่ยว (Standalone):</strong> ${cat ? (cat.icon || '') + ' ' + cat.name : standaloneTabId}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="pctSaExportBtn">📤 ส่งออกแท็บนี้ (.json)</button>
          <a href="${location.pathname}#${encodeURIComponent(standaloneTabId)}">← เปิดโหมดเต็มทุกหมวด</a>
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
      tab: { id: cat.id, name: cat.name, icon: cat.icon || '📁', color: cat.color || '#FF6900', desc: cat.desc || '' },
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
    if (typeof showToast === 'function') showToast(`ส่งออกแท็บ "${cat.name}" เป็นไฟล์ Template (.json) แล้ว`);
  }

  function exportBlankHubTemplate() {
    if (typeof CATS === 'undefined') return;
    const blankCats = CATS
      .filter(c => typeof isManagerCategory !== 'function' || !isManagerCategory(c.id))
      .map(c => ({ id: c.id, name: c.name, icon: c.icon || '📁', color: c.color || '#FF6900', desc: c.desc || '' }));
    const blankGroups = (typeof CATALOG_GROUPS !== 'undefined' ? CATALOG_GROUPS : [])
      .filter(g => typeof isManagerCategory !== 'function' || !isManagerCategory(g.category))
      .map(g => ({ id: g.id, category: g.category, name: g.name, description: g.description || '', memberIds: [] }));
    const payload = {
      schema: 'pct-blank-hub-template-v1',
      exportedAt: new Date().toISOString(),
      note: 'โครงที่วางแท็บและโฟรเดอร์เปล่า (ล้างลิงก์ภายในออกทั้งหมดแล้ว) พร้อมให้ทีมอื่นนำไปใส่ลิงก์ของตัวเอง',
      categories: blankCats,
      catalogGroups: blankGroups,
      items: []
    };
    downloadJsonFile(payload, 'pct-blank-hub-template.json');
    if (typeof showToast === 'function') showToast('ส่งออกโครงสร้างเปล่า (Blank Hub Template) เรียบร้อย');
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
          CATS.push({ id: newCatId, name: t.name + (newCatId !== t.id ? ' (Imported)' : ''), icon: t.icon || '📁', color: t.color || '#FF6900', desc: t.desc || '' });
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
          if (typeof showToast === 'function') showToast(`นำเข้าแท็บ "${t.name}" เรียบร้อย!`);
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
      '⚙️ ตั้งค่าลิงก์ Google Apps Script Web App (/exec) สำหรับหน้า Report (#claims):\n(วาง URL ใหม่เมื่อต้องการเปลี่ยนไปเชื่อมชีท Report ของทีมอื่น)',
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

  function injectModularToolbar() {
    const main = document.getElementById('main');
    if (!main || typeof activeCategory === 'undefined') return;
    const banner = main.querySelector('.page-banner') || main.querySelector('.pct-report-header');
    if (!banner || banner.querySelector('.pct-mod-bar')) return;

    const tabId = activeCategory;
    const bar = document.createElement('div');
    bar.className = 'pct-mod-bar';

    const mkBtn = (label, cls, onClick, title) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pct-mod-btn' + (cls ? ' ' + cls : '');
      b.textContent = label;
      if (title) b.title = title;
      b.addEventListener('click', onClick);
      return b;
    };

    // 1. Direct "+ สร้างโฟรเดอร์กลุ่ม" button
    if (window.PCTCatalogGroups && typeof window.PCTCatalogGroups.create === 'function') {
      bar.appendChild(mkBtn('📁 + สร้างโฟรเดอร์กลุ่ม', 'is-primary', () => {
        window.PCTCatalogGroups.create(tabId, null);
      }, 'สร้างโฟรเดอร์รวมลิงก์ในหมวดนี้ทันที'));
    }

    // 2. Copy Standalone Tab Link
    bar.appendChild(mkBtn('🔗 ลิงก์เฉพาะแท็บนี้', '', () => {
      const url = buildStandaloneUrl(tabId);
      navigator.clipboard?.writeText(url).catch(() => {});
      if (typeof showToast === 'function') showToast('คัดลอกลิงก์เปิดเฉพาะแท็บนี้แล้ว (ซ่อนเมนูอื่นอัตโนมัติ)');
    }, 'คัดลอกลิงก์โหมด Standalone สำหรับแชร์เฉพาะแท็บนี้ให้ทีมอื่น'));

    // 3. Export this tab as reusable JSON module
    bar.appendChild(mkBtn('📤 Export แท็บนี้', '', () => exportTabJson(tabId), 'ส่งออกแท็บและโฟรเดอร์นี้เป็นไฟล์ .json'));

    // 4. Import tab JSON
    bar.appendChild(mkBtn('📥 Import แท็บ', '', importTabJsonFromFile, 'นำเข้าแท็บจากไฟล์ .json'));

    // 5. Export Blank Hub Template
    bar.appendChild(mkBtn('📦 โครงเปล่าให้ทีมอื่น', '', exportBlankHubTemplate, 'ส่งออกโครงที่วางแท็บเปล่า (ล้างลิงก์ภายใน) ให้คนอื่นนำไปใช้ต่อ'));

    // 6. On Report (#claims): Data Source Config button
    if (tabId === 'claims') {
      bar.appendChild(mkBtn('⚙️ แหล่งข้อมูล Report', '', openReportSourceSettings, 'เปลี่ยนลิงก์ Apps Script / ชีท Report สำหรับใช้กับทีมอื่น'));
    }

    banner.appendChild(bar);
  }

  function registerTab(def) {
    if (def && def.id) registry.set(def.id, def);
  }

  function bootTabDock() {
    applyStandaloneModeIfRequested();
    const prevRender = window.render;
    if (typeof prevRender === 'function') {
      window.render = function () {
        const out = prevRender.apply(this, arguments);
        injectModularToolbar();
        return out;
      };
    }
    if (standaloneTabId && typeof window.render === 'function') {
      window.render();
    } else {
      injectModularToolbar();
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
    exportTabJson,
    exportBlankHubTemplate,
    importTabJson: importTabJsonFromFile,
    openReportSourceSettings
  };
})();
