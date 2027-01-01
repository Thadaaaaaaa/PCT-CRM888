/* PCT Ops Helper v2.0 — Clean 1-Case Feishu Paster for sheet=837dc7 (hides on WHY0De) */
(function () {
  'use strict';
  const BAR_ID = 'pct-ops-feishu-bar';
  const HDR_KEY = 'pct_ops_feishu_837dc7_headers_v1';
  const DEFAULT_HEADERS = ['Date','SO','Delivery Order','Customer Name','Phone','Address','Postcode','Status','Appointment Date','Appointment Time','Model','VIP','Type','Difficulty','Conceal','Noted'];
  let stagedCase = null, customHeaders = null;

  function isTarget() {
    const h = String(location.href || '');
    return h.includes('ByETsEvWuhIPVRtSu7McB3TWnTg') && !h.includes('sheet=WHY0De');
  }
  const clean = v => String(v == null ? '' : v).replace(/[\t\r\n]+/g, ' ').trim();
  function resolveField(header, c) {
    const h = String(header || '').toLowerCase();
    if (/^date$|received|วันที่รับ/.test(h)) return clean(c.caseReceivedDate || c.date);
    if (/\bso\b|work\s*order|service\s*order/.test(h)) return clean(c.so);
    if (/delivery|\bdo\b/.test(h)) return clean(c.doNumber || c.deliveryOrder);
    if (/customer|name|ชื่อ/.test(h)) return clean(c.customerName || c.name);
    if (/phone|tel|เบอร์/.test(h)) return clean(c.phone);
    if (/address|ที่อยู่/.test(h)) return clean(c.address);
    if (/post\s*code|zip|รหัสไปรษณีย์/.test(h)) return clean(c.postcode || c.postCode);
    if (/status|สถานะ/.test(h)) return clean(c.callStatus || c.status);
    if (/appointment\s*date|วันนัด/.test(h)) return clean(c.appointmentDate);
    if (/appointment\s*time|เวลานัด/.test(h)) return clean(c.appointmentTime);
    if (/model|product|รุ่น/.test(h)) return clean(c.model);
    if (/vip|kol/.test(h)) return clean(c.vip || 'General');
    if (/type|ประเภท/.test(h)) return clean(c.serviceType || c.type);
    if (/class|difficulty/.test(h)) return clean(c.difficulty);
    if (/conceal|ฝังท่อ/.test(h)) return clean(c.conceal);
    if (/note|remark|หมายเหตุ/.test(h)) return clean(c.noted);
    return '';
  }

  function renderBar() {
    if (!isTarget()) { const o = document.getElementById(BAR_ID); if (o) o.remove(); return; }
    let bar = document.getElementById(BAR_ID);
    if (!bar) {
      bar = document.createElement('div');
      bar.id = BAR_ID;
      bar.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:99999;background:#14161A;color:#F8FAFC;border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:8px 12px;display:flex;align-items:center;gap:8px;box-shadow:0 12px 32px rgba(0,0,0,.35);font-family:Segoe UI,system-ui,sans-serif;font-size:12px;';
      document.body.appendChild(bar);
    }
    if (!stagedCase) { bar.style.display = 'none'; return; }
    bar.style.display = 'flex';
    const cols = (customHeaders && customHeaders.length) ? customHeaders : DEFAULT_HEADERS;
    bar.innerHTML = `
      <span style="background:#FF6900;color:#fff;font-weight:800;padding:2px 8px;border-radius:999px;font-size:11px;">CRM → Feishu</span>
      <strong>${clean(stagedCase.so || 'พร้อมวาง')}</strong>
      <button type="button" id="pctFsPaste" style="border:none;background:#10B981;color:#fff;font-weight:700;padding:6px 12px;border-radius:9px;cursor:pointer;">📋 วางเคสลงแถวนี้ (${cols.length} ช่อง)</button>
      <button type="button" id="pctFsCal" title="ตั้งค่าหัวคอลัมน์" style="border:none;background:rgba(255,255,255,.12);color:#E2E8F0;padding:6px 8px;border-radius:8px;cursor:pointer;">⚙️</button>
      <button type="button" id="pctFsClr" title="ล้างคิว" style="border:none;background:rgba(239,68,68,.22);color:#FCA5A5;padding:6px 8px;border-radius:8px;cursor:pointer;">✕</button>
    `;
    bar.querySelector('#pctFsPaste').addEventListener('click', async e => {
      const btn = e.currentTarget;
      const vals = cols.map(h => resolveField(h, stagedCase));
      const tsv = vals.join('\t');
      const escHtml = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const htmlTable = `<table><tbody><tr>${vals.map(v => `<td>${escHtml(v)}</td>`).join('')}</tr></tbody></table>`;
      try {
        if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
          await navigator.clipboard.write([
            new ClipboardItem({
              'text/html': new Blob([htmlTable], { type: 'text/html' }),
              'text/plain': new Blob([tsv], { type: 'text/plain' })
            })
          ]);
        } else {
          await navigator.clipboard.writeText(tsv);
        }
      } catch (_) {
        try { await navigator.clipboard.writeText(tsv); } catch (__) {}
      }
      const orig = btn.textContent;
      btn.textContent = '✅ คัดลอกแถวแนวนอนแล้ว — คลิกช่องแรกแล้วกด Ctrl+V!';
      setTimeout(() => { btn.textContent = orig; }, 2800);
    });
    bar.querySelector('#pctFsCal').addEventListener('click', () => {
      const raw = window.prompt('วางแถวหัวคอลัมน์จาก Feishu (คั่นด้วย Tab):', cols.join('\t'));
      if (raw === null) return;
      const parsed = raw.split(/\t+/).map(s => s.trim()).filter(Boolean);
      customHeaders = parsed.length >= 2 ? parsed : null;
      chrome.storage.local.set({ [HDR_KEY]: customHeaders });
      renderBar();
    });
    bar.querySelector('#pctFsClr').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'CLEAR_FEISHU_CRM_ROW' }));
  }

  chrome.runtime.onMessage.addListener(msg => {
    if (msg && msg.type === 'FEISHU_CRM_CASE_UPDATED') { stagedCase = msg.caseData || null; renderBar(); }
  });
  chrome.storage.local.get([HDR_KEY], r => {
    if (Array.isArray(r[HDR_KEY])) customHeaders = r[HDR_KEY];
    chrome.runtime.sendMessage({ type: 'GET_FEISHU_CRM_ROW' }, res => { if (res && res.ok) stagedCase = res.caseData || null; renderBar(); });
  });
})();
