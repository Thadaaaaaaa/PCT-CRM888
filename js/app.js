/* ==========================================================================
   PCT × Xiaomi Fleet Hub V2 — Clean Topbar, Calm Sidebar, Owner Mode & Customizer
   ========================================================================== */
(function () {
  'use strict';
  window.PCT = window.PCT || {};

  function findNavItem(id) {
    if (id === 'cat_129pbvny' || id === 'cat_o41isi5b' || id === 'cat_t5icn0z4') {
      window.PCT.state.logistics.subtab = id;
      id = 'logistics';
    }
    const tree = window.PCT.state.navTree || window.PCT.config.NAV_GROUPS;
    for (const grp of tree) {
      for (const it of (grp.items || [])) {
        if (it.id === id) return it;
      }
    }
    return (tree[0] && tree[0].items && tree[0].items[0]) || window.PCT.config.NAV_GROUPS[0].items[0];
  }

  function getSubCategoryItems(it) {
    const all = window.PCT.state.catalog.items || [];
    if (Array.isArray(it.catIds)) return all.filter(x => it.catIds.includes(x.category));
    if (it.catId) return all.filter(x => x.category === it.catId);
    return all.filter(x => x.category === it.id);
  }

  // ---- Arc Browser × Notion Floating Hover Peek Preview ----
  let peekShowTimer = null;
  let peekHideTimer = null;

  function hidePeekPopover(immediate = false) {
    clearTimeout(peekShowTimer);
    clearTimeout(peekHideTimer);
    const pop = document.getElementById('navPeekPopover');
    if (!pop) return;
    if (immediate) {
      pop.classList.remove('is-visible');
      pop.setAttribute('aria-hidden', 'true');
      return;
    }
    peekHideTimer = setTimeout(() => {
      pop.classList.remove('is-visible');
      pop.setAttribute('aria-hidden', 'true');
    }, 170);
  }

  function showPeekPopover(anchorEl, kind, targetObj) {
    if (window.innerWidth <= 1024) return; // Desktop hover peek only
    clearTimeout(peekShowTimer);
    clearTimeout(peekHideTimer);
    peekShowTimer = setTimeout(() => {
      const pop = document.getElementById('navPeekPopover');
      if (!pop || !anchorEl) return;
      const { escapeHtml } = window.PCT.config;
      const { icon } = window.PCT.ui;

      let html = '';
      if (kind === 'group') {
        const subs = targetObj.items || [];
        html = `
          <div class="nav-peek-head">
            ${window.PCT.icons.categorySquircle(targetObj.id, 38, targetObj.icon, targetObj)}
            <div style="min-width:0;flex:1;">
              <div style="font-size:10.5px;font-weight:700;color:var(--brand);text-transform:uppercase;">หมวดหมู่หลัก</div>
              <div class="nav-peek-title">${escapeHtml(targetObj.label)}</div>
            </div>
            <span class="badge badge-neutral">${subs.length} หมวดย่อย</span>
          </div>
          ${targetObj.desc ? `<div class="nav-peek-desc">${escapeHtml(targetObj.desc)}</div>` : ''}
          <div class="nav-peek-list">
            ${subs.slice(0, 5).map(s => `
              <button type="button" class="nav-peek-link" style="border:none;width:100%;text-align:left;cursor:pointer;" data-peek-route="${escapeHtml(s.id)}">
                ${window.PCT.icons.porcelainIcon(s.icon || 'folder', 22, s)}
                <span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(s.label)}</span>
                <span style="color:var(--text-faint);display:inline-flex;">${icon('chevron-right', 13)}</span>
              </button>
            `).join('') || '<div style="font-size:12px;color:var(--text-muted);">ยังไม่มีหมวดหมู่ย่อย</div>'}
          </div>`;
      } else {
        const isLocked = targetObj.locked && !window.PCT.state.ownerMode;
        const catItems = isLocked ? [] : getSubCategoryItems(targetObj);
        html = `
          <div class="nav-peek-head">
            ${window.PCT.icons.categorySquircle(targetObj.id, 38, targetObj.icon, targetObj)}
            <div style="min-width:0;flex:1;">
              <div style="font-size:10.5px;font-weight:700;color:var(--brand);text-transform:uppercase;">ตัวอย่างหมวดย่อย</div>
              <div class="nav-peek-title">${escapeHtml(targetObj.label)}</div>
            </div>
            ${!isLocked && catItems.length ? `<span class="badge badge-brand">${catItems.length}</span>` : ''}
          </div>
          ${targetObj.desc ? `<div class="nav-peek-desc">${escapeHtml(targetObj.desc)}</div>` : ''}
          ${isLocked
            ? `<div style="padding:10px;border-radius:10px;background:var(--bg);font-size:12px;color:var(--text-secondary);display:flex;align-items:center;gap:7px;">${icon('lock', 14)}<span>จำกัดสิทธิ์เฉพาะเจ้าของระบบ</span></div>`
            : `<div class="nav-peek-list">
                ${catItems.slice(0, 4).map(it => {
                  const hasUrl = Boolean(it.url && /^https?:\/\//i.test(it.url.trim()));
                  return hasUrl
                    ? `<a href="${escapeHtml(it.url)}" target="_blank" rel="noopener noreferrer" class="nav-peek-link" data-peek-open="${escapeHtml(it.id)}">
                        ${window.PCT.icons.brandAppIcon(it.url, it.title, 26, it)}
                        <span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.title)}</span>
                        <span style="color:var(--text-faint);display:inline-flex;">${icon('external-link', 12)}</span>
                      </a>`
                    : `<button type="button" class="nav-peek-link" style="border:none;width:100%;text-align:left;cursor:pointer;" data-peek-route="${escapeHtml(targetObj.id)}">
                        ${window.PCT.icons.brandAppIcon('', it.title, 26, it)}
                        <span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.title)}</span>
                      </button>`;
                }).join('')}
              </div>
              <button type="button" class="btn btn-soft btn-sm" style="width:100%;margin-top:10px;" data-peek-route="${escapeHtml(targetObj.id)}">
                <span>เปิดหน้า ${escapeHtml(targetObj.label)}</span>${icon('chevron-right', 14)}
              </button>`
          }`;
      }

      pop.innerHTML = html;
      const rect = anchorEl.getBoundingClientRect();
      const maxTop = Math.max(66, window.innerHeight - 340);
      pop.style.top = `${Math.min(maxTop, Math.max(66, rect.top - 12))}px`;
      pop.classList.add('is-visible');
      pop.setAttribute('aria-hidden', 'false');

      pop.querySelectorAll('[data-peek-route]').forEach(b => {
        b.addEventListener('click', () => {
          hidePeekPopover(true);
          navigate(b.getAttribute('data-peek-route'));
        });
      });
      pop.querySelectorAll('[data-peek-open]').forEach(a => {
        a.addEventListener('click', () => {
          const item = (window.PCT.state.catalog.items || []).find(x => x.id === a.getAttribute('data-peek-open'));
          if (item) window.PCT.store.recordRecentLink(item);
        });
      });
    }, 180);
  }

  // ---- Visual 30-Icon Porcelain Picker + Custom Image Upload (Owner Mode) ----
  function renderIconPickerHtml(selectedIcon) {
    const icons = window.PCT.config.PICKABLE_ICONS || [];
    return `
      <div class="icon-picker-grid" id="catIconPickerGrid">
        ${icons.map(ic => `
          <button type="button" class="icon-pick-btn ${ic === selectedIcon ? 'is-selected' : ''}" data-pick-icon="${ic}" title="${ic}">
            ${window.PCT.icons.porcelainIcon(ic, 32)}
          </button>
        `).join('')}
      </div>
      <input type="hidden" id="catPickedIcon" value="${window.PCT.config.escapeHtml(selectedIcon || 'folder')}" />
    `;
  }

  function openEditCategoryNodeModal(kind, nodeId = null, defaultGroupId = null, onDone) {
    if (!window.PCT.state.ownerMode) return openOwnerGate(() => openEditCategoryNodeModal(kind, nodeId, defaultGroupId, onDone));
    const { escapeHtml } = window.PCT.config;
    const isGroup = kind === 'group';
    const existingGroup = isGroup && nodeId ? window.PCT.store.findGroupById(nodeId) : null;
    const existingSubLoc = !isGroup && nodeId ? window.PCT.store.findSubItemLocation(nodeId) : null;
    const existing = isGroup ? existingGroup : (existingSubLoc ? existingSubLoc.item : null);
    const isEdit = Boolean(existing);
    const curIcon = (existing && existing.icon) || (isGroup ? 'layers' : 'folder');
    let curCustomIcon = (existing && existing.customIcon) || '';
    let curIconShape = (existing && existing.iconShape) || 'squircle';
    const tree = window.PCT.state.navTree || [];
    const curParentId = (existingSubLoc && existingSubLoc.group.id) || defaultGroupId || (tree[0] && tree[0].id) || '';

    window.PCT.ui.openModal({
      title: isGroup
        ? (isEdit ? 'แก้ไขหมวดหมู่หลัก & ไอคอน' : 'สร้างหมวดหมู่หลักใหม่')
        : (isEdit ? 'แก้ไขหมวดหมู่ย่อย & ไอคอน' : 'สร้างหมวดหมู่ย่อยใหม่'),
      wide: true,
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:14px;">
          ${!isGroup ? `
            <div class="field">
              <label for="cnParent">อยู่ภายใต้หมวดหมู่หลัก</label>
              <select id="cnParent" class="select">
                ${tree.map(g => `<option value="${escapeHtml(g.id)}" ${g.id === curParentId ? 'selected' : ''}>${escapeHtml(g.label)}</option>`).join('')}
              </select>
            </div>` : ''}
          <div class="field">
            <label for="cnLabel">ชื่อ${isGroup ? 'หมวดหมู่หลัก' : 'หมวดหมู่ย่อย'} *</label>
            <input id="cnLabel" class="input" placeholder="เช่น ฝ่ายขาย / คลังเอกสาร" value="${escapeHtml(existing ? existing.label : '')}" />
          </div>
          <div class="field">
            <label for="cnDesc">คำอธิบายสั้น (แสดงเมื่อชี้ดูตัวอย่าง)</label>
            <input id="cnDesc" class="input" placeholder="คำอธิบายสั้นๆ ของหมวดหมู่นี้" value="${escapeHtml(existing ? existing.desc || '' : '')}" />
          </div>

          <div class="field">
            <label>ตัวอย่างไอคอน & แนบรูปภาพเอง (PNG / JPG / WebP / SVG)</label>
            <div class="icon-upload-box">
              <div class="icon-upload-preview" id="cnIconPreview">
                ${window.PCT.icons.porcelainIcon(curIcon, 48, { customIcon: curCustomIcon, iconShape: curIconShape })}
              </div>
              <div class="icon-upload-meta">
                <div class="icon-upload-controls">
                  <label class="btn btn-primary btn-sm" style="cursor:pointer;">
                    <span>แนบรูปภาพเป็นไอคอน</span>
                    <input type="file" id="cnIconUploadInput" accept="image/*" style="display:none;" />
                  </label>
                  <select id="cnIconShape" class="select" style="width:auto;height:34px;font-size:12px;">
                    <option value="squircle" ${curIconShape === 'squircle' ? 'selected' : ''}>ทรง Squircle (#07)</option>
                    <option value="circle" ${curIconShape === 'circle' ? 'selected' : ''}>ทรงกลม (Circle)</option>
                    <option value="rounded" ${curIconShape === 'rounded' ? 'selected' : ''}>ทรงเหลี่ยมมน</option>
                  </select>
                  <button type="button" class="btn btn-sm" id="cnClearCustomIconBtn" style="${curCustomIcon ? '' : 'display:none;'}">ใช้ไอคอน Porcelain</button>
                </div>
                <div style="font-size:11.5px;color:var(--text-muted);">ระบบย่อและครอปภาพอัตโนมัติ (128×128px) ให้คมชัดและโหลดเร็ว หรือเลือกจากชุด Porcelain ด้านล่างได้เลย</div>
              </div>
            </div>
          </div>

          <div class="field">
            <label>หรือเลือกไอคอน Porcelain #07 ประจำหมวด (30 แบบเฉพาะระบบ)</label>
            ${renderIconPickerHtml(curIcon)}
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn" onclick="window.PCT.ui.closeModal()">ยกเลิก</button>
        <button type="button" class="btn btn-primary" id="cnSaveBtn">${window.PCT.ui.icon('save', 15)}<span>บันทึก</span></button>
      `,
      onOpen: root => {
        const previewEl = document.getElementById('cnIconPreview');
        const shapeSel = document.getElementById('cnIconShape');
        const clearBtn = document.getElementById('cnClearCustomIconBtn');
        const refreshPreview = () => {
          const ic = document.getElementById('catPickedIcon').value;
          previewEl.innerHTML = window.PCT.icons.porcelainIcon(ic, 48, { customIcon: curCustomIcon, iconShape: curIconShape });
          clearBtn.style.display = curCustomIcon ? '' : 'none';
        };

        document.getElementById('cnIconUploadInput').addEventListener('change', async e => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          try {
            curCustomIcon = await window.PCT.icons.processImageFile(file);
            refreshPreview();
            window.PCT.ui.toast('แนบรูปไอคอนเรียบร้อย (กดบันทึกเพื่อใช้งาน)', 'success');
          } catch (err) {
            window.PCT.ui.toast(err.message || 'ไม่สามารถอ่านรูปภาพได้', 'danger');
          }
        });

        shapeSel.addEventListener('change', () => {
          curIconShape = shapeSel.value;
          refreshPreview();
        });

        clearBtn.addEventListener('click', () => {
          curCustomIcon = '';
          refreshPreview();
        });

        root.querySelectorAll('[data-pick-icon]').forEach(b => {
          b.addEventListener('click', () => {
            const ic = b.getAttribute('data-pick-icon');
            document.getElementById('catPickedIcon').value = ic;
            curCustomIcon = ''; // Selecting a vector icon switches back to vector Porcelain
            root.querySelectorAll('[data-pick-icon]').forEach(x => x.classList.toggle('is-selected', x === b));
            refreshPreview();
          });
        });

        document.getElementById('cnSaveBtn').addEventListener('click', () => {
          const label = document.getElementById('cnLabel').value.trim();
          const desc = document.getElementById('cnDesc').value.trim();
          const iconName = document.getElementById('catPickedIcon').value;
          if (!label) return window.PCT.ui.toast('กรุณากรอกชื่อหมวดหมู่', 'warning');

          if (isGroup) {
            if (isEdit) window.PCT.store.updateGroupMeta(nodeId, { label, icon: iconName, desc, customIcon: curCustomIcon, iconShape: curIconShape });
            else window.PCT.store.addPrimaryGroup({ label, icon: iconName, desc, customIcon: curCustomIcon, iconShape: curIconShape });
          } else {
            const groupId = document.getElementById('cnParent').value;
            if (isEdit) window.PCT.store.updateSubMeta(nodeId, { label, icon: iconName, desc, groupId, customIcon: curCustomIcon, iconShape: curIconShape });
            else window.PCT.store.addSubCategory({ groupId, label, icon: iconName, desc, customIcon: curCustomIcon, iconShape: curIconShape });
          }
          window.PCT.ui.closeModal();
          window.PCT.ui.toast('บันทึกหมวดหมู่และไอคอนเรียบร้อย', 'success');
          renderSidebar();
          if (typeof onDone === 'function') onDone();
          else navigate(window.PCT.state.route);
        });
      }
    });
  }

  function openCategoryOrganizerModal() {
    if (!window.PCT.state.ownerMode) return openOwnerGate(openCategoryOrganizerModal);
    const { escapeHtml } = window.PCT.config;
    const { icon } = window.PCT.ui;
    const tree = window.PCT.state.navTree || [];

    window.PCT.ui.openModal({
      title: 'จัดการหมวดหมู่หลัก – หมวดหมู่ย่อย & เลือกไอคอน',
      wide: true,
      bodyHtml: `
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
          <div style="font-size:12.5px;color:var(--text-secondary);">สลับลำดับ ย้ายข้ามหมวดหลัก หรือเปลี่ยนไอคอนได้ทั้งหมวดหลักและหมวดย่อยอย่างอิสระ</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-soft btn-sm" id="orgAddGroupBtn">${icon('plus', 14)}<span>เพิ่มหมวดหลัก</span></button>
            <button type="button" class="btn btn-primary btn-sm" id="orgAddSubBtn">${icon('plus', 14)}<span>เพิ่มหมวดย่อย</span></button>
          </div>
        </div>

        <div id="orgTreeList">
          ${tree.map((grp, gi) => `
            <div class="cat-org-group">
              <div class="cat-org-head">
                <div style="display:flex;align-items:center;gap:9px;min-width:0;">
                  ${window.PCT.icons.categorySquircle(grp.id, 34, grp.icon, grp)}
                  <div style="min-width:0;">
                    <div style="font-weight:800;font-size:14px;">${escapeHtml(grp.label)}</div>
                    <div style="font-size:11.5px;color:var(--text-muted);">${(grp.items || []).length} หมวดหมู่ย่อย</div>
                  </div>
                </div>
                <div style="display:inline-flex;align-items:center;gap:4px;">
                  <button type="button" class="icon-btn icon-btn-sm" data-org-g-up="${escapeHtml(grp.id)}" ${gi === 0 ? 'disabled' : ''} title="เลื่อนหมวดหลักขึ้น">${icon('chevron-left', 13)}</button>
                  <button type="button" class="icon-btn icon-btn-sm" data-org-g-down="${escapeHtml(grp.id)}" ${gi === tree.length - 1 ? 'disabled' : ''} title="เลื่อนหมวดหลักลง">${icon('chevron-right', 13)}</button>
                  <button type="button" class="btn btn-sm" style="height:30px;padding:0 9px;font-size:12px;" data-org-g-edit="${escapeHtml(grp.id)}">${icon('edit', 13)}<span>ชื่อ/ไอคอน</span></button>
                  ${!(grp.items && grp.items.length) ? `<button type="button" class="icon-btn icon-btn-sm" style="color:var(--danger);" data-org-g-del="${escapeHtml(grp.id)}" title="ลบหมวดหลักว่าง">${icon('trash', 13)}</button>` : ''}
                </div>
              </div>

              ${(grp.items || []).map((sub, si) => `
                <div class="cat-org-sub-row">
                  <div style="display:flex;align-items:center;gap:9px;min-width:0;flex:1;">
                    ${window.PCT.icons.porcelainIcon(sub.icon || 'folder', 26, sub)}
                    <span style="font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(sub.label)}</span>
                  </div>
                  <div style="display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;">
                    <button type="button" class="icon-btn icon-btn-sm" data-org-s-up="${escapeHtml(sub.id)}" ${si === 0 ? 'disabled' : ''} title="เลื่อนขึ้น">${icon('chevron-left', 13)}</button>
                    <button type="button" class="icon-btn icon-btn-sm" data-org-s-down="${escapeHtml(sub.id)}" ${si === grp.items.length - 1 ? 'disabled' : ''} title="เลื่อนลง">${icon('chevron-right', 13)}</button>
                    <button type="button" class="btn btn-sm" style="height:29px;padding:0 9px;font-size:11.5px;" data-org-s-edit="${escapeHtml(sub.id)}">${icon('edit', 12)}<span>ไอคอน / ย้ายหมวดหลัก</span></button>
                    ${sub.custom ? `<button type="button" class="icon-btn icon-btn-sm" style="color:var(--danger);" data-org-s-del="${escapeHtml(sub.id)}" title="ลบหมวดย่อยที่สร้างเอง">${icon('trash', 13)}</button>` : ''}
                  </div>
                </div>
              `).join('') || '<div style="font-size:12px;color:var(--text-muted);padding:6px 4px;">ยังไม่มีหมวดย่อยในหมวดหลักนี้</div>'}
            </div>
          `).join('')}
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-danger-soft btn-sm" id="orgResetTreeBtn" style="margin-right:auto;">คืนค่าผังหมวดเริ่มต้น</button>
        <button type="button" class="btn btn-primary" onclick="window.PCT.ui.closeModal()">เสร็จสิ้น</button>
      `,
      onOpen: root => {
        const refresh = () => { renderSidebar(); openCategoryOrganizerModal(); };
        document.getElementById('orgAddGroupBtn').addEventListener('click', () => openEditCategoryNodeModal('group', null, null, openCategoryOrganizerModal));
        document.getElementById('orgAddSubBtn').addEventListener('click', () => openEditCategoryNodeModal('sub', null, tree[0]?.id, openCategoryOrganizerModal));
        document.getElementById('orgResetTreeBtn').addEventListener('click', () => {
          window.PCT.store.resetNavTree();
          window.PCT.ui.toast('คืนค่าผังหมวดหมู่เริ่มต้นแล้ว', 'warning');
          refresh();
        });
        root.querySelectorAll('[data-org-g-up]').forEach(b => b.addEventListener('click', () => { window.PCT.store.moveGroup(b.getAttribute('data-org-g-up'), -1); refresh(); }));
        root.querySelectorAll('[data-org-g-down]').forEach(b => b.addEventListener('click', () => { window.PCT.store.moveGroup(b.getAttribute('data-org-g-down'), 1); refresh(); }));
        root.querySelectorAll('[data-org-g-edit]').forEach(b => b.addEventListener('click', () => openEditCategoryNodeModal('group', b.getAttribute('data-org-g-edit'), null, openCategoryOrganizerModal)));
        root.querySelectorAll('[data-org-g-del]').forEach(b => b.addEventListener('click', () => { window.PCT.store.deletePrimaryGroup(b.getAttribute('data-org-g-del')); refresh(); }));
        root.querySelectorAll('[data-org-s-up]').forEach(b => b.addEventListener('click', () => { window.PCT.store.moveSubItem(b.getAttribute('data-org-s-up'), -1); refresh(); }));
        root.querySelectorAll('[data-org-s-down]').forEach(b => b.addEventListener('click', () => { window.PCT.store.moveSubItem(b.getAttribute('data-org-s-down'), 1); refresh(); }));
        root.querySelectorAll('[data-org-s-edit]').forEach(b => b.addEventListener('click', () => openEditCategoryNodeModal('sub', b.getAttribute('data-org-s-edit'), null, openCategoryOrganizerModal)));
        root.querySelectorAll('[data-org-s-del]').forEach(b => b.addEventListener('click', () => { window.PCT.store.deleteSubCategory(b.getAttribute('data-org-s-del')); refresh(); }));
      }
    });
  }

  function updateOwnerUI() {
    const isOwner = window.PCT.state.ownerMode;
    const btn = document.getElementById('ownerModeBtn');
    const lbl = document.getElementById('ownerModeLabel');
    const ic = document.getElementById('ownerModeIcon');
    const roleEl = document.getElementById('sidebarRoleLabel');
    if (btn) btn.classList.toggle('is-owner', isOwner);
    if (lbl) lbl.textContent = isOwner ? 'โหมดเจ้าของ (เปิดอยู่)' : 'เจ้าของระบบ';
    if (ic) ic.innerHTML = window.PCT.ui.icon(isOwner ? 'check-circle' : 'lock', 14);
    if (roleEl) roleEl.textContent = isOwner ? 'สิทธิ์: เจ้าของระบบ' : 'โหมดใช้งานทั่วไป';
  }

  function renderSidebar() {
    const { escapeHtml } = window.PCT.config;
    const { icon } = window.PCT.ui;
    const current = window.PCT.state.route;
    const tree = window.PCT.state.navTree || [];
    const isOwner = window.PCT.state.ownerMode;

    const navEl = document.getElementById('sidebarNav');
    navEl.innerHTML = `
      <button type="button" class="sidebar-manage-btn" id="sidebarManageCatsBtn">
        ${icon('sliders', 14)}<span>จัดการหมวดหลัก-ย่อย & ไอคอน</span>
      </button>
      ${tree.map(group => `
        <div class="nav-group ${group.collapsed ? 'is-collapsed' : ''}" data-group-id="${escapeHtml(group.id)}">
          <div class="nav-group-header" data-group-toggle="${escapeHtml(group.id)}" ${isOwner ? 'draggable="true"' : ''}>
            <span class="nav-group-icon">${window.PCT.icons.porcelainIcon(group.icon || 'layers', 24, group)}</span>
            <span class="nav-group-title">${escapeHtml(group.label)}</span>
            <button type="button" class="nav-mini-edit" data-edit-group="${escapeHtml(group.id)}" title="แก้ชื่อ/ไอคอนหมวดหลัก">${icon('edit', 12)}</button>
            <span class="nav-group-chevron">${icon('chevron-down', 14)}</span>
          </div>
          <div class="nav-sub-tree">
            <div class="nav-sub-tree-inner">
              ${(group.items || []).map(it => {
                const active = it.id === current;
                const count = it.id !== 'cat_1ysw82rn' ? getSubCategoryItems(it).length : null;
                return `
                  <div style="display:flex;align-items:center;gap:2px;">
                    <button type="button" class="nav-item ${active ? 'is-active' : ''}" data-route="${escapeHtml(it.id)}" data-parent-group="${escapeHtml(group.id)}" ${isOwner ? 'draggable="true"' : ''}>
                      <span class="nav-calm-icon">${window.PCT.icons.porcelainIcon(it.icon || 'folder', 22, it)}</span>
                      <span class="nav-label">${escapeHtml(it.label)}</span>
                      <span class="nav-mini-edit" data-edit-sub="${escapeHtml(it.id)}" title="แก้ชื่อ/ไอคอน/ย้ายหมวดหลัก">${icon('edit', 11)}</span>
                      ${count !== null ? `<span class="nav-badge">${count}</span>` : ''}
                    </button>
                  </div>`;
              }).join('')}
            </div>
          </div>
        </div>
      `).join('')}
    `;

    document.getElementById('sidebarManageCatsBtn')?.addEventListener('click', openCategoryOrganizerModal);

    // Primary Category toggle + Hover Peek Preview + Quick Edit
    navEl.querySelectorAll('[data-group-toggle]').forEach(hdr => {
      const gid = hdr.getAttribute('data-group-toggle');
      const grp = window.PCT.store.findGroupById(gid);

      hdr.addEventListener('click', e => {
        if (e.target.closest('[data-edit-group]')) return;
        window.PCT.store.toggleGroupCollapse(gid);
        hdr.closest('.nav-group')?.classList.toggle('is-collapsed');
      });
      hdr.addEventListener('mouseenter', () => grp && showPeekPopover(hdr, 'group', grp));
      hdr.addEventListener('mouseleave', () => hidePeekPopover(false));
    });

    navEl.querySelectorAll('[data-edit-group]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        hidePeekPopover(true);
        openEditCategoryNodeModal('group', btn.getAttribute('data-edit-group'));
      });
    });

    // Sub-Category click + Hover Peek Preview + Quick Edit
    navEl.querySelectorAll('[data-route]').forEach(btn => {
      const subId = btn.getAttribute('data-route');
      const loc = window.PCT.store.findSubItemLocation(subId);

      btn.addEventListener('click', e => {
        if (e.target.closest('[data-edit-sub]')) return;
        hidePeekPopover(true);
        closeMobileDrawer();
        navigate(subId);
      });
      btn.addEventListener('mouseenter', () => loc && showPeekPopover(btn, 'sub', loc.item));
      btn.addEventListener('mouseleave', () => hidePeekPopover(false));
    });

    navEl.querySelectorAll('[data-edit-sub]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        hidePeekPopover(true);
        openEditCategoryNodeModal('sub', btn.getAttribute('data-edit-sub'));
      });
    });

    // Owner-Mode Direct Sidebar Drag & Drop (Reorder Groups + Reorder/Cross-Group Move Sub-Categories!)
    if (isOwner) {
      let dragKind = null;
      let dragId = null;

      navEl.querySelectorAll('[data-group-toggle][draggable="true"]').forEach(hdr => {
        const gid = hdr.getAttribute('data-group-toggle');
        hdr.addEventListener('dragstart', e => {
          dragKind = 'group';
          dragId = gid;
          hidePeekPopover(true);
          if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
        });
        hdr.addEventListener('dragover', e => {
          e.preventDefault();
          hdr.classList.add('is-drag-over');
        });
        hdr.addEventListener('dragleave', () => hdr.classList.remove('is-drag-over'));
        hdr.addEventListener('drop', e => {
          e.preventDefault();
          hdr.classList.remove('is-drag-over');
          if (dragKind === 'group' && dragId && dragId !== gid) {
            window.PCT.store.reorderGroupTo(dragId, gid);
            window.PCT.ui.toast('สลับลำดับหมวดหมู่หลักแล้ว', 'success');
            renderSidebar();
          } else if (dragKind === 'sub' && dragId) {
            window.PCT.store.moveSubItemToGroup(dragId, gid);
            window.PCT.ui.toast('ย้ายหมวดหมู่ย่อยเข้าหมวดหลักใหม่แล้ว', 'success');
            renderSidebar();
          }
        });
      });

      navEl.querySelectorAll('[data-route][draggable="true"]').forEach(btn => {
        const subId = btn.getAttribute('data-route');
        const parentGid = btn.getAttribute('data-parent-group');
        btn.addEventListener('dragstart', e => {
          e.stopPropagation();
          dragKind = 'sub';
          dragId = subId;
          hidePeekPopover(true);
          if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
        });
        btn.addEventListener('dragover', e => {
          e.preventDefault();
          if (dragKind === 'sub' && dragId !== subId) btn.classList.add('is-drag-over');
        });
        btn.addEventListener('dragleave', () => btn.classList.remove('is-drag-over'));
        btn.addEventListener('drop', e => {
          e.preventDefault();
          btn.classList.remove('is-drag-over');
          if (dragKind === 'sub' && dragId && dragId !== subId) {
            window.PCT.store.moveSubItemToGroup(dragId, parentGid, subId);
            window.PCT.ui.toast('จัดเรียงหมวดหมู่ย่อยเรียบร้อย', 'success');
            renderSidebar();
          }
        });
      });
    }
  }

  function renderRightRail() {
    const rail = document.getElementById('rightRail');
    if (!rail) return;
    const { escapeHtml } = window.PCT.config;
    const { icon } = window.PCT.ui;
    const recent = window.PCT.state.recentLinks || [];
    const shortcuts = window.PCT.state.shortcuts || [];

    rail.innerHTML = `
      <!-- Card 1: Quick 5-Digit Zone Finder -->
      <div class="rail-card">
        <div class="rail-card-title">
          <span style="display:inline-flex;align-items:center;gap:6px;">${icon('map-pin', 14)}<span>เช็กโซน 5 หลักด่วน</span></span>
        </div>
        <input id="railZoneInput" class="input mono" style="height:36px;font-size:13px;" maxlength="5" placeholder="พิมพ์รหัส เช่น 10110..." />
        <div id="railZoneResult" style="margin-top:8px;font-size:12px;color:var(--text-secondary);">พิมพ์รหัสไปรษณีย์เพื่อดูโซนสีทันที</div>
      </div>

      <!-- Card 2: Personal Machine Shortcuts (Live-synced from catalog items!) -->
      <div class="rail-card">
        <div class="rail-card-title">
          <span style="display:inline-flex;align-items:center;gap:6px;">${icon('pin', 14)}<span>คีย์ลัดประจำเครื่อง</span></span>
          <button type="button" id="railManagePins" style="border:none;background:transparent;color:var(--brand);font-size:11px;font-weight:700;cursor:pointer;">+ ดึงจากคลัง</button>
        </div>
        ${shortcuts.slice(0, 8).map((rawSc, i) => {
          const sc = window.PCT.store.resolveShortcut(rawSc);
          return `
            <button type="button" class="rail-link-row" data-rail-pin="${i}" title="${escapeHtml(sc.url ? 'เปิดเว็บ: ' + sc.title : 'เปิด/คัดลอก: ' + sc.title)}">
              ${sc.url || sc.customIcon ? window.PCT.icons.brandAppIcon(sc.url, sc.title, 30, sc) : window.PCT.icons.categorySquircle(sc.route || 'logi', 30)}
              <span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(sc.title)}</span>
            </button>`;
        }).join('')}
      </div>

      <!-- Card 3: Recently Opened -->
      <div class="rail-card">
        <div class="rail-card-title">
          <span style="display:inline-flex;align-items:center;gap:6px;">${icon('clock', 14)}<span>เพิ่งเปิดล่าสุด</span></span>
          ${recent.length ? `<button type="button" id="railClearRecent" style="border:none;background:transparent;color:var(--text-muted);font-size:11px;cursor:pointer;">ล้าง</button>` : ''}
        </div>
        ${recent.length
          ? recent.slice(0, 5).map(r => `
              <a href="${escapeHtml(r.url || '#')}" ${r.url ? 'target="_blank" rel="noopener noreferrer"' : ''} class="rail-link-row">
                ${window.PCT.icons.brandAppIcon(r.url, r.title, 30, r)}
                <span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(r.title)}</span>
              </a>
            `).join('')
          : `<div style="font-size:12px;color:var(--text-muted);padding:4px 2px;">ลิงก์ที่เพิ่งเปิดจะถูกบันทึกไว้ที่นี่</div>`
        }
      </div>
    `;

    const zInp = document.getElementById('railZoneInput');
    const zRes = document.getElementById('railZoneResult');
    if (zInp && zRes) {
      zInp.addEventListener('input', () => {
        const pc = zInp.value.trim();
        if (!pc) { zRes.innerHTML = 'พิมพ์รหัสไปรษณีย์เพื่อดูโซนสีทันที'; return; }
        const z = window.PCT.config.findPostcodeZone(pc);
        if (z) {
          const place = (z.places || []).find(([c]) => c === pc);
          zRes.innerHTML = `
            <div style="display:flex;align-items:center;gap:7px;padding:8px 10px;border-radius:9px;background:${z.color}1C;border:1px solid ${z.color}66;">
              <span style="width:10px;height:10px;border-radius:50%;background:${z.color};flex-shrink:0;"></span>
              <div style="min-width:0;">
                <div style="font-weight:700;color:var(--text);">${escapeHtml(z.label)} (${escapeHtml(z.id)})</div>
                <div style="font-size:11.5px;color:var(--text-secondary);">${escapeHtml(place ? place[1] : pc)}</div>
              </div>
            </div>`;
        } else if (pc.length === 5) {
          zRes.innerHTML = `<span class="badge badge-warning">นอก 6 โซนมาตรฐาน</span>`;
        } else {
          zRes.innerHTML = 'กำลังพิมพ์... (ครบ 5 หลัก)';
        }
      });
    }

    document.getElementById('railClearRecent')?.addEventListener('click', () => {
      window.PCT.state.recentLinks = [];
      localStorage.removeItem(window.PCT.store.KEYS.RECENT);
      renderRightRail();
    });
    document.getElementById('railManagePins')?.addEventListener('click', () => openShortcutsDrawer(''));
    rail.querySelectorAll('[data-rail-pin]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sc = window.PCT.store.resolveShortcut(shortcuts[Number(btn.getAttribute('data-rail-pin'))]);
        if (!sc) return;
        if (sc.url) {
          window.open(sc.url, '_blank', 'noopener,noreferrer');
          window.PCT.store.recordRecentLink(sc);
        } else if (sc.desc) {
          window.PCT.ui.copyText(sc.desc, `คัดลอก "${sc.title}" แล้ว`);
        } else if (sc.route) {
          navigate(sc.route);
        }
      });
    });
  }

  function renderBottomNav() {
    const { icon } = window.PCT.ui;
    const current = window.PCT.state.route;
    const tabs = [
      { id: 'logi', label: 'คลังเว็บ', icon: 'home' },
      { id: 'cust', label: 'CRM', icon: 'headset' },
      { id: 'ops', label: 'Zones', icon: 'map-pin' },
      { id: 'claims', label: 'Report', icon: 'bar-chart-3' },
      { id: '__menu__', label: 'เมนู', icon: 'menu' }
    ];

    const nav = document.getElementById('bottomNav');
    nav.innerHTML = tabs.map(t => `
      <button type="button" class="bottom-nav-btn ${current === t.id ? 'is-active' : ''}" data-bottom-route="${t.id}">
        ${icon(t.icon, 20)}
        <span>${t.label}</span>
      </button>
    `).join('');

    nav.querySelectorAll('[data-bottom-route]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-bottom-route');
        if (target === '__menu__') toggleMobileDrawer();
        else { closeMobileDrawer(); navigate(target); }
      });
    });
  }

  function openMobileDrawer() { document.body.classList.add('mobile-drawer-open'); }
  function closeMobileDrawer() { document.body.classList.remove('mobile-drawer-open'); }
  function toggleMobileDrawer() { document.body.classList.toggle('mobile-drawer-open'); }

  function openOwnerGate(onUnlocked) {
    const { icon } = window.PCT.ui;
    window.PCT.ui.openModal({
      title: 'ยืนยันสิทธิ์เจ้าของระบบ (Owner Mode)',
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <p style="margin:0;font-size:13.5px;color:var(--text-secondary);">เฉพาะเจ้าของระบบเท่านั้นที่สามารถเพิ่ม/แก้ไข/ลบ ลากจัดเรียง ย้ายหมวดหมู่การ์ด และเข้าหน้า Manager ได้</p>
          <div class="field">
            <label for="ownerPassInput">รหัสผ่านเจ้าของระบบ</label>
            <input id="ownerPassInput" type="password" class="input" placeholder="กรอกรหัสผ่านเจ้าของ..." autocomplete="current-password" />
          </div>
          <div style="font-size:12px;color:var(--text-muted);">กรุณากรอกรหัสผ่าน Manager / เจ้าของระบบเพื่อปลดล็อก (เปลี่ยนรหัสได้ในเมนูตั้งค่าหลังปลดล็อก)</div>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn" onclick="window.PCT.ui.closeModal()">ยกเลิก</button>
        <button type="button" class="btn btn-primary" id="ownerUnlockBtn">${icon('lock', 15)}<span>เข้าสู่โหมดเจ้าของ</span></button>
      `,
      onOpen: () => {
        const inp = document.getElementById('ownerPassInput');
        setTimeout(() => inp.focus(), 40);
        const submit = () => {
          if (window.PCT.store.unlockOwner(inp.value)) {
            window.PCT.ui.closeModal();
            updateOwnerUI();
            window.PCT.ui.toast('ปลดล็อกโหมดเจ้าของระบบแล้ว (ลากวาง/ย้ายหมวด/แก้ไขการ์ดได้ทันที)', 'success');
            if (typeof onUnlocked === 'function') onUnlocked();
            else navigate(window.PCT.state.route);
          } else {
            window.PCT.ui.toast('รหัสผ่านเจ้าของไม่ถูกต้อง', 'danger');
          }
        };
        document.getElementById('ownerUnlockBtn').addEventListener('click', submit);
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
      }
    });
  }

  function navigate(routeId, opts = {}) {
    const cleanId = routeId === 'dashboard' ? 'logi' : routeId;
    const navItem = findNavItem(cleanId);
    if (navItem.locked && !window.PCT.state.ownerMode) {
      // Strictly block locked Manager content — redirect away if currently showing it!
      if (window.PCT.state.route === navItem.id) {
        navigate('logi');
      }
      openOwnerGate(() => navigate(navItem.id));
      return;
    }

    window.PCT.state.route = navItem.id;
    if (!opts.skipHash && location.hash !== '#' + navItem.id) {
      history.replaceState(null, '', '#' + navItem.id);
    }

    // Right Rail removed across all pages for clean full-width workspace
    document.body.classList.add('hide-right-rail');

    const bc = document.getElementById('breadcrumbCurrent');
    if (bc) bc.textContent = navItem.label;
    renderSidebar();
    renderBottomNav();
    renderRightRail();
    updateOwnerUI();

    const main = document.getElementById('appMain');
    window.scrollTo({ top: 0, behavior: 'instant' });

    if (navItem.id === 'cust') window.PCT.views.crm.render(main);
    else if (navItem.id === 'claims') window.PCT.views.report.render(main);
    else if (navItem.id === 'ops') window.PCT.views.operations.render(main);
    else if (navItem.id === 'cat_1ysw82rn') window.PCT.views.knowledge.render(main);
    else if (navItem.id === 'logi') window.PCT.views.tools.render(main);
    else if (navItem.id === 'people') window.PCT.views.staff.render(main);
    else if (navItem.id === 'logistics') window.PCT.views.logistics.render(main);
    else if (navItem.id === 'cat_w4u74o7a') window.PCT.views.kol.render(main);
    else window.PCT.views.portal.renderCategoryPage(main, navItem);
  }

  // Per-Zone Color Customizer Drawer (Customize Topbar / Sidebar / Center / Card / Accent!)
  function openThemeDrawer() {
    const st = window.PCT.state;
    const cs = getComputedStyle(document.documentElement);
    const curVal = (zone, varName, fallback) => {
      if (st.customColors && st.customColors[zone]) return st.customColors[zone];
      const v = cs.getPropertyValue(varName).trim();
      return /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;
    };

    const presets = [
      { id: 'owb', label: 'ส้ม–ขาว–ดำ', color: '#FF6900' },
      { id: 'full-dark', label: 'โหมดมืดทั้งหมด', color: '#14161A' },
      { id: 'full-light', label: 'ขาวสะอาดทั้งหมด', color: '#F5F6F8' }
    ];

    const zones = [
      { key: 'brand', label: 'สีเน้นหลัก (ปุ่ม / Active)', val: curVal('brand', '--brand', '#FF6900') },
      { key: 'topbar', label: 'สีแถบด้านบน (Topbar)', val: curVal('topbar', '--topbar-bg', '#14161A') },
      { key: 'sidebar', label: 'สีแถบด้านซ้าย (Sidebar)', val: curVal('sidebar', '--sidebar-bg', '#14161A') },
      { key: 'bg', label: 'สีพื้นหลังตรงกลาง (Canvas)', val: curVal('bg', '--bg', '#F5F6F8') },
      { key: 'surface', label: 'สีพื้นหลังการ์ด (Card)', val: curVal('surface', '--surface', '#FFFFFF') }
    ];

    window.PCT.ui.openDrawer({
      title: 'ปรับสีแต่ละส่วน (เฉพาะเครื่องนี้)',
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:18px;">
          <div>
            <div style="font-weight:700;font-size:13px;margin-bottom:8px;">ชุดสีสำเร็จรูป</div>
            <div class="theme-presets">
              ${presets.map(p => `
                <button type="button" class="theme-swatch-btn ${st.theme === p.id ? 'is-active' : ''}" data-pick-theme="${p.id}">
                  <span class="swatch-dot" style="background:${p.color};"></span>
                  <span>${p.label}</span>
                </button>
              `).join('')}
            </div>
          </div>

          <div>
            <div style="font-weight:700;font-size:13px;margin-bottom:8px;">กำหนดสีแยกแต่ละส่วน (ระบบปรับสีตัวอักษรให้อัตโนมัติ)</div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${zones.map(z => `
                <div class="zone-color-row">
                  <span style="font-size:13px;font-weight:600;">${z.label}</span>
                  <input type="color" class="zone-color-input" data-zone-color="${z.key}" value="${z.val}" />
                </div>
              `).join('')}
            </div>
          </div>

          <div class="field">
            <label for="radiusSlider"><span>ความโค้งของการ์ด</span><strong id="radiusVal" class="mono">${st.radius} px</strong></label>
            <input id="radiusSlider" type="range" min="8" max="20" value="${st.radius}" style="width:100%;accent-color:var(--brand);" />
          </div>

          <div class="field">
            <label>ความหนาแน่นของข้อมูล</label>
            <div class="seg-group" style="width:100%;">
              <button type="button" class="seg-btn ${st.density === 'comfortable' ? 'is-active' : ''}" style="flex:1;" data-pick-density="comfortable">สบายตา</button>
              <button type="button" class="seg-btn ${st.density === 'compact' ? 'is-active' : ''}" style="flex:1;" data-pick-density="compact">กระชับ</button>
            </div>
          </div>

          <button type="button" class="btn btn-soft" id="resetThemeBtn">คืนค่าเริ่มต้น (ส้ม–ขาว–ดำ)</button>
        </div>
      `,
      onOpen: root => {
        root.querySelectorAll('[data-pick-theme]').forEach(b => {
          b.addEventListener('click', () => {
            window.PCT.store.setTheme(b.getAttribute('data-pick-theme'));
            openThemeDrawer();
          });
        });
        root.querySelectorAll('[data-zone-color]').forEach(inp => {
          inp.addEventListener('input', () => {
            window.PCT.store.setZoneColor(inp.getAttribute('data-zone-color'), inp.value);
          });
        });
        const slider = document.getElementById('radiusSlider');
        slider.addEventListener('input', () => {
          document.getElementById('radiusVal').textContent = `${slider.value} px`;
          window.PCT.store.setRadius(slider.value);
        });
        root.querySelectorAll('[data-pick-density]').forEach(b => {
          b.addEventListener('click', () => {
            window.PCT.store.setDensity(b.getAttribute('data-pick-density'));
            root.querySelectorAll('[data-pick-density]').forEach(x => x.classList.toggle('is-active', x === b));
          });
        });
        document.getElementById('resetThemeBtn').addEventListener('click', () => {
          window.PCT.store.resetColors();
          window.PCT.store.setDensity('comfortable');
          window.PCT.store.setRadius(13);
          openThemeDrawer();
          window.PCT.ui.toast('คืนค่าธีม ส้ม–ขาว–ดำ แล้ว', 'success');
        });
      }
    });
  }

  // Personal Machine Shortcuts Drawer — Pull Directly From Saved System Catalog + Optional Custom Link!
  function openShortcutsDrawer(filterQuery = '') {
    const { escapeHtml } = window.PCT.config;
    const { icon } = window.PCT.ui;
    const list = window.PCT.state.shortcuts || [];
    const catsMap = {};
    (window.PCT.state.catalog.categories || []).forEach(c => { catsMap[c.id] = c.name; });

    const allCatalog = (window.PCT.state.catalog.items || []).filter(it => {
      if (it.category === 'cat_esfziig5' && !window.PCT.state.ownerMode) return false;
      return true;
    });

    const isPinned = item => list.some(sc => sc.itemId === item.id || sc.id === 'pin_' + item.id || (item.url && sc.url === item.url));

    function renderCatalogPickerRows(q) {
      const cleanQ = String(q || '').trim().toLowerCase();
      const hits = allCatalog.filter(it => {
        if (!cleanQ) return true;
        return `${it.title || ''} ${it.desc || ''} ${catsMap[it.category] || ''}`.toLowerCase().includes(cleanQ);
      }).slice(0, 30);

      if (!hits.length) {
        return `<div style="padding:14px;text-align:center;font-size:12.5px;color:var(--text-muted);">ไม่พบรายการในคลังที่ตรงกับคำค้นหา</div>`;
      }

      return hits.map(it => {
        const pinned = isPinned(it);
        return `
          <div style="display:flex;align-items:center;gap:9px;padding:7px 9px;border-radius:10px;background:var(--surface);border:1px solid var(--border);">
            ${window.PCT.icons.brandAppIcon(it.url, it.title, 30, it)}
            <div style="flex:1;min-width:0;">
              <div style="font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.title)}</div>
              <div style="font-size:11px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(catsMap[it.category] || 'ทั่วไป')}</div>
            </div>
            <button type="button" class="btn btn-sm ${pinned ? 'btn-soft' : 'btn-primary'}" style="height:28px;padding:0 9px;font-size:11.5px;" data-pick-catalog="${escapeHtml(it.id)}" ${pinned ? 'disabled' : ''}>
              ${pinned ? '✓ ปักแล้ว' : '+ ดึงเข้าคีย์ลัด'}
            </button>
          </div>`;
      }).join('');
    }

    window.PCT.ui.openDrawer({
      title: 'คีย์ลัดประจำเครื่อง (ดึงจากคลังระบบได้)',
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:14px;">
          <!-- Section 1: Pick Directly from Saved System Catalog -->
          <div style="padding:12px;border-radius:12px;background:var(--bg);border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;">
            <div style="font-size:12.5px;font-weight:700;display:flex;align-items:center;justify-content:space-between;">
              <span>เลือกดึงจากไฟล์ข้อมูลในระบบ (${allCatalog.length} รายการ)</span>
            </div>
            <input id="scCatalogSearch" type="search" class="input" style="height:36px;background:var(--surface);" placeholder="พิมพ์ค้นหาเว็บ / ชีต / เทมเพลตในระบบ..." value="${escapeHtml(filterQuery)}" />
            <div id="scCatalogList" style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;">
              ${renderCatalogPickerRows(filterQuery)}
            </div>
          </div>

          <!-- Section 2: Current Personal Shortcuts (Reorder / Open / Remove) -->
          <div>
            <div style="font-size:12.5px;font-weight:700;margin-bottom:8px;">คีย์ลัดของเครื่องนี้ (${list.length})</div>
            <div style="display:flex;flex-direction:column;gap:7px;">
              ${list.length
                ? list.map((rawSc, i) => {
                    const sc = window.PCT.store.resolveShortcut(rawSc);
                    return `
                      <div style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;background:var(--bg);border:1px solid var(--border);">
                        ${sc.url || sc.customIcon ? window.PCT.icons.brandAppIcon(sc.url, sc.title, 30, sc) : window.PCT.icons.categorySquircle(sc.route || 'logi', 30)}
                        <button type="button" data-sc-go="${i}" style="flex:1;border:none;background:transparent;text-align:left;font-weight:600;font-size:13px;cursor:pointer;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                          ${escapeHtml(sc.title)}
                        </button>
                        <button type="button" class="icon-btn icon-btn-sm" data-sc-up="${i}" title="เลื่อนขึ้น">${icon('chevron-left', 13)}</button>
                        <button type="button" class="icon-btn icon-btn-sm" data-sc-down="${i}" title="เลื่อนลง">${icon('chevron-right', 13)}</button>
                        <button type="button" class="icon-btn icon-btn-sm" data-sc-del="${i}" title="นำออก" style="color:var(--danger);">${icon('x', 13)}</button>
                      </div>`;
                  }).join('')
                : '<div class="empty-state" style="padding:18px;">ยังไม่มีคีย์ลัด — กด “+ ดึงเข้าคีย์ลัด” จากคลังด้านบนได้เลย</div>'
              }
            </div>
          </div>

          <!-- Section 3: Collapsible Optional Custom External URL -->
          <div class="accordion-item" id="scCustomAcc" style="border:1px solid var(--border);box-shadow:none;margin:0;">
            <button type="button" class="accordion-trigger" id="scCustomToggle" style="padding:10px 12px;font-size:12.5px;">
              <span>+ เพิ่มลิงก์เว็บส่วนตัวนอกระบบ (ไม่บังคับ)</span>
              <span class="accordion-chevron">${icon('chevron-down', 15)}</span>
            </button>
            <div class="accordion-body">
              <div class="accordion-inner">
                <div style="padding:0 12px 12px;display:flex;flex-direction:column;gap:8px;">
                  <input id="scNewTitle" class="input" style="height:35px;" placeholder="ชื่อคีย์ลัดส่วนตัว" />
                  <input id="scNewUrl" class="input" style="height:35px;" type="url" placeholder="https://..." />
                  <button type="button" class="btn btn-soft btn-sm" id="scAddBtn">${icon('plus', 14)}<span>เพิ่มลิงก์ส่วนตัว</span></button>
                </div>
              </div>
            </div>
          </div>
        </div>
      `,
      onOpen: root => {
        const bindPickerButtons = () => {
          root.querySelectorAll('[data-pick-catalog]').forEach(btn => {
            btn.addEventListener('click', () => {
              const itemId = btn.getAttribute('data-pick-catalog');
              const item = allCatalog.find(x => x.id === itemId);
              if (!item) return;
              list.unshift({
                id: 'pin_' + item.id,
                itemId: item.id,
                title: item.title,
                url: item.url || '',
                route: item.category || ''
              });
              window.PCT.store.saveShortcuts();
              window.PCT.ui.toast(`ดึง "${item.title}" เข้าคีย์ลัดแล้ว`, 'success');
              openShortcutsDrawer(document.getElementById('scCatalogSearch')?.value || '');
            });
          });
        };
        bindPickerButtons();

        const searchEl = document.getElementById('scCatalogSearch');
        searchEl.addEventListener('input', () => {
          document.getElementById('scCatalogList').innerHTML = renderCatalogPickerRows(searchEl.value);
          bindPickerButtons();
        });

        document.getElementById('scCustomToggle').addEventListener('click', () => {
          document.getElementById('scCustomAcc').classList.toggle('is-open');
        });

        document.getElementById('scAddBtn').addEventListener('click', () => {
          const title = document.getElementById('scNewTitle').value.trim();
          const url = document.getElementById('scNewUrl').value.trim();
          if (!title || !url) return window.PCT.ui.toast('กรุณากรอกชื่อและลิงก์ URL', 'warning');
          list.unshift({ id: 'ps_' + Date.now(), title, url });
          window.PCT.store.saveShortcuts();
          window.PCT.ui.toast(`เพิ่มคีย์ลัด "${title}" แล้ว`, 'success');
          openShortcutsDrawer();
        });

        root.querySelectorAll('[data-sc-go]').forEach(btn => {
          btn.addEventListener('click', () => {
            const sc = window.PCT.store.resolveShortcut(list[Number(btn.getAttribute('data-sc-go'))]);
            window.PCT.ui.closeDrawer();
            if (sc.url) { window.open(sc.url, '_blank', 'noopener,noreferrer'); window.PCT.store.recordRecentLink(sc); }
            else if (sc.desc) { window.PCT.ui.copyText(sc.desc, `คัดลอก "${sc.title}" แล้ว`); }
            else if (sc.route) navigate(sc.route);
          });
        });
        root.querySelectorAll('[data-sc-up]').forEach(btn => {
          btn.addEventListener('click', () => { window.PCT.store.movePersonalShortcut(Number(btn.getAttribute('data-sc-up')), -1); openShortcutsDrawer(searchEl.value); });
        });
        root.querySelectorAll('[data-sc-down]').forEach(btn => {
          btn.addEventListener('click', () => { window.PCT.store.movePersonalShortcut(Number(btn.getAttribute('data-sc-down')), 1); openShortcutsDrawer(searchEl.value); });
        });
        root.querySelectorAll('[data-sc-del]').forEach(btn => {
          btn.addEventListener('click', () => { list.splice(Number(btn.getAttribute('data-sc-del')), 1); window.PCT.store.saveShortcuts(); openShortcutsDrawer(searchEl.value); });
        });
      }
    });
  }

  // Owner-Only Settings Modal (API URL + Change Owner Password + Backup/Reset)
  function openSettingsModal() {
    if (!window.PCT.state.ownerMode) return openOwnerGate(openSettingsModal);
    const { escapeHtml } = window.PCT.config;
    const { icon } = window.PCT.ui;
    window.PCT.ui.openModal({
      title: 'ตั้งค่าระบบ (เฉพาะเจ้าของระบบ)',
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:16px;">
          <div class="field">
            <label for="setApiUrl">Google Apps Script Web App URL</label>
            <input id="setApiUrl" class="input mono" style="font-size:12px;" value="${escapeHtml(window.PCT.state.apiUrl)}" />
          </div>

          <div class="field" style="padding-top:10px;border-top:1px solid var(--border);">
            <label for="setNewOwnerPass">เปลี่ยนรหัสผ่านเจ้าของระบบ (อย่างน้อย 4 ตัวอักษร)</label>
            <input id="setNewOwnerPass" type="password" class="input" placeholder="เว้นว่างไว้หากไม่ต้องการเปลี่ยน" />
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;padding-top:8px;border-top:1px solid var(--border);">
            <button type="button" class="btn btn-sm" id="setExportBtn">${icon('copy', 14)}<span>Export สำรองข้อมูล (JSON)</span></button>
            <button type="button" class="btn btn-danger-soft btn-sm" id="setResetBtn">${icon('refresh', 14)}<span>รีเซ็ตแคชและหัวข้อ V2</span></button>
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn" onclick="window.PCT.ui.closeModal()">ปิด</button>
        <button type="button" class="btn btn-primary" id="setSaveBtn">${icon('save', 15)}<span>บันทึกการตั้งค่า</span></button>
      `,
      onOpen: () => {
        document.getElementById('setSaveBtn').addEventListener('click', () => {
          window.PCT.store.setApiUrl(document.getElementById('setApiUrl').value);
          const newP = document.getElementById('setNewOwnerPass').value.trim();
          if (newP) {
            if (!window.PCT.store.setOwnerPassword(newP)) {
              return window.PCT.ui.toast('รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษร', 'warning');
            }
          }
          window.PCT.ui.closeModal();
          window.PCT.ui.toast('บันทึกการตั้งค่าเจ้าของระบบแล้ว', 'success');
          navigate(window.PCT.state.route);
        });
        document.getElementById('setExportBtn').addEventListener('click', () => {
          const blob = new Blob([JSON.stringify({ catalog: window.PCT.state.catalog, navTree: window.PCT.state.navTree, savedCases: window.PCT.state.crm.savedCases }, null, 2)], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `pct-crm-v2-backup-${window.PCT.config.todayIso()}.json`;
          a.click();
          window.PCT.ui.toast('ดาวน์โหลดไฟล์สำรองแล้ว', 'success');
        });
        document.getElementById('setResetBtn').addEventListener('click', () => {
          window.PCT.store.resetCatalog();
          Object.keys(localStorage).forEach(k => { if (k.startsWith('pct_v2_cache_')) localStorage.removeItem(k); });
          window.PCT.ui.closeModal();
          window.PCT.ui.toast('รีเซ็ตข้อมูลและแคชเรียบร้อย', 'warning');
          navigate(window.PCT.state.route);
        });
      }
    });
  }

  function boot() {
    const { icon } = window.PCT.ui;
    window.PCT.store.applyTheme();
    window.PCT.ui.initGlobalOverlays();

    const setIconIf = (id, name, sz) => { const el = document.getElementById(id); if (el) el.innerHTML = icon(name, sz); };
    setIconIf('mobileMenuBtn', 'menu', 18);
    setIconIf('cmdTriggerIcon', 'search', 15);
    setIconIf('shortcutsBtn', 'zap', 17);
    setIconIf('themeBtn', 'palette', 17);
    setIconIf('settingsBtn', 'settings', 17);

    document.getElementById('mobileMenuBtn')?.addEventListener('click', openMobileDrawer);
    document.getElementById('sidebarBackdrop')?.addEventListener('click', closeMobileDrawer);
    document.getElementById('cmdTrigger')?.addEventListener('click', window.PCT.ui.openCommandPalette);
    document.getElementById('shortcutsBtn')?.addEventListener('click', () => openShortcutsDrawer(''));
    document.getElementById('themeBtn')?.addEventListener('click', openThemeDrawer);
    document.getElementById('settingsBtn')?.addEventListener('click', openSettingsModal);

    document.getElementById('ownerModeBtn')?.addEventListener('click', () => {
      if (window.PCT.state.ownerMode) {
        window.PCT.store.lockOwner();
        updateOwnerUI();
        window.PCT.ui.toast('ล็อกกลับสู่โหมดใช้งานทั่วไปแล้ว', 'success');
        const currentNav = findNavItem(window.PCT.state.route);
        navigate(currentNav.locked ? 'cust' : window.PCT.state.route);
      } else {
        openOwnerGate();
      }
    });

    document.getElementById('topQuickXms')?.addEventListener('click', () => {
      window.PCT.store.recordRecentLink({ id: 'top_xms', title: 'XMS', url: 'https://sg2.asp.mi.com/workbench/index#/' });
    });
    document.getElementById('topQuickLine')?.addEventListener('click', () => {
      window.PCT.store.recordRecentLink({ id: 'top_line', title: 'LINE OA Chat', url: 'https://chat.line.biz/' });
    });

    document.querySelector('.fb-brand')?.addEventListener('click', e => {
      e.preventDefault();
      closeMobileDrawer();
      navigate('cust');
    });

    window.addEventListener('hashchange', () => {
      const h = location.hash.replace(/^#/, '');
      if (h && h !== window.PCT.state.route) navigate(h, { skipHash: true });
    });

    const peekEl = document.getElementById('navPeekPopover');
    if (peekEl) {
      peekEl.addEventListener('mouseenter', () => clearTimeout(peekHideTimer));
      peekEl.addEventListener('mouseleave', () => hidePeekPopover(false));
    }

    const initialRoute = location.hash.replace(/^#/, '') || 'cust';
    navigate(initialRoute, { skipHash: true });
  }

  window.PCT.app = { navigate, boot, renderRightRail, openOwnerGate, openCategoryOrganizerModal };
  document.addEventListener('DOMContentLoaded', boot);
})();
