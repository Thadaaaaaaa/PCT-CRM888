/* ==========================================================================
   PCT × Xiaomi Fleet Hub V2 — KOL Orders (Spotlights V5 + Invoice, Archives V1-V4)
   ========================================================================== */
(function () {
  'use strict';
  window.PCT = window.PCT || {};
  window.PCT.views = window.PCT.views || {};

  function render(container) {
    const { icon } = window.PCT.ui;
    const allItems = window.PCT.views.portal.getCategoryItems('cat_w4u74o7a');

    // Separate active current sheets (V5 + Invoice) from legacy versions (V1-V4)
    const isLegacy = it => /\bV[1-4]\b/i.test(String(it.title || ''));
    const activeItems = allItems.filter(it => !isLegacy(it));
    const archiveItems = allItems.filter(isLegacy);

    container.innerHTML = `
      <div class="view-enter">
        <section class="page-hero">
          <div class="page-hero-left">
            ${window.PCT.icons.categorySquircle('cat_w4u74o7a', 46)}
            <div>
              <div class="page-eyebrow">KOL & Influencer Operations</div>
              <h1 class="page-title">KOL Orders & Invoice</h1>
              <p class="page-desc">เน้นชีตเวอร์ชันล่าสุด (V5) และใบแจ้งหนี้ไว้ด้านบน พับเวอร์ชันเก่า V1–V4 เก็บเป็นระเบียบป้องกันการเปิดผิดไฟล์</p>
            </div>
          </div>
          <div class="page-hero-actions">
            <button type="button" class="btn btn-primary owner-only" id="kolAddBtn">${icon('plus', 15)}<span>เพิ่มหัวข้อ</span></button>
          </div>
        </section>

        <div style="margin-bottom:18px;" id="kolActiveMount">
          ${window.PCT.views.portal.renderCardsHtml(activeItems, { flat: true })}
        </div>

        ${archiveItems.length ? `
          <div class="accordion-item" id="kolArchiveAcc">
            <button type="button" class="accordion-trigger" id="kolArchiveToggle">
              <span style="display:flex;align-items:center;gap:10px;">
                ${window.PCT.icons.porcelainIcon('folder', 36)}
                <span>
                  <div style="font-weight:700;font-size:14px;">เวอร์ชันเก่า (Archive · Youtuber Xiaomi V1–V4)</div>
                  <div style="font-size:12px;color:var(--text-secondary);font-weight:500;">ซ่อนไว้เพื่อลดความสับสน · แตะเพื่อเปิดดู ${archiveItems.length} ชีตย้อนหลัง</div>
                </span>
              </span>
              <span style="display:inline-flex;align-items:center;gap:8px;">
                <span class="badge badge-neutral">${archiveItems.length}</span>
                <span class="accordion-chevron">${icon('chevron-down', 16)}</span>
              </span>
            </button>
            <div class="accordion-body">
              <div class="accordion-inner">
                <div style="padding:4px 16px 16px;" id="kolArchiveMount">
                  ${window.PCT.views.portal.renderCardsHtml(archiveItems, { flat: true })}
                </div>
              </div>
            </div>
          </div>
        ` : ''}
      </div>
    `;

    const rerender = () => render(container);
    document.getElementById('kolAddBtn').addEventListener('click', () => {
      window.PCT.views.portal.openItemEditorModal('cat_w4u74o7a', null, rerender);
    });
    document.getElementById('kolArchiveToggle')?.addEventListener('click', () => {
      document.getElementById('kolArchiveAcc').classList.toggle('is-open');
    });
    window.PCT.views.portal.bindCardActions(container, 'cat_w4u74o7a', rerender);
  }

  window.PCT.views.kol = { render };
})();
