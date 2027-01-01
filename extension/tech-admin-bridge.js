/**
 * PCT Back Office -> Chrome Extension v4.0 Direct Bridge
 * Receives the active case clicked in admin.html, enriches with localStorage
 * session token/apiUrl if missing, and saves into chrome.storage.local.
 */
(function () {
  'use strict';
  if (window.__PCT_SUITE_V4_ADMIN_BRIDGE__) return;
  window.__PCT_SUITE_V4_ADMIN_BRIDGE__ = true;

  function readLocalAdminSession() {
    try {
      const raw = localStorage.getItem('pct.v35.session') || sessionStorage.getItem('pct.v35.session');
      if (raw) {
        const s = JSON.parse(raw);
        if (s && s.token) return s.token;
      }
    } catch (_) {}
    return '';
  }

  window.addEventListener('message', (ev) => {
    if (ev.source !== window || !ev.data || ev.data.type !== 'PCT_PUSH_CASE_TO_EXT') return;
    if (!ev.data.packet) return;
    const pkt = Object.assign({}, ev.data.packet);
    if (!pkt.adminToken) pkt.adminToken = readLocalAdminSession();
    chrome.runtime.sendMessage({ type: 'PCT_SAVE_ACTIVE_CASE', packet: pkt }, (resp) => {
      window.postMessage({
        type: 'PCT_PUSH_CASE_ACK',
        ok: Boolean(resp && resp.ok),
        soNumber: pkt.soNumber || ''
      }, '*');
    });
  });
})();
