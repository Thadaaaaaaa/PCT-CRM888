/* ==========================================================================
   PCT Suite Helper v3.0 — Context-Aware Content Script for Xiaomi XMS
   Supports ALL 3 XMS views:
     1. Sales Order Details (VIP / Direct Store Orders — e.g. 1268632177830180)
     2. Service Order Details (Normal ASTH... Orders)
     3. Service Order Management (OrderHome List)
   Clean collapsible floating pill with:
     [📋 Copy ปกติ] [⭐ Copy VIP] [⚡ ส่งเข้า Sheet] [🔄]
   ========================================================================== */
(function () {
  'use strict';

  const WIDGET_ID = 'pct-ops-xms-pill';
  let seenOrderMap = new Map();
  let lastOrdersList = [];
  let scanTimer = null;
  let widgetCollapsed = false;

  function cleanText(el) {
    return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function normalizeThaiPhone(raw) {
    const digits = String(raw || '').replace(/[^\d]/g, '');
    if (!digits) return '';
    if (digits.startsWith('66') && digits.length >= 11) return '0' + digits.slice(2);
    if (digits.length === 9 && /^[689]/.test(digits)) return '0' + digits;
    return digits;
  }

  function todayBangkokStr() {
    const bkk = new Date(Date.now() + 7 * 3600 * 1000);
    return `${bkk.getUTCFullYear()}-${String(bkk.getUTCMonth() + 1).padStart(2, '0')}-${String(bkk.getUTCDate()).padStart(2, '0')}`;
  }

  function getBodyText() {
    return String((document.body && document.body.innerText) || '');
  }

  function isSalesOrderDetailPage() {
    const h = String(location.hash || '');
    const t = getBodyText();
    return /SalesOrder|sales.*order/i.test(h) ||
      (/Sales\s*Order\s*Details/i.test(t) && /Order\s*Number\s*[:：]\s*\d{10,20}/i.test(t));
  }

  function isServiceOrderDetailPage() {
    const h = String(location.hash || '');
    return h.includes('OrderDetail') || /[?&]sId=ASTH/i.test(h);
  }

  function isOrderHomePage() {
    const h = String(location.hash || '');
    return h.includes('OrderHome') || Boolean(document.querySelector('.orderlist__item, .orderlist__header-title'));
  }

  // ---------- 1. Parse XMS Sales Order Details (VIP / Direct Store) ----------
  function extractSalesOrderVipData() {
    const bodyText = getBodyText();
    const orderNumMatch = bodyText.match(/Order\s*Number\s*[:：]\s*(\d{10,22})/i);
    if (!orderNumMatch) return null;
    const orderNumber = orderNumMatch[1].trim();

    const lines = bodyText.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const nextLineAfter = (labelRx) => {
      for (let i = 0; i < lines.length - 1; i++) {
        if (labelRx.test(lines[i])) {
          const val = lines[i + 1];
          if (val && val !== '--' && !/^((Buyer|Contact person|Phone Number|Email|Shipping Address|Postal Code|Invoice|Order Price|Payment Method)\b)/i.test(val)) {
            return val;
          }
        }
      }
      return '';
    };

    const buyer = nextLineAfter(/^Buyer$/i);
    const contactPerson = nextLineAfter(/^Contact\s*person$/i);
    const rawPhone = nextLineAfter(/^Phone\s*Number$/i) || (bodyText.match(/Phone\s*Number[\s\r\n]+([0-9+\-\s]{8,16})/i) || [])[1] || '';
    const phone = normalizeThaiPhone(rawPhone);
    const address = nextLineAfter(/^Shipping\s*Address$/i)
      .replace(/^Thailand\s*/i, '')
      .trim();
    const postcode = nextLineAfter(/^Postal\s*Code$/i) || (address.match(/\b(\d{5})\b/) || [])[1] || '';
    const salesChannel = nextLineAfter(/^Sales\s*Channel$/i);
    const salesSource = nextLineAfter(/^Sales\s*Order\s*Source$/i);

    // Extract products & pick the MAIN appliance (skip free ฿ 0.00 gifts & Installation Service)
    const productLines = [];
    const prodSectionMatch = bodyText.match(/Product\s*Information([\s\S]*?)(?:Payment\s*Method|Customer\s*Information)/i);
    const prodBlock = prodSectionMatch ? prodSectionMatch[1] : bodyText;
    const prodLines = prodBlock.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    for (let i = 0; i < prodLines.length; i++) {
      const m = prodLines[i].match(/^(\d{4,7})\s+(.{4,120})$/);
      if (m) {
        const priceLine = prodLines[i + 1] || '';
        const priceNum = Number((priceLine.match(/[\d,]+\.\d{2}/) || ['0'])[0].replace(/,/g, '')) || 0;
        const isService = /installation\s*service|ติดตั้ง/i.test(m[2]);
        const isGift = priceNum === 0;
        productLines.push({ code: m[1], name: m[2].trim(), full: `${m[1]} ${m[2].trim()}`, price: priceNum, isService, isGift });
      }
    }
    const mainProd =
      productLines.find(p => !p.isService && !p.isGift) ||
      productLines.find(p => !p.isService) ||
      productLines[0] ||
      null;

    // Match the Delivery Number belonging to the main appliance (fallback: last Delivery Number)
    let deliveryNumber = '';
    const deliveryBlocks = bodyText.split(/Delivery\s*Number\s*[:：]\s*/i).slice(1);
    for (const blk of deliveryBlocks) {
      const dn = (blk.match(/^(\d{12,24})/) || [])[1] || '';
      if (!dn) continue;
      if (mainProd && blk.includes(mainProd.code)) {
        deliveryNumber = dn;
        break;
      }
      if (!/Installation\s*Service/i.test(blk) && !/฿\s*0\.00/.test(blk)) {
        deliveryNumber = dn;
      }
    }
    if (!deliveryNumber && deliveryBlocks.length) {
      const lastDn = (deliveryBlocks[deliveryBlocks.length - 1].match(/^(\d{12,24})/) || [])[1] || '';
      deliveryNumber = lastDn;
    }

    const customerName = buyer || (contactPerson && !/^\d{8,}$/.test(contactPerson) ? contactPerson : '') || contactPerson || '';
    const model = mainProd ? mainProd.name : '';
    const isDirectVip = /直营店|International\s*Retail\s*Connect|VIP|Tri-Drum/i.test(`${salesChannel} ${salesSource} ${model}`);

    return {
      so: orderNumber,
      orderNumber: deliveryNumber || orderNumber,
      salesOrderNumber: orderNumber,
      deliveryNumber,
      customerName,
      customerPhone: phone,
      address,
      postcode,
      product: model,
      serviceType: /WM|Washer/i.test(model) ? 'Install WM' : (/Air\s*Conditioner|AC/i.test(model) ? 'Install AC' : 'Installation'),
      serviceWay: 'On-site',
      status: 'VIP Sales Order',
      salesSource: salesSource || salesChannel || 'Xiaomi Direct',
      isVip: true,
      customerType: 'VIP',
      isDirectVip,
      applicationTime: ''
    };
  }

  // ---------- 2. Parse XMS Service Order Details (ASTH...) ----------
  function extractServiceOrderDetailData() {
    const hash = String(location.hash || '');
    const sIdMatch = hash.match(/[?&]sId=([A-Z0-9_-]+)/i);
    const bodyText = getBodyText();
    const so = (sIdMatch && sIdMatch[1]) || (bodyText.match(/\b(ASTH\d{10,20})\b/i) || [])[1] || '';
    if (!so) return null;
    const pick = rx => { const m = bodyText.match(rx); return m && m[1] ? m[1].replace(/\s+/g, ' ').trim() : ''; };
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
    const address = pickKv(['service address', 'shipping address', 'address', '详细地址', '地址']) ||
      pick(/(?:Service\s*Address|Shipping\s*Address|Address|详细地址|地址)\s*[:：]\s*([^\n\r]{5,180})/i);
    const postcode = pickKv(['post code', 'postal code', 'postcode', 'zip', '邮编']) ||
      pick(/(?:Post\s*Code|Postal\s*Code|Zip\s*Code|邮编)\s*[:：]\s*(\d{5})/i) ||
      (address.match(/\b(\d{5})\b/) || [])[1] || '';
    const rawPhone = pickKv(['phone', 'mobile', 'tel', '联系电话', '手机']) ||
      pick(/(?:Phone|Mobile|Tel|联系电话|手机)\s*[:：]\s*([0-9+\-\s]{8,20})/i);
    const product = pickKv(['product name', 'model', 'goods name', '产品名称', '型号']) ||
      pick(/(?:Product\s*Name|Model|Goods\s*Name|产品名称|型号)\s*[:：]\s*([^\n\r]{3,100})/i);
    const isVip = /\bVIP\b|Tri-Drum|泰国直营店/i.test(bodyText.slice(0, 3000));
    return {
      so: so.toUpperCase(),
      orderNumber: pickKv(['delivery order', 'delivery number', 'order no', 'sales order', '订单号']) ||
        pick(/(?:Delivery\s*Order|Delivery\s*Number|Order\s*No|Sales\s*Order|订单号)\s*[:：]\s*([A-Z0-9_-]{6,30})/i),
      customerName: pickKv(['customer name', 'contact name', 'buyer', '联系人', '姓名']) ||
        pick(/(?:Customer\s*Name|Contact\s*Name|Name|姓名|联系人)\s*[:：]\s*([^\n\r]{2,60})/i),
      customerPhone: normalizeThaiPhone(rawPhone),
      address,
      postcode,
      product,
      serviceType: pickKv(['service type', '服务类型']) || pick(/(?:Service\s*Type|服务类型)\s*[:：]\s*([^\n\r]{2,50})/i),
      serviceWay: 'On-site',
      status: isVip ? 'VIP OrderDetail' : 'OrderDetail',
      isVip,
      customerType: isVip ? 'VIP' : '',
      applicationTime: ''
    };
  }

  function extractCurrentOrder() {
    if (isSalesOrderDetailPage()) return extractSalesOrderVipData();
    if (isServiceOrderDetailPage()) return extractServiceOrderDetailData();
    const vipFallback = extractSalesOrderVipData();
    if (vipFallback) return vipFallback;
    return extractServiceOrderDetailData();
  }

  // ---------- 3. Scan XMS Service Order Management (OrderHome) ----------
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
        const prod = cell(map.product).replace(/Serial Number Management\s*:\s*(Yes|No)/i, '').trim();
        const isVip = /\bVIP\b|Tri-Drum/i.test(prod + ' ' + cell(map.source));
        seenOrderMap.set(so, {
          so,
          orderNumber: metaVals[0] || '',
          customerName: metaVals[1] || '',
          customerPhone: normalizeThaiPhone(metaVals[2] || ''),
          product: prod,
          serviceType: cell(map.serviceType),
          serviceWay: cell(map.serviceWay),
          applicationTime: cell(map.appTime),
          salesSource: cell(map.source),
          isVip,
          customerType: isVip ? 'VIP' : '',
          status: status || 'New'
        });
      }
    });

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
            serviceType: '', serviceWay: '', applicationTime: '', salesSource: '', isVip: false, status: 'New'
          });
        }
      });
    }

    lastOrdersList = Array.from(seenOrderMap.values());
    return { orders: lastOrdersList, totalVisible: items.length || lastOrdersList.length };
  }

  // ---------- 4. Copy Row Formatters (Normal vs VIP) ----------
  function cleanCell(v) {
    return String(v == null ? '' : v).replace(/[\t\r\n]+/g, ' ').trim();
  }

  function buildOrderScheduleTsv(o, forceVip) {
    const isVip = Boolean(forceVip || o.isVip);
    // Columns A..N of Order Schedules:
    // A: Date | B: Service Order | C: Delivery Order | D: Customer | E: Phone | F: Address | G: Postcode | H: Status | I: Fill | J: Appt Date | K: Time | L: Model | M: VIP/KOL | N: Type
    const cols = [
      todayBangkokStr(),
      cleanCell(o.so),
      cleanCell(o.deliveryNumber || o.orderNumber || ''),
      cleanCell(o.customerName),
      cleanCell(normalizeThaiPhone(o.customerPhone)),
      cleanCell(o.address),
      cleanCell(o.postcode),
      'New / รอติดต่อ',
      '',
      '',
      '',
      cleanCell(o.product),
      isVip ? 'VIP' : '',
      cleanCell(o.serviceType || 'Installation')
    ];
    return cols.join('\t');
  }

  async function copyOrderToClipboard(forceVip) {
    const msg = document.getElementById('pctOpsMsg');
    const detail = extractCurrentOrder();
    const list = detail ? [detail] : lastOrdersList;
    if (!list.length) {
      if (msg) { msg.style.display = 'block'; msg.style.color = '#FCD34D'; msg.textContent = 'ไม่พบข้อมูล Order ในหน้านี้ — เปิดหน้า Order หรือกด 🔄'; }
      return;
    }
    const tsv = list.map(o => buildOrderScheduleTsv(o, forceVip)).join('\n');
    try {
      await navigator.clipboard.writeText(tsv);
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = tsv;
      ta.style.cssText = 'position:fixed;opacity:0;';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    if (msg) {
      const first = list[0];
      msg.style.display = 'block';
      msg.style.color = forceVip ? '#FDE68A' : '#A7F3D0';
      msg.textContent = forceVip
        ? `⭐ Copy VIP แล้ว (${first.so} · ${first.customerName || '-'}) — กด Ctrl+V วางในชีทได้เลย`
        : `✅ Copy ปกติแล้ว (${list.length} เคส) — กด Ctrl+V วางในชีทได้เลย`;
    }
  }

  function runScan(notifyBg, autoPushToSheet) {
    ensureWidget();
    const detail = extractCurrentOrder();
    const res = isOrderHomePage() ? scanOrderHome() : { orders: detail ? [detail] : lastOrdersList, totalVisible: detail ? 1 : 0 };
    const badge = document.getElementById('pctOpsBadge');
    const sub = document.getElementById('pctOpsSub');
    const vipBtn = document.getElementById('pctOpsCopyVipBtn');

    const isVipDetected = Boolean(detail && detail.isVip);
    if (badge) badge.textContent = isVipDetected ? 'VIP' : String(res.orders.length);
    if (badge) badge.style.background = isVipDetected ? '#D97706' : '#FF6900';
    if (sub) {
      if (isSalesOrderDetailPage() && detail) sub.textContent = `⭐ Sales Order VIP · ${detail.so}`;
      else if (detail) sub.textContent = `OrderDetail · ${detail.so}`;
      else sub.textContent = `พบ ${res.orders.length} เคสใหม่ · Auto 1 ชม.`;
    }
    if (vipBtn) {
      vipBtn.style.outline = isVipDetected ? '2px solid #FBBF24' : 'none';
    }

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
    if (window !== window.top) return; // Only render floating pill in top frame!
    const el = document.createElement('div');
    el.id = WIDGET_ID;
    el.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:99999;background:#14161A;color:#F8FAFC;border:1px solid rgba(255,255,255,.15);border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,.38);font-family:Segoe UI,system-ui,sans-serif;overflow:hidden;min-width:255px;max-width:310px;';
    el.innerHTML = `
      <div id="pctOpsHead" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px;background:#1B1E24;cursor:pointer;user-select:none;">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
          <span style="background:#FF6900;color:#fff;font-weight:900;font-size:10px;padding:2px 6px;border-radius:6px;flex:0 0 auto;">PCT</span>
          <div style="min-width:0;">
            <div style="font-size:12px;font-weight:800;">PCT Suite Helper</div>
            <div id="pctOpsSub" style="font-size:10px;color:#9CA3AF;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">พร้อมดึง XMS ปกติ / VIP</div>
          </div>
        </div>
        <span id="pctOpsBadge" style="background:#FF6900;color:#fff;font-weight:800;font-size:10.5px;min-width:24px;height:22px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;padding:0 7px;flex:0 0 auto;">0</span>
      </div>
      <div id="pctOpsBody" style="display:flex;padding:10px 12px;flex-direction:column;gap:7px;">
        <div style="display:flex;gap:6px;">
          <button type="button" id="pctOpsCopyStdBtn" style="flex:1;border:none;background:#2563EB;color:#fff;font-weight:700;font-size:11.5px;padding:7px 8px;border-radius:8px;cursor:pointer;">📋 Copy ปกติ</button>
          <button type="button" id="pctOpsCopyVipBtn" style="flex:1;border:none;background:#D97706;color:#fff;font-weight:700;font-size:11.5px;padding:7px 8px;border-radius:8px;cursor:pointer;">⭐ Copy VIP</button>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" id="pctOpsPushBtn" style="flex:1;border:none;background:#FF6900;color:#fff;font-weight:700;font-size:11.5px;padding:7px 10px;border-radius:8px;cursor:pointer;">⚡ ส่งเข้า Order Schedules</button>
          <button type="button" id="pctOpsScanBtn" title="สแกน XMS ใหม่" style="border:none;background:rgba(255,255,255,.12);color:#fff;font-weight:700;padding:7px 10px;border-radius:8px;cursor:pointer;">🔄</button>
        </div>
        <div id="pctOpsMsg" style="font-size:11px;color:#A7F3D0;display:none;line-height:1.45;"></div>
      </div>
    `;
    document.body.appendChild(el);
    document.getElementById('pctOpsHead').addEventListener('click', () => {
      widgetCollapsed = !widgetCollapsed;
      document.getElementById('pctOpsBody').style.display = widgetCollapsed ? 'none' : 'flex';
    });
    document.getElementById('pctOpsCopyStdBtn').addEventListener('click', () => copyOrderToClipboard(false));
    document.getElementById('pctOpsCopyVipBtn').addEventListener('click', () => copyOrderToClipboard(true));
    document.getElementById('pctOpsScanBtn').addEventListener('click', () => clickXmsSearch(false));
    document.getElementById('pctOpsPushBtn').addEventListener('click', () => {
      const btn = document.getElementById('pctOpsPushBtn');
      const msg = document.getElementById('pctOpsMsg');
      const detail = extractCurrentOrder();
      const toPush = detail ? [detail] : lastOrdersList;
      if (!toPush.length) {
        msg.style.display = 'block';
        msg.style.color = '#FCD34D';
        msg.textContent = 'ยังไม่พบเคส — เปิดหน้า Order หรือกด 🔄 สแกนก่อน';
        return;
      }
      btn.textContent = '⏳ กำลังส่ง...';
      chrome.runtime.sendMessage({ type: 'PUSH_XMS_TO_SHEET', orders: toPush }, r => {
        btn.textContent = '⚡ ส่งเข้า Order Schedules';
        msg.style.display = 'block';
        msg.style.color = r && r.ok ? '#A7F3D0' : '#FCA5A5';
        msg.textContent = r && r.ok ? `✅ เพิ่มใหม่ ${r.added || 0} (ข้ามซ้ำ ${r.skipped || 0})` : '⚠️ ส่งไม่สำเร็จ — ลองกด Copy วางเองได้ทันที';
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
    clearTimeout(scanTimer);
    scanTimer = setTimeout(() => runScan(false, false), 650);
  });
  if (document.body) obs.observe(document.body, { childList: true, subtree: true });
  setTimeout(() => runScan(true, false), 1200);
})();
