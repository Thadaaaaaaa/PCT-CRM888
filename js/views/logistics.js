/* ==========================================================================
   PCT × Xiaomi Fleet Hub V2 — Consolidated Logistics, Spareparts & Fleet Hub
   Merges Warehouse/Return + Sparepart/Inventory + Cars/Easy Pass into 3 tabs!
   ========================================================================== */
(function () {
  'use strict';
  window.PCT = window.PCT || {};
  window.PCT.views = window.PCT.views || {};

  function render(container) {
    const st = window.PCT.state.logistics;
    const { icon } = window.PCT.ui;
    const tabs = [
      { id: 'cat_129pbvny', label: 'คลังสินค้า & คืนสินค้า', icon: 'truck' },
      { id: 'cat_o41isi5b', label: 'อะไหล่ & Stock', icon: 'package' },
      { id: 'cat_t5icn0z4', label: 'รถบริการ & Easy Pass', icon: 'car' }
    ];

    const counts = {};
    tabs.forEach(t => { counts[t.id] = window.PCT.views.portal.getCategoryItems(t.id).length; });
    const totalCount = Object.values(counts).reduce((a, b) => a + b, 0);
    const activeItems = window.PCT.views.portal.getCategoryItems(st.subtab);

    container.innerHTML = `
      <div class="view-enter">
        <section class="page-hero">
          <div class="page-hero-left">
            ${window.PCT.icons.categorySquircle('logistics', 46)}
            <div>
              <div class="page-eyebrow">Logistics · Sparepart · Fleet</div>
              <h1 class="page-title">คลังสินค้า อะไหล่ และรถบริการ</h1>
              <p class="page-desc">รวม 3 หมวดงานโลจิสติกส์ไว้ในหน้าเดียวเพื่อลดความซับซ้อนของเมนู · รวม ${totalCount} รายการ</p>
            </div>
          </div>
          <div class="page-hero-actions">
            <button type="button" class="btn btn-primary owner-only" id="logiAddBtn">${icon('plus', 15)}<span>เพิ่มหัวข้อ</span></button>
          </div>
        </section>

        <div class="subtabs" role="tablist">
          ${tabs.map(t => `
            <button type="button" class="subtab-btn ${st.subtab === t.id ? 'is-active' : ''}" data-logi-tab="${t.id}">
              ${window.PCT.icons.porcelainIcon(t.icon, 22)}<span>${t.label} (${counts[t.id]})</span>
            </button>
          `).join('')}
        </div>

        <div id="logiMount">${window.PCT.views.portal.renderCardsHtml(activeItems, { catId: st.subtab })}</div>
      </div>
    `;

    const rerender = () => render(container);
    container.querySelectorAll('[data-logi-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        st.subtab = btn.getAttribute('data-logi-tab');
        render(container);
      });
    });
    document.getElementById('logiAddBtn').addEventListener('click', () => {
      window.PCT.views.portal.openItemEditorModal(st.subtab, null, rerender);
    });
    window.PCT.views.portal.bindCardActions(document.getElementById('logiMount'), st.subtab, rerender);
  }

  window.PCT.views.logistics = { render };
})();
