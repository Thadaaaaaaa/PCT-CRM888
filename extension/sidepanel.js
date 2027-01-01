/**
 * Order Capacity Checker — Chrome Side Panel UI Logic
 */
(function () {
  'use strict';

  const DEFAULT_SHEET_ID = '1yLyOaIkjQs88BKud9b5lYWY05jiZ6TrIg35Pgz4afNk';
  const DEFAULT_GID = '1526247490';
  const ORDERS_GID = '1795528665';
  const STORAGE_KEY_CONFIG = 'oc_sheet_config_v1';
  const STORAGE_KEY_CHECKS = 'oc_case_checks_v1';

  const $ = (id) => document.getElementById(id);

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const state = {
    activeTab: 'capacity', // 'capacity' | 'asp'
    sheetId: DEFAULT_SHEET_ID,
    gid: DEFAULT_GID,
    loading: false,
    error: '',
    needAuth: false,
    fetchedAt: '',
    today: '',
    dates: [],
    vehicles: [],
    casesByDate: {},
    selectedDate: '',
    selectedVehicle: '',
    sortBy: 'period',    // 'period' | 'vehicle' | 'so'
    filter: 'all',       // 'all' | 'unchecked'
    search: '',
    checks: {},          // { [sheetId + '|' + date]: { [caseId]: true } }
    expandedId: '',
    lastCopiedId: '',
    dateDropdownOpen: false,
    dateQuery: '',
    dateHighlightIdx: 0
  };

  function setStatus(msg) {
    $('status-bar').textContent = msg;
  }

  function getSheetUrl() {
    return `https://docs.google.com/spreadsheets/d/${state.sheetId}/edit?gid=${state.gid}#gid=${state.gid}`;
  }

  function getCheckBucketKey(date) {
    return `${state.sheetId}|${date || state.selectedDate}`;
  }

  function getCurrentDateChecks() {
    return state.checks[getCheckBucketKey(state.selectedDate)] || {};
  }

  async function loadSavedState() {
    const data = await chrome.storage.local.get([STORAGE_KEY_CONFIG, STORAGE_KEY_CHECKS]);
    if (data[STORAGE_KEY_CONFIG]) {
      state.sheetId = data[STORAGE_KEY_CONFIG].sheetId || DEFAULT_SHEET_ID;
      state.gid = data[STORAGE_KEY_CONFIG].gid || DEFAULT_GID;
    }
    if (data[STORAGE_KEY_CHECKS] && typeof data[STORAGE_KEY_CHECKS] === 'object') {
      state.checks = data[STORAGE_KEY_CHECKS];
    }
  }

  async function saveConfig() {
    await chrome.storage.local.set({
      [STORAGE_KEY_CONFIG]: { sheetId: state.sheetId, gid: state.gid }
    });
  }

  async function saveChecks() {
    await chrome.storage.local.set({ [STORAGE_KEY_CHECKS]: state.checks });
  }

  function sendBg(msg) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(msg, (resp) => {
        if (chrome.runtime.lastError) {
          resolve({ ok: false, error: chrome.runtime.lastError.message });
        } else {
          resolve(resp || { ok: false, error: 'ไม่ได้รับการตอบกลับจาก Background' });
        }
      });
    });
  }

  function pickDefaultDate(parsed) {
    if (state.selectedDate && parsed.dates.some(d => d.date === state.selectedDate)) {
      return state.selectedDate;
    }
    if (parsed.today && parsed.dates.some(d => d.date === parsed.today)) {
      return parsed.today;
    }
    if (parsed.today) {
      const latestUpToToday = parsed.dates.find(d => d.date <= parsed.today && d.count > 0);
      if (latestUpToToday) return latestUpToToday.date;
    }
    const latestWithCases = parsed.dates.find(d => d.count > 0);
    if (latestWithCases) return latestWithCases.date;
    return parsed.dates.length ? parsed.dates[0].date : '';
  }

  async function refreshSheet() {
    state.loading = true;
    state.error = '';
    state.needAuth = false;
    $('btn-refresh').disabled = true;
    setStatus('⏳ กำลังดึงข้อมูลล่าสุดจาก Google Sheet (Order Capacity)...');
    renderList();

    const res = await sendBg({
      type: 'FETCH_ORDER_CAPACITY_CSV',
      sheetId: state.sheetId,
      gid: state.gid
    });

    state.loading = false;
    $('btn-refresh').disabled = false;

    if (!res || !res.ok) {
      state.error = (res && res.error) || 'โหลดข้อมูลไม่สำเร็จ';
      state.needAuth = !!(res && res.needAuth);
      setStatus('❌ ' + state.error);
      renderAll();
      return;
    }

    const parsed = window.OrderCapacityParser.parseOrderCapacityCsv(res.csv);
    state.dates = parsed.dates;
    state.vehicles = parsed.vehicles;
    state.casesByDate = parsed.casesByDate;
    state.today = parsed.today;
    state.fetchedAt = res.fetchedAt || '';
    state.selectedDate = pickDefaultDate(parsed);
    state.expandedId = '';

    const curCount = (state.casesByDate[state.selectedDate] || []).length;
    const label = window.OrderCapacityParser.formatDateLabel(state.selectedDate);
    setStatus(`✅ โหลดล่าสุดสำเร็จ • ${label || '-'} (${curCount} เคส)`);
    renderAll();
  }

  function getSortedAndFilteredCases() {
    const rawList = (state.casesByDate[state.selectedDate] || []).slice();
    const dateChecks = getCurrentDateChecks();
    const q = String(state.search || '').trim().toLowerCase();

    if (state.sortBy === 'vehicle') {
      rawList.sort((a, b) =>
        (a.vehicleColIdx - b.vehicleColIdx) ||
        (a.periodOrder - b.periodOrder) ||
        (a.rowIdx - b.rowIdx) ||
        (a.soIdxInCell - b.soIdxInCell)
      );
    } else if (state.sortBy === 'so') {
      rawList.sort((a, b) => String(a.so || '').localeCompare(String(b.so || '')));
    } else {
      rawList.sort((a, b) =>
        (a.periodOrder - b.periodOrder) ||
        (a.vehicleColIdx - b.vehicleColIdx) ||
        (a.rowIdx - b.rowIdx) ||
        (a.soIdxInCell - b.soIdxInCell)
      );
    }

    // Assign sequence number in current sort order before filtering
    const numbered = rawList.map((item, idx) => ({
      item,
      seq: idx + 1,
      checked: !!dateChecks[item.id]
    }));

    return numbered.filter(({ item, checked }) => {
      if (state.selectedVehicle && item.vehicle !== state.selectedVehicle) return false;
      if (state.filter === 'unchecked' && checked) return false;
      if (q) {
        const hay = `${item.so} ${item.customer} ${item.vehicle} ${item.phone} ${item.period} ${item.unitType} ${item.productType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function getDateDisplayValue(isoDate) {
    const item = state.dates.find(d => d.date === isoDate);
    if (!item) return '';
    const tag = item.date === state.today ? ' ★วันนี้' : '';
    return `${item.label}${tag} (${item.count} เคส)`;
  }

  function dateMatchesQuery(d, rawQ) {
    const q = String(rawQ || '').trim().toLowerCase();
    if (!q) return true;
    const m = d.date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return d.label.toLowerCase().includes(q) || d.date.includes(q);
    const yyyy = m[1], mm = m[2], dd = m[3];
    const yy = yyyy.slice(-2);
    const beYear = String(Number(yyyy) + 543);
    const beShort = beYear.slice(-2);
    const dNum = String(Number(dd));
    const mNum = String(Number(mm));
    const hay = [
      `${dd}/${mm}/${yyyy}`,
      `${dNum}/${mNum}/${yyyy}`,
      `${dd}/${mm}/${yy}`,
      `${dNum}/${mNum}/${yy}`,
      `${dd}/${mm}/${beYear}`,
      `${dNum}/${mNum}/${beYear}`,
      `${dd}/${mm}/${beShort}`,
      `${dd}-${mm}-${yyyy}`,
      `${yyyy}-${mm}-${dd}`,
      `${mNum}/${dNum}/${yy}`,
      `${mm}/${dd}/${yyyy}`,
      d.date === state.today ? 'วันนี้ today' : ''
    ].join(' ').toLowerCase();
    return hay.includes(q);
  }

  function getFilteredDateOptions() {
    return state.dates.filter(d => dateMatchesQuery(d, state.dateQuery));
  }

  function selectDate(isoDate) {
    if (!isoDate || !state.dates.some(d => d.date === isoDate)) return;
    state.selectedDate = isoDate;
    state.selectedVehicle = '';
    state.expandedId = '';
    state.lastCopiedId = '';
    state.dateDropdownOpen = false;
    state.dateQuery = '';
    const cnt = (state.casesByDate[state.selectedDate] || []).length;
    const label = window.OrderCapacityParser.formatDateLabel(state.selectedDate);
    setStatus(`📅 แสดงวันที่ ${label} (${cnt} เคส)`);
    renderAll();
    if (typeof runBulkCompare === 'function') runBulkCompare();
  }

  function renderDateDropdown() {
    const dd = $('date-dropdown');
    if (!state.dateDropdownOpen) {
      dd.classList.add('hidden');
      return;
    }
    dd.classList.remove('hidden');
    const opts = getFilteredDateOptions();
    if (!opts.length) {
      dd.innerHTML = `<div class="date-opt-empty">ไม่พบวันที่ตรงกับ "${esc(state.dateQuery)}"</div>`;
      return;
    }
    if (state.dateHighlightIdx >= opts.length) state.dateHighlightIdx = 0;
    if (state.dateHighlightIdx < 0) state.dateHighlightIdx = 0;

    dd.innerHTML = opts.map((d, idx) => {
      const isSel = d.date === state.selectedDate;
      const isHi = idx === state.dateHighlightIdx;
      const tag = d.date === state.today ? ' ★วันนี้' : '';
      return `
        <div class="date-opt ${isSel ? 'selected' : ''} ${isHi ? 'highlighted' : ''}" data-date="${esc(d.date)}" data-idx="${idx}" role="option">
          <span>${esc(d.label)}${tag}</span>
          <span class="date-opt-count ${d.count > 0 ? 'has-cases' : ''}">${d.count} เคส</span>
        </div>`;
    }).join('');

    dd.querySelectorAll('.date-opt').forEach(el => {
      el.onmousedown = (e) => {
        e.preventDefault();
        selectDate(el.dataset.date);
        $('inp-date-search').blur();
      };
    });

    const activeEl = dd.querySelector('.date-opt.highlighted') || dd.querySelector('.date-opt.selected');
    if (activeEl) activeEl.scrollIntoView({ block: 'nearest' });
  }

  function renderDropdowns() {
    const dateInp = $('inp-date-search');
    if (!state.dateDropdownOpen) {
      dateInp.value = state.selectedDate ? getDateDisplayValue(state.selectedDate) : '';
    }
    renderDateDropdown();

    // Update prev / next / today button states (state.dates is sorted newest -> oldest)
    const curIdx = state.dates.findIndex(d => d.date === state.selectedDate);
    $('btn-prev-date').disabled = curIdx < 0 || curIdx >= state.dates.length - 1;
    $('btn-next-date').disabled = curIdx <= 0;
    $('btn-today-date').disabled = !state.today || !state.dates.some(d => d.date === state.today);

    const selVeh = $('sel-vehicle');
    const curCases = state.casesByDate[state.selectedDate] || [];
    const countsByVeh = {};
    curCases.forEach(c => { countsByVeh[c.vehicle] = (countsByVeh[c.vehicle] || 0) + 1; });
    selVeh.innerHTML = `<option value="">🚚 ทุกคัน (${curCases.length})</option>` +
      state.vehicles.map(v => {
        const cnt = countsByVeh[v] || 0;
        return `<option value="${esc(v)}" ${v === state.selectedVehicle ? 'selected' : ''}>${esc(v)} (${cnt})</option>`;
      }).join('');
  }

  function renderProgress() {
    const allForDate = state.casesByDate[state.selectedDate] || [];
    const dateChecks = getCurrentDateChecks();
    const total = allForDate.length;
    const checked = allForDate.filter(c => !!dateChecks[c.id]).length;
    const pct = total > 0 ? Math.round((checked / total) * 100) : 0;
    const allDone = total > 0 && checked === total;

    const label = window.OrderCapacityParser.formatDateLabel(state.selectedDate);
    $('header-sub').textContent = label
      ? `วันที่ ${label} • เช็คแล้ว ${checked}/${total} เคส`
      : 'ตรวจสอบเคสเรียงลำดับตามวันที่';

    $('progress-card').classList.toggle('done', allDone);
    $('progress-text').textContent = allDone
      ? `🎉 เช็คครบทั้ง ${total} เคสแล้ว!`
      : `📋 เช็คแล้ว ${checked} / ${total} เคส (${pct}%)`;
    $('progress-fill').style.width = `${pct}%`;

    $('flt-all').textContent = `ทั้งหมด (${total})`;
    $('flt-unchecked').textContent = `ยังไม่เช็ค (${total - checked})`;
    $('flt-all').classList.toggle('active', state.filter === 'all');
    $('flt-unchecked').classList.toggle('active', state.filter === 'unchecked');
    $('btn-clear-checks').classList.toggle('hidden', checked === 0);

    document.querySelectorAll('.sort-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.sort === state.sortBy);
    });
  }

  function renderList() {
    const box = $('list-container');

    if (state.loading && !state.dates.length) {
      box.innerHTML = `<div class="empty-state">⏳ กำลังดึงข้อมูลจากแท็บ Order Capacity...</div>`;
      return;
    }

    if (state.error) {
      box.innerHTML = `
        <div class="error-box">
          <div><strong>❌ โหลดข้อมูลไม่สำเร็จ</strong></div>
          <div>${esc(state.error)}</div>
          <div class="row">
            ${state.needAuth ? `<button id="btn-err-open" class="btn btn-pri btn-sm">📊 เปิดไฟล์ Google Sheet เพื่อล็อกอิน</button>` : ''}
            <button id="btn-err-retry" class="btn btn-suc btn-sm">🔄 ลองโหลดใหม่</button>
          </div>
        </div>`;
      if ($('btn-err-open')) $('btn-err-open').onclick = () => chrome.tabs.create({ url: getSheetUrl() });
      if ($('btn-err-retry')) $('btn-err-retry').onclick = refreshSheet;
      return;
    }

    const rows = getSortedAndFilteredCases();
    const totalForDate = (state.casesByDate[state.selectedDate] || []).length;

    if (!rows.length) {
      box.innerHTML = `<div class="empty-state">${totalForDate === 0 ? '📭 ไม่มีเคสในวันที่เลือก' : '🔍 ไม่พบเคสตามตัวกรองที่เลือก'}</div>`;
      return;
    }

    box.innerHTML = rows.map(({ item, seq, checked }) => {
      const isExpanded = state.expandedId === item.id;
      const isCopied = state.lastCopiedId === item.id;
      const periodBadge = item.period === 'Morning'
        ? '<span class="badge b-amber">🌅 เช้า</span>'
        : (item.period === 'Afternoon'
            ? '<span class="badge b-blue">☀️ บ่าย</span>'
            : `<span class="badge b-gray">${esc(item.period)}</span>`);

      return `
        <article class="case-card ${checked ? 'checked' : ''} ${isCopied ? 'copied' : ''}">
          <div class="case-top">
            <input type="checkbox" class="case-chk" data-id="${esc(item.id)}" ${checked ? 'checked' : ''} />
            <div class="case-main">
              <div class="row" style="margin-bottom:4px;">
                <span class="seq-num">#${seq}</span>
                ${periodBadge}
                <span class="badge b-gray">🚚 ${esc(item.vehicle)}</span>
                ${item.unitType ? `<span class="badge b-purple">${esc(item.unitType)}</span>` : ''}
                ${item.multiInCell ? '<span class="badge b-amber" title="ช่องนี้ในชีทมีหลายเลข SO">หลาย SO</span>' : ''}
              </div>
              <div class="row between">
                <button class="so-btn" data-id="${esc(item.id)}" data-so="${esc(item.so)}" title="คลิกเพื่อก๊อปปี้เลข SO ไป Ctrl+F ใน Feishu">
                  📋 ${esc(item.so)}
                </button>
                <button class="btn btn-ghost btn-xs exp-btn" data-id="${esc(item.id)}">
                  ${isExpanded ? '▲ ซ่อน' : '▾ ดูเต็ม'}
                </button>
              </div>
              <div class="cust-line">👤 ${esc(item.customer || '-')}</div>
            </div>
          </div>
          ${isExpanded ? `
            <div class="detail-box">
              <div class="row" style="gap:10px;color:#475569;margin-bottom:4px;">
                ${item.phone ? `<span>📞 ${esc(item.phone)}</span>` : ''}
                ${item.expectedTime ? `<span>🕒 ${esc(item.expectedTime)}</span>` : ''}
                <span>📍 แถว ${item.rowIdx}</span>
              </div>
              ${item.productType ? `<div style="font-weight:700;color:#0F4C81;margin-bottom:4px;">❄️ ${esc(item.productType)}</div>` : ''}
              <div class="raw-text">${esc(item.rawText)}</div>
            </div>` : ''}
        </article>`;
    }).join('');

    box.querySelectorAll('.case-chk').forEach(chk => {
      chk.onchange = async () => {
        const key = getCheckBucketKey(state.selectedDate);
        if (!state.checks[key]) state.checks[key] = {};
        if (chk.checked) state.checks[key][chk.dataset.id] = true;
        else delete state.checks[key][chk.dataset.id];
        await saveChecks();
        renderProgress();
        renderList();
      };
    });

    box.querySelectorAll('.so-btn').forEach(btn => {
      btn.onclick = async () => {
        const so = btn.dataset.so || '';
        const id = btn.dataset.id || '';
        if (so && so !== '(ไม่มีเลข SO)') {
          try {
            await navigator.clipboard.writeText(so);
            state.lastCopiedId = id;
            setStatus(`📋 คัดลอก ${so} แล้ว! กด Ctrl+F วางค้นหาใน Feishu ได้เลย`);
            renderList();
          } catch (_) {
            setStatus('⚠️ คัดลอกไม่สำเร็จ กรุณาลองอีกครั้ง');
          }
        }
      };
    });

    box.querySelectorAll('.exp-btn').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.id || '';
        state.expandedId = (state.expandedId === id) ? '' : id;
        renderList();
      };
    });
  }

  function renderAll() {
    renderDropdowns();
    renderProgress();
    renderList();
  }

  // Wire static UI controls
  $('btn-open-sheet').onclick = () => chrome.tabs.create({ url: getSheetUrl() });
  $('btn-refresh').onclick = refreshSheet;

  $('btn-settings').onclick = () => {
    const box = $('settings-box');
    const opening = box.classList.contains('hidden');
    if (opening) $('inp-sheet-url').value = getSheetUrl();
    box.classList.toggle('hidden', !opening);
  };
  $('btn-cancel-settings').onclick = () => $('settings-box').classList.add('hidden');
  $('btn-reset-url').onclick = () => {
    $('inp-sheet-url').value = `https://docs.google.com/spreadsheets/d/${DEFAULT_SHEET_ID}/edit?gid=${DEFAULT_GID}#gid=${DEFAULT_GID}`;
  };
  $('btn-save-settings').onclick = async () => {
    const parsed = window.OrderCapacityParser.parseSheetUrl($('inp-sheet-url').value);
    if (!parsed.sheetId) {
      setStatus('⚠️ ลิงก์ไม่ถูกต้อง กรุณาวางลิงก์ Google Sheets เต็มๆ');
      return;
    }
    state.sheetId = parsed.sheetId;
    state.gid = parsed.gid || '0';
    state.selectedDate = '';
    state.selectedVehicle = '';
    await saveConfig();
    $('settings-box').classList.add('hidden');
    await refreshSheet();
  };

  // Date Combobox events (type to search, arrows + Enter, prev/next/today)
  const dateInp = $('inp-date-search');
  dateInp.onfocus = () => {
    state.dateDropdownOpen = true;
    state.dateQuery = '';
    const curIdx = state.dates.findIndex(d => d.date === state.selectedDate);
    state.dateHighlightIdx = curIdx >= 0 ? curIdx : 0;
    dateInp.value = '';
    renderDateDropdown();
  };
  dateInp.oninput = () => {
    state.dateDropdownOpen = true;
    state.dateQuery = dateInp.value;
    state.dateHighlightIdx = 0;
    renderDateDropdown();
  };
  dateInp.onkeydown = (e) => {
    if (!state.dateDropdownOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        state.dateDropdownOpen = true;
        renderDateDropdown();
        e.preventDefault();
      }
      return;
    }
    const opts = getFilteredDateOptions();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (opts.length) {
        state.dateHighlightIdx = (state.dateHighlightIdx + 1) % opts.length;
        renderDateDropdown();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (opts.length) {
        state.dateHighlightIdx = (state.dateHighlightIdx - 1 + opts.length) % opts.length;
        renderDateDropdown();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (opts.length) {
        const pick = opts[state.dateHighlightIdx] || opts[0];
        selectDate(pick.date);
        dateInp.blur();
      }
    } else if (e.key === 'Escape') {
      state.dateDropdownOpen = false;
      state.dateQuery = '';
      dateInp.value = getDateDisplayValue(state.selectedDate);
      renderDateDropdown();
      dateInp.blur();
    }
  };
  dateInp.onblur = () => {
    setTimeout(() => {
      if (state.dateDropdownOpen) {
        state.dateDropdownOpen = false;
        state.dateQuery = '';
        dateInp.value = getDateDisplayValue(state.selectedDate);
        renderDateDropdown();
      }
    }, 120);
  };

  $('btn-date-toggle').onmousedown = (e) => {
    e.preventDefault();
    if (state.dateDropdownOpen) {
      state.dateDropdownOpen = false;
      state.dateQuery = '';
      dateInp.value = getDateDisplayValue(state.selectedDate);
      renderDateDropdown();
      dateInp.blur();
    } else {
      dateInp.focus();
    }
  };

  $('btn-prev-date').onclick = () => {
    const curIdx = state.dates.findIndex(d => d.date === state.selectedDate);
    if (curIdx >= 0 && curIdx < state.dates.length - 1) {
      selectDate(state.dates[curIdx + 1].date);
    }
  };

  $('btn-next-date').onclick = () => {
    const curIdx = state.dates.findIndex(d => d.date === state.selectedDate);
    if (curIdx > 0) {
      selectDate(state.dates[curIdx - 1].date);
    }
  };

  $('btn-today-date').onclick = () => {
    if (state.today && state.dates.some(d => d.date === state.today)) {
      selectDate(state.today);
    }
  };

  $('sel-vehicle').onchange = () => {
    state.selectedVehicle = $('sel-vehicle').value;
    renderList();
  };

  $('flt-all').onclick = () => {
    state.filter = 'all';
    renderProgress();
    renderList();
  };

  $('flt-unchecked').onclick = () => {
    state.filter = 'unchecked';
    renderProgress();
    renderList();
  };

  document.querySelectorAll('.sort-btn').forEach(btn => {
    btn.onclick = () => {
      state.sortBy = btn.dataset.sort;
      renderProgress();
      renderList();
    };
  });

  $('inp-search').oninput = () => {
    state.search = $('inp-search').value;
    renderList();
  };

  $('btn-copy-all').onclick = async () => {
    const rows = getSortedAndFilteredCases().filter(r => r.item.hasSo);
    if (!rows.length) {
      setStatus('⚠️ ไม่มีเลข SO ให้คัดลอก');
      return;
    }
    const text = rows.map(r => r.item.so).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setStatus(`📋 คัดลอกเลข SO ทั้งหมด ${rows.length} รายการ (เรียงตามลำดับปัจจุบัน) แล้ว`);
    } catch (_) {
      setStatus('⚠️ คัดลอกไม่สำเร็จ');
    }
  };

  $('btn-clear-checks').onclick = async () => {
    const key = getCheckBucketKey(state.selectedDate);
    delete state.checks[key];
    await saveChecks();
    setStatus(`🧹 ล้างติ๊กของวันที่ ${window.OrderCapacityParser.formatDateLabel(state.selectedDate)} แล้ว`);
    renderProgress();
    renderList();
  };

  function switchTab(tab) {
    state.activeTab = tab;
    const isCap = tab === 'capacity';
    const isAsp = tab === 'asp';
    const isFs = tab === 'feishu';
    $('tab-btn-capacity').classList.toggle('active', isCap);
    $('tab-btn-asp').classList.toggle('active', isAsp);
    $('tab-btn-feishu').classList.toggle('active', isFs);
    $('capacity-controls').classList.toggle('hidden', !isCap);
    $('list-container').classList.toggle('hidden', !isCap);
    $('asp-view').classList.toggle('hidden', !isAsp);
    $('feishu-view').classList.toggle('hidden', !isFs);
    if (isAsp) {
      $('header-sub').textContent = 'ดึงข้อมูลจาก XMS (ปกติ/VIP) → วางแท็บ Orders (A–N)';
      if (!$('asp-date').value) {
        $('asp-date').value = window.XiaomiAspParser.getTodayDmyBangkok();
      }
    } else if (isFs) {
      $('header-sub').textContent = 'วางแถว Feishu: CRM (837dc7) & ช่าง (WHY0De)';
      refreshFeishuStatus();
    } else {
      renderProgress();
    }
  }

  function getAspFormRecord() {
    return {
      date: $('asp-date').value.trim(),
      so: $('asp-so').value.trim(),
      deliveryOrder: $('asp-delivery').value.trim(),
      name: $('asp-name').value.trim(),
      phone: $('asp-phone').value.trim(),
      address: $('asp-address').value.trim(),
      postCode: $('asp-postcode').value.trim(),
      status: $('asp-status') ? $('asp-status').value.trim() : 'waiting',
      fillOnFile: $('asp-fill') ? $('asp-fill').value.trim() : 'NO',
      model: $('asp-model').value.trim(),
      vip: $('asp-vip') ? $('asp-vip').value.trim() : '',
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
    if ($('asp-status')) $('asp-status').value = rec.status || 'waiting';
    if ($('asp-fill')) $('asp-fill').value = rec.fillOnFile !== undefined ? rec.fillOnFile : 'NO';
    $('asp-model').value = rec.model || '';
    $('asp-raw-model').textContent = (rec.rawModel && rec.rawModel !== rec.model) ? `(${rec.rawModel.slice(0, 26)})` : '';
    if ($('asp-vip')) $('asp-vip').value = rec.vip || '';
    if ($('asp-vip-banner')) $('asp-vip-banner').classList.toggle('hidden', !(rec.isVip || rec.vip === 'VIP'));
    const selType = $('asp-type');
    if (rec.type && !Array.from(selType.options).some(o => o.value === rec.type)) {
      const opt = document.createElement('option');
      opt.value = rec.type;
      opt.textContent = rec.type;
      selType.appendChild(opt);
    }
    selType.value = rec.type || '';
  }

  if ($('asp-vip')) {
    $('asp-vip').onchange = () => {
      const isVip = $('asp-vip').value === 'VIP';
      if ($('asp-vip-banner')) $('asp-vip-banner').classList.toggle('hidden', !isVip);
      if (isVip && $('asp-so').value.trim()) {
        $('asp-delivery').value = $('asp-so').value.trim();
      }
    };
  }

  // ---------- Bulk Order Compare (Capacity Tab) ----------
  let lastBulkMissing = [];
  function parsePastedOrderNumbers(raw) {
    const text = String(raw || '');
    const astMatches = text.match(/\bASTH\d{10,20}\b/gi) || [];
    const seen = new Set();
    const out = [];
    astMatches.forEach(m => {
      const code = m.toUpperCase();
      if (!seen.has(code)) { seen.add(code); out.push(code); }
    });
    // Fallback: if user pasted non-ASTH order numbers (10-20 digits per line)
    if (!out.length) {
      text.split(/[\r\n,\t; ]+/).map(s => s.trim()).forEach(tok => {
        if (/^[A-Z0-9_-]{8,24}$/i.test(tok) && /\d{6,}/.test(tok)) {
          const code = tok.toUpperCase();
          if (!seen.has(code)) { seen.add(code); out.push(code); }
        }
      });
    }
    return out;
  }

  function runBulkCompare() {
    const box = $('bulk-compare-box');
    const resEl = $('bulk-result');
    const copyMissBtn = $('btn-bulk-copy-miss');
    if (!box || box.classList.contains('hidden') || !resEl) return;

    const pasted = parsePastedOrderNumbers($('inp-bulk-so') ? $('inp-bulk-so').value : '');
    if (!pasted.length) {
      resEl.classList.add('hidden');
      resEl.innerHTML = '';
      if (copyMissBtn) copyMissBtn.classList.add('hidden');
      lastBulkMissing = [];
      return;
    }

    const dayCases = (state.casesByDate && state.casesByDate[state.selectedDate]) || [];
    const daySet = new Set();
    dayCases.forEach(c => {
      if (c && c.so) daySet.add(String(c.so).trim().toUpperCase());
      const rawTxt = String((c && c.rawText) || '');
      (rawTxt.match(/\bASTH\d{10,20}\b/gi) || []).forEach(x => daySet.add(x.toUpperCase()));
    });

    const missing = pasted.filter(code => !daySet.has(code));
    const matchedCount = pasted.length - missing.length;
    lastBulkMissing = missing;

    const dateLbl = window.OrderCapacityParser.formatDateLabel(state.selectedDate) || state.selectedDate || '-';
    resEl.classList.remove('hidden');

    if (!missing.length) {
      if (copyMissBtn) copyMissBtn.classList.add('hidden');
      resEl.innerHTML = `<div class="bulk-ok-banner">✅ ตรงทั้งหมด ${matchedCount}/${pasted.length} เคส (วันที่ ${esc(dateLbl)})</div>`;
      return;
    }

    if (copyMissBtn) copyMissBtn.classList.remove('hidden');
    resEl.innerHTML = `
      <div class="bulk-summary" style="margin-bottom:5px;">
        <span>วันที่ ${esc(dateLbl)}: ตรง ${matchedCount}/${pasted.length}</span>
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
        navigator.clipboard.writeText(c).then(() => setStatus(`📋 ก๊อปเลขที่ไม่เจอ: ${c}`)).catch(() => {});
      };
    });
  }

  if ($('btn-bulk-toggle')) {
    $('btn-bulk-toggle').onclick = () => {
      const box = $('bulk-compare-box');
      if (!box) return;
      box.classList.toggle('hidden');
      if (!box.classList.contains('hidden')) {
        $('inp-bulk-so')?.focus();
        runBulkCompare();
      }
    };
  }
  if ($('inp-bulk-so')) $('inp-bulk-so').oninput = runBulkCompare;
  if ($('btn-bulk-clear')) {
    $('btn-bulk-clear').onclick = () => {
      if ($('inp-bulk-so')) $('inp-bulk-so').value = '';
      runBulkCompare();
    };
  }
  if ($('btn-bulk-copy-miss')) {
    $('btn-bulk-copy-miss').onclick = () => {
      if (!lastBulkMissing.length) return;
      navigator.clipboard.writeText(lastBulkMissing.join('\n'))
        .then(() => setStatus(`📋 ก๊อปปี้เลข Order ที่ไม่เจอ ${lastBulkMissing.length} รายการแล้ว`))
        .catch(() => setStatus('⚠️ คัดลอกไม่สำเร็จ'));
    };
  }

  async function refreshFeishuStatus() {
    const crmEl = $('fs-crm-status');
    const techEl = $('fs-tech-status');
    const [crmRes, techRes] = await Promise.all([
      sendBg({ type: 'GET_FEISHU_CRM_ROW' }),
      sendBg({ type: 'PCT_GET_ACTIVE_CASE' })
    ]);
    const c = crmRes && crmRes.ok ? crmRes.caseData : null;
    if (crmEl) {
      if (c && c.so) {
        crmEl.classList.add('ready');
        crmEl.textContent = `✅ พร้อมวาง: ${c.so}${c.customerName ? ' · ' + c.customerName : ''}`;
      } else {
        crmEl.classList.remove('ready');
        crmEl.textContent = 'ยังไม่มีเคสที่ส่งมาจากหน้า PCT-CRM';
      }
    }
    const t = techRes && techRes.ok ? techRes.packet : null;
    if (techEl) {
      const soCode = t && (t.soNumber || t.so || t.jobId);
      if (soCode) {
        const cust = t.customer || t.customerName || '';
        const colCnt = Array.isArray(t.columns) ? t.columns.length : 0;
        const picCnt = Array.isArray(t.columns) ? t.columns.filter(x => x && (x.type === 'image' || x.type === 'images' || x.type === 'video')).length : 0;
        techEl.classList.add('ready');
        techEl.textContent = `✅ พร้อมอัปโหลด: ${soCode}${cust ? ' · ' + cust : ''} (${colCnt} ช่อง / ${picCnt} ช่องสื่อ)`;
      } else {
        techEl.classList.remove('ready');
        techEl.textContent = 'ยังไม่มีเคส — กดปุ่ม "⚡ ส่งเคสนี้เข้า Extension" ในหน้าหลังบ้านช่าง (admin.html)';
      }
    }
  }

  // Live auto-refresh when admin.html or PCT-CRM pushes a case!
  if (chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && (changes.pctActiveCase || changes.pct_feishu_crm_case_v2)) {
        refreshFeishuStatus();
      }
    });
  }

  async function extractFromXiaomiAsp() {
    const errBox = $('asp-error');
    errBox.classList.add('hidden');
    $('btn-asp-extract').disabled = true;
    setStatus('⏳ กำลังอ่านข้อมูลจากหน้า Xiaomi ASP...');

    const res = await sendBg({ type: 'READ_XIAOMI_ASP_TAB' });
    $('btn-asp-extract').disabled = false;

    if (!res || !res.ok) {
      const msg = (res && res.error) || 'อ่านหน้า Xiaomi ASP ไม่สำเร็จ';
      errBox.textContent = '❌ ' + msg;
      errBox.classList.remove('hidden');
      setStatus('❌ ' + msg);
      return;
    }

    const parsed = window.XiaomiAspParser.parseXiaomiAspOrder(res.text, res.url);
    fillAspForm(parsed);

    if (!parsed.so && !parsed.deliveryOrder && !parsed.name) {
      const msg = 'ไม่พบข้อมูล Service Order บนหน้านี้ (กรุณาเปิดหน้า Service Order Details ให้โหลดเสร็จก่อนครับ)';
      errBox.textContent = '⚠️ ' + msg;
      errBox.classList.remove('hidden');
      setStatus('⚠️ ' + msg);
      return;
    }

    setStatus(`✅ ดึงเคส ${parsed.so || '-'} เรียบร้อย! ตรวจความถูกต้องแล้วกด Copy ทั้งแถวได้เลย`);
  }

  $('tab-btn-capacity').onclick = () => switchTab('capacity');
  $('tab-btn-asp').onclick = () => switchTab('asp');
  $('tab-btn-feishu').onclick = () => switchTab('feishu');

  $('btn-fs-crm-clear').onclick = async () => {
    await sendBg({ type: 'CLEAR_FEISHU_CRM_ROW' });
    await refreshFeishuStatus();
    setStatus('🧹 ล้างเคส CRM Feishu แล้ว');
  };
  $('btn-fs-tech-clear').onclick = async () => {
    await sendBg({ type: 'PCT_CLEAR_ACTIVE_CASE' });
    await refreshFeishuStatus();
    setStatus('🧹 ล้างเคสช่าง Feishu แล้ว');
  };
  $('btn-fs-open-crm').onclick = () => chrome.tabs.create({ url: 'https://thadaaaaaaa.github.io/PCT-CRM888/' });
  $('btn-fs-open-837').onclick = () => chrome.tabs.create({ url: 'https://mi-p.feishu.cn/sheets/ByETsEvWuhIPVRtSu7McB3TWnTg?sheet=837dc7' });
  $('btn-fs-open-admin').onclick = () => chrome.tabs.create({ url: 'https://thadaaaaaaa.github.io/PCT-Technician888/admin.html' });
  $('btn-fs-open-why0de').onclick = () => chrome.tabs.create({ url: 'https://mi-p.feishu.cn/sheets/ByETsEvWuhIPVRtSu7McB3TWnTg?sheet=WHY0De' });
  if ($('btn-fs-import-clip')) {
    $('btn-fs-import-clip').onclick = async () => {
      try {
        const txt = await navigator.clipboard.readText();
        if (!txt || !txt.startsWith('PCT_FEISHU_JOB:')) {
          setStatus('⚠️ ไม่พบเคสในคลิปบอร์ด — กดปุ่ม "⚡ ส่งเคสนี้เข้า Extension" ใน admin.html ก่อนครับ');
          return;
        }
        const packet = JSON.parse(txt.slice('PCT_FEISHU_JOB:'.length));
        await sendBg({ type: 'PCT_SAVE_ACTIVE_CASE', packet });
        await refreshFeishuStatus();
        setStatus(`✅ ดึงเคส ${packet.soNumber || ''} เข้า Upload Pic Feishu แล้ว!`);
      } catch (err) {
        setStatus('⚠️ อ่านคลิปบอร์ดไม่สำเร็จ: ' + (err && err.message ? err.message : err));
      }
    };
  }
  $('btn-fs-toggle-tech-panel').onclick = async () => {
    const res = await sendBg({ type: 'PCT_TOGGLE_TECH_PANEL' });
    if (res && res.ok) setStatus('🚀 เปิด/ปิดแผงวางรูป+18 ช่องบน Feishu แล้ว');
    else setStatus('⚠️ ' + ((res && res.error) || 'เปิดหน้า Feishu (WHY0De) ก่อนกดปุ่มนี้'));
  };

  $('btn-asp-extract').onclick = extractFromXiaomiAsp;
  $('btn-open-orders').onclick = () => {
    chrome.tabs.create({
      url: `https://docs.google.com/spreadsheets/d/${state.sheetId}/edit?gid=${ORDERS_GID}#gid=${ORDERS_GID}`
    });
  };
  $('btn-asp-clear').onclick = () => {
    $('asp-error').classList.add('hidden');
    fillAspForm({ date: window.XiaomiAspParser.getTodayDmyBangkok() });
    setStatus('🧹 ล้างข้อมูลพรีวิวแล้ว');
  };
  $('btn-asp-copy-row').onclick = async () => {
    const rec = getAspFormRecord();
    if (!rec.so && !rec.name) {
      setStatus('⚠️ ยังไม่มีข้อมูลให้คัดลอก กรุณากด "ดึงข้อมูลจากหน้า Xiaomi ASP" ก่อน');
      return;
    }
    const tsv = window.XiaomiAspParser.buildOrdersRowTsv(rec);
    try {
      await navigator.clipboard.writeText(tsv);
      setStatus(`📋 คัดลอกแถว ${rec.so || rec.name} (A–N) แล้ว! คลิกช่อง A ในแท็บ Orders แล้วกด Ctrl+V ได้เลย`);
    } catch (_) {
      setStatus('⚠️ คัดลอกไม่สำเร็จ กรุณาลองอีกครั้ง');
    }
  };
  $('btn-asp-copy-ag').onclick = async () => {
    const rec = getAspFormRecord();
    if (!rec.so && !rec.name) {
      setStatus('⚠️ ยังไม่มีข้อมูลให้คัดลอก');
      return;
    }
    const tsv = window.XiaomiAspParser.buildOrdersRowTsv(rec).split('\t').slice(0, 7).join('\t');
    try {
      await navigator.clipboard.writeText(tsv);
      setStatus(`📋 คัดลอกแถว ${rec.so || rec.name} (เฉพาะ A–G) แล้ว! คลิกช่อง A แล้วกด Ctrl+V ได้เลย`);
    } catch (_) {
      setStatus('⚠️ คัดลอกไม่สำเร็จ กรุณาลองอีกครั้ง');
    }
  };

  (async function init() {
    await loadSavedState();
    await refreshSheet();
  })();
})();
