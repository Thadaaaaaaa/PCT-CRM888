/**
 * PCT Back Office -> Chrome Extension v4.1 Direct Bridge
 * - Resilient against Extension reloads (cleans up invalidated listeners)
 * - Auto-syncs #pct-feishu-staged-json on inject + listens for postMessage & CustomEvent
 */
(function () {
  'use strict';
  if (!/admin\.html|PCT-Technician888/i.test(location.href)) return;

  const myRuntimeId = (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id) || '';
  if (!myRuntimeId) return;

  // If an older bridge from a previous reload exists, tear down its listeners cleanly
  if (window.__PCT_BRIDGE_CLEANUP__ && window.__PCT_BRIDGE_RUNTIME_ID__ !== myRuntimeId) {
    try { window.__PCT_BRIDGE_CLEANUP__(); } catch (_) {}
  }
  if (window.__PCT_BRIDGE_RUNTIME_ID__ === myRuntimeId) return;
  window.__PCT_BRIDGE_RUNTIME_ID__ = myRuntimeId;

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

  function pushPacketToBg(rawPkt) {
    if (!rawPkt || !Array.isArray(rawPkt.cols) || !rawPkt.cols.length) return;
    if (!chrome.runtime || !chrome.runtime.id) return;
    const pkt = Object.assign({}, rawPkt);
    if (!pkt.adminToken) pkt.adminToken = readLocalAdminSession();
    try {
      chrome.runtime.sendMessage({ type: 'PCT_SAVE_ACTIVE_CASE', packet: pkt }, (resp) => {
        if (chrome.runtime.lastError) return;
        window.postMessage({
          type: 'PCT_PUSH_CASE_ACK',
          ok: Boolean(resp && resp.ok),
          soNumber: pkt.soNumber || ''
        }, '*');
      });
    } catch (_) {}
  }

  const onMessage = (ev) => {
    if (ev.source !== window || !ev.data || ev.data.type !== 'PCT_PUSH_CASE_TO_EXT') return;
    pushPacketToBg(ev.data.packet);
  };
  const onCustom = (ev) => {
    if (ev && ev.detail) pushPacketToBg(ev.detail);
  };

  window.addEventListener('message', onMessage);
  window.addEventListener('pct:feishu-case', onCustom);
  window.__PCT_BRIDGE_CLEANUP__ = () => {
    window.removeEventListener('message', onMessage);
    window.removeEventListener('pct:feishu-case', onCustom);
  };

  // Auto-sync immediately if user already clicked "ส่งเคสนี้เข้า Extension" before reload
  try {
    const node = document.getElementById('pct-feishu-staged-json');
    if (node && node.textContent) {
      pushPacketToBg(JSON.parse(node.textContent));
    }
  } catch (_) {}
})();
