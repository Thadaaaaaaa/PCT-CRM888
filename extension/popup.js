'use strict';
const esc = s => String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function render(data, settings, feishuCase, lastSync) {
  const orders = (data && Array.isArray(data.orders)) ? data.orders : [];
  document.getElementById('countBadge').textContent = String(orders.length);
  document.getElementById('statusSub').textContent = orders.length ? `พบเคสใหม่ ${orders.length} รายการ` : 'XMS → Order Schedules → CRM → Feishu';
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

  const list = document.getElementById('ordersList');
  list.innerHTML = orders.length
    ? orders.slice(0, 15).map(o => `<div class="card"><div style="display:flex;justify-content:space-between;"><strong style="font-family:monospace;color:#EA580C;">${esc(o.so)}</strong><span style="font-size:10.5px;color:#64748B;">${esc(o.status || 'New')}</span></div><div style="font-weight:600;margin-top:2px;">${esc(o.product || '-')}</div></div>`).join('')
    : '<div class="empty">ไม่พบเคสใหม่ที่ยังไม่มีชื่อใน XMS</div>';
}
function load() { chrome.runtime.sendMessage({ type: 'GET_QUEUE_DATA' }, r => { if (r && r.ok) render(r.data, r.settings, r.feishuCase, r.lastSync); }); }
const save = () => chrome.runtime.sendMessage({ type: 'SAVE_SETTINGS', settings: { hourlyAutoSync: document.getElementById('hourlyAutoToggle').checked, notifyNew: document.getElementById('notifyToggle').checked } });
document.getElementById('hourlyAutoToggle').addEventListener('change', save);
document.getElementById('notifyToggle').addEventListener('change', save);
document.getElementById('pushSheetBtn').addEventListener('click', () => {
  const b = document.getElementById('pushSheetBtn');
  b.textContent = '⏳ กำลังสแกน & ส่ง...';
  chrome.runtime.sendMessage({ type: 'TRIGGER_XMS_SCAN', clickSearch: true, autoPushToSheet: true }, r => {
    if (!r || !r.ok) {
      chrome.runtime.sendMessage({ type: 'PUSH_XMS_TO_SHEET' }, r2 => {
        b.textContent = r2 && r2.ok ? `✅ เพิ่ม ${r2.added || 0} เคส` : 'เปิดหน้า XMS ก่อน';
        setTimeout(() => { b.textContent = '⚡ สแกน & ส่งเข้าชีท'; load(); }, 1800);
      });
    } else setTimeout(() => { b.textContent = '⚡ สแกน & ส่งเข้าชีท'; load(); }, 3000);
  });
});
document.getElementById('openXmsBtn').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'OPEN_OR_FOCUS_XMS' }));
document.getElementById('openCrmBtn').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'OPEN_OR_FOCUS_URL', url: 'https://thadaaaaaaa.github.io/PCT-CRM888/', matchPattern: 'https://thadaaaaaaa.github.io/PCT-CRM888/*' }));
document.getElementById('openFeishuBtn').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'OPEN_OR_FOCUS_URL', url: 'https://mi-p.feishu.cn/sheets/ByETsEvWuhIPVRtSu7McB3TWnTg?sheet=837dc7', matchPattern: 'https://mi-p.feishu.cn/sheets/ByETsEvWuhIPVRtSu7McB3TWnTg*' }));
document.getElementById('clearFeishuBtn').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'CLEAR_FEISHU_CRM_ROW' }, load));
load();
