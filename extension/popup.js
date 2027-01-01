'use strict';
const esc = s => String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

function render(data, settings, feishuCase, lastSync, techCase) {
  const orders = (data && Array.isArray(data.orders)) ? data.orders : [];
  document.getElementById('countBadge').textContent = String(orders.length);
  document.getElementById('statusSub').textContent = orders.length
    ? `พบเคสใหม่ ${orders.length} รายการ`
    : 'XMS (ปกติ/VIP) · CRM · Technician · Feishu';
  if (lastSync && lastSync.at) {
    const t = new Date(lastSync.at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    document.getElementById('lastScanLabel').textContent = `ซิงก์ชีท ${t} (+${lastSync.added || 0} ใหม่)`;
  }
  if (settings) {
    document.getElementById('hourlyAutoToggle').checked = Boolean(settings.hourlyAutoSync);
    document.getElementById('notifyToggle').checked = Boolean(settings.notifyNew);
  }

  const fsBox = document.getElementById('feishuReadyBox');
  if (feishuCase && feishuCase.so) {
    fsBox.style.display = 'flex';
    document.getElementById('feishuReadySo').textContent = `${feishuCase.so}${feishuCase.customerName ? ' · ' + feishuCase.customerName : ''}`;
  } else fsBox.style.display = 'none';

  const techBox = document.getElementById('techCaseBox');
  if (techCase && (techCase.so || techCase.jobId)) {
    techBox.style.display = 'flex';
    document.getElementById('techCaseSo').textContent = `${techCase.so || techCase.jobId}${techCase.customerName ? ' · ' + techCase.customerName : ''}`;
  } else techBox.style.display = 'none';

  const list = document.getElementById('ordersList');
  list.innerHTML = orders.length
    ? orders.slice(0, 15).map(o => `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;"><strong style="font-family:monospace;color:${o.isVip ? '#B45309' : '#EA580C'};">${o.isVip ? '⭐ ' : ''}${esc(o.so)}</strong><span style="font-size:10.5px;color:#64748B;">${esc(o.status || 'New')}</span></div><div style="font-weight:600;margin-top:2px;">${esc(o.product || '-')}</div></div>`).join('')
    : '<div class="empty">พร้อมใช้งาน — เปิดหน้า XMS / CRM / หลังบ้านช่าง หรือ Feishu</div>';
}

function load() {
  chrome.runtime.sendMessage({ type: 'GET_QUEUE_DATA' }, r => {
    if (r && r.ok) render(r.data, r.settings, r.feishuCase, r.lastSync, r.techCase);
  });
}

const save = () => chrome.runtime.sendMessage({
  type: 'SAVE_SETTINGS',
  settings: {
    hourlyAutoSync: document.getElementById('hourlyAutoToggle').checked,
    notifyNew: document.getElementById('notifyToggle').checked
  }
});

document.getElementById('hourlyAutoToggle').addEventListener('change', save);
document.getElementById('notifyToggle').addEventListener('change', save);

document.getElementById('pushSheetBtn').addEventListener('click', () => {
  const b = document.getElementById('pushSheetBtn');
  b.textContent = '⏳ กำลังสแกน & ส่ง...';
  chrome.runtime.sendMessage({ type: 'TRIGGER_XMS_SCAN', clickSearch: true, autoPushToSheet: true }, r => {
    if (!r || !r.ok) {
      chrome.runtime.sendMessage({ type: 'PUSH_XMS_TO_SHEET' }, r2 => {
        b.textContent = r2 && r2.ok ? `✅ เพิ่ม ${r2.added || 0} เคส` : 'เปิดหน้า XMS ก่อน';
        setTimeout(() => { b.textContent = '⚡ สแกน XMS & ลงชีท'; load(); }, 1800);
      });
    } else setTimeout(() => { b.textContent = '⚡ สแกน XMS & ลงชีท'; load(); }, 3000);
  });
});

document.getElementById('toggleTechFeishuBtn').addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'PCT_TOGGLE_TECH_PANEL' }, r => {
    if (r && r.ok) window.close();
    else chrome.runtime.sendMessage({ type: 'OPEN_OR_FOCUS_URL', url: 'https://mi-p.feishu.cn/sheets/ByETsEvWuhIPVRtSu7McB3TWnTg?sheet=WHY0De', matchPattern: 'https://mi-p.feishu.cn/sheets/ByETsEvWuhIPVRtSu7McB3TWnTg*' });
  });
});

document.getElementById('openXmsBtn').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'OPEN_OR_FOCUS_XMS' }));
document.getElementById('openCrmBtn').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'OPEN_OR_FOCUS_URL', url: 'https://thadaaaaaaa.github.io/PCT-CRM888/', matchPattern: 'https://thadaaaaaaa.github.io/PCT-CRM888/*' }));
document.getElementById('openTechAdminBtn').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'OPEN_OR_FOCUS_URL', url: 'https://thadaaaaaaa.github.io/PCT-Technician888/admin.html', matchPattern: 'https://thadaaaaaaa.github.io/PCT-Technician888/*' }));
document.getElementById('openFeishuBtn').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'OPEN_OR_FOCUS_URL', url: 'https://mi-p.feishu.cn/sheets/ByETsEvWuhIPVRtSu7McB3TWnTg?sheet=837dc7', matchPattern: 'https://mi-p.feishu.cn/sheets/ByETsEvWuhIPVRtSu7McB3TWnTg*' }));
document.getElementById('openWhy0deBtn').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'OPEN_OR_FOCUS_URL', url: 'https://mi-p.feishu.cn/sheets/ByETsEvWuhIPVRtSu7McB3TWnTg?sheet=WHY0De', matchPattern: 'https://mi-p.feishu.cn/sheets/ByETsEvWuhIPVRtSu7McB3TWnTg*' }));
document.getElementById('clearFeishuBtn').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'CLEAR_FEISHU_CRM_ROW' }, load));
document.getElementById('clearTechCaseBtn').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'PCT_CLEAR_ACTIVE_CASE' }, load));
load();
