/* ==========================================================================
   PCT × Xiaomi Fleet Hub V2 — Operations, Scheduling & Interactive Zone Map
   ========================================================================== */
(function () {
  'use strict';
  window.PCT = window.PCT || {};
  window.PCT.views = window.PCT.views || {};

  function render(container) {
    const { escapeHtml } = window.PCT.config;
    const { icon } = window.PCT.ui;
    const groups = window.PCT.config.getPostcodeZones();
    const items = window.PCT.views.portal.getCategoryItems('ops');

    container.innerHTML = `
      <div class="view-enter">
        <section class="page-hero">
          <div class="page-hero-left">
            ${window.PCT.icons.categorySquircle('ops', 46)}
            <div>
              <div class="page-eyebrow">Operations & Scheduling</div>
              <h1 class="page-title">ตารางนัดหมายและแผนที่โซนพื้นที่บริการ</h1>
              <p class="page-desc">พิมพ์รหัสไปรษณีย์หรือชื่อเขตเพื่อตรวจสอบโซนสีได้ทันที พร้อมแผนที่ 6 โซนกรุงเทพฯ-ปริมณฑล</p>
            </div>
          </div>
          <div class="page-hero-actions">
            <button type="button" class="btn btn-primary owner-only" id="opsAddBtn">${icon('plus', 15)}<span>เพิ่มหัวข้อ</span></button>
          </div>
        </section>

        <!-- Portal Cards for Scheduling Sheets -->
        <div style="margin-bottom:20px;" id="opsCardsMount">${window.PCT.views.portal.renderCardsHtml(items)}</div>

        <!-- Interactive 6-Zone Finder & Map -->
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">${icon('map-pin', 18)}<span>ตรวจสอบโซนพื้นที่จัดส่ง (Appointment Area · 6 Zones)</span></h2>
              <p class="panel-sub">รองรับค้นหาทั้งรหัสไปรษณีย์ 5 หลัก และชื่อเขต / สถานที่สำคัญ</p>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:290px;">
              <input id="zonePostcodeInput" class="input" style="width:320px;max-width:100%;" placeholder="ค้นหารหัส 5 หลัก เช่น 10110 หรือ ลาดพร้าว" />
            </div>
          </div>

          <div id="zoneMatchBanner" style="display:none;margin-bottom:14px;"></div>

          <div class="split-grid">
            <!-- Left: Click-to-Zoom Zone Map (Explicit Aspect-Ratio — Zero Blank Flash!) -->
            <div style="border:1px solid var(--border);border-radius:14px;overflow:hidden;background:var(--bg-subtle);position:relative;">
              <img src="assets/appointment-zones-centered.webp" alt="แผนที่โซนพื้นที่บริการ 6 โซน" id="zoneMapImg" style="width:100%;aspect-ratio:651/564;object-fit:contain;cursor:zoom-in;background:var(--bg-subtle);" decoding="async" />
              <div style="padding:10px 14px;display:flex;align-items:center;justify-content:space-between;background:var(--surface);border-top:1px solid var(--border);font-size:12.5px;color:var(--text-secondary);">
                <span>คลิกที่แผนที่เพื่อขยายดูเต็มจอ</span>
                <button type="button" class="btn btn-sm" id="zoneZoomBtn">${icon('maximize', 14)}<span>ขยายแผนที่</span></button>
              </div>
            </div>

            <!-- Right: 6 Zone Accordions -->
            <div id="zoneListMount">
              ${groups.map((z, idx) => `
                <div class="accordion-item ${idx === 0 ? 'is-open' : ''}" data-zone-id="${escapeHtml(z.id)}">
                  <button type="button" class="accordion-trigger" data-zone-toggle="${escapeHtml(z.id)}">
                    <span style="display:inline-flex;align-items:center;gap:9px;">
                      <span style="width:13px;height:13px;border-radius:4px;background:${escapeHtml(z.color)};border:1px solid rgba(15,23,42,0.15);flex-shrink:0;"></span>
                      <span>${escapeHtml(z.label)} · <span style="color:var(--text-muted);font-weight:600;">${escapeHtml(z.id)}</span></span>
                    </span>
                    <span style="display:inline-flex;align-items:center;gap:8px;">
                      <span class="badge badge-neutral">${(z.postcodes || []).length} รหัส</span>
                      <span class="accordion-chevron">${icon('chevron-down', 16)}</span>
                    </span>
                  </button>
                  <div class="accordion-body">
                    <div class="accordion-inner">
                      <div class="accordion-content" style="display:flex;flex-direction:column;gap:6px;">
                        ${(z.places || []).map(([pc, place]) => `
                          <div class="zone-place-row" data-pc="${escapeHtml(pc)}" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 10px;border-radius:9px;background:var(--bg);font-size:12.5px;">
                            <span style="display:flex;align-items:center;gap:8px;min-width:0;">
                              <strong class="mono" style="color:var(--brand);">${escapeHtml(pc)}</strong>
                              <span style="color:var(--text-secondary);">${escapeHtml(place)}</span>
                            </span>
                            <button type="button" class="icon-btn icon-btn-sm" data-copy-pc="${escapeHtml(pc)}" title="คัดลอกรหัส">${icon('copy', 13)}</button>
                          </div>
                        `).join('')}
                      </div>
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </section>
      </div>
    `;

    const rerender = () => render(container);
    document.getElementById('opsAddBtn').addEventListener('click', () => {
      window.PCT.views.portal.openItemEditorModal('ops', null, rerender);
    });
    window.PCT.views.portal.bindCardActions(document.getElementById('opsCardsMount'), 'ops', rerender);

    // Accordion toggles
    container.querySelectorAll('[data-zone-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        btn.closest('.accordion-item').classList.toggle('is-open');
      });
    });

    // Copy postcode buttons
    container.querySelectorAll('[data-copy-pc]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pc = btn.getAttribute('data-copy-pc');
        window.PCT.ui.copyText(pc, `คัดลอกรหัสไปรษณีย์ ${pc} แล้ว`);
      });
    });

    // Lightbox zoom
    const openZoom = () => {
      window.PCT.ui.openModal({
        title: 'แผนที่โซนพื้นที่บริการ (Appointment Area · 6 Zones)',
        wide: true,
        bodyHtml: `<img src="assets/appointment-zones-centered.webp" alt="แผนที่ 6 โซน" style="width:100%;border-radius:12px;" />`,
        footerHtml: `<button type="button" class="btn btn-primary" onclick="window.PCT.ui.closeModal()">ปิดแผนที่</button>`
      });
    };
    document.getElementById('zoneMapImg').addEventListener('click', openZoom);
    document.getElementById('zoneZoomBtn').addEventListener('click', openZoom);

    // Instant postcode / district search
    const input = document.getElementById('zonePostcodeInput');
    const banner = document.getElementById('zoneMatchBanner');
    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      if (!q) {
        banner.style.display = 'none';
        container.querySelectorAll('.zone-place-row').forEach(r => { r.style.outline = ''; r.style.background = 'var(--bg)'; });
        return;
      }

      const matches = [];
      groups.forEach(z => {
        const acc = container.querySelector(`[data-zone-id="${CSS.escape(z.id)}"]`);
        let hitInZone = false;
        (z.places || []).forEach(([pc, place]) => {
          const hit = pc.includes(q) || place.toLowerCase().includes(q) || z.label.toLowerCase().includes(q) || z.id.toLowerCase().includes(q);
          const row = acc && acc.querySelector(`[data-pc="${CSS.escape(pc)}"]`);
          if (row) {
            row.style.outline = hit ? `2px solid ${z.color}` : '';
            row.style.background = hit ? `${z.color}18` : 'var(--bg)';
          }
          if (hit) {
            hitInZone = true;
            matches.push({ zone: z, pc, place });
          }
        });
        if (acc) acc.classList.toggle('is-open', hitInZone);
      });

      banner.style.display = 'block';
      if (matches.length) {
        const first = matches[0];
        banner.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:12px 14px;border-radius:12px;background:${first.zone.color}18;border:1.5px solid ${first.zone.color}66;">
            <div style="display:flex;align-items:center;gap:10px;">
              <span style="width:14px;height:14px;border-radius:4px;background:${first.zone.color};"></span>
              <div>
                <strong>${escapeHtml(first.pc)} → ${escapeHtml(first.zone.label)} (${escapeHtml(first.zone.id)})</strong>
                <div style="font-size:12.5px;color:var(--text-secondary);">${escapeHtml(first.place)}${matches.length > 1 ? ` · พบทั้งหมด ${matches.length} พื้นที่` : ''}</div>
              </div>
            </div>
            <button type="button" class="btn btn-sm" id="copyZoneHitBtn">${icon('copy', 13)}<span>คัดลอกโซน</span></button>
          </div>`;
        document.getElementById('copyZoneHitBtn').addEventListener('click', () => {
          window.PCT.ui.copyText(`${first.pc} (${first.zone.label} - ${first.zone.id})`, 'คัดลอกข้อมูลโซนแล้ว');
        });
      } else {
        banner.innerHTML = `<div class="badge badge-warning" style="padding:8px 12px;border-radius:10px;">ไม่พบรหัส “${escapeHtml(q)}” ใน 6 โซนมาตรฐาน (อาจอยู่นอกเขตพื้นที่บริการหลัก)</div>`;
      }
    });
  }

  window.PCT.views.operations = { render };
})();
