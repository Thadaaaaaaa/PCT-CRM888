/* ==========================================================================
   PCT × Xiaomi Fleet Hub V2 — Executive Daily Report & Live Order Schedules Sync
   Directly linked to Google Sheet "Order Schedules" -> Report (gid=990874928)
   ========================================================================== */
(function () {
  'use strict';
  window.PCT = window.PCT || {};
  window.PCT.views = window.PCT.views || {};

  function renderSvgBarChart(mount, items, metricKey) {
    const slice = items.slice(0, 14).reverse();
    if (!slice.length) {
      mount.innerHTML = '<div class="empty-state">ยังไม่มีข้อมูลกราฟ</div>';
      return;
    }

    const getVal = row => {
      if (metricKey === 'ac') return Number(row.acWork) || 0;
      if (metricKey === 'wm') return Number(row.wmWork) || 0;
      if (metricKey === 'new') return Number(row.newOrder) || 0;
      if (metricKey === 'pending') return Number(row.currentPending) || 0;
      return Number(row.closedToday) || ((Number(row.acWork) || 0) + (Number(row.wmWork) || 0));
    };

    const vals = slice.map(getVal);
    const maxVal = Math.max(10, ...vals);
    const step = Math.ceil(maxVal / 4);
    const yMax = step * 4;

    const W = 780;
    const H = 240;
    const padL = 42;
    const padR = 16;
    const padT = 18;
    const padB = 34;
    const chartW = W - padL - padR;
    const chartH = H - padT - padB;
    const slotW = chartW / slice.length;
    const barW = Math.min(28, Math.max(12, slotW * 0.52));

    const yTicks = [0, step, step * 2, step * 3, yMax];

    mount.innerHTML = `
      <div class="chart-box">
        <div class="chart-tooltip" id="repChartTip"></div>
        <svg viewBox="0 0 ${W} ${H}" style="width:100%;max-height:250px;display:block;overflow:visible;" role="img" aria-label="กราฟแนวโน้มผลงานรายวัน">
          ${yTicks.map(t => {
            const y = padT + chartH - (t / yMax) * chartH;
            return `
              <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--border)" stroke-dasharray="${t === 0 ? '' : '3 3'}" />
              <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="var(--text-muted)" font-size="11" font-family="var(--font-mono)">${t}</text>
            `;
          }).join('')}

          ${slice.map((row, idx) => {
            const v = vals[idx];
            const h = Math.max(2, (v / yMax) * chartH);
            const x = padL + idx * slotW + (slotW - barW) / 2;
            const y = padT + chartH - h;
            const label = String(row.date || '').slice(8, 10) || String(row.date || '').slice(0, 5);
            return `
              <g class="chart-bar-group" data-bar-idx="${idx}" style="cursor:pointer;">
                <rect class="chart-bar-rect" style="--i:${idx};" x="${x}" y="${y}" width="${barW}" height="${h}" rx="6" fill="var(--brand)" opacity="${idx === slice.length - 1 ? '1' : '0.82'}" />
                <text x="${x + barW / 2}" y="${H - 12}" text-anchor="middle" fill="var(--text-muted)" font-size="11" font-family="var(--font-mono)">${label}</text>
              </g>
            `;
          }).join('')}
        </svg>
      </div>
    `;

    const tip = document.getElementById('repChartTip');
    const box = mount.querySelector('.chart-box');
    mount.querySelectorAll('.chart-bar-group').forEach(g => {
      g.addEventListener('mouseenter', () => {
        const idx = Number(g.getAttribute('data-bar-idx'));
        const row = slice[idx];
        const v = vals[idx];
        tip.innerHTML = `${window.PCT.config.formatThaiDate(row.date)} · <strong>${v}</strong> (AC ${row.acWork || 0} / WM ${row.wmWork || 0})`;
        const rect = box.getBoundingClientRect();
        const gRect = g.getBoundingClientRect();
        tip.style.left = `${gRect.left - rect.left + gRect.width / 2}px`;
        tip.style.top = `${Math.max(4, gRect.top - rect.top - 34)}px`;
        tip.classList.add('is-visible');
      });
      g.addEventListener('mouseleave', () => tip.classList.remove('is-visible'));
    });
  }

  function formatDateDmy(iso) {
    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso || '');
  }

  function buildReportTsvRow(formData) {
    const closed = (Number(formData.acWork) || 0) + (Number(formData.wmWork) || 0);
    const cleanCell = v => String(v || '').replace(/\r?\n/g, ' ').replace(/\t/g, ' ').trim();
    return [
      formatDateDmy(formData.date),
      'PCS',
      formData.teamNumber || 0,
      formData.newOrder || 0,
      formData.acWork || 0,
      formData.wmWork || 0,
      closed,
      formData.cancelOrder || 0,
      '',
      cleanCell(formData.reschedule),
      cleanCell(formData.cancelDetail),
      cleanCell(formData.outOfSystem),
      cleanCell(formData.remarks)
    ].join('\t');
  }

  function render(container) {
    const st = window.PCT.state.report;
    const {
      escapeHtml,
      todayIso,
      formatThaiDate,
      REPORT_SHEET_URL,
      ORDER_SCHEDULES_URL,
      CANCEL_RESCHEDULE_SHEET_URL
    } = window.PCT.config;
    const { icon } = window.PCT.ui;

    container.innerHTML = `
      <div class="view-enter">
        <!-- Hero with Direct Links to Order Schedules -> Report Tab -->
        <section class="page-hero">
          <div class="page-hero-left">
            ${window.PCT.icons.categorySquircle('claims', 46)}
            <div>
              <div class="page-eyebrow">Order Schedules · Report Tab Sync</div>
              <h1 class="page-title">รายงานผลการปฏิบัติงานรายวัน (Daily Report)</h1>
              <p class="page-desc">เชื่อมต่อตรงกับไฟล์ <strong>Order Schedules</strong> → แท็บ <strong>Report</strong> อ่านข้อมูลทันทีและบันทึกลงชีตโดยไม่ทับสูตรคำนวณ</p>
            </div>
          </div>
          <div class="page-hero-actions">
            <a href="${escapeHtml(REPORT_SHEET_URL)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">${icon('external-link', 14)}<span>เปิดแท็บ Report ↗</span></a>
            <a href="${escapeHtml(ORDER_SCHEDULES_URL)}" target="_blank" rel="noopener noreferrer" class="btn btn-soft btn-sm">${icon('external-link', 14)}<span>Order Schedules</span></a>
            <a href="${escapeHtml(CANCEL_RESCHEDULE_SHEET_URL)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm">${icon('external-link', 14)}<span>Cancel/Reschedule</span></a>
          </div>
        </section>

        <!-- Live Connection & Diagnostics Bar -->
        <section class="panel" style="padding:12px 16px;margin-bottom:14px;">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;" id="repConnStatusArea">
              <span class="badge badge-neutral">กำลังเชื่อมต่อ Order Schedules → Report...</span>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm" id="repTestConnBtn">${icon('zap', 13)}<span>ทดสอบเชื่อมต่อ</span></button>
              <button type="button" class="btn btn-soft btn-sm" id="repTopRefreshBtn">${icon('refresh', 13)}<span>รีเฟรชข้อมูลล่าสุด</span></button>
            </div>
          </div>
          <div id="repRowGapBanner" style="display:none;margin-top:10px;"></div>
        </section>

        <!-- 5 KPI Cards RIGHT AT THE TOP -->
        <section class="kpi-grid cols-5">
          <div class="kpi-card lift-hover stagger-item" style="--i:0;--kpi-accent:var(--brand);--kpi-soft:var(--brand-soft);">
            <div class="kpi-top"><span class="kpi-label">Pending สะสม</span><span class="kpi-icon">${icon('clock', 16)}</span></div>
            <div class="kpi-value" id="repPending">—</div>
            <div class="kpi-foot" id="repLatestDateLabel">ค้างทั้งหมดล่าสุด</div>
          </div>
          <div class="kpi-card lift-hover stagger-item" style="--i:1;--kpi-accent:var(--success);--kpi-soft:var(--success-bg);">
            <div class="kpi-top"><span class="kpi-label">Closed Today</span><span class="kpi-icon">${icon('check-circle', 16)}</span></div>
            <div class="kpi-value" id="repClosed">—</div>
            <div class="kpi-foot" id="repWorkMix">AC — / WM —</div>
          </div>
          <div class="kpi-card lift-hover stagger-item" style="--i:2;--kpi-accent:var(--info);--kpi-soft:var(--info-bg);">
            <div class="kpi-top"><span class="kpi-label">New Order</span><span class="kpi-icon">${icon('plus', 16)}</span></div>
            <div class="kpi-value" id="repNew">—</div>
            <div class="kpi-foot">รับงานใหม่ล่าสุด</div>
          </div>
          <div class="kpi-card lift-hover stagger-item" style="--i:3;--kpi-accent:var(--danger);--kpi-soft:var(--danger-bg);">
            <div class="kpi-top"><span class="kpi-label">Cancel Order</span><span class="kpi-icon">${icon('alert-triangle', 16)}</span></div>
            <div class="kpi-value" id="repCancel">—</div>
            <div class="kpi-foot">ยกเลิกรายวัน</div>
          </div>
          <div class="kpi-card lift-hover stagger-item" style="--i:4;--kpi-accent:var(--purple);--kpi-soft:var(--purple-bg);">
            <div class="kpi-top"><span class="kpi-label">Team Number</span><span class="kpi-icon">${icon('users', 16)}</span></div>
            <div class="kpi-value" id="repTeam">—</div>
            <div class="kpi-foot" id="repProductivity">Productivity — งาน/ทีม</div>
          </div>
        </section>

        <!-- Performance Comparison Chart -->
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">${icon('bar-chart-3', 18)}<span>แนวโน้มผลงานย้อนหลัง 14 วัน</span></h2>
              <p class="panel-sub">ชี้เมาส์ที่แท่งกราฟเพื่อดูรายละเอียด AC / WM ของแต่ละวัน</p>
            </div>
            <div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px;">
              <div class="seg-group" id="repMetricSeg">
                ${[
                  ['total', 'งานปิดรวม'],
                  ['ac', 'งาน AC'],
                  ['wm', 'งาน WM'],
                  ['new', 'New Order'],
                  ['pending', 'Pending']
                ].map(([k, lbl]) => `<button type="button" class="seg-btn ${st.metric === k ? 'is-active' : ''}" data-metric="${k}">${lbl}</button>`).join('')}
              </div>
            </div>
          </div>
          <div id="repChartMount"><div class="skeleton" style="height:220px;"></div></div>
        </section>

        <!-- Daily Report Submission Form -->
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">${icon('edit', 18)}<span>บันทึก Daily Report ลงแท็บ Report</span></h2>
              <p class="panel-sub">เลือกวันที่เดิมเพื่อดึงข้อมูลมาแก้ไขได้ทันที · ระบบจะบันทึกเฉพาะ A, C:F, H, J:M โดยไม่ทับสูตรคำนวณในชีต</p>
            </div>
            <span class="badge badge-brand" id="rfClosedPreview">Closed (AC+WM): 0</span>
          </div>
          <form id="repForm" class="form-grid cols-3">
            <div class="field"><label for="rfDate">วันที่รายงาน <span id="rfDateExistBadge" style="font-size:11px;color:var(--brand);"></span></label><input id="rfDate" type="date" class="input" value="${todayIso()}" required /></div>
            <div class="field"><label for="rfTeam">จำนวนทีมช่าง (Team)</label><input id="rfTeam" type="number" min="0" class="input tabular" placeholder="10" /></div>
            <div class="field"><label for="rfNew">New Order</label><input id="rfNew" type="number" min="0" class="input tabular" placeholder="11" /></div>
            <div class="field"><label for="rfAC">งานติดตั้ง/ซ่อม AC</label><input id="rfAC" type="number" min="0" class="input tabular" placeholder="6" /></div>
            <div class="field"><label for="rfWM">งานติดตั้ง/ซ่อม WM</label><input id="rfWM" type="number" min="0" class="input tabular" placeholder="5" /></div>
            <div class="field"><label for="rfCancel">Cancel Order</label><input id="rfCancel" type="number" min="0" class="input tabular" placeholder="0" /></div>
            <div class="field form-span-full"><label for="rfResched">รายละเอียดเลื่อนนัด (Reschedule)</label><textarea id="rfResched" class="textarea" rows="2" placeholder="ระบุเลข SO และสาเหตุการเลื่อน"></textarea></div>
            <div class="field"><label for="rfCancelDetail">รายละเอียดเคสยกเลิก (Cancel Detail)</label><textarea id="rfCancelDetail" class="textarea" rows="2" placeholder="ระบุเลข SO และสาเหตุ"></textarea></div>
            <div class="field"><label for="rfOut">งานนอกระบบ (Out of System)</label><textarea id="rfOut" class="textarea" rows="2" placeholder="หากมี"></textarea></div>
            <div class="field"><label for="rfRemarks">หมายเหตุ / แผนเพิ่ม Capacity</label><textarea id="rfRemarks" class="textarea" rows="2" placeholder="ข้อเสนอแนะประจำวัน"></textarea></div>
            <div class="form-span-full" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
              <button type="button" class="btn btn-soft btn-sm" id="rfCopyTsvBtn">${icon('copy', 14)}<span>คัดลอกแถวไปวางชีต (สำรอง)</span></button>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="reset" class="btn">ล้างแบบฟอร์ม</button>
                <button type="submit" class="btn btn-primary" id="rfSubmitBtn">${icon('save', 15)}<span>บันทึกลงแท็บ Report</span></button>
              </div>
            </div>
          </form>
        </section>

        <!-- 14-Day History Table with Sticky Date Column & Click-to-Edit -->
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">${icon('clipboard-list', 18)}<span>ประวัติรายงาน 14 วันล่าสุด (จากแท็บ Report)</span></h2>
              <p class="panel-sub">คลิก “แก้ไข” เพื่อดึงข้อมูลวันนั้นเข้าฟอร์ม หรือ “หมายเหตุ” เพื่ออ่านรายละเอียด Reschedule / Out of System</p>
            </div>
            <button type="button" class="btn btn-sm" id="repRefreshBtn">${icon('refresh', 14)}<span>รีเฟรช</span></button>
          </div>
          <div class="table-wrap" id="repHistoryWrap"><div style="padding:16px;"><div class="skeleton" style="height:180px;"></div></div></div>
        </section>
      </div>
    `;

    function getFormValues() {
      return {
        date: document.getElementById('rfDate').value,
        teamNumber: document.getElementById('rfTeam').value,
        newOrder: document.getElementById('rfNew').value,
        acWork: document.getElementById('rfAC').value,
        wmWork: document.getElementById('rfWM').value,
        cancelOrder: document.getElementById('rfCancel').value,
        reschedule: document.getElementById('rfResched').value,
        cancelDetail: document.getElementById('rfCancelDetail').value,
        outOfSystem: document.getElementById('rfOut').value,
        remarks: document.getElementById('rfRemarks').value
      };
    }

    function updateClosedPreview() {
      const ac = Number(document.getElementById('rfAC')?.value) || 0;
      const wm = Number(document.getElementById('rfWM')?.value) || 0;
      const el = document.getElementById('rfClosedPreview');
      if (el) el.textContent = `Closed (AC+WM): ${ac + wm}`;
    }

    function fillFormFromRecord(r) {
      if (!r) return;
      document.getElementById('rfDate').value = window.PCT.config.normalizeIso(r.date) || todayIso();
      document.getElementById('rfTeam').value = r.teamNumber || '';
      document.getElementById('rfNew').value = r.newOrder || '';
      document.getElementById('rfAC').value = r.acWork || '';
      document.getElementById('rfWM').value = r.wmWork || '';
      document.getElementById('rfCancel').value = r.cancelOrder || '';
      document.getElementById('rfResched').value = r.reschedule || '';
      document.getElementById('rfCancelDetail').value = r.cancelDetail || '';
      document.getElementById('rfOut').value = r.outOfSystem || '';
      document.getElementById('rfRemarks').value = r.remarks || '';
      const badge = document.getElementById('rfDateExistBadge');
      if (badge) badge.textContent = r.rowNumber ? `(มีข้อมูลอยู่แล้ว · แถว ${r.rowNumber})` : '(มีข้อมูลอยู่แล้ว)';
      updateClosedPreview();
    }

    function syncFormBadgeForDate(iso) {
      const badge = document.getElementById('rfDateExistBadge');
      if (!badge) return;
      const hit = (st.items || []).find(x => window.PCT.config.normalizeIso(x.date) === iso);
      badge.textContent = hit
        ? (hit.rowNumber ? `(พบข้อมูลเดิม · แถว ${hit.rowNumber} — จะอัปเดตทับ)` : '(พบข้อมูลเดิม — จะอัปเดตทับ)')
        : '(วันใหม่)';
    }

    function renderData(payload) {
      const items = (payload && payload.items) || [];
      st.items = items;
      const latest = items[0] || {};

      // Connection Status Strip
      const connArea = document.getElementById('repConnStatusArea');
      if (connArea) {
        const src = (payload && payload.source) || (payload && payload.isFallback ? 'fallback' : 'cache');
        const badgeHtml =
          src === 'apps-script'
            ? `<span class="badge badge-success">● เชื่อมต่อ Google Sheet แล้ว (อ่าน+เขียนพร้อม)</span>`
            : src === 'sheet-gviz'
              ? `<span class="badge badge-info">● อ่านตรงจากชีต Report แล้ว (กำลังตรวจ API เขียน...)</span>`
              : src === 'fallback'
                ? `<span class="badge badge-warning">โหมดออฟไลน์ (แสดงข้อมูลตัวอย่าง)</span>`
                : `<span class="badge badge-neutral">แสดงจากแคช · กำลังอัปเดตล่าสุด...</span>`;
        const metaHtml = items.length
          ? `<span style="font-size:12.5px;color:var(--text-secondary);">ข้อมูลทั้งหมด <strong>${items.length}</strong> วัน · ล่าสุด <strong>${escapeHtml(formatThaiDate(latest.date))}</strong>${latest.rowNumber ? ` (แถว ${latest.rowNumber})` : ''}</span>`
          : '';
        connArea.innerHTML = `${badgeHtml}${metaHtml}`;
      }

      // Row-Gap Diagnostic Alert (e.g., blank formula rows 230-268 in Report sheet)
      const gapEl = document.getElementById('repRowGapBanner');
      if (gapEl) {
        const gap = payload && payload.rowGap;
        if (gap && gap.blankRows > 0) {
          gapEl.style.display = 'block';
          gapEl.innerHTML = `
            <div style="padding:10px 12px;border-radius:10px;background:var(--warning-bg);color:var(--warning-text);font-size:12.5px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
              <span><strong>พบแถวสูตรว่างคั่นในชีต Report (${gap.blankRows} แถว):</strong> ข้อมูลข้ามจากแถว <strong>${gap.prevRow}</strong> (${escapeHtml(formatThaiDate(gap.prevDate))}) ไปแถว <strong>${gap.nextRow}</strong> (${escapeHtml(formatThaiDate(gap.nextDate))}) — แนะนำอัปเดตโค้ด <code>saveReport()</code> ใน Apps Script เพื่อไม่ให้กระโดดข้ามแถวว่าง</span>
              <a href="${escapeHtml(REPORT_SHEET_URL)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm" style="height:28px;">ตรวจสอบในชีต ↗</a>
            </div>`;
        } else {
          gapEl.style.display = 'none';
        }
      }

      window.PCT.ui.animateCount(document.getElementById('repPending'), Number(latest.currentPending) || 0);
      window.PCT.ui.animateCount(document.getElementById('repClosed'), Number(latest.closedToday) || 0);
      window.PCT.ui.animateCount(document.getElementById('repNew'), Number(latest.newOrder) || 0);
      window.PCT.ui.animateCount(document.getElementById('repCancel'), Number(latest.cancelOrder) || 0);
      window.PCT.ui.animateCount(document.getElementById('repTeam'), Number(latest.teamNumber) || 0);

      const dtLbl = document.getElementById('repLatestDateLabel');
      if (dtLbl && latest.date) dtLbl.textContent = `อัปเดต ${formatThaiDate(latest.date)}`;
      const mixEl = document.getElementById('repWorkMix');
      if (mixEl) mixEl.textContent = `AC ${latest.acWork || 0} · WM ${latest.wmWork || 0}`;
      const prodEl = document.getElementById('repProductivity');
      const team = Number(latest.teamNumber) || 0;
      const closed = Number(latest.closedToday) || 0;
      if (prodEl) prodEl.textContent = team ? `เฉลี่ย ${(closed / team).toFixed(1)} งาน/ทีม` : '—';

      syncFormBadgeForDate(document.getElementById('rfDate')?.value || todayIso());
      renderSvgBarChart(document.getElementById('repChartMount'), items, st.metric);

      const wrap = document.getElementById('repHistoryWrap');
      const rows = items.slice(0, 14);
      wrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th class="sticky-col">วันที่</th>
              <th>แถว</th>
              <th>Team</th>
              <th>New</th>
              <th>AC</th>
              <th>WM</th>
              <th>Closed</th>
              <th>Cancel</th>
              <th>Pending</th>
              <th style="text-align:right;">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r, i) => `
              <tr>
                <td class="sticky-col" style="white-space:nowrap;font-weight:700;">${escapeHtml(formatThaiDate(r.date))}</td>
                <td class="mono" style="font-size:11.5px;color:var(--text-muted);">${r.rowNumber ? '#' + r.rowNumber : '—'}</td>
                <td class="tabular">${escapeHtml(r.teamNumber || 0)}</td>
                <td class="tabular">${escapeHtml(r.newOrder || 0)}</td>
                <td class="tabular">${escapeHtml(r.acWork || 0)}</td>
                <td class="tabular">${escapeHtml(r.wmWork || 0)}</td>
                <td class="tabular"><strong>${escapeHtml(r.closedToday || 0)}</strong></td>
                <td class="tabular">${Number(r.cancelOrder) > 0 ? `<span class="badge badge-danger">${r.cancelOrder}</span>` : '0'}</td>
                <td class="tabular"><strong>${escapeHtml(r.currentPending || 0)}</strong></td>
                <td style="text-align:right;white-space:nowrap;">
                  <button type="button" class="btn btn-soft btn-sm" style="height:28px;padding:0 8px;margin-right:4px;" data-rep-edit="${i}">แก้ไข</button>
                  <button type="button" class="btn btn-sm" style="height:28px;padding:0 8px;" data-rep-detail="${i}">หมายเหตุ</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;

      wrap.querySelectorAll('[data-rep-edit]').forEach(btn => {
        btn.addEventListener('click', () => {
          const r = rows[Number(btn.getAttribute('data-rep-edit'))];
          fillFormFromRecord(r);
          document.getElementById('repForm')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          window.PCT.ui.toast(`ดึงข้อมูลวันที่ ${formatThaiDate(r.date)} เข้าแบบฟอร์มแล้ว`, 'success');
        });
      });

      wrap.querySelectorAll('[data-rep-detail]').forEach(btn => {
        btn.addEventListener('click', () => {
          const r = rows[Number(btn.getAttribute('data-rep-detail'))];
          window.PCT.ui.openModal({
            title: `บันทึกรายละเอียด · ${formatThaiDate(r.date)}${r.rowNumber ? ` (แถว #${r.rowNumber})` : ''}`,
            bodyHtml: `
              <div style="display:flex;flex-direction:column;gap:12px;">
                <div><strong>Reschedule:</strong><div style="margin-top:4px;padding:10px;border-radius:10px;background:var(--bg);font-size:13px;white-space:pre-line;">${escapeHtml(r.reschedule || '-')}</div></div>
                <div><strong>Cancel Detail:</strong><div style="margin-top:4px;padding:10px;border-radius:10px;background:var(--bg);font-size:13px;white-space:pre-line;">${escapeHtml(r.cancelDetail || '-')}</div></div>
                <div><strong>Out of System:</strong><div style="margin-top:4px;padding:10px;border-radius:10px;background:var(--bg);font-size:13px;white-space:pre-line;">${escapeHtml(r.outOfSystem || '-')}</div></div>
                <div><strong>Remarks / Capacity:</strong><div style="margin-top:4px;padding:10px;border-radius:10px;background:var(--bg);font-size:13px;white-space:pre-line;">${escapeHtml(r.remarks || '-')}</div></div>
              </div>
            `,
            footerHtml: `<button type="button" class="btn btn-primary" onclick="window.PCT.ui.closeModal()">ปิดหน้าต่าง</button>`
          });
        });
      });
    }

    container.querySelectorAll('#repMetricSeg button').forEach(b => {
      b.addEventListener('click', () => {
        st.metric = b.getAttribute('data-metric');
        container.querySelectorAll('#repMetricSeg button').forEach(x => x.classList.toggle('is-active', x === b));
        renderSvgBarChart(document.getElementById('repChartMount'), st.items, st.metric);
      });
    });

    document.getElementById('rfAC').addEventListener('input', updateClosedPreview);
    document.getElementById('rfWM').addEventListener('input', updateClosedPreview);
    document.getElementById('rfDate').addEventListener('change', e => {
      const iso = e.target.value;
      syncFormBadgeForDate(iso);
      const hit = (st.items || []).find(x => window.PCT.config.normalizeIso(x.date) === iso);
      if (hit) fillFormFromRecord(hit);
    });

    document.getElementById('rfCopyTsvBtn').addEventListener('click', () => {
      const tsv = buildReportTsvRow(getFormValues());
      window.PCT.ui.copyText(tsv, 'คัดลอกแถว TSV แล้ว — กด Ctrl+V วางลงคอลัมน์ A ในแท็บ Report ได้เลย');
    });

    const triggerRefresh = () => window.PCT.api.fetchReports(renderData);
    document.getElementById('repRefreshBtn').addEventListener('click', triggerRefresh);
    document.getElementById('repTopRefreshBtn').addEventListener('click', triggerRefresh);

    document.getElementById('repTestConnBtn').addEventListener('click', async () => {
      const btn = document.getElementById('repTestConnBtn');
      btn.disabled = true;
      try {
        const res = await window.PCT.api.testReportConnection();
        if (res.apiOk && res.sheetOk) {
          window.PCT.ui.toast(`เชื่อมต่อสำเร็จ 100% (ชีต Report ${res.sheetRows} วัน · API ${res.apiVersion || 'OK'})`, 'success');
        } else if (res.sheetOk) {
          window.PCT.ui.toast(`อ่านชีต Report ได้ (${res.sheetRows} วัน) แต่ API เขียนมีปัญหา: ${res.error}`, 'warning');
        } else {
          window.PCT.ui.toast(`เชื่อมต่อไม่สำเร็จ: ${res.error}`, 'danger');
        }
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById('repForm').addEventListener('submit', async e => {
      e.preventDefault();
      const btn = document.getElementById('rfSubmitBtn');
      btn.disabled = true;
      try {
        const res = await window.PCT.api.saveDailyReport(getFormValues());
        window.PCT.ui.toast((res && res.message) || 'บันทึก Daily Report ลงแท็บ Report แล้ว', 'success');
        window.PCT.api.fetchReports(renderData);
      } catch (err) {
        window.PCT.ui.toast('บันทึกไม่สำเร็จ: ' + err.message, 'danger');
      } finally {
        btn.disabled = false;
      }
    });

    window.PCT.api.fetchReports(renderData);
  }

  window.PCT.views.report = { render };
})();
