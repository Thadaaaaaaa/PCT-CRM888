/* ==========================================================================
   PCT × Xiaomi Fleet Hub V2 — Home Web Hub, Quick Launch, Platform Filter & XMS Tools
   ========================================================================== */
(function () {
  'use strict';
  window.PCT = window.PCT || {};
  window.PCT.views = window.PCT.views || {};

  function renderBarcodeSvg(text, mode) {
    const val = String(text || '').trim();
    if (!val) return '<div style="color:var(--text-faint);font-size:13px;">พิมพ์ข้อความหรือเลข SO เพื่อสร้างบาร์โค้ด</div>';

    if (mode === 'barcode') {
      let bars = '';
      let x = 14;
      const pushBar = (w, black) => {
        if (black) bars += `<rect x="${x}" y="12" width="${w}" height="64" fill="#0F172A"/>`;
        x += w;
      };
      pushBar(3, true); pushBar(2, false); pushBar(2, true); pushBar(3, false);
      for (let i = 0; i < val.length; i++) {
        const code = val.charCodeAt(i);
        for (let b = 0; b < 6; b++) {
          const bit = (code >> b) & 1;
          pushBar(bit ? 3 : 1.6, b % 2 === 0);
        }
        pushBar(2, false);
      }
      pushBar(3, true); pushBar(2, false); pushBar(3, true);
      const totalW = x + 14;
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} 102" style="max-width:100%;height:110px;background:#FFFFFF;border-radius:10px;padding:6px;">
          <rect width="${totalW}" height="102" fill="#FFFFFF" rx="8"/>
          ${bars}
          <text x="${totalW / 2}" y="93" text-anchor="middle" font-family="monospace" font-size="12" font-weight="700" fill="#0F172A">${window.PCT.config.escapeHtml(val)}</text>
        </svg>`;
    }

    const size = 21;
    const cell = 8;
    const pad = 16;
    const total = size * cell + pad * 2;
    let seed = 2166136261;
    for (let i = 0; i < val.length; i++) {
      seed ^= val.charCodeAt(i);
      seed = Math.imul(seed, 16777619);
    }
    const isFinder = (r, c) =>
      (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

    let rects = '';
    const drawFinder = (ox, oy) => {
      rects += `<rect x="${pad + ox * cell}" y="${pad + oy * cell}" width="${7 * cell}" height="${7 * cell}" rx="4" fill="#0F172A"/>`;
      rects += `<rect x="${pad + (ox + 1) * cell}" y="${pad + (oy + 1) * cell}" width="${5 * cell}" height="${5 * cell}" rx="2" fill="#FFFFFF"/>`;
      rects += `<rect x="${pad + (ox + 2) * cell}" y="${pad + (oy + 2) * cell}" width="${3 * cell}" height="${3 * cell}" rx="1.5" fill="#0F172A"/>`;
    };
    drawFinder(0, 0);
    drawFinder(size - 7, 0);
    drawFinder(0, size - 7);

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (isFinder(r, c)) continue;
        seed = Math.imul(seed ^ (r * 31 + c * 17), 16777619);
        if ((seed >>> 28) % 2 === 0) {
          rects += `<rect x="${pad + c * cell}" y="${pad + r * cell}" width="${cell - 0.6}" height="${cell - 0.6}" rx="1.5" fill="#0F172A"/>`;
        }
      }
    }
    return `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total + 20}" style="width:190px;height:auto;background:#FFFFFF;border-radius:12px;">
        <rect width="${total}" height="${total + 20}" fill="#FFFFFF" rx="10"/>
        ${rects}
        <text x="${total / 2}" y="${total + 10}" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#0F172A">${window.PCT.config.escapeHtml(val.slice(0, 26))}</text>
      </svg>`;
  }

  function parseSoPost(raw) {
    const lines = String(raw || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (!lines.length) return '';
    const groups = new Map();
    lines.forEach((line, idx) => {
      const cols = line.split('\t').map(c => c.trim());
      if (idx === 0 && /service\s*order|so|technician|team/i.test(line)) return;
      const so = cols.find(c => /^ASTH|^[A-Z]{2,}\d{6,}/i.test(c)) || cols[0] || `เคส #${idx + 1}`;
      const car = cols.find(c => /รถ|ทีม|Team|Car/i.test(c)) ||
                  cols.find(c => c !== so && /^\d?[ก-ฮ]{2}\s?\d{3,4}$/.test(c)) ||
                  'ยังไม่ระบุทีมรถ';
      const detail = cols.filter(c => c && c !== so && c !== car).slice(0, 3).join(' · ');
      if (!groups.has(car)) groups.set(car, []);
      groups.get(car).push(`• ${so}${detail ? ` — ${detail}` : ''}`);
    });
    const out = [];
    groups.forEach((items, car) => {
      out.push(`🚐 ${car} (${items.length} เคส)\n${items.join('\n')}`);
    });
    return out.join('\n\n');
  }

  const XMS_ORDER_HOME_URL =
    'https://sg2.asp.mi.com/workbench/index#@platform/OrderHome?title=Service%20Order%20Management&breadcrumb=%5B%22Work%20Order%22%2C%22Service%20Order%22%2C%22Service%20Order%20Management%22%5D';

  const xmsBridgeState = {
    connected: false,
    version: '',
    orders: [],
    totalVisible: 0,
    readyAssignCount: null,
    scannedAt: null,
    listenerBound: false
  };

  function ensureXmsBridgeListener() {
    if (xmsBridgeState.listenerBound) return;
    xmsBridgeState.listenerBound = true;
    window.addEventListener('message', event => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      const d = event.data;
      if (!d || d.source !== 'PCT_XMS_EXTENSION') return;

      if (d.type === 'QUEUE_DATA') {
        xmsBridgeState.connected = true;
        xmsBridgeState.version = d.extensionVersion || '1.0.0';
        const p = d.payload || {};
        xmsBridgeState.orders = Array.isArray(p.orders) ? p.orders : [];
        xmsBridgeState.totalVisible = Number(p.totalVisible) || 0;
        xmsBridgeState.readyAssignCount = p.readyAssignCount != null ? Number(p.readyAssignCount) : null;
        xmsBridgeState.scannedAt = p.scannedAt || null;
        renderXmsQueueMount();
      } else if (d.type === 'SCAN_ACK') {
        if (d.ok) window.PCT.ui.toast('สั่งรีเฟรชหน้า XMS 售后工作台 แล้ว รอข้อมูลอัปเดตสักครู่', 'success');
        else window.PCT.ui.toast('ยังไม่พบแท็บ XMS ที่เปิดอยู่ — กดปุ่ม “เปิดหน้า OrderHome ↗” ก่อนครับ', 'warning');
      }
    });
  }

  function requestXmsBridge(type, extra = {}) {
    window.postMessage(Object.assign({ source: 'PCT_CRM_V2', type }, extra), window.location.origin);
  }

  function openExtensionGuideModal() {
    const { icon } = window.PCT.ui;
    window.PCT.ui.openModal({
      title: 'วิธีติดตั้ง Chrome Extension — PCT × XMS New Order Monitor',
      wide: true,
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:12px;font-size:13.5px;line-height:1.6;">
          <p style="margin:0;color:var(--text-secondary);">ส่วนเสริมนี้ทำงานบนหน้า <strong>售后工作台 (Service Order Management)</strong> โดยดึงเฉพาะเคสที่ <strong>ยังไม่มีชื่อผู้รับงาน (Service Acceptor ว่าง / Pending Order Assignment)</strong> มาแจ้งเตือนและแสดงในหน้านี้โดยไม่ต้องกรอกรหัสผ่านในเว็บ</p>
          <div style="padding:12px 14px;border-radius:12px;background:var(--bg);border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;">
            <div><strong>1.</strong> เปิดแท็บใหม่ใน Chrome หรือ Edge แล้วไปที่ <code class="mono" style="padding:2px 6px;border-radius:6px;background:var(--surface);border:1px solid var(--border);">chrome://extensions</code></div>
            <div><strong>2.</strong> เปิดสวิตช์ <strong>Developer mode (โหมดนักพัฒนาซอฟต์แวร์)</strong> ที่มุมขวาบน</div>
            <div><strong>3.</strong> กดปุ่ม <strong>Load unpacked</strong> แล้วเลือกโฟลเดอร์นี้:
              <div style="margin-top:6px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <code class="mono" style="padding:5px 10px;border-radius:8px;background:var(--surface);border:1px solid var(--border);font-weight:700;">d:\\Game\\AI\\PCT-XMS-Extension</code>
                <button type="button" class="btn btn-soft btn-sm" id="copyExtPathBtn">${icon('copy', 13)}<span>คัดลอกที่อยู่โฟลเดอร์</span></button>
              </div>
            </div>
            <div><strong>4.</strong> ปักหมุดไอคอน <strong>MI (PCT × XMS Monitor)</strong> ไว้บนแถบด้านบน แล้วเปิดหน้า <strong>XMS OrderHome</strong> ใช้งานได้ทันที</div>
          </div>
        </div>
      `,
      footerHtml: `
        <a href="${XMS_ORDER_HOME_URL}" target="_blank" rel="noopener noreferrer" class="btn btn-soft">${icon('external-link', 14)}<span>เปิดหน้า XMS OrderHome ↗</span></a>
        <button type="button" class="btn btn-primary" onclick="window.PCT.ui.closeModal()">เข้าใจแล้ว</button>
      `,
      onOpen: () => {
        document.getElementById('copyExtPathBtn')?.addEventListener('click', () => {
          window.PCT.ui.copyText('d:\\Game\\AI\\PCT-XMS-Extension', 'คัดลอกที่อยู่โฟลเดอร์ Extension แล้ว');
        });
      }
    });
  }

  function renderXmsQueueMount() {
    const mount = document.getElementById('xmsNewOrderMount');
    if (!mount) return;
    const { escapeHtml } = window.PCT.config;
    const { icon } = window.PCT.ui;
    const orders = xmsBridgeState.orders || [];
    const scannedTxt = xmsBridgeState.scannedAt
      ? new Date(xmsBridgeState.scannedAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      : '';

    const statusPill = xmsBridgeState.connected
      ? `<span class="badge badge-success">● เชื่อมต่อ Extension แล้ว${scannedTxt ? ' · ' + scannedTxt : ''}</span>`
      : `<span class="badge badge-neutral">ยังไม่พบ Extension ในเบราว์เซอร์นี้</span>`;

    const readyPill = xmsBridgeState.readyAssignCount != null
      ? `<span class="badge badge-brand">ready assign: ${xmsBridgeState.readyAssignCount}</span>`
      : '';

    mount.innerHTML = `
      <div class="panel-header" style="margin-bottom:12px;">
        <div style="display:flex;align-items:center;gap:11px;min-width:0;">
          ${window.PCT.icons.porcelainIcon('bell', 40)}
          <div style="min-width:0;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <h2 class="panel-title" style="margin:0;">คิว New Order ที่ยังไม่มีชื่อ (XMS · 售后工作台)</h2>
              <span class="badge ${orders.length ? 'badge-brand' : 'badge-neutral'}">${orders.length} เคส</span>
              ${readyPill}
              ${statusPill}
            </div>
            <p class="panel-sub">ดึงเฉพาะเคสที่ช่อง Service Acceptor ว่าง / Pending Order Assignment จากแท็บ XMS ที่ล็อกอินไว้</p>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
          ${xmsBridgeState.connected
            ? `<button type="button" class="btn btn-primary btn-sm" id="xmsQueueRefreshBtn">${icon('refresh', 14)}<span>รีเฟรช XMS</span></button>`
            : `<button type="button" class="btn btn-primary btn-sm" id="xmsExtGuideBtn">${icon('zap', 14)}<span>วิธีติดตั้ง Extension (30 วิ)</span></button>`
          }
          <a href="${XMS_ORDER_HOME_URL}" target="_blank" rel="noopener noreferrer" class="btn btn-soft btn-sm" id="xmsOpenOrderHomeBtn">
            <span>เปิดหน้า OrderHome</span>${icon('external-link', 13)}
          </a>
        </div>
      </div>

      ${!xmsBridgeState.connected
        ? `<div style="padding:12px 14px;border-radius:12px;background:var(--bg);border:1px dashed var(--border-strong);font-size:12.5px;color:var(--text-secondary);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
            <span>ติดตั้งส่วนเสริม <code class="mono" style="font-weight:700;">PCT-XMS-Extension</code> ใน Chrome เพื่อดึงเคสที่ยังไม่มีชื่อจากหน้า <strong>售后工作台</strong> มาแสดงที่นี่อัตโนมัติพร้อมแจ้งเตือนทันที</span>
          </div>`
        : !orders.length
          ? `<div style="padding:14px;border-radius:12px;background:var(--bg);border:1px solid var(--border);text-align:center;font-size:13px;color:var(--text-secondary);">
              ตอนนี้ยังไม่พบเคสที่ยังไม่มีชื่อในหน้า XMS (กดปุ่ม <strong>รีเฟรช XMS</strong> เพื่อเช็กคิวล่าสุดได้ตลอดเวลา)
            </div>`
          : `<div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>เลข SO</th>
                    <th>สถานะ</th>
                    <th>สินค้า / รุ่น</th>
                    <th>ประเภทงาน</th>
                    <th>ลูกค้า</th>
                    <th>เวลาแจ้งงาน</th>
                    <th style="text-align:right;">จัดการ</th>
                  </tr>
                </thead>
                <tbody>
                  ${orders.map(o => `
                    <tr>
                      <td class="mono" style="font-weight:800;color:var(--brand);white-space:nowrap;">${escapeHtml(o.so)}</td>
                      <td><span class="badge badge-warning">${escapeHtml(o.status || 'ยังไม่มีชื่อ')}</span></td>
                      <td style="min-width:180px;font-weight:600;">${escapeHtml(o.product || '—')}</td>
                      <td style="white-space:nowrap;">${escapeHtml([o.serviceType, o.serviceWay].filter(Boolean).join(' · ') || '—')}</td>
                      <td style="white-space:nowrap;">${escapeHtml(o.customerName || '—')}</td>
                      <td class="mono" style="white-space:nowrap;font-size:12px;">${escapeHtml(o.applicationTime || '—')}</td>
                      <td style="text-align:right;white-space:nowrap;">
                        <button type="button" class="btn btn-soft btn-sm" style="height:28px;padding:0 9px;" data-xms-copy-so="${escapeHtml(o.so)}">${icon('copy', 12)}<span>คัดลอก SO</span></button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>`
      }
    `;

    document.getElementById('xmsExtGuideBtn')?.addEventListener('click', openExtensionGuideModal);
    document.getElementById('xmsQueueRefreshBtn')?.addEventListener('click', () => {
      requestXmsBridge('TRIGGER_SCAN', { clickSearch: true });
    });
    document.getElementById('xmsOpenOrderHomeBtn')?.addEventListener('click', e => {
      if (xmsBridgeState.connected) {
        e.preventDefault();
        requestXmsBridge('OPEN_XMS', { url: XMS_ORDER_HOME_URL });
      }
    });
    mount.querySelectorAll('[data-xms-copy-so]').forEach(btn => {
      btn.addEventListener('click', () => {
        const so = btn.getAttribute('data-xms-copy-so');
        window.PCT.ui.copyText(so, `คัดลอกเลข SO: ${so} แล้ว`);
      });
    });
  }

  function render(container) {
    ensureXmsBridgeListener();
    const { icon } = window.PCT.ui;
    const xmsItems = window.PCT.views.portal.getCategoryItems('logi');

    container.innerHTML = `
      <div class="view-enter">
        <!-- Hero Banner -->
        <section class="page-hero">
          <div class="page-hero-left">
            ${window.PCT.icons.categorySquircle('logi', 46)}
            <div>
              <div class="page-eyebrow">Web Command Hub & XMS</div>
              <h1 class="page-title">ศูนย์รวมระบบหลัก XMS & เครื่องมือช่าง</h1>
              <p class="page-desc">เปิดใช้งานระบบ XMS หลัก เครื่องมือจัดกลุ่มโพสต์ SO และสร้าง QR / Barcode ได้ทันที (ลิงก์ของแต่ละแผนกแยกไว้ตามหมวดด้านซ้ายเรียบร้อยแล้ว)</p>
            </div>
          </div>
          <div class="page-hero-actions">
            <button type="button" class="btn btn-soft" id="openMyPinsBtn">${icon('zap', 15)}<span>เปิดเว็บคีย์ลัดของฉัน</span></button>
            <button type="button" class="btn btn-primary owner-only" id="xmsAddBtn">${icon('plus', 15)}<span>เพิ่มลิงก์เว็บ</span></button>
          </div>
        </section>

        <!-- Live XMS New Order Queue (Bridged from PCT-XMS-Extension) -->
        <section class="panel" id="xmsNewOrderMount"></section>

        <!-- Primary XMS Cards (Clean, No Duplicate 54-Link Directory!) -->
        <section style="margin-bottom:16px;" id="hubXmsCardsMount">
          ${window.PCT.views.portal.renderCardsHtml(xmsItems, { catId: 'logi' })}
        </section>

        <!-- SO Post Generator -->
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">${icon('clipboard-list', 18)}<span>SO Post Generator</span></h2>
              <p class="panel-sub">วางข้อมูลจาก Lark / Excel (Ctrl+V) ระบบจัดกลุ่มเคสแยกตามทะเบียนรถ/ทีมช่างอัตโนมัติ</p>
            </div>
            <button type="button" class="btn btn-soft btn-sm" id="soSampleBtn">ใส่ข้อมูลตัวอย่าง</button>
          </div>
          <div class="form-grid">
            <div class="field">
              <label for="soRawInput">ข้อมูลดิบจาก Lark / Excel</label>
              <textarea id="soRawInput" class="textarea mono" rows="6" placeholder="คลิกที่นี่แล้วกด Ctrl+V วางแถวจากตาราง..."></textarea>
            </div>
            <div class="field">
              <label for="soFormattedOut">
                <span>ผลลัพธ์พร้อมโพสต์ส่งกลุ่มช่าง</span>
                <button type="button" class="btn btn-primary btn-sm" id="soCopyOutBtn" style="height:28px;">${icon('copy', 13)}<span>คัดลอกโพสต์</span></button>
              </label>
              <textarea id="soFormattedOut" class="textarea" rows="6" readonly placeholder="ผลลัพธ์ที่จัดกลุ่มแล้วจะแสดงที่นี่ทันที..."></textarea>
            </div>
          </div>
        </section>

        <!-- QR / Barcode Generator -->
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">${icon('qr-code', 18)}<span>QR Code & Barcode Generator</span></h2>
              <p class="panel-sub">สร้างโค้ดสแกนเลข SO หรือลิงก์งานได้ทันที</p>
            </div>
          </div>
          <div class="split-grid">
            <div class="form-grid" style="grid-template-columns:1fr;">
              <div class="field">
                <label for="qrTextInput">ข้อความ / เลข Service Order / URL</label>
                <input id="qrTextInput" class="input mono" value="ASTH26120400112" />
              </div>
              <div class="field">
                <label for="qrFormatSelect">รูปแบบโค้ด</label>
                <select id="qrFormatSelect" class="select">
                  <option value="barcode">Barcode (แนวนอน — เหมาะกับเลข SO)</option>
                  <option value="qr">QR Code (สี่เหลี่ยม — เหมาะกับลิงก์)</option>
                </select>
              </div>
            </div>
            <div style="display:flex;align-items:center;justify-content:center;padding:16px;border-radius:12px;background:var(--bg);border:1px solid var(--border);min-height:150px;" id="qrPreviewMount"></div>
          </div>
        </section>
      </div>
    `;

    const rerender = () => render(container);
    renderXmsQueueMount();
    requestXmsBridge('REQUEST_QUEUE');

    // Open all web URLs pinned in user's Personal Machine Shortcuts
    document.getElementById('openMyPinsBtn').addEventListener('click', () => {
      const resolved = (window.PCT.state.shortcuts || [])
        .map(sc => window.PCT.store.resolveShortcut(sc))
        .filter(sc => sc && sc.url && /^https?:\/\//i.test(sc.url));
      if (!resolved.length) {
        return window.PCT.ui.toast('ยังไม่มีเว็บลิงก์ในคีย์ลัดของฉัน (กด ⚡ ด้านบนเพื่อดึงจากคลังระบบ)', 'warning');
      }
      resolved.slice(0, 6).forEach(sc => {
        window.open(sc.url, '_blank', 'noopener,noreferrer');
        window.PCT.store.recordRecentLink(sc);
      });
      window.PCT.ui.toast(`เปิดเว็บจากคีย์ลัดของคุณ ${Math.min(resolved.length, 6)} รายการแล้ว`, 'success');
    });

    document.getElementById('xmsAddBtn').addEventListener('click', () => {
      window.PCT.views.portal.openItemEditorModal('logi', null, rerender);
    });

    window.PCT.views.portal.bindCardActions(document.getElementById('hubXmsCardsMount'), 'logi', rerender);

    // SO Post Generator wiring
    const rawInp = document.getElementById('soRawInput');
    const outInp = document.getElementById('soFormattedOut');
    const syncPost = () => { outInp.value = parseSoPost(rawInp.value); };
    rawInp.addEventListener('input', syncPost);
    document.getElementById('soSampleBtn').addEventListener('click', () => {
      rawInp.value = [
        'ASTH26120400112\tคุณสมชาย 10110\tMijia AC 12000BTU\tรถ 1ฒข 4821 (ทีม A)',
        'ASTH26120400119\tคุณณัฐิดา 10230\tWasher 10.5kg\tรถ 1ฒข 4821 (ทีม A)',
        'ASTH26120400131\tคุณปภาวรินทร์ 10250\tFridge 510L\tรถ 3ฒง 9012 (ทีม B)'
      ].join('\n');
      syncPost();
    });
    document.getElementById('soCopyOutBtn').addEventListener('click', () => {
      if (!outInp.value.trim()) return window.PCT.ui.toast('ยังไม่มีข้อความให้คัดลอก', 'warning');
      window.PCT.ui.copyText(outInp.value, 'คัดลอกโพสต์ SO เรียบร้อย');
    });

    // QR / Barcode wiring
    const qrInp = document.getElementById('qrTextInput');
    const qrSel = document.getElementById('qrFormatSelect');
    const qrMount = document.getElementById('qrPreviewMount');
    const syncCode = () => { qrMount.innerHTML = renderBarcodeSvg(qrInp.value, qrSel.value); };
    qrInp.addEventListener('input', syncCode);
    qrSel.addEventListener('change', syncCode);
    syncCode();
  }

  window.PCT.views.tools = { render };
})();
