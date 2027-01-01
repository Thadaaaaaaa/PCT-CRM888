/* ==========================================================================
   PCT Ops Helper v2.0 — Clean Context-Aware Content Script for Xiaomi XMS
   Supports BOTH OrderHome (List) and OrderDetail (@platform/OrderDetail)
   Minimal collapsible pill widget with ONLY 2 buttons:
   [⚡ ส่งเข้า Order Schedules] [🔄]
   ========================================================================== */
(function () {
  'use strict';

  const WIDGET_ID = 'pct-ops-xms-pill';
  let seenOrderMap = new Map();
  let lastOrdersList = [];
  let scanTimer = null;
  let widgetCollapsed = true;

  function cleanText(el) {
    return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function isOrderDetailPage() {
    const h = String(location.hash || '');
    return h.includes('OrderDetail') || /[?&]sId=ASTH/i.test(h);
  }

  function isOrderHomePage() {
    const h = String(location.hash || '');
    return h.includes('OrderHome') || Boolean(document.querySelector('.orderlist__item, .orderlist__header-title'));
  }

  function extractOrderDetailData() {
    const hash = String(location.hash || '');
    const sIdMatch = hash.match(/[?&]sId=([A-Z0-9_-]+)/i);
    const bodyText = String((document.body && document.body.innerText) || '');
    const so = (sIdMatch && sIdMatch[1]) || (bodyText.match(/\b(ASTH\d{10,20})\b/i) || [])[1] || '';
    if (!so) return null;
    const pick = rx => { const m = bodyText.match(rx); return m && m[1] ? m[1].replace(/\s+/g, ' ').trim() : ''; };
    // Sibling DOM walker for HIUI/AntD description items (label + value in adjacent elements)
    const kvPairs = {};
    document.querySelectorAll('td, th, dt, dd, label, [class*="label"], [class*="title"]').forEach(el => {
      const k = cleanText(el).replace(/[:：]$/, '').toLowerCase();
      if (!k || k.length > 40) return;
      const sib = el.nextElementSibling;
      const v = sib ? cleanText(sib) : '';
      if (v && v.length < 200 && !kvPairs[k]) kvPairs[k] = v;
    });
    const pickKv = keys => {
      for (const k of keys) {
        for (const pk in kvPairs) { if (pk.includes(k) && kvPairs[pk]) return kvPairs[pk]; }
      }
      return '';
    };
    const address = pickKv(['service address', 'address', '详细地址', '地址']) || pick(/(?:Address|Service\s*Address|详细地址|地址)\s*[:：]\s*([^\n\r]{5,180})/i);
    const postcode = pickKv(['post code', 'postcode', 'zip', '邮编']) || pick(/(?:Post\s*Code|Zip\s*Code|Postal\s*Code|邮编)\s*[:：]\s*(\d{5})/i) || (address.match(/\b(\d{5})\b/) || [])[1] || '';
    return {
      so: so.toUpperCase(),
      orderNumber: pickKv(['delivery order', 'order no', 'sales order', '订单号']) || pick(/(?:Delivery\s*Order|Order\s*No|Sales\s*Order|订单号)\s*[:：]\s*([A-Z0-9_-]{6,30})/i),
      customerName: pickKv(['customer name', 'contact name', '联系人', '姓名']) || pick(/(?:Customer\s*Name|Contact\s*Name|Name|姓名|联系人)\s*[:：]\s*([^\n\r]{2,60})/i),
      customerPhone: pickKv(['phone', 'mobile', 'tel', '联系电话', '手机']) || pick(/(?:Phone|Mobile|Tel|联系电话|手机)\s*[:：]\s*([0-9+\-\s]{8,20})/i),
      address,
      postcode,
      product: pickKv(['product name', 'model', 'goods name', '产品名称', '型号']) || pick(/(?:Product\s*Name|Model|Goods\s*Name|产品名称|型号)\s*[:：]\s*([^\n\r]{3,100})/i),
      serviceType: pickKv(['service type', '服务类型']) || pick(/(?:Service\s*Type|服务类型)\s*[:：]\s*([^\n\r]{2,50})/i),
      serviceWay: 'On-site',
      status: 'OrderDetail',
      applicationTime: ''
    };
  }

  function scanOrderHome() {
    const items = Array.from(document.querySelectorAll('.orderlist__item'));
    const map = { product: 0, serviceType: 2, serviceWay: 3, acceptor: 5, appTime: 6, source: 7 };
    Array.from(document.querySelectorAll('.orderlist__header-title .orderlist__header-title-text')).forEach((h, idx) => {
      const t = cleanText(h).toLowerCase();
      if (t.includes('product')) map.product = idx;
      else if (t.includes('service type')) map.serviceType = idx;
      else if (t.includes('service way')) map.serviceWay = idx;
      else if (t.includes('acceptor') || t.includes('assignee') || t.includes('受理人')) map.acceptor = idx;
      else if (t.includes('application time') || t.includes('申请时间')) map.appTime = idx;
      else if (t.includes('source')) map.source = idx;
    });

    items.forEach(itemEl => {
      const statusEl = itemEl.querySelector('.orderlist__item-status');
      const status = (statusEl && (statusEl.getAttribute('title') || cleanText(statusEl))) || '';
      const primaryRow = itemEl.querySelector('.orderlist__item-header-row--primary');
      const metaRow = itemEl.querySelector('.orderlist__item-header-row--meta');
      let so = '';
      if (primaryRow) {
        const vals = Array.from(primaryRow.querySelectorAll('.orderlist__item-header-value')).map(cleanText).filter(Boolean);
        so = vals.find(v => /^[A-Z]{2,}\d{6,}/i.test(v)) || vals[0] || '';
      }
      if (!so) return;
      const metaVals = metaRow ? Array.from(metaRow.querySelectorAll('.orderlist__item-header-value')).map(cleanText).filter(Boolean) : [];
      const bodyRow = itemEl.querySelector('.orderlist__flex-center');
      const cells = bodyRow ? Array.from(bodyRow.children).filter(c => c.classList && c.classList.contains('orderlist__item-content')) : [];
      const cell = i => (cells[i] ? cleanText(cells[i]) : '');
      const acceptor = cell(map.acceptor).replace(/[-—–\s]/g, '');
      const isCancelled = /cancel|closed|已取消/i.test(status);
      const isPending = /pending\s*order\s*assignment|to\s*be\s*accepted|待派单|待接单|new\s*order/i.test(status);
      if (!isCancelled && (acceptor === '' || isPending)) {
        seenOrderMap.set(so, {
          so,
          orderNumber: metaVals[0] || '',
          customerName: metaVals[1] || '',
          customerPhone: metaVals[2] || '',
          product: cell(map.product).replace(/Serial Number Management\s*:\s*(Yes|No)/i, '').trim(),
          serviceType: cell(map.serviceType),
          serviceWay: cell(map.serviceWay),
          applicationTime: cell(map.appTime),
          salesSource: cell(map.source),
          status: status || 'New'
        });
      }
    });

    // Fallback Layer 2: Generic table rows containing ASTH... if HIUI class names changed
    if (items.length === 0) {
      document.querySelectorAll('tr, [role="row"]').forEach(rowEl => {
        const txt = cleanText(rowEl);
        const m = txt.match(/\b(ASTH\d{10,20})\b/i);
        if (!m || /cancel|closed|已取消/i.test(txt)) return;
        const so = m[1].toUpperCase();
        if (!seenOrderMap.has(so)) {
          seenOrderMap.set(so, {
            so, orderNumber: '', customerName: '', customerPhone: '',
            product: txt.replace(so, '').slice(0, 70).trim(),
            serviceType: '', serviceWay: '', applicationTime: '', salesSource: '', status: 'New'
          });
        }
      });
    }

    lastOrdersList = Array.from(seenOrderMap.values());
    return { orders: lastOrdersList, totalVisible: items.length || lastOrdersList.length };
  }

  function runScan(notifyBg, autoPushToSheet) {
    ensureWidget();
    const res = isOrderHomePage() ? scanOrderHome() : { orders: lastOrdersList, totalVisible: 0 };
    const badge = document.getElementById('pctOpsBadge');
    const sub = document.getElementById('pctOpsSub');
    if (badge) badge.textContent = String(res.orders.length);
    if (sub) sub.textContent = isOrderDetailPage() ? 'หน้า OrderDetail พร้อมส่ง' : `พบ ${res.orders.length} เคสใหม่ · Auto 1 ชม.`;
    if (notifyBg) {
      chrome.runtime.sendMessage({
        type: 'XMS_SCAN_RESULT',
        orders: res.orders,
        totalVisible: res.totalVisible,
        scannedAt: Date.now(),
        pageUrl: location.href,
        autoPushToSheet: Boolean(autoPushToSheet)
      }).catch(() => {});
    }
  }

  function clickXmsSearch(autoPushToSheet) {
    const btns = Array.from(document.querySelectorAll('.orderfilter__bottom button, button.hi-v4-button--type-secondary'));
    const searchBtn = btns.find(b => /^search$|查询|搜索/i.test(cleanText(b)));
    seenOrderMap.clear();
    if (searchBtn) {
      searchBtn.click();
      setTimeout(() => runScan(true, autoPushToSheet), 1800);
    } else {
      runScan(true, autoPushToSheet);
    }
  }

  function ensureWidget() {
    if (document.getElementById(WIDGET_ID)) return;
    const el = document.createElement('div');
    el.id = WIDGET_ID;
    el.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:99999;background:#14161A;color:#F8FAFC;border:1px solid rgba(255,255,255,.15);border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,.38);font-family:Segoe UI,system-ui,sans-serif;overflow:hidden;min-width:210px;';
    el.innerHTML = `
      <div id="pctOpsHead" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;background:#1B1E24;cursor:pointer;">
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="background:#FF6900;color:#fff;font-weight:900;font-size:10px;padding:2px 6px;border-radius:6px;">PCT</span>
          <div>
            <div style="font-size:12px;font-weight:800;">PCT Ops Helper</div>
            <div id="pctOpsSub" style="font-size:10px;color:#9CA3AF;">Auto-Sync ทุก 1 ชม.</div>
          </div>
        </div>
        <span id="pctOpsBadge" style="background:#FF6900;color:#fff;font-weight:800;font-size:11px;min-width:22px;height:22px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;padding:0 6px;">0</span>
      </div>
      <div id="pctOpsBody" style="display:none;padding:9px 12px;flex-direction:column;gap:6px;">
        <div style="display:flex;gap:6px;">
          <button type="button" id="pctOpsPushBtn" style="flex:1;border:none;background:#FF6900;color:#fff;font-weight:700;font-size:11.5px;padding:7px 10px;border-radius:8px;cursor:pointer;">⚡ ส่งเข้า Order Schedules</button>
          <button type="button" id="pctOpsScanBtn" title="สแกน XMS ใหม่" style="border:none;background:rgba(255,255,255,.12);color:#fff;font-weight:700;padding:7px 10px;border-radius:8px;cursor:pointer;">🔄</button>
        </div>
        <div id="pctOpsMsg" style="font-size:11px;color:#A7F3D0;display:none;"></div>
      </div>
    `;
    document.body.appendChild(el);
    document.getElementById('pctOpsHead').addEventListener('click', () => {
      widgetCollapsed = !widgetCollapsed;
      document.getElementById('pctOpsBody').style.display = widgetCollapsed ? 'none' : 'flex';
    });
    document.getElementById('pctOpsScanBtn').addEventListener('click', () => clickXmsSearch(false));
    document.getElementById('pctOpsPushBtn').addEventListener('click', () => {
      const btn = document.getElementById('pctOpsPushBtn');
      const msg = document.getElementById('pctOpsMsg');
      const detail = isOrderDetailPage() ? extractOrderDetailData() : null;
      const toPush = detail ? [detail] : lastOrdersList;
      if (!toPush.length) { msg.style.display = 'block'; msg.textContent = 'ยังไม่พบเคสใหม่ — กด 🔄 สแกนก่อน'; return; }
      btn.textContent = '⏳ กำลังส่ง...';
      chrome.runtime.sendMessage({ type: 'PUSH_XMS_TO_SHEET', orders: toPush }, r => {
        btn.textContent = '⚡ ส่งเข้า Order Schedules';
        msg.style.display = 'block';
        msg.textContent = r && r.ok ? `✅ เพิ่มใหม่ ${r.added || 0} (ข้ามซ้ำ ${r.skipped || 0})` : '⚠️ ส่งไม่สำเร็จ';
      });
    });
  }

  chrome.runtime.onMessage.addListener((msg, _s, sendResponse) => {
    if (msg && msg.type === 'XMS_RUN_SCAN') {
      if (msg.clickSearch) clickXmsSearch(Boolean(msg.autoPushToSheet));
      else runScan(true, Boolean(msg.autoPushToSheet));
      sendResponse({ ok: true });
    }
  });

  const obs = new MutationObserver(() => {
    if (isOrderHomePage()) {
      clearTimeout(scanTimer);
      scanTimer = setTimeout(() => runScan(false, false), 500);
    }
  });
  obs.observe(document.documentElement || document.body, { childList: true, subtree: true });
  setTimeout(() => runScan(true, false), 1200);
})();
