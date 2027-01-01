/* ==========================================================================
   PCT × Xiaomi Fleet Hub V2 — Calm Portal Cards + Owner Drag & Drop Movement
   ========================================================================== */
(function () {
  'use strict';
  window.PCT = window.PCT || {};
  window.PCT.views = window.PCT.views || {};

  function getCategoryItems(catId) {
    return (window.PCT.state.catalog.items || []).filter(it => it.category === catId);
  }

  function getCategoryGroups(catId) {
    return (window.PCT.state.catalog.catalogGroups || []).filter(g => g.category === catId);
  }

  function renderSingleCard(item, idx) {
    const { escapeHtml } = window.PCT.config;
    const { icon } = window.PCT.ui;
    const plat = window.PCT.icons.detectPlatform(item.url, item.title);
    const hasUrl = Boolean(item.url && /^https?:\/\//i.test(item.url.trim()));
    const isLong = (item.desc || '').length > 130 || (item.desc || '').includes('\n');
    const isOwner = window.PCT.state.ownerMode;

    return `
      <article class="portal-card lift-hover stagger-item" style="--i:${idx};" data-card-id="${escapeHtml(item.id)}" ${isOwner ? 'draggable="true"' : ''}>
        <!-- Dedicated Full-Width Owner Strip (Zero Title Crushing!) -->
        <div class="portal-owner-strip">
          <span class="portal-owner-strip-drag" title="ลากเพื่อสลับตำแหน่ง">${icon('menu', 13)}<span>ลากย้าย</span></span>
          <div class="portal-owner-strip-btns">
            <button type="button" class="icon-btn icon-btn-sm" data-card-action="move-up" data-id="${escapeHtml(item.id)}" title="เลื่อนก่อนหน้า">${icon('chevron-left', 13)}</button>
            <button type="button" class="icon-btn icon-btn-sm" data-card-action="move-down" data-id="${escapeHtml(item.id)}" title="เลื่อนถัดไป">${icon('chevron-right', 13)}</button>
            <button type="button" class="icon-btn icon-btn-sm" data-card-action="move-cat" data-id="${escapeHtml(item.id)}" title="ย้ายหมวดหมู่">${icon('folder', 13)}</button>
            <button type="button" class="icon-btn icon-btn-sm" data-card-action="edit" data-id="${escapeHtml(item.id)}" title="แก้ไข">${icon('edit', 13)}</button>
            <button type="button" class="icon-btn icon-btn-sm" data-card-action="delete" data-id="${escapeHtml(item.id)}" title="ลบ" style="color:var(--danger);">${icon('trash', 13)}</button>
          </div>
        </div>

        <div class="portal-card-head">
          <div style="display:flex;align-items:flex-start;gap:11px;min-width:0;flex:1;">
            ${window.PCT.icons.brandAppIcon(item.url, item.title, 42, item)}
            <div style="min-width:0;flex:1;">
              <h3 class="portal-card-title">${escapeHtml(item.title || 'ไม่มีชื่อหัวข้อ')}</h3>
              <div class="portal-domain-pill"><span>${escapeHtml(plat.label)}</span></div>
            </div>
          </div>
        </div>

        ${item.desc
          ? `<div class="portal-card-desc" data-desc-id="${escapeHtml(item.id)}">${escapeHtml(item.desc)}</div>`
          : '<div class="portal-card-desc" style="color:var(--text-faint);">พร้อมเปิดใช้งาน</div>'}

        <div class="portal-card-actions">
          ${hasUrl
            ? `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" style="flex:1;" data-track-open="${escapeHtml(item.id)}">
                <span>เปิดระบบ</span>${icon('external-link', 14)}
              </a>
              <button type="button" class="btn btn-sm" data-card-action="copy-url" data-id="${escapeHtml(item.id)}" title="คัดลอกลิงก์">${icon('copy', 14)}</button>`
            : `<button type="button" class="btn btn-soft btn-sm" style="flex:1;" data-card-action="copy-desc" data-id="${escapeHtml(item.id)}">
                ${icon('copy', 14)}<span>คัดลอกข้อความ</span>
              </button>`
          }
          ${isLong
            ? `<button type="button" class="btn btn-sm" data-card-action="expand" data-id="${escapeHtml(item.id)}" title="อ่านทั้งหมด">${icon('chevron-down', 14)}</button>`
            : ''}
          <button type="button" class="icon-btn icon-btn-sm" data-card-action="pin" data-id="${escapeHtml(item.id)}" title="ปักหมุดคีย์ลัดประจำเครื่อง">${icon('pin', 14)}</button>
        </div>
      </article>`;
  }

  function renderCardsHtml(items, opts = {}) {
    const { escapeHtml } = window.PCT.config;
    const { icon } = window.PCT.ui;
    const groups = opts.catId && !opts.flat ? getCategoryGroups(opts.catId) : [];

    if (!items.length && !groups.length) {
      return `
        <div class="panel empty-state">
          <div class="empty-state-icon">${icon('package', 24)}</div>
          <div style="font-weight:700;color:var(--text);margin-bottom:4px;">ไม่พบรายการในเงื่อนไขนี้</div>
          <div style="font-size:13px;">ลองเปลี่ยนตัวกรองแพลตฟอร์ม หรือเข้าสู่โหมดเจ้าของเพื่อเพิ่มรายการใหม่</div>
        </div>`;
    }

    const groupedMemberIds = new Set();
    let foldersHtml = '';

    groups.forEach(grp => {
      const members = (grp.memberIds || [])
        .map(mid => items.find(it => it.id === mid))
        .filter(Boolean);
      if (!members.length) return;
      members.forEach(m => groupedMemberIds.add(m.id));

      foldersHtml += `
        <div class="accordion-item" data-folder-id="${escapeHtml(grp.id)}">
          <button type="button" class="accordion-trigger">
            <span style="display:flex;align-items:center;gap:11px;min-width:0;">
              ${window.PCT.icons.porcelainIcon('folder', 38)}
              <span style="min-width:0;">
                <div style="font-weight:800;font-size:14.5px;">${escapeHtml(grp.name)}</div>
                <div style="font-size:12px;color:var(--text-secondary);font-weight:500;">โฟลเดอร์รวม ${members.length} รายการ · แตะเพื่อกางออก</div>
              </span>
            </span>
            <span style="display:inline-flex;align-items:center;gap:8px;">
              <span class="badge badge-brand">${members.length}</span>
              <span class="accordion-chevron">${icon('chevron-down', 16)}</span>
            </span>
          </button>
          <div class="accordion-body">
            <div class="accordion-inner">
              <div style="padding:4px 16px 16px;">
                <div class="portal-grid">
                  ${members.map((m, i) => renderSingleCard(m, i)).join('')}
                </div>
              </div>
            </div>
          </div>
        </div>`;
    });

    const standalone = items.filter(it => !groupedMemberIds.has(it.id));
    const pairCls = standalone.length === 2 ? ' is-pair' : '';
    const standaloneHtml = standalone.length
      ? `<div class="portal-grid${pairCls}">${standalone.map((item, idx) => renderSingleCard(item, idx)).join('')}</div>`
      : '';

    return `${foldersHtml}${standaloneHtml}`;
  }

  function openMoveCategoryModal(item, onSaved) {
    if (!window.PCT.state.ownerMode) return window.PCT.ui.toast('ต้องปลดล็อกโหมดเจ้าของระบบก่อน', 'warning');
    const { escapeHtml } = window.PCT.config;
    const categories = window.PCT.state.catalog.categories || [];
    window.PCT.ui.openModal({
      title: `ย้ายหมวดหมู่ · ${item.title}`,
      bodyHtml: `
        <div class="field">
          <label for="moveCatSelect">เลือกหมวดหมู่ปลายทาง</label>
          <select id="moveCatSelect" class="select">
            ${categories.map(c => `<option value="${escapeHtml(c.id)}" ${c.id === item.category ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
          </select>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn" onclick="window.PCT.ui.closeModal()">ยกเลิก</button>
        <button type="button" class="btn btn-primary" id="moveCatSaveBtn">ย้ายไปยังหมวดนี้</button>
      `,
      onOpen: () => {
        document.getElementById('moveCatSaveBtn').addEventListener('click', () => {
          const targetCat = document.getElementById('moveCatSelect').value;
          window.PCT.store.moveCatalogItemToCategory(item.id, targetCat);
          window.PCT.ui.closeModal();
          window.PCT.ui.toast(`ย้าย "${item.title}" ไปยังหมวดใหม่แล้ว`, 'success');
          if (typeof onSaved === 'function') onSaved();
        });
      }
    });
  }

  function openItemEditorModal(catId, existingItem = null, onSaved) {
    if (!window.PCT.state.ownerMode) return window.PCT.ui.toast('เฉพาะเจ้าของระบบเท่านั้นที่มีสิทธิ์แก้ไข/เพิ่มข้อมูลกลาง', 'warning');
    const { escapeHtml } = window.PCT.config;
    const isEdit = Boolean(existingItem);
    const categories = window.PCT.state.catalog.categories || [];
    const currentCat = (existingItem && existingItem.category) || catId || 'logi';
    let curCustomIcon = (existingItem && existingItem.customIcon) || '';
    let curVectorIcon = (existingItem && existingItem.icon) || '';
    let curIconShape = (existingItem && existingItem.iconShape) || 'squircle';
    const pickable = window.PCT.config.PICKABLE_ICONS || [];

    window.PCT.ui.openModal({
      title: isEdit ? 'แก้ไขหัวข้อ & ไอคอน (Owner)' : 'เพิ่มหัวข้อ / ลิงก์เว็บใหม่ (Owner)',
      wide: true,
      bodyHtml: `
        <form id="portalItemForm" class="form-grid" style="grid-template-columns:1fr;">
          <div class="field">
            <label for="piCat">หมวดหมู่</label>
            <select id="piCat" class="select">
              ${categories.map(c => `<option value="${escapeHtml(c.id)}" ${c.id === currentCat ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="piTitle">ชื่อหัวข้อ / ชื่อระบบ *</label>
            <input id="piTitle" class="input" required placeholder="เช่น Order Schedule หรือ เทมเพลตแจ้งลูกค้า" value="${escapeHtml(existingItem ? existingItem.title : '')}" />
          </div>
          <div class="field">
            <label for="piDesc">คำอธิบายหรือข้อความเทมเพลต</label>
            <textarea id="piDesc" class="textarea" rows="3" placeholder="ใส่คำอธิบายหรือข้อความสำหรับคัดลอกใช้งาน">${escapeHtml(existingItem ? existingItem.desc : '')}</textarea>
          </div>
          <div class="field">
            <label for="piUrl">ลิงก์ระบบ (URL — ใส่ไอคอน Porcelain ตามแพลตฟอร์มให้อัตโนมัติ)</label>
            <input id="piUrl" class="input" type="url" placeholder="https://docs.google.com/... หรือ https://feishu.cn/..." value="${escapeHtml(existingItem ? existingItem.url || '' : '')}" />
          </div>
          <div class="field">
            <label>ปรับแต่งไอคอนของการ์ด (แนบรูปภาพเอง หรือเลือกชุด Porcelain #07)</label>
            <div class="icon-upload-box">
              <div class="icon-upload-preview" id="piIconPreview">
                ${window.PCT.icons.brandAppIcon(existingItem ? existingItem.url : '', existingItem ? existingItem.title : '', 48, { customIcon: curCustomIcon, icon: curVectorIcon, iconShape: curIconShape })}
              </div>
              <div class="icon-upload-meta">
                <div class="icon-upload-controls">
                  <label class="btn btn-primary btn-sm" style="cursor:pointer;">
                    <span>แนบรูปภาพเป็นไอคอน</span>
                    <input type="file" id="piIconUploadInput" accept="image/*" style="display:none;" />
                  </label>
                  <select id="piIconShape" class="select" style="width:auto;height:34px;font-size:12px;">
                    <option value="squircle" ${curIconShape === 'squircle' ? 'selected' : ''}>ทรง Squircle (#07)</option>
                    <option value="circle" ${curIconShape === 'circle' ? 'selected' : ''}>ทรงกลม (Circle)</option>
                    <option value="rounded" ${curIconShape === 'rounded' ? 'selected' : ''}>ทรงเหลี่ยมมน</option>
                  </select>
                  <button type="button" class="btn btn-sm" id="piResetAutoIconBtn" style="${curCustomIcon || curVectorIcon ? '' : 'display:none;'}">ใช้ไอคอนอัตโนมัติตามลิงก์</button>
                </div>
                <div style="font-size:11.5px;color:var(--text-muted);">แนบไฟล์ PNG / JPG / WebP / SVG ได้ทันที หรือเลือกจากไอคอนด้านล่าง</div>
              </div>
            </div>
            <div class="icon-picker-grid" style="margin-top:8px;" id="piIconGrid">
              ${pickable.slice(0, 18).map(ic => `
                <button type="button" class="icon-pick-btn ${ic === curVectorIcon && !curCustomIcon ? 'is-selected' : ''}" data-pi-pick-icon="${ic}" title="${ic}">
                  ${window.PCT.icons.porcelainIcon(ic, 30)}
                </button>
              `).join('')}
            </div>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" id="piCancelBtn">ยกเลิก</button>
        <button type="button" class="btn btn-primary" id="piSaveBtn">${window.PCT.ui.icon('save', 15)}<span>บันทึกข้อมูล</span></button>
      `,
      onOpen: root => {
        const previewEl = document.getElementById('piIconPreview');
        const resetBtn = document.getElementById('piResetAutoIconBtn');
        const refreshPreview = () => {
          const u = document.getElementById('piUrl').value.trim();
          const t = document.getElementById('piTitle').value.trim();
          previewEl.innerHTML = window.PCT.icons.brandAppIcon(u, t, 48, { customIcon: curCustomIcon, icon: curVectorIcon, iconShape: curIconShape });
          resetBtn.style.display = (curCustomIcon || curVectorIcon) ? '' : 'none';
          root.querySelectorAll('[data-pi-pick-icon]').forEach(x => {
            x.classList.toggle('is-selected', !curCustomIcon && x.getAttribute('data-pi-pick-icon') === curVectorIcon);
          });
        };

        document.getElementById('piUrl').addEventListener('input', refreshPreview);
        document.getElementById('piTitle').addEventListener('input', refreshPreview);
        document.getElementById('piIconShape').addEventListener('change', e => {
          curIconShape = e.target.value;
          refreshPreview();
        });
        document.getElementById('piIconUploadInput').addEventListener('change', async e => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          try {
            curCustomIcon = await window.PCT.icons.processImageFile(file);
            curVectorIcon = '';
            refreshPreview();
            window.PCT.ui.toast('แนบรูปไอคอนเรียบร้อย', 'success');
          } catch (err) {
            window.PCT.ui.toast(err.message || 'ไม่สามารถอ่านรูปภาพได้', 'danger');
          }
        });
        resetBtn.addEventListener('click', () => {
          curCustomIcon = '';
          curVectorIcon = '';
          refreshPreview();
        });
        root.querySelectorAll('[data-pi-pick-icon]').forEach(b => {
          b.addEventListener('click', () => {
            curVectorIcon = b.getAttribute('data-pi-pick-icon');
            curCustomIcon = '';
            refreshPreview();
          });
        });

        document.getElementById('piCancelBtn').addEventListener('click', window.PCT.ui.closeModal);
        document.getElementById('piSaveBtn').addEventListener('click', () => {
          const title = document.getElementById('piTitle').value.trim();
          if (!title) return window.PCT.ui.toast('กรุณาระบุชื่อหัวข้อ', 'warning');
          const payload = {
            id: existingItem ? existingItem.id : 'item_' + Math.random().toString(36).slice(2, 10),
            category: document.getElementById('piCat').value,
            title,
            desc: document.getElementById('piDesc').value.trim(),
            url: document.getElementById('piUrl').value.trim(),
            customIcon: curCustomIcon,
            icon: curVectorIcon,
            iconShape: curIconShape
          };
          if (isEdit) {
            const idx = window.PCT.state.catalog.items.findIndex(x => x.id === existingItem.id);
            if (idx >= 0) window.PCT.state.catalog.items[idx] = Object.assign({}, window.PCT.state.catalog.items[idx], payload);
          } else {
            window.PCT.state.catalog.items.unshift(payload);
          }
          window.PCT.store.saveCatalog();
          window.PCT.ui.closeModal();
          window.PCT.ui.toast(isEdit ? 'อัปเดตหัวข้อและไอคอนแล้ว' : 'เพิ่มหัวข้อใหม่แล้ว', 'success');
          if (typeof onSaved === 'function') onSaved();
        });
      }
    });
  }

  function bindCardActions(rootEl, catId, rerender) {
    rootEl.querySelectorAll('[data-folder-id] > .accordion-trigger').forEach(btn => {
      btn.addEventListener('click', () => btn.closest('.accordion-item').classList.toggle('is-open'));
    });

    rootEl.querySelectorAll('[data-track-open]').forEach(link => {
      link.addEventListener('click', () => {
        const id = link.getAttribute('data-track-open');
        const item = (window.PCT.state.catalog.items || []).find(x => x.id === id);
        if (item) window.PCT.store.recordRecentLink(item);
      });
    });

    // Owner-Only HTML5 Drag & Drop Reordering!
    if (window.PCT.state.ownerMode) {
      let draggedId = null;
      rootEl.querySelectorAll('.portal-card[draggable="true"]').forEach(card => {
        card.addEventListener('dragstart', e => {
          draggedId = card.getAttribute('data-card-id');
          card.classList.add('is-dragging');
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', draggedId);
          }
        });
        card.addEventListener('dragend', () => {
          card.classList.remove('is-dragging');
          rootEl.querySelectorAll('.portal-card.is-drag-over').forEach(c => c.classList.remove('is-drag-over'));
        });
        card.addEventListener('dragover', e => {
          e.preventDefault();
          if (card.getAttribute('data-card-id') !== draggedId) card.classList.add('is-drag-over');
        });
        card.addEventListener('dragleave', () => card.classList.remove('is-drag-over'));
        card.addEventListener('drop', e => {
          e.preventDefault();
          card.classList.remove('is-drag-over');
          const targetId = card.getAttribute('data-card-id');
          if (draggedId && targetId && draggedId !== targetId) {
            if (window.PCT.store.reorderCatalogItem(draggedId, targetId)) {
              window.PCT.ui.toast('สลับตำแหน่งการ์ดเรียบร้อย', 'success');
              rerender();
            }
          }
        });
      });
    }

    rootEl.querySelectorAll('[data-card-action]').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-card-action');
        const id = btn.getAttribute('data-id');
        const item = (window.PCT.state.catalog.items || []).find(x => x.id === id);
        if (!item) return;

        if (action === 'copy-url') {
          window.PCT.ui.copyText(item.url, `คัดลอกลิงก์ "${item.title}" แล้ว`);
        } else if (action === 'copy-desc') {
          window.PCT.ui.copyText(item.desc || item.title, `คัดลอกข้อความ "${item.title}" แล้ว`);
        } else if (action === 'expand') {
          const desc = rootEl.querySelector(`[data-desc-id="${CSS.escape(id)}"]`);
          if (desc) {
            const expanded = desc.classList.toggle('is-expanded');
            btn.style.transform = expanded ? 'rotate(180deg)' : '';
          }
        } else if (action === 'pin') {
          const exists = window.PCT.state.shortcuts.some(s => s.itemId === item.id || s.id === 'pin_' + item.id);
          if (exists) {
            window.PCT.ui.toast('ปักหมุดไว้ในคีย์ลัดประจำเครื่องแล้ว', 'warning');
          } else {
            window.PCT.state.shortcuts.push({
              id: 'pin_' + item.id,
              itemId: item.id,
              title: item.title,
              route: item.category,
              url: item.url || ''
            });
            window.PCT.store.saveShortcuts();
            window.PCT.ui.toast(`ปักหมุด "${item.title}" ไว้ที่คีย์ลัดประจำเครื่องแล้ว`, 'success');
          }
        } else if (action === 'move-up') {
          if (window.PCT.store.stepCatalogItem(id, -1)) rerender();
        } else if (action === 'move-down') {
          if (window.PCT.store.stepCatalogItem(id, 1)) rerender();
        } else if (action === 'move-cat') {
          openMoveCategoryModal(item, rerender);
        } else if (action === 'edit') {
          openItemEditorModal(catId, item, rerender);
        } else if (action === 'delete') {
          if (!window.PCT.state.ownerMode) return;
          window.PCT.state.catalog.items = window.PCT.state.catalog.items.filter(x => x.id !== id);
          window.PCT.store.saveCatalog();
          window.PCT.ui.toast(`ลบ "${item.title}" แล้ว`, 'warning');
          rerender();
        }
      });
    });
  }

  function platformBucket(item) {
    const u = String(item.url || '').toLowerCase();
    if (!u || !/^https?:\/\//i.test(u)) return 'template';
    if (u.includes('docs.google.com')) return 'gsheets';
    if (u.includes('feishu.cn') || u.includes('larksuite.com')) return 'feishu';
    return 'web';
  }

  function renderCategoryPage(container, navItem) {
    const { escapeHtml } = window.PCT.config;
    const { icon } = window.PCT.ui;
    const items = getCategoryItems(navItem.id);
    const isManagerPage = navItem.id === 'cat_esfziig5' && window.PCT.state.ownerMode;

    // Optional Owner-Only All-Links Directory (hidden inside Manager mode!)
    let managerAllDirHtml = '';
    if (isManagerPage) {
      const st = window.PCT.state.home;
      const allItems = window.PCT.state.catalog.items || [];
      const counts = { all: allItems.length, gsheets: 0, feishu: 0, template: 0, web: 0 };
      allItems.forEach(it => { counts[platformBucket(it)]++; });
      const q = (st.search || '').trim().toLowerCase();
      const filteredAll = allItems.filter(it => {
        if (st.platformFilter !== 'all' && platformBucket(it) !== st.platformFilter) return false;
        if (q && !`${it.title || ''} ${it.desc || ''} ${it.url || ''}`.toLowerCase().includes(q)) return false;
        return true;
      });
      const isOpen = Boolean(st.managerDirOpen || q || st.platformFilter !== 'all');

      managerAllDirHtml = `
        <div class="accordion-item ${isOpen ? 'is-open' : ''}" id="mgrAllLinksAcc" style="margin-top:20px;">
          <button type="button" class="accordion-trigger" id="mgrAllLinksToggle">
            <span style="display:flex;align-items:center;gap:11px;min-width:0;">
              ${window.PCT.icons.porcelainIcon('globe', 38)}
              <span style="min-width:0;">
                <div style="font-weight:800;font-size:14.5px;">คลังรวมเว็บและลิงก์ทั้งระบบ (${allItems.length} รายการ)</div>
                <div style="font-size:12px;color:var(--text-secondary);font-weight:500;">ซ่อนไว้เฉพาะหน้า Manager (เจ้าของระบบ) · แตะเพื่อกางออกค้นหา/แก้ไขทุกลิงก์ในที่เดียว</div>
              </span>
            </span>
            <span style="display:inline-flex;align-items:center;gap:8px;">
              <span class="badge badge-brand">${filteredAll.length}</span>
              <span class="accordion-chevron">${icon('chevron-down', 16)}</span>
            </span>
          </button>
          <div class="accordion-body">
            <div class="accordion-inner">
              <div style="padding:4px 16px 18px;">
                <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
                  <div class="choice-pills">
                    ${[
                      ['all', `ทั้งหมด (${counts.all})`],
                      ['gsheets', `Google Sheets (${counts.gsheets})`],
                      ['feishu', `Feishu / Lark (${counts.feishu})`],
                      ['web', `ระบบเว็บอื่นๆ (${counts.web})`],
                      ['template', `เทมเพลตข้อความ (${counts.template})`]
                    ].map(([k, lbl]) => `
                      <button type="button" class="choice-pill ${st.platformFilter === k ? 'is-selected' : ''}" data-mgr-plat="${k}">${lbl}</button>
                    `).join('')}
                  </div>
                  <input id="mgrAllSearch" type="search" class="input" style="max-width:250px;height:36px;" placeholder="กรองชื่อเว็บหรือลิงก์..." value="${escapeHtml(st.search)}" />
                </div>
                <div id="mgrAllCardsMount">${renderCardsHtml(filteredAll, { flat: true })}</div>
              </div>
            </div>
          </div>
        </div>`;
    }

    container.innerHTML = `
      <div class="view-enter">
        <section class="page-hero">
          <div class="page-hero-left">
            ${window.PCT.icons.categorySquircle(navItem.id, 46)}
            <div>
              <div class="page-eyebrow">Operations Directory</div>
              <h1 class="page-title">${escapeHtml(navItem.label)}</h1>
              <p class="page-desc">รวมลิงก์ระบบและเอกสารพร้อมใช้งาน · ${items.length} รายการ${window.PCT.state.ownerMode ? ' · <strong>โหมดเจ้าของ</strong>' : ''}</p>
            </div>
          </div>
          <div class="page-hero-actions">
            <button type="button" class="btn btn-primary owner-only" id="portalAddBtn">${icon('plus', 16)}<span>เพิ่มหัวข้อ</span></button>
          </div>
        </section>

        <div id="portalCardsMount">${renderCardsHtml(items, { catId: navItem.id })}</div>
        ${managerAllDirHtml}
      </div>
    `;

    const rerender = () => renderCategoryPage(container, navItem);
    document.getElementById('portalAddBtn')?.addEventListener('click', () => openItemEditorModal(navItem.id, null, rerender));
    bindCardActions(document.getElementById('portalCardsMount'), navItem.id, rerender);

    if (isManagerPage) {
      const st = window.PCT.state.home;
      document.getElementById('mgrAllLinksToggle')?.addEventListener('click', () => {
        st.managerDirOpen = !document.getElementById('mgrAllLinksAcc').classList.contains('is-open');
        document.getElementById('mgrAllLinksAcc').classList.toggle('is-open');
      });
      container.querySelectorAll('[data-mgr-plat]').forEach(btn => {
        btn.addEventListener('click', () => {
          st.managerDirOpen = true;
          st.platformFilter = btn.getAttribute('data-mgr-plat');
          rerender();
        });
      });
      const searchEl = document.getElementById('mgrAllSearch');
      let tmr;
      searchEl?.addEventListener('input', () => {
        clearTimeout(tmr);
        tmr = setTimeout(() => {
          st.managerDirOpen = true;
          st.search = searchEl.value;
          rerender();
          const nxt = document.getElementById('mgrAllSearch');
          if (nxt) { nxt.focus(); nxt.setSelectionRange(nxt.value.length, nxt.value.length); }
        }, 150);
      });
      const mgrMount = document.getElementById('mgrAllCardsMount');
      if (mgrMount) bindCardActions(mgrMount, navItem.id, rerender);
    }
  }

  window.PCT.views.portal = {
    getCategoryItems,
    getCategoryGroups,
    renderSingleCard,
    renderCardsHtml,
    openItemEditorModal,
    openMoveCategoryModal,
    bindCardActions,
    renderCategoryPage
  };
})();
