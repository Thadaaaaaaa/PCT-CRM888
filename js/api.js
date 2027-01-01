/* ==========================================================================
   PCT × Xiaomi Fleet Hub V2 — Live Google Apps Script Client + SWR Cache
   ========================================================================== */
(function () {
  'use strict';
  window.PCT = window.PCT || {};

  const CACHE_PREFIX = 'pct_v2_cache_';
  const CACHE_TTL_MS = 5 * 60 * 1000;

  function readCache(key) {
    try {
      const raw = localStorage.getItem(CACHE_PREFIX + key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function writeCache(key, data) {
    try {
      localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ ts: Date.now(), data }));
    } catch (_) {}
  }

  function updateSyncBadge(status, label) {
    window.PCT.state.syncStatus = status;
    if (status === 'live') {
      window.PCT.state.lastSyncAt = new Date();
    }
    const dot = document.getElementById('syncDot');
    const text = document.getElementById('syncLabel');
    const footerMeta = document.getElementById('footerSyncMeta');
    if (dot) {
      dot.className = 'live-dot' + (status === 'loading' ? ' is-loading' : status === 'offline' ? ' is-offline' : '');
    }
    if (text) text.textContent = label;
    if (footerMeta && status === 'live') {
      const t = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
      footerMeta.textContent = `ซิงก์ Google Sheet ล่าสุด ${t} น.`;
    } else if (footerMeta && status === 'offline') {
      footerMeta.textContent = 'โหมดออฟไลน์ · แสดงข้อมูลแคช/ตัวอย่าง';
    }
  }

  async function requestGet(params, opts = {}) {
    const baseUrl = window.PCT.state.apiUrl;
    const qsObj = Object.assign({}, params, { _: String(Date.now()) });
    const qs = new URLSearchParams(qsObj).toString();
    const url = `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}${qs}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), opts.timeoutMs || 35000);
    try {
      const res = await fetch(url, {
        method: 'GET',
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'follow',
        signal: controller.signal
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      let json = null;
      try { json = JSON.parse(text); } catch (_) {}
      if (!json) throw new Error('Apps Script ไม่ได้ส่งข้อมูล JSON (โปรดตรวจสอบสิทธิ์ Web App)');
      if (json.ok === false) throw new Error(json.message || 'API Error');
      updateSyncBadge('live', 'Google Sheet เชื่อมต่อแล้ว');
      return json;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function requestPost(payload, opts = {}) {
    const baseUrl = window.PCT.state.apiUrl;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), opts.timeoutMs || 40000);
    try {
      const res = await fetch(baseUrl, {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      let json = null;
      try { json = JSON.parse(text); } catch (_) {}
      if (!json) throw new Error('Apps Script ตอบกลับไม่ใช่ JSON (อาจยังไม่ได้ Deploy Web App ล่าสุด)');
      if (json.ok === false) throw new Error(json.message || 'Save failed');
      updateSyncBadge('live', 'Google Sheet เชื่อมต่อแล้ว');
      return json;
    } finally {
      clearTimeout(timeout);
    }
  }

  // Realistic fallback data ONLY used if offline / sandboxed with no internet
  function buildFallbackOrders(isoDate) {
    const d = isoDate || window.PCT.config.todayIso();
    const dmy = d.split('-').reverse().join('/');
    return {
      isFallback: true,
      summary: {
        total: 16,
        confirmed: 13,
        pendingCases: 2,
        pendingFillOnFile: 3,
        openProblems: 1,
        upcomingAC: 4
      },
      orders: {
        total: 6,
        items: [
          { date: dmy, so: 'ASTH26120400112', deliveryOrder: 'DO889012', name: 'คุณสมชาย วัฒนากูล', phone: '089-412-8890', address: '128/4 สุขุมวิท 21 คลองเตย', postCode: '10110', status: 'Confirm', fillOnFile: 'Yes', appointmentDate: d, appointmentTime: '09:00-12:00', model: 'Mijia AC Pro Eco 12000BTU', vip: 'General', type: 'Installation only', difficulty: 'Class I', conceal: 'No', noted: 'ติดตั้งห้องนอนชั้น 2 คอนโดมีใบอนุญาตแล้ว' },
          { date: dmy, so: 'ASTH26120400119', deliveryOrder: 'DO889019', name: 'คุณณัฐิดา พงษ์ไพศาล', phone: '092-551-2041', address: '89 ลาดพร้าว 71 วังทองหลาง', postCode: '10230', status: 'Confirm', fillOnFile: 'Yes', appointmentDate: d, appointmentTime: '13:00-16:00', model: 'Xiaomi Washer & Dryer 10.5kg', vip: 'VIP', type: 'Installation only', difficulty: 'Class I', conceal: '', noted: 'ลูกค้า VIP นัดช่วงบ่ายตรงเวลา' },
          { date: dmy, so: 'ASTH26120400125', deliveryOrder: 'DO889025', name: 'คุณภควัต จิตต์สุวรรณ', phone: '081-772-3309', address: '45/9 รามอินทรา กม.4 บางเขน', postCode: '10220', status: 'Waiting confirm date', fillOnFile: 'No', appointmentDate: d, appointmentTime: '10:00-12:00', model: 'Mijia AC Pro Eco 18000BTU', vip: 'General', type: 'Install + Uninstall', difficulty: 'Class II', conceal: 'Yes', noted: 'รอลูกค้ายืนยันเวลาเข้าหน้างานและเดินท่อฝังผนัง' },
          { date: dmy, so: 'ASTH26120400131', deliveryOrder: 'DO889031', name: 'คุณปภาวรินทร์ ศรีสวัสดิ์', phone: '095-610-4478', address: '220/12 พัฒนาการ สวนหลวง', postCode: '10250', status: 'Confirm', fillOnFile: 'Yes', appointmentDate: d, appointmentTime: '13:00-16:00', model: 'Xiaomi Refrigerator 510L', vip: 'KOL', type: 'Delivery & Setup', difficulty: 'Class I', conceal: '', noted: 'เคส KOL แจ้งทีมถ่ายรูปส่งรายงานหลังติดตั้ง' },
          { date: dmy, so: 'ASTH26120400138', deliveryOrder: 'DO889038', name: 'คุณธนกร รุ่งเรืองชัย', phone: '086-990-1452', address: '77/3 พระราม 2 บางขุนเทียน', postCode: '10150', status: 'Pending', fillOnFile: 'No', appointmentDate: d, appointmentTime: '14:00-17:00', model: 'Mijia AC Pro Eco 12000BTU', vip: 'General', type: 'Repair / Check', difficulty: 'Class III', conceal: 'No', noted: 'ขึ้นโค้ด F1.1 แจ้งช่างเตรียมเซ็นเซอร์อุณหภูมิ' },
          { date: dmy, so: 'ASTH26120400144', deliveryOrder: 'DO889044', name: 'คุณอรทัย เจริญกิจ', phone: '084-305-7721', address: '19/8 บางนา-ตราด กม.6', postCode: '10260', status: 'Confirm', fillOnFile: 'Yes', appointmentDate: d, appointmentTime: '09:00-12:00', model: 'Xiaomi Washer 10.5kg', vip: 'General', type: 'Installation only', difficulty: 'Class I', conceal: '', noted: 'เตรียมหัวก๊อกน้ำและท่อน้ำทิ้งพร้อมแล้ว' }
        ]
      }
    };
  }

  function buildFallbackReports() {
    const today = window.PCT.config.todayIso();
    const rows = [];
    const samples = [
      [10, 11, 3, 8, 11, 2, 98, 'Reschedule 1 order · ลูกค้าขอเลื่อนนัด', 'Cancel 2 orders · ลูกค้ายกเลิกก่อนส่ง'],
      [10, 12, 11, 4, 15, 0, 100, '-', '-'],
      [11, 10, 13, 6, 19, 1, 103, '-', 'Cancel 1 order · ซื้อซ้ำในระบบ'],
      [10, 15, 17, 5, 22, 0, 113, '-', '-'],
      [10, 17, 11, 11, 22, 0, 120, '-', '-'],
      [9, 9, 8, 5, 13, 1, 125, 'Reschedule 1 order · นิติบุคคลไม่อนุญาตวันหยุด', '-'],
      [10, 14, 10, 6, 16, 0, 129, '-', '-'],
      [10, 13, 12, 5, 17, 1, 131, '-', 'Cancel 1 order · เปลี่ยนรุ่น'],
      [9, 11, 9, 4, 13, 0, 136, '-', '-'],
      [10, 16, 14, 6, 20, 0, 138, '-', '-'],
      [10, 12, 10, 5, 15, 1, 142, '-', '-'],
      [9, 10, 8, 4, 12, 0, 145, '-', '-'],
      [10, 14, 11, 6, 17, 0, 147, '-', '-'],
      [10, 13, 9, 5, 14, 1, 150, '-', '-']
    ];
    samples.forEach((s, i) => {
      const iso = window.PCT.config.shiftIso(today, -i);
      rows.push({
        date: iso,
        serviceProvider: 'PCT',
        teamNumber: s[0],
        newOrder: s[1],
        acWork: s[2],
        wmWork: s[3],
        closedToday: s[4],
        cancelOrder: s[5],
        currentPending: s[6],
        reschedule: s[7],
        cancelDetail: s[8],
        outOfSystem: '-',
        remarks: i === 0 ? 'เพิ่มคิวทีมติดตั้งโซนส้มและเขียว' : '-'
      });
    });
    return { isFallback: true, items: rows };
  }

  async function fetchDashboard(params, onFresh) {
    const cacheKey = `dash_${params.dateField}_${params.dateFrom || 'all'}_${params.dateTo || 'all'}`;
    const cached = readCache(cacheKey);
    if (cached && cached.data && onFresh) {
      // Stale-while-revalidate: render instant cached copy first!
      onFresh(cached.data, { fromCache: true });
    }
    updateSyncBadge('loading', 'กำลังซิงก์ข้อมูล...');
    try {
      const query = {
        action: 'dashboardBootstrap',
        dateField: params.dateField || 'coming',
        page: 1,
        pageSize: 100
      };
      if (params.dateFrom) query.dateFrom = params.dateFrom;
      if (params.dateTo) query.dateTo = params.dateTo;
      const data = await requestGet(query);
      writeCache(cacheKey, data);
      if (onFresh) onFresh(data, { fromCache: false });
      return data;
    } catch (err) {
      updateSyncBadge('offline', 'โหมดออฟไลน์');
      if (cached && cached.data) return cached.data;
      const fb = buildFallbackOrders(params.dateFrom);
      if (onFresh) onFresh(fb, { fromCache: false, fallback: true });
      return fb;
    }
  }

  async function fetchQueue(queueType) {
    const actionMap = {
      fill: 'getPendingFillCases',
      pending: 'getPendingCases',
      problem: 'getProblemCases',
      ac: 'getACServices'
    };
    const action = actionMap[queueType];
    if (!action) return [];
    const cacheKey = `queue_${queueType}`;
    try {
      const res = await requestGet({ action, page: 1, pageSize: 100 });
      const items =
        (res.pendingFillCases && res.pendingFillCases.items) ||
        (res.pendingCases && res.pendingCases.items) ||
        (res.problems && res.problems.items) ||
        (res.services && res.services.items) ||
        res.items ||
        [];
      writeCache(cacheKey, items);
      return items;
    } catch (_) {
      const cached = readCache(cacheKey);
      return (cached && cached.data) || [];
    }
  }

  function parseGvizDate(cell) {
    if (!cell) return '';
    if (typeof cell.v === 'string') {
      const m = cell.v.match(/^Date\((\d{4}),(\d{1,2}),(\d{1,2})\)/);
      if (m) {
        const y = m[1];
        const mo = String(Number(m[2]) + 1).padStart(2, '0');
        const d = String(Number(m[3])).padStart(2, '0');
        return `${y}-${mo}-${d}`;
      }
    }
    return window.PCT.config.normalizeIso(cell.f || cell.v || '');
  }

  function detectReportRowGap(itemsAsc) {
    if (!Array.isArray(itemsAsc) || itemsAsc.length < 2) return null;
    for (let i = itemsAsc.length - 1; i >= 1; i--) {
      const cur = Number(itemsAsc[i].rowNumber);
      const prev = Number(itemsAsc[i - 1].rowNumber);
      if (cur && prev && cur - prev > 1) {
        return {
          prevRow: prev,
          prevDate: itemsAsc[i - 1].date,
          nextRow: cur,
          nextDate: itemsAsc[i].date,
          blankRows: cur - prev - 1
        };
      }
    }
    return null;
  }

  async function fetchReportsDirectFromSheet() {
    const sheetId = window.PCT.config.ORDER_SCHEDULES_SPREADSHEET_ID;
    const gid = window.PCT.config.REPORT_SHEET_GID || '990874928';
    const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json&gid=${gid}&_=${Date.now()}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(url, { method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store', signal: controller.signal });
      if (!res.ok) throw new Error(`GViz HTTP ${res.status}`);
      const txt = await res.text();
      const jsonStr = txt.replace(/^[^(]+\(/, '').replace(/\);?\s*$/, '');
      const parsed = JSON.parse(jsonStr);
      const rawRows = (parsed && parsed.table && parsed.table.rows) || [];
      const items = [];
      rawRows.forEach((r, idx) => {
        const c = r && r.c ? r.c : [];
        const iso = parseGvizDate(c[0]);
        if (!iso) return; // Skip blank-date pre-filled formula rows!
        const str = i => (c[i] && (c[i].f != null ? String(c[i].f) : (c[i].v != null ? String(c[i].v) : ''))) || '';
        const num = i => (c[i] && c[i].v != null && c[i].v !== '' ? String(c[i].v) : '');
        items.push({
          rowNumber: idx + 2,
          date: iso,
          serviceProvider: str(1),
          teamNumber: num(2),
          newOrder: num(3),
          acWork: num(4),
          wmWork: num(5),
          closedToday: num(6),
          cancelOrder: num(7),
          currentPending: num(8),
          reschedule: str(9),
          cancelDetail: str(10),
          outOfSystem: str(11),
          remarks: str(12)
        });
      });
      items.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
      const rowGap = detectReportRowGap(items);
      return {
        isFallback: false,
        source: 'sheet-gviz',
        apiReady: false,
        rowGap,
        items: items.slice().reverse()
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  async function fetchReports(onFresh) {
    const cacheKey = 'reports_365';
    const cached = readCache(cacheKey);
    if (cached && cached.data && onFresh) {
      onFresh(Object.assign({ fromCache: true }, cached.data), { fromCache: true });
    }
    updateSyncBadge('loading', 'กำลังซิงก์ Report...');

    let bestPayload = null;

    // 1. Fast direct Google Sheet read (<0.5s) so real Report data appears immediately!
    const sheetPromise = fetchReportsDirectFromSheet()
      .then(sheetPayload => {
        if (!bestPayload || bestPayload.source !== 'apps-script') {
          bestPayload = sheetPayload;
          writeCache(cacheKey, sheetPayload);
          updateSyncBadge('live', 'อ่านตรงจากชีต Report แล้ว');
          if (onFresh) onFresh(sheetPayload, { fromCache: false });
        }
        return sheetPayload;
      })
      .catch(() => null);

    // 2. Full Apps Script API read (verifies write capability + exact row numbers!)
    const apiPromise = (async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const res = await requestGet({ action: 'getReports', limit: 1000 }, { timeoutMs: 35000 });
          if (res && res.reportApi === true && Array.isArray(res.items)) {
            const asc = res.items
              .filter(r => r && window.PCT.config.normalizeIso(r.date))
              .map(r => Object.assign({}, r, { date: window.PCT.config.normalizeIso(r.date) }))
              .sort((a, b) => a.date.localeCompare(b.date));
            const payload = {
              isFallback: false,
              source: 'apps-script',
              apiReady: true,
              rowGap: detectReportRowGap(asc),
              items: asc.slice().reverse()
            };
            bestPayload = payload;
            writeCache(cacheKey, payload);
            updateSyncBadge('live', 'Google Sheet เชื่อมต่อแล้ว');
            if (onFresh) onFresh(payload, { fromCache: false });
            return payload;
          }
          throw new Error('Report API ไม่พร้อมใช้งาน');
        } catch (err) {
          if (attempt === 0) await new Promise(r => setTimeout(r, 600));
        }
      }
      return null;
    })();

    const [sheetRes, apiRes] = await Promise.all([sheetPromise, apiPromise]);
    if (apiRes) return apiRes;
    if (sheetRes) return sheetRes;

    updateSyncBadge('offline', 'โหมดออฟไลน์');
    if (cached && cached.data) return cached.data;
    const fb = Object.assign({ source: 'fallback', apiReady: false, rowGap: null }, buildFallbackReports());
    if (onFresh) onFresh(fb, { fromCache: false, fallback: true });
    return fb;
  }

  async function testReportConnection() {
    const out = { sheetOk: false, sheetRows: 0, apiOk: false, apiVersion: '', error: '' };
    try {
      const s = await fetchReportsDirectFromSheet();
      out.sheetOk = true;
      out.sheetRows = (s.items || []).length;
    } catch (e) {
      out.error = e.message;
    }
    try {
      const h = await requestGet({ action: 'reportHealth' }, { timeoutMs: 20000 });
      out.apiOk = Boolean(h && h.ok && h.reportApi);
      out.apiVersion = (h && h.version) || '';
    } catch (e) {
      out.error = out.error ? `${out.error} | API: ${e.message}` : e.message;
    }
    return out;
  }

  async function lookupOrderBySO(so) {
    return requestGet({ action: 'getCRMOrderBySO', so: String(so || '').trim() });
  }

  async function saveCRMCase(data) {
    return requestPost(data);
  }

  async function saveDailyReport(data) {
    const res = await requestPost({ action: 'saveReport', data });
    if (!res || res.ok !== true) throw new Error((res && res.message) || 'บันทึก Report ไม่สำเร็จ');
    return res;
  }

  async function updateOrderCase(data) {
    return requestPost({ action: 'updateOrderCase', data });
  }

  window.PCT.api = {
    fetchDashboard,
    fetchQueue,
    fetchReports,
    fetchReportsDirectFromSheet,
    testReportConnection,
    lookupOrderBySO,
    saveCRMCase,
    saveDailyReport,
    updateOrderCase,
    updateSyncBadge,
    CACHE_TTL_MS
  };
})();
