/* ==========================================================================
   PCT × Xiaomi Fleet Hub V2 — Staff Management & Incentive Calculator
   ========================================================================== */
(function () {
  'use strict';
  window.PCT = window.PCT || {};
  window.PCT.views = window.PCT.views || {};

  function render(container) {
    const { icon } = window.PCT.ui;
    const items = window.PCT.views.portal.getCategoryItems('people');

    container.innerHTML = `
      <div class="view-enter">
        <section class="page-hero">
          <div class="page-hero-left">
            ${window.PCT.icons.categorySquircle('people', 46)}
            <div>
              <div class="page-eyebrow">People & Fleet Performance</div>
              <h1 class="page-title">จัดการทีมช่างและคำนวณ Incentive</h1>
              <p class="page-desc">รวมตารางลงเวลาการทำงาน รายชื่อทีมช่าง และเครื่องคำนวณค่าตอบแทนทีมติดตั้ง</p>
            </div>
          </div>
          <div class="page-hero-actions">
            <a href="tools/incentive-calculator.html" target="_blank" rel="noopener noreferrer" class="btn btn-soft">${icon('maximize', 15)}<span>เปิดเครื่องคำนวณเต็มจอ</span></a>
            <button type="button" class="btn btn-primary owner-only" id="staffAddBtn">${icon('plus', 15)}<span>เพิ่มหัวข้อ</span></button>
          </div>
        </section>

        <div style="margin-bottom:20px;" id="staffCardsMount">${window.PCT.views.portal.renderCardsHtml(items, { catId: 'people', defaultColor: '#9333EA' })}</div>

        <section class="panel" style="padding:0;overflow:hidden;">
          <div style="padding:12px 18px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--bg);">
            <span style="font-size:13.5px;font-weight:700;display:inline-flex;align-items:center;gap:8px;">${icon('sliders', 16)}<span>เครื่องคำนวณค่าตอบแทนทีมช่าง (Incentive Calculator)</span></span>
            <a href="tools/incentive-calculator.html" target="_blank" rel="noopener noreferrer" class="btn btn-sm">${icon('external-link', 14)}<span>เปิดเต็มจอ</span></a>
          </div>
          <iframe src="tools/incentive-calculator.html" title="Employee Incentive Calculator" style="width:100%;height:820px;border:0;display:block;background:#FFFFFF;" loading="lazy"></iframe>
        </section>
      </div>
    `;

    const rerender = () => render(container);
    document.getElementById('staffAddBtn').addEventListener('click', () => {
      window.PCT.views.portal.openItemEditorModal('people', null, rerender);
    });
    window.PCT.views.portal.bindCardActions(document.getElementById('staffCardsMount'), 'people', rerender);
  }

  window.PCT.views.staff = { render };
})();
