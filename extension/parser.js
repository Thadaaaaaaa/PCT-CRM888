/**
 * RFC-4180 CSV Parser + Order Capacity Sheet Parser
 * Handles multi-line quoted cells, merged/blank Date rows, Time forward-fill,
 * dynamic vehicle columns, and multi-SO cell splitting.
 */
(function (root) {
  'use strict';

  function parseCsv(text) {
    const src = String(text || '').replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let cur = '';
    let inQuotes = false;

    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (inQuotes) {
        if (ch === '"') {
          if (src[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          cur += ch;
        }
      } else {
        if (ch === '"' && cur === '') {
          inQuotes = true;
        } else if (ch === ',') {
          row.push(cur);
          cur = '';
        } else if (ch === '\r') {
          if (src[i + 1] === '\n') i++;
          row.push(cur);
          rows.push(row);
          row = [];
          cur = '';
        } else if (ch === '\n') {
          row.push(cur);
          rows.push(row);
          row = [];
          cur = '';
        } else {
          cur += ch;
        }
      }
    }
    if (cur !== '' || row.length > 0) {
      row.push(cur);
      rows.push(row);
    }
    return rows;
  }

  function normalizeDate(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';

    // ISO yyyy-mm-dd or yyyy/mm/dd
    const mIso = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (mIso) {
      let y = Number(mIso[1]);
      if (y > 2400) y -= 543;
      const mo = Number(mIso[2]);
      const d = Number(mIso[3]);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      }
    }

    // M/D/YY or M/D/YYYY (Google Sheets en_US/Order Capacity format e.g. 4/23/26)
    const mSlash = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (mSlash) {
      const a = Number(mSlash[1]);
      const b = Number(mSlash[2]);
      let y = Number(mSlash[3]);
      if (y < 100) y += 2000;
      if (y > 2400) y -= 543;
      let mo = a;
      let d = b;
      if (a > 12 && b <= 12) {
        d = a;
        mo = b;
      }
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      }
    }

    return '';
  }

  function formatDateLabel(isoDate) {
    const m = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return String(isoDate || '');
    return `${m[3]}/${m[2]}/${m[1]}`;
  }

  function getTodayBangkokIso() {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Bangkok',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).formatToParts(new Date());
      const map = {};
      parts.forEach(p => { map[p.type] = p.value; });
      if (map.year && map.month && map.day) {
        return `${map.year}-${map.month}-${map.day}`;
      }
    } catch (_) {}
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function extractCasesFromCell(rawText, meta) {
    const txt = String(rawText || '').trim();
    if (!txt) return [];
    // Skip pure template placeholder cells (e.g. "For reschedule")
    if (/^for\s*reschedule$/i.test(txt)) return [];

    // Extract unique ASTH... Service Order numbers in order of appearance
    const soMatches = txt.match(/ASTH\d{10,20}/gi) || [];
    const uniqueSos = [];
    const seen = new Set();
    for (const m of soMatches) {
      const so = m.toUpperCase();
      if (!seen.has(so)) {
        seen.add(so);
        uniqueSos.push(so);
      }
    }

    const custMatch = txt.match(/Customer\s*[:：]\s*([^\r\n]+)/i);
    const rawCustomer = custMatch ? custMatch[1].trim() : '';
    const custParts = rawCustomer ? rawCustomer.split(/\s*,\s*/).filter(Boolean) : [];

    const phoneMatch = txt.match(/Contact\s*[:：]\s*([^\r\n]+)/i);
    const rawPhone = phoneMatch ? phoneMatch[1].trim() : '';

    const expMatch = txt.match(/Expected\s*Time\s*[:：]\s*([^\r\n]+)/i);
    const expectedTime = expMatch ? expMatch[1].trim() : '';

    const typeMatch = txt.match(/(?:^|\n)Type\s*[:：]\s*([^\r\n]*)/i);
    let productType = typeMatch ? typeMatch[1].trim() : '';
    if (!productType && typeMatch) {
      const afterType = txt.slice(txt.indexOf(typeMatch[0]) + typeMatch[0].length);
      const nextLine = afterType.split(/\r?\n/).map(l => l.trim()).filter(Boolean)[0] || '';
      if (nextLine && !/^(Noted|รายการ|Unit Count|Customer)/i.test(nextLine)) {
        productType = nextLine;
      }
    }

    const periodRaw = String(meta.timeRaw || '').trim();
    const periodLower = periodRaw.toLowerCase();
    let period = 'Other';
    let periodOrder = 2;
    if (periodLower.includes('morning') || periodRaw.includes('เช้า')) {
      period = 'Morning';
      periodOrder = 0;
    } else if (periodLower.includes('afternoon') || periodRaw.includes('บ่าย')) {
      period = 'Afternoon';
      periodOrder = 1;
    } else if (periodRaw) {
      period = periodRaw;
    }

    if (!uniqueSos.length) {
      const soLineMatch = txt.match(/Service\s*Order\s*[:：]\s*([^\r\n]+)/i);
      const customSo = soLineMatch ? soLineMatch[1].trim() : '';
      const firstLine = txt.split(/\r?\n/).map(l => l.trim()).filter(Boolean)[0] || '';
      return [{
        id: `${meta.date}|${meta.vehicle}|R${meta.rowIdx}|0`,
        so: customSo || '(ไม่มีเลข SO)',
        hasSo: !!customSo,
        customer: rawCustomer || firstLine.slice(0, 60),
        phone: rawPhone,
        expectedTime,
        productType,
        unitType: meta.unitType || '',
        period,
        periodOrder,
        vehicle: meta.vehicle,
        vehicleColIdx: meta.vehicleColIdx,
        rowIdx: meta.rowIdx,
        soIdxInCell: 0,
        multiInCell: false,
        rawText: txt
      }];
    }

    return uniqueSos.map((soCode, idx) => ({
      id: `${meta.date}|${soCode}|${meta.vehicle}|R${meta.rowIdx}`,
      so: soCode,
      hasSo: true,
      customer: (custParts.length === uniqueSos.length ? custParts[idx] : rawCustomer) || '-',
      phone: rawPhone,
      expectedTime,
      productType,
      unitType: meta.unitType || '',
      period,
      periodOrder,
      vehicle: meta.vehicle,
      vehicleColIdx: meta.vehicleColIdx,
      rowIdx: meta.rowIdx,
      soIdxInCell: idx,
      multiInCell: uniqueSos.length > 1,
      rawText: txt
    }));
  }

  function parseOrderCapacityCsv(csvText) {
    const rows = parseCsv(csvText);
    if (!rows.length) {
      return { dates: [], casesByDate: {}, vehicles: [], today: getTodayBangkokIso() };
    }

    const headers = rows[0] || [];
    const vehicleCols = [];
    for (let c = 3; c < headers.length; c++) {
      const vh = String(headers[c] || '').trim();
      if (vh) vehicleCols.push({ colIdx: c, vehicleIdx: vehicleCols.length, name: vh });
    }

    const casesByDate = {};
    const dateSet = new Set();
    let currentDate = '';
    let currentTime = '';

    for (let r = 1; r < rows.length; r++) {
      const row = rows[r] || [];
      const parsedDate = normalizeDate(row[0]);
      if (parsedDate) {
        currentDate = parsedDate;
        currentTime = '';
        dateSet.add(currentDate);
      }
      if (!currentDate) continue;

      const unitType = String(row[1] || '').trim();
      const timeCell = String(row[2] || '').trim();
      if (timeCell) currentTime = timeCell;

      for (const vc of vehicleCols) {
        const cellVal = row[vc.colIdx];
        if (!cellVal || !String(cellVal).trim()) continue;
        const parsed = extractCasesFromCell(cellVal, {
          date: currentDate,
          timeRaw: currentTime,
          unitType,
          vehicle: vc.name,
          vehicleColIdx: vc.vehicleIdx,
          rowIdx: r + 1
        });
        if (!casesByDate[currentDate]) casesByDate[currentDate] = [];
        casesByDate[currentDate].push(...parsed);
      }
    }

    // Default sort within each date: Morning -> Afternoon -> Vehicle left-to-right -> Sheet row -> SO index
    for (const d of Object.keys(casesByDate)) {
      casesByDate[d].sort((a, b) =>
        (a.periodOrder - b.periodOrder) ||
        (a.vehicleColIdx - b.vehicleColIdx) ||
        (a.rowIdx - b.rowIdx) ||
        (a.soIdxInCell - b.soIdxInCell)
      );
    }

    const allDates = Array.from(dateSet).sort((a, b) => (a < b ? 1 : (a > b ? -1 : 0)));
    const dates = allDates.map(d => ({
      date: d,
      label: formatDateLabel(d),
      count: (casesByDate[d] || []).length
    }));

    return {
      dates,
      casesByDate,
      vehicles: vehicleCols.map(v => v.name),
      today: getTodayBangkokIso()
    };
  }

  function parseSheetUrl(url) {
    const s = String(url || '').trim();
    const idMatch = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
    const gidMatch = s.match(/[?#&]gid=(\d+)/);
    return {
      sheetId: idMatch ? idMatch[1] : '',
      gid: gidMatch ? gidMatch[1] : ''
    };
  }

  root.OrderCapacityParser = {
    parseCsv,
    normalizeDate,
    formatDateLabel,
    getTodayBangkokIso,
    extractCasesFromCell,
    parseOrderCapacityCsv,
    parseSheetUrl
  };
})(typeof window !== 'undefined' ? window : globalThis);
