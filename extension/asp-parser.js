/**
 * Xiaomi ASP (sg2.asp.mi.com) Service Order & Sales Order (VIP) Parser
 * Maps rendered page text + URL directly to Google Sheet "Orders" columns A-N:
 *   A: Date (DD/MM/YYYY today in Bangkok)
 *   B: SO (ASTH... or Sales Order Number for VIP)
 *   C: Delivery Order Number (For VIP: mirrors SO/Order Number in BOTH B & C!)
 *   D: Name
 *   E: Phone (normalized 0xxxxxxxxx)
 *   F: Exact Address
 *   G: Post code (5-digit Thai postal code)
 *   H-K: (blank)
 *   L: Model (formatted to team convention: 12000 / WM 14.5 G / Ref635L / TV model)
 *   M: VIP / KOL ("VIP" when VIP detected, else blank)
 *   N: Type (Installation only / Repair / Delivery and installation)
 */
(function (root) {
  'use strict';

  function getTodayDmyBangkok() {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Bangkok',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      }).formatToParts(new Date());
      const map = {};
      parts.forEach(p => { map[p.type] = p.value; });
      if (map.day && map.month && map.year) {
        return `${map.day}/${map.month}/${map.year}`;
      }
    } catch (_) {}
    const d = new Date();
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }

  function normalizeThaiPhone(raw) {
    let digits = String(raw || '').replace(/[^\d+]/g, '');
    if (digits.startsWith('+66')) digits = '0' + digits.slice(3);
    else if (digits.startsWith('66') && digits.length >= 10) digits = '0' + digits.slice(2);
    digits = digits.replace(/\+/g, '');
    if (digits.length === 9 && /^[689]/.test(digits)) digits = '0' + digits;
    return digits;
  }

  function getNextNonEmptyLine(lines, startIdx) {
    for (let i = startIdx + 1; i < lines.length; i++) {
      const v = lines[i].trim();
      if (v) return v;
    }
    return '';
  }

  function cleanCustomerAddress(raw) {
    let s = String(raw || '').trim();
    if (!s) return '';
    s = s.replace(/^Thailand\.[^,]+,\s*[^,]+,\s*[^,]+,\s*/i, '').trim();
    s = s.replace(/^Thailand\.[^\s]+\s*/i, '').trim();
    s = s.replace(/^Thailand(?=[ก-๙])/i, '').trim();
    return s;
  }

  function extractPostCode(address) {
    const matches = String(address || '').match(/\b([1-9]\d{4})\b/g);
    return matches && matches.length ? matches[matches.length - 1] : '';
  }

  function formatTeamModel(rawModel) {
    const s = String(rawModel || '').trim();
    if (!s) return '';

    if (/air\s*conditioner|\bac\b|btu/i.test(s)) {
      const btu = s.match(/(\d{4,5})\s*btu/i) || s.match(/\b(9000|12000|15000|18000|22000|24000|30000)\b/);
      if (btu) return btu[1];
    }

    if (/washer/i.test(s)) {
      const kg = s.match(/(\d+(?:\.\d+)?)\s*kg/i);
      if (kg) return `WM ${kg[1]} G`;
    }

    if (/refrigerator|fridge/i.test(s)) {
      const lit = s.match(/(\d{2,4})\s*l\b/i);
      if (lit) return `Ref${lit[1]}L`;
    }

    return s.replace(/^\d{4,6}\s*[-\s]\s*/, '').trim();
  }

  function detectServiceType(lines) {
    const checkAfter = (label) => {
      const idx = lines.findIndex(l => l.trim().toLowerCase() === label.toLowerCase());
      if (idx === -1) return [];
      const collected = [];
      for (let i = idx + 1; i < Math.min(lines.length, idx + 4); i++) {
        const v = lines[i].trim();
        if (!v) continue;
        if (/^(Acceptance Intention|Processing Organization|Current Acceptor|Customer Intention)/i.test(v)) break;
        collected.push(v);
      }
      return collected;
    };

    const intentText = [...checkAfter('Acceptance Intention'), ...checkAfter('Customer Intention')].join(' ');
    if (/repair/i.test(intentText)) return 'Repair';
    if (/delivery/i.test(intentText) && /install/i.test(intentText)) return 'Delivery and installation';
    if (/install/i.test(intentText)) return 'Installation only';
    return '';
  }

  function parseSalesOrderVip(text, lines) {
    const orderNumMatch = text.match(/Order\s*Number\s*[:：]\s*(\d{10,22})/i);
    if (!orderNumMatch) return null;
    const orderNum = orderNumMatch[1].trim();

    const cleanLines = lines.map(l => l.trim()).filter(Boolean);
    const valAfter = (labelRx) => {
      for (let i = 0; i < cleanLines.length - 1; i++) {
        if (labelRx.test(cleanLines[i])) {
          const next = cleanLines[i + 1];
          if (next && next !== '--' && !/^(Buyer|Contact person|Phone Number|Email|Shipping Address|Postal Code|Invoice|Order Price|Payment Method)$/i.test(next)) {
            return next;
          }
        }
      }
      return '';
    };

    const buyer = valAfter(/^Buyer$/i);
    const contact = valAfter(/^Contact\s*person$/i);
    const name = buyer || (contact && !/^\d{8,}$/.test(contact) ? contact : '') || contact || '';
    const phone = normalizeThaiPhone(valAfter(/^Phone\s*Number$/i));
    const address = cleanCustomerAddress(valAfter(/^Shipping\s*Address$/i));
    const postCode = valAfter(/^Postal\s*Code$/i) || extractPostCode(address);

    // Extract main appliance from Product Information (skip free ฿ 0.00 gifts & Installation Service)
    const prodSection = (text.match(/Product\s*Information([\s\S]*?)(?:Payment\s*Method|Customer\s*Information)/i) || [])[1] || text;
    const prodLines = prodSection.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const products = [];
    let hasInstallSvc = false;
    for (let i = 0; i < prodLines.length; i++) {
      const m = prodLines[i].match(/^(\d{4,7})\s+(.{4,120})$/);
      if (m) {
        const priceLine = prodLines[i + 1] || '';
        const priceNum = Number((priceLine.match(/[\d,]+\.\d{2}/) || ['0'])[0].replace(/,/g, '')) || 0;
        const isService = /installation\s*service|ติดตั้ง/i.test(m[2]);
        if (isService) hasInstallSvc = true;
        products.push({ code: m[1], name: m[2].trim(), price: priceNum, isService, isGift: priceNum === 0 });
      }
    }
    const mainProd =
      products.find(p => !p.isService && !p.isGift) ||
      products.find(p => !p.isService) ||
      products[0] ||
      null;

    const rawModel = mainProd ? `${mainProd.code} ${mainProd.name}` : '';
    const model = formatTeamModel(mainProd ? mainProd.name : '');

    // Check if an ASTH Service Order number also exists on the page; otherwise use Sales Order Number
    const astMatch = text.match(/\b(ASTH\d{10,20})\b/i);
    const primaryOrder = astMatch ? astMatch[1].toUpperCase() : orderNum;

    // VIP rule: put Service Order / Order Number into BOTH column B and column C!
    return {
      date: getTodayDmyBangkok(),
      so: primaryOrder,
      deliveryOrder: primaryOrder,
      name,
      phone,
      address,
      postCode,
      model,
      rawModel,
      vip: 'VIP',
      isVip: true,
      sourceType: 'sales-order-vip',
      type: hasInstallSvc ? 'Delivery and installation' : 'Installation only'
    };
  }

  function parseXiaomiAspOrder(rawText, pageUrl) {
    const text = String(rawText || '');
    const lines = text.split(/\r?\n/);

    // Check if this is a Sales Order Details (VIP) page first!
    const isSalesOrderPage =
      /Sales\s*Order\s*Details/i.test(text) && /Order\s*Number\s*[:：]\s*\d{10,22}/i.test(text) &&
      !/Work\s*order\s*number\s*[:：]\s*ASTH/i.test(text);
    if (isSalesOrderPage) {
      const vipRec = parseSalesOrderVip(text, lines);
      if (vipRec) return vipRec;
    }

    // Standard Service Order Details (ASTH...)
    let so = '';
    const woMatch = text.match(/Work\s*order\s*number\s*[:：]\s*(ASTH\d{10,20})/i);
    if (woMatch) so = woMatch[1].toUpperCase();
    if (!so && pageUrl) {
      const urlMatch = String(pageUrl).match(/[?&]sId=(ASTH\d{10,20})/i);
      if (urlMatch) so = urlMatch[1].toUpperCase();
    }
    if (!so) {
      const anySo = text.match(/\b(ASTH\d{10,20})\b/i);
      if (anySo) so = anySo[1].toUpperCase();
    }

    // Fallback to Sales Order Details if no ASTH found
    if (!so && /Order\s*Number\s*[:：]\s*\d{10,22}/i.test(text)) {
      const vipFallback = parseSalesOrderVip(text, lines);
      if (vipFallback) return vipFallback;
    }

    let deliveryOrder = '';
    const salesIdx = lines.findIndex(l => /^Sales\s*Order\s*No\.?$/i.test(l.trim()));
    if (salesIdx !== -1) {
      const nextVal = getNextNonEmptyLine(lines, salesIdx);
      if (nextVal && !/^(IMEI|Sales Order Source|Service Order)/i.test(nextVal)) {
        deliveryOrder = nextVal;
      }
    }
    if (!deliveryOrder) {
      const inlineSales = text.match(/Sales\s*Order\s*No\.?\s*[:：]\s*([A-Za-z0-9_-]+)/i);
      if (inlineSales) deliveryOrder = inlineSales[1].trim();
    }

    let name = '';
    const faultName = text.match(/(?:^|\n)Customer\s*Name\s*[:：]\s*([^\r\n]+)/i);
    if (faultName) name = faultName[1].trim();
    if (!name) {
      const custSecIdx = lines.findIndex(l => /^Customer\s*Information$/i.test(l.trim()));
      if (custSecIdx !== -1) {
        for (let i = custSecIdx + 1; i < Math.min(lines.length, custSecIdx + 6); i++) {
          const v = lines[i].trim();
          if (!v || /^(Edit|Collapse|EditCollapse)$/i.test(v)) continue;
          if (/^Customer\s*Phone/i.test(v)) break;
          name = v.replace(/(Unknown|Male|Female)$/i, '').trim();
          if (name) break;
        }
      }
    }

    let phone = '';
    const phoneSecIdx = lines.findIndex(l => /^Customer\s*Phone\s*Number$/i.test(l.trim()));
    if (phoneSecIdx !== -1) {
      phone = normalizeThaiPhone(getNextNonEmptyLine(lines, phoneSecIdx));
    }
    if (!phone) {
      const faultPhone = text.match(/(?:^|\n)Phone\s*[:：]\s*([^\r\n]+)/i);
      if (faultPhone) phone = normalizeThaiPhone(faultPhone[1]);
    }

    let address = '';
    const faultAddr = text.match(/(?:^|\n)Address\s*[:：]\s*([^\r\n]+)/i);
    if (faultAddr) {
      address = faultAddr[1].trim();
    }
    if (!address) {
      const addrSecIdx = lines.findIndex(l => /^Customer'?s\s*Address$/i.test(l.trim()));
      if (addrSecIdx !== -1) {
        address = cleanCustomerAddress(getNextNonEmptyLine(lines, addrSecIdx));
      }
    }

    const postCode = extractPostCode(address);

    let rawModel = '';
    const faultModel = text.match(/(?:^|\n)Model\s*[:：]\s*([^\r\n]+)/i);
    if (faultModel) rawModel = faultModel[1].trim();
    if (!rawModel) {
      const l3 = text.match(/Level\s*3\s*Model\s*[:：]\s*([^\r\n]+)/i);
      if (l3) rawModel = l3[1].trim();
    }
    if (!rawModel) {
      const skuLine = lines.find(l => /^\d{4,6}\s*-\s*(?:Mijia|Xiaomi)/i.test(l.trim()));
      if (skuLine) rawModel = skuLine.trim();
    }
    const model = formatTeamModel(rawModel);
    const type = detectServiceType(lines);

    // Detect VIP on Service Order Details too (VIP tag / Tri-Drum / Direct Store)
    const isVip = /\bVIP\b|Tri-Drum|泰国直营店|International\s*Retail\s*Connect/i.test(text.slice(0, 3500));
    if (isVip && so) {
      // User rule: if VIP, put Service Order number in BOTH column B and column C!
      deliveryOrder = so;
    }

    return {
      date: getTodayDmyBangkok(),
      so,
      deliveryOrder,
      name,
      phone,
      address,
      postCode,
      model,
      rawModel,
      vip: isVip ? 'VIP' : '',
      isVip,
      sourceType: isVip ? 'service-order-vip' : 'service-order',
      type
    };
  }

  function sanitizeTsvCell(v) {
    return String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  }

  // Build 14-column TSV row (A..N):
  // A:Date, B:SO, C:DeliveryOrder, D:Name, E:Phone, F:ExactAddress, G:PostCode,
  // H:Status('Waiting confirm date'), I:FillOnFile('No'), J:DateAppt(''), K:Time(''), L:Model, M:VIP/KOL, N:Type
  function buildOrdersRowTsv(record) {
    const isVip = String(record.vip || '').trim().toUpperCase() === 'VIP';
    const soVal = record.so || '';
    const delVal = (isVip && soVal && !record.deliveryOrder) ? soVal : (record.deliveryOrder || '');
    const statusVal = record.status !== undefined && record.status !== '' ? record.status : 'Waiting confirm date';
    const fillVal = record.fillOnFile !== undefined && record.fillOnFile !== '' ? record.fillOnFile : 'No';
    const cols = [
      record.date,          // A
      soVal,                // B
      delVal,               // C
      record.name,          // D
      record.phone,         // E
      record.address,       // F
      record.postCode,      // G
      statusVal,            // H (Status -> waiting)
      fillVal,              // I (Fill on File -> NO)
      '',                   // J (Date appointment)
      '',                   // K (Time)
      record.model,         // L (Model)
      record.vip || '',     // M (KOL/VIP)
      record.type           // N (Type)
    ];
    return cols.map(sanitizeTsvCell).join('\t');
  }

  root.XiaomiAspParser = {
    getTodayDmyBangkok,
    normalizeThaiPhone,
    formatTeamModel,
    parseXiaomiAspOrder,
    buildOrdersRowTsv
  };
})(typeof window !== 'undefined' ? window : globalThis);
