'use strict';
(function () {
  const DEFAULT_SHEET_ID = '1yLyOaIkjQs88BKud9b5lYWY05jiZ6TrIg35Pgz4afNk';
  const DEFAULT_GID = '1526247490';
  const ORDERS_GID = '1970745420';
  const STORAGE_CFG = 'pct_helper_cfg_v3';

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const state = {
    sheetId: DEFAULT_SHEET_ID,
    gid: DEFAULT_GID,
    activeTab: 'capacity',
    dates: [],
    casesByDate: {},
    today: '',
    selectedDate: '',
    search: '',
    dateDropdownOpen: false,
    dateQuery: '',
    lastCopiedSo: '',
    lastBulkMissing: [],
    activeTechSo: ''
  };

  function setStatus(text) {
    const el = $('status-bar');
    if (el) el.textContent = text;
  }

  function sendBg(msg) {
    return new Promise(resolve => {
      chrome.runtime.sendMessage(msg, resp => {
        if (chrome.runtime.lastError) {
          resolve({ ok: false, error: chrome.runtime.lastError.message });
        } else {
          resolve(resp || { ok: false, error: 'No response' });
        }
      });
    });
  }

  async function loadConfig() {
    try {
      const r = await chrome.storage.local.get([STORAGE_CFG]);
      if (r && r[STORAGE_CFG]) {
        if (r[STORAGE_CFG].sheetId) state.sheetId = r[STORAGE_CFG].sheetId;
        if (r[STORAGE_CFG].gid) state.gid = r[STORAGE_CFG].gid;
      }
    } catch (_) {}
  }

  async function saveConfig() {
    try {
      await chrome.storage.local.set({ [STORAGE_CFG]: { sheetId: state.sheetId, gid: state.gid } });
    } catch (_) {}
  }

  function parseSheetUrl(url) {
    const s = String(url || '').trim();
    const mId = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
    const mGid = s.match(/[?&#]gid=(\d+)/);
    return { sheetId: mId ? mId[1] : '', gid: mGid ? mGid[1] : '' };
  }

  // ---------- TAB 1: Minimal Date Picker + Bulk Order Compare ----------
  function getDateIdx(iso) {
    return state.dates.findIndex(d => d.date === iso);
  }

  function renderDateControls() {
    const inp = $('inp-date-search');
    const idx = getDateIdx(state.selectedDate);
    if (inp && !state.dateDropdownOpen) {
      inp.value = state.selectedDate ? window.OrderCapacityParser.formatDateLabel(state.selectedDate) : '';
    }
    if ($('btn-prev-date')) $('btn-prev-date').disabled = idx <= 0;
    if ($('btn-next-date')) $('btn-next-date').disabled = idx === -1 || idx >= state.dates.length - 1;
    const cnt = (state.casesByDate[state.selectedDate] || []).length;
    if ($('day-count-label')) $('day-count-label').textContent = `${cnt} เคสในวันนี้`;
    renderDateDropdown();
  }

  function renderDateDropdown() {
    const dd = $('date-dropdown');
    if (!dd) return;
    if (!state.dateDropdownOpen) { dd.classList.add('hidden'); return; }
    dd.classList.remove('hidden');
    const q = state.dateQuery.trim().toLowerCase();
    const list = state.dates.filter(d => {
      if (!q) return true;
      const lbl = window.OrderCapacityParser.formatDateLabel(d.date).toLowerCase();
      return lbl.includes(q) || d.date.includes(q);
    });
    if (!list.length) {
      dd.innerHTML = '<div class="date-opt-empty">ไม่พบวันที่</div>';
      return;
    }
    dd.innerHTML = list.slice(0, 60).map(d => {
      const lbl = window.OrderCapacityParser.formatDateLabel(d.date);
      const sel = d.date === state.selectedDate ? ' selected' : '';
      return `<div class="date-opt${sel}" data-date="${esc(d.date)}"><span>${esc(lbl)}</span><span class="date-opt-count ${d.count ? 'has-cases' : ''}">${d.count}</span></div>`;
    }).join('');
    dd.querySelectorAll('.date-opt').forEach(el => {
      el.onmousedown = (e) => {
        e.preventDefault();
        selectDate(el.dataset.date);
      };
    });
  }

  function selectDate(iso) {
    if (!iso || !state.dates.some(d => d.date === iso)) return;
    state.selectedDate = iso;
    state.dateDropdownOpen = false;
    state.dateQuery = '';
    renderDateControls();
    renderList();
    runBulkCompare();
  }

  function getFilteredCases() {
    const items = (state.casesByDate[state.selectedDate] || []).slice();
    const q = state.search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(it =>
      String(it.so || '').toLowerCase().includes(q) ||
      String(it.customer || '').toLowerCase().includes(q)
    );
  }

  function renderList() {
    const el = $('list-container');
    if (!el) return;
    const list = getFilteredCases();
    if (!list.length) {
      el.innerHTML = '<div class="empty-state">ไม่มีรายการ</div>';
      return;
    }
    el.innerHTML = list.map((it, idx) => `
      <div class="case-card ${state.lastCopiedSo === it.so ? 'copied' : ''}" style="padding:7px 9px;">
        <div class="row between" style="gap:6px;">
          <div class="row" style="gap:6px;min-width:0;flex:1;">
            <span class="seq-num">${idx + 1}</span>
            <button type="button" class="so-btn" data-copy-so="${esc(it.so)}">${esc(it.so)}</button>
          </div>
          <span style="font-size:11px;color:#475569;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(it.customer || '')}</span>
        </div>
      </div>
    `).join('');

    el.querySelectorAll('[data-copy-so]').forEach(btn => {
      btn.onclick = () => {
        const so = btn.dataset.copySo;
        state.lastCopiedSo = so;
        navigator.clipboard.writeText(so).then(() => {
          setStatus(`📋 ก๊อป ${so} แล้ว`);
          renderList();
        }).catch(() => {});
      };
    });
  }

  function parsePastedOrderNumbers(raw) {
    const text = String(raw || '');
    const ast = text.match(/\bASTH\d{10,20}\b/gi) || [];
    const seen = new Set();
    const out = [];
    ast.forEach(m => {
      const c = m.toUpperCase();
      if (!seen.has(c)) { seen.add(c); out.push(c); }
    });
    if (!out.length) {
      text.split(/[\r\n,\t; ]+/).map(s => s.trim()).forEach(tok => {
        if (/^[A-Z0-9_-]{8,24}$/i.test(tok) && /\d{6,}/.test(tok)) {
          const c = tok.toUpperCase();
          if (!seen.has(c)) { seen.add(c); out.push(c); }
        }
      });
    }
    return out;
  }

  function runBulkCompare() {
    const resEl = $('bulk-result');
    const copyMissBtn = $('btn-bulk-copy-miss');
    if (!resEl) return;
    const pasted = parsePastedOrderNumbers($('inp-bulk-so') ? $('inp-bulk-so').value : '');
    if (!pasted.length) {
      resEl.classList.add('hidden');
      resEl.innerHTML = '';
      if (copyMissBtn) copyMissBtn.classList.add('hidden');
      state.lastBulkMissing = [];
      return;
    }

    const dayCases = (state.casesByDate[state.selectedDate] || []);
    const daySet = new Set();
    dayCases.forEach(c => {
      if (c && c.so) daySet.add(String(c.so).trim().toUpperCase());
      (String((c && c.rawText) || '').match(/\bASTH\d{10,20}\b/gi) || []).forEach(x => daySet.add(x.toUpperCase()));
    });

    const missing = pasted.filter(code => !daySet.has(code));
    const matched = pasted.length - missing.length;
    state.lastBulkMissing = missing;
    resEl.classList.remove('hidden');

    if (!missing.length) {
      if (copyMissBtn) copyMissBtn.classList.add('hidden');
      resEl.innerHTML = `<div class="bulk-ok-banner">✅ ตรงครบ ${matched}/${pasted.length} เคส</div>`;
      return;
    }

    if (copyMissBtn) copyMissBtn.classList.remove('hidden');
    resEl.innerHTML = `
      <div class="bulk-summary" style="margin-bottom:4px;">
        <span>ตรง ${matched}/${pasted.length}</span>
        <span style="color:#DC2626;">ไม่เจอ ${missing.length} เคส</span>
      </div>
      <div class="bulk-missing-list">
        ${missing.map(code => `
          <div class="bulk-miss-item">
            <span>🔴 ${esc(code)}</span>
            <button type="button" class="btn btn-ghost btn-xs" data-miss-copy="${esc(code)}" style="color:#B91C1C;background:#FEE2E2;">ก๊อป</button>
          </div>
        `).join('')}
      </div>
    `;
    resEl.querySelectorAll('[data-miss-copy]').forEach(btn => {
      btn.onclick = () => {
        const c = btn.dataset.missCopy;
        navigator.clipboard.writeText(c).then(() => setStatus(`📋 ก๊อป ${c} แล้ว`)).catch(() => {});
      };
    });
  }

  async function refreshSheet() {
    setStatus('⏳ กำลังโหลดชีท...');
    const res = await sendBg({ type: 'FETCH_ORDER_CAPACITY_CSV', sheetId: state.sheetId, gid: state.gid });
    if (!res || !res.ok) {
      $('list-container').innerHTML = `<div class="error-box">${esc((res && res.error) || 'โหลดชีทไม่สำเร็จ')}</div>`;
      setStatus('❌ โหลดไม่สำเร็จ');
      return;
    }
    const parsed = window.OrderCapacityParser.parseOrderCapacityCsv(res.csv);
    state.dates = parsed.dates || [];
    state.casesByDate = parsed.casesByDate || {};
    state.today = parsed.today || '';
    if (!state.selectedDate || !state.dates.some(d => d.date === state.selectedDate)) {
      if (state.today && state.dates.some(d => d.date === state.today)) state.selectedDate = state.today;
      else state.selectedDate = state.dates.length ? state.dates[state.dates.length - 1].date : '';
    }
    renderDateControls();
    renderList();
    runBulkCompare();
    setStatus(`✅ โหลดแล้ว (${state.dates.length} วัน)`);
  }

  // ---------- TAB 2: XMS -> Orders (Normal & VIP, H=waiting, I=NO) ----------
  function getAspFormRecord() {
    return {
      date: $('asp-date').value.trim(),
      so: $('asp-so').value.trim(),
      deliveryOrder: $('asp-delivery').value.trim(),
      name: $('asp-name').value.trim(),
      phone: $('asp-phone').value.trim(),
      address: $('asp-address').value.trim(),
      postCode: $('asp-postcode').value.trim(),
      status: $('asp-status').value.trim() || 'Waiting confirm date',
      fillOnFile: $('asp-fill').value.trim(),
      model: $('asp-model').value.trim(),
      vip: $('asp-vip').value.trim(),
      type: $('asp-type').value.trim()
    };
  }

  function fillAspForm(rec) {
    $('asp-date').value = rec.date || window.XiaomiAspParser.getTodayDmyBangkok();
    $('asp-so').value = rec.so || '';
    $('asp-delivery').value = rec.deliveryOrder || '';
    $('asp-name').value = rec.name || '';
    $('asp-phone').value = rec.phone || '';
    $('asp-address').value = rec.address || '';
    $('asp-postcode').value = rec.postCode || '';
    $('asp-status').value = rec.status || 'Waiting confirm date';
    $('asp-fill').value = rec.fillOnFile !== undefined ? rec.fillOnFile : 'No';
    $('asp-model').value = rec.model || '';
    $('asp-raw-model').textContent = (rec.rawModel && rec.rawModel !== rec.model) ? `(${rec.rawModel.slice(0, 24)})` : '';
    $('asp-vip').value = rec.vip || '';
    $('asp-vip-banner').classList.toggle('hidden', !(rec.isVip || rec.vip === 'VIP'));
    const selType = $('asp-type');
    if (rec.type && !Array.from(selType.options).some(o => o.value === rec.type)) {
      const opt = document.createElement('option');
      opt.value = rec.type;
      opt.textContent = rec.type;
      selType.appendChild(opt);
    }
    selType.value = rec.type || '';
  }

  async function extractFromXiaomiAsp() {
    $('asp-error').classList.add('hidden');
    $('btn-asp-extract').disabled = true;
    setStatus('⏳ กำลังดึงข้อมูล XMS...');
    const res = await sendBg({ type: 'READ_XIAOMI_ASP_TAB' });
    $('btn-asp-extract').disabled = false;
    if (!res || !res.ok) {
      $('asp-error').textContent = '❌ ' + ((res && res.error) || 'อ่านหน้า XMS ไม่สำเร็จ');
      $('asp-error').classList.remove('hidden');
      setStatus('❌ อ่านหน้า XMS ไม่สำเร็จ');
      return;
    }
    const parsed = window.XiaomiAspParser.parseXiaomiAspOrder(res.text, res.url);
    fillAspForm(parsed);
    if (!parsed.so && !parsed.name) {
      $('asp-error').textContent = '⚠️ ไม่พบข้อมูล Order ในหน้านี้';
      $('asp-error').classList.remove('hidden');
      return;
    }
    setStatus(`✅ ดึง ${parsed.so}${parsed.isVip ? ' (VIP)' : ''} แล้ว`);
  }

  // ---------- TAB 3: Upload Pic Feishu (WHY0De — PCT-Feishu-Chrome-Extension) ----------
  async function refreshFeishuStatus() {
    const el = $('fs-tech-status');
    const res = await sendBg({ type: 'PCT_GET_ACTIVE_CASE' });
    const t = res && res.ok ? res.packet : null;
    const so = t && (t.soNumber || t.so || t.jobId);
    state.activeTechSo = so || '';
    if (!el) return;
    if (so) {
      const cols = Array.isArray(t.cols) ? t.cols : [];
      const pics = cols.filter(c => c && (c.type === 'file' || c.type === 'image' || c.type === 'video')).length;
      const cust = t.customerName || t.customer || '';
      el.classList.add('ready');
      el.textContent = `📌 ${so}${cust ? ' · ' + cust : ''} (${cols.length} ช่อง / ${pics} สื่อ)`;
    } else {
      el.classList.remove('ready');
      el.textContent = 'ยังไม่มีเคส — กด "⚡ ส่งเคสนี้เข้า Extension" ใน Back Office';
    }
  }

  async function importFeishuCaseFromClipboard() {
    try {
      const raw = (await navigator.clipboard.readText() || '').trim();
      let pkt = null;
      if (raw.startsWith('PCT_FEISHU_JOB:')) pkt = JSON.parse(raw.slice('PCT_FEISHU_JOB:'.length));
      else if (raw.startsWith('PCT_FEISHU_AUTOPASTE_V4:')) pkt = JSON.parse(raw.slice('PCT_FEISHU_AUTOPASTE_V4:'.length));
      if (!pkt || !Array.isArray(pkt.cols) || !pkt.cols.length) {
        await refreshFeishuStatus();
        if (state.activeTechSo) return setStatus(`✅ พบเคส ${state.activeTechSo} พร้อมวางแล้ว`);
        return setStatus('⚠️ กด "⚡ ส่งเคสนี้เข้า Extension" ที่หน้า Back Office ก่อน');
      }
      await sendBg({ type: 'PCT_SAVE_ACTIVE_CASE', packet: pkt });
      await refreshFeishuStatus();
      setStatus(`✅ รับเคส ${pkt.soNumber || ''} แล้ว — กด "⚡ โหลดรูป & วางทั้งแถวทีเดียว" ได้เลย`);
    } catch (err) {
      setStatus('⚠️ อ่านคลิปบอร์ดไม่ได้: ' + (err && err.message ? err.message : err));
    }
  }

  // ---------- Tab Switching & Event Wiring ----------
  function switchTab(tab) {
    state.activeTab = tab;
    $('tab-btn-capacity').classList.toggle('active', tab === 'capacity');
    $('tab-btn-asp').classList.toggle('active', tab === 'asp');
    $('tab-btn-feishu').classList.toggle('active', tab === 'feishu');
    $('capacity-controls').classList.toggle('hidden', tab !== 'capacity');
    $('list-container').classList.toggle('hidden', tab !== 'capacity');
    $('asp-view').classList.toggle('hidden', tab !== 'asp');
    $('feishu-view').classList.toggle('hidden', tab !== 'feishu');
    if (tab === 'asp' && !$('asp-date').value) $('asp-date').value = window.XiaomiAspParser.getTodayDmyBangkok();
    if (tab === 'feishu') refreshFeishuStatus();
  }

  $('tab-btn-capacity').onclick = () => switchTab('capacity');
  $('tab-btn-asp').onclick = () => switchTab('asp');
  $('tab-btn-feishu').onclick = () => switchTab('feishu');

  $('btn-open-sheet').onclick = () => chrome.tabs.create({ url: `https://docs.google.com/spreadsheets/d/${state.sheetId}/edit?gid=${state.gid}#gid=${state.gid}` });
  $('btn-refresh').onclick = refreshSheet;
  $('btn-settings').onclick = () => {
    $('inp-sheet-url').value = `https://docs.google.com/spreadsheets/d/${state.sheetId}/edit#gid=${state.gid}`;
    $('settings-box').classList.toggle('hidden');
  };
  $('btn-cancel-settings').onclick = () => $('settings-box').classList.add('hidden');
  $('btn-reset-url').onclick = async () => {
    state.sheetId = DEFAULT_SHEET_ID;
    state.gid = DEFAULT_GID;
    await saveConfig();
    $('settings-box').classList.add('hidden');
    refreshSheet();
  };
  $('btn-save-settings').onclick = async () => {
    const p = parseSheetUrl($('inp-sheet-url').value);
    if (p.sheetId) state.sheetId = p.sheetId;
    if (p.gid) state.gid = p.gid;
    await saveConfig();
    $('settings-box').classList.add('hidden');
    refreshSheet();
  };

  $('btn-prev-date').onclick = () => { const i = getDateIdx(state.selectedDate); if (i > 0) selectDate(state.dates[i - 1].date); };
  $('btn-next-date').onclick = () => { const i = getDateIdx(state.selectedDate); if (i >= 0 && i < state.dates.length - 1) selectDate(state.dates[i + 1].date); };
  $('btn-today-date').onclick = () => { if (state.today && state.dates.some(d => d.date === state.today)) selectDate(state.today); };
  $('inp-date-search').onfocus = () => { state.dateDropdownOpen = true; state.dateQuery = ''; renderDateDropdown(); };
  $('inp-date-search').oninput = () => { state.dateDropdownOpen = true; state.dateQuery = $('inp-date-search').value; renderDateDropdown(); };
  $('inp-date-search').onblur = () => { setTimeout(() => { state.dateDropdownOpen = false; renderDateControls(); }, 180); };
  $('btn-date-toggle').onclick = () => { state.dateDropdownOpen = !state.dateDropdownOpen; state.dateQuery = ''; renderDateDropdown(); };

  $('inp-bulk-so').oninput = runBulkCompare;
  $('btn-bulk-clear').onclick = () => { $('inp-bulk-so').value = ''; runBulkCompare(); };
  $('btn-bulk-copy-miss').onclick = () => {
    if (!state.lastBulkMissing.length) return;
    navigator.clipboard.writeText(state.lastBulkMissing.join('\n'))
      .then(() => setStatus(`📋 ก๊อปที่ไม่เจอ ${state.lastBulkMissing.length} รายการแล้ว`)).catch(() => {});
  };
  $('inp-search').oninput = () => { state.search = $('inp-search').value; renderList(); };
  $('btn-copy-all').onclick = () => {
    const list = getFilteredCases().filter(x => x.hasSo);
    if (!list.length) return setStatus('⚠️ ไม่มีเลข SO');
    navigator.clipboard.writeText(list.map(x => x.so).join('\n'))
      .then(() => setStatus(`📋 ก๊อปทั้งหมด ${list.length} รายการแล้ว`)).catch(() => {});
  };

  $('btn-asp-extract').onclick = extractFromXiaomiAsp;
  $('btn-open-orders').onclick = () => chrome.tabs.create({ url: `https://docs.google.com/spreadsheets/d/${state.sheetId}/edit?gid=${ORDERS_GID}#gid=${ORDERS_GID}` });
  $('btn-asp-clear').onclick = () => { $('asp-error').classList.add('hidden'); fillAspForm({ date: window.XiaomiAspParser.getTodayDmyBangkok() }); };
  $('asp-vip').onchange = () => {
    const isVip = $('asp-vip').value === 'VIP';
    $('asp-vip-banner').classList.toggle('hidden', !isVip);
    if (isVip && $('asp-so').value.trim()) $('asp-delivery').value = $('asp-so').value.trim();
  };
  $('btn-asp-copy-row').onclick = () => {
    const rec = getAspFormRecord();
    if (!rec.so && !rec.name) return setStatus('⚠️ ดึงข้อมูล XMS ก่อน');
    navigator.clipboard.writeText(window.XiaomiAspParser.buildOrdersRowTsv(rec))
      .then(() => setStatus(`📋 Copy ${rec.so || rec.name} (A–N) แล้ว — กด Ctrl+V ได้เลย`)).catch(() => {});
  };
  $('btn-asp-copy-ag').onclick = () => {
    const rec = getAspFormRecord();
    if (!rec.so && !rec.name) return setStatus('⚠️ ดึงข้อมูล XMS ก่อน');
    const ag = window.XiaomiAspParser.buildOrdersRowTsv(rec).split('\t').slice(0, 7).join('\t');
    navigator.clipboard.writeText(ag).then(() => setStatus(`📋 Copy A–G แล้ว`)).catch(() => {});
  };

  $('btn-fs-import-clip').onclick = importFeishuCaseFromClipboard;
  $('btn-fs-paste-row').onclick = async () => {
    const res = await sendBg({ type: 'PCT_TRIGGER_FEISHU_PASTE' });
    if (res && res.ok) setStatus('🎯 คลิก 1 ครั้งที่เซลล์แรกในแถว Feishu เพื่อเริ่มวาง');
    else setStatus('⚠️ ' + ((res && res.error) || 'เปิดชีท Feishu (WHY0De) ก่อน'));
  };
  $('btn-fs-toggle-tech-panel').onclick = async () => {
    const res = await sendBg({ type: 'PCT_TOGGLE_TECH_PANEL' });
    if (res && res.ok) setStatus('✅ สลับแผงลอย Feishu แล้ว');
    else setStatus('⚠️ ' + ((res && res.error) || 'เปิดชีท Feishu ก่อน'));
  };
  $('btn-fs-copy-so').onclick = () => {
    if (!state.activeTechSo) return setStatus('⚠️ ยังไม่มีเคส');
    navigator.clipboard.writeText(state.activeTechSo).then(() => setStatus(`📋 ก๊อป ${state.activeTechSo} แล้ว`)).catch(() => {});
  };
  $('btn-fs-tech-clear').onclick = async () => {
    await sendBg({ type: 'PCT_CLEAR_ACTIVE_CASE' });
    await refreshFeishuStatus();
    setStatus('🧹 ล้างเคสแล้ว');
  };
  $('btn-fs-open-admin').onclick = () => chrome.tabs.create({ url: 'https://thadaaaaaaa.github.io/PCT-Technician888/admin.html' });
  $('btn-fs-open-why0de').onclick = () => chrome.tabs.create({ url: 'https://mi-p.feishu.cn/sheets/ByETsEvWuhIPVRtSu7McB3TWnTg?sheet=WHY0De' });

  if (chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.pctActiveCase) refreshFeishuStatus();
    });
  }

  (async function init() {
    await loadConfig();
    await refreshSheet();
    await refreshFeishuStatus();
  })();
})();
