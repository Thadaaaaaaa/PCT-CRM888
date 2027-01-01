/* PCT Ops Helper v2.0 — Secure Bridge for PCT-CRM */
(function () {
  'use strict';
  function pushToPage(payload, settings, feishuCase, lastSync) {
    window.postMessage({ source: 'PCT_XMS_EXTENSION', type: 'QUEUE_DATA', payload, settings, feishuCase, lastSync, extensionVersion: '2.0.0' }, window.location.origin);
  }
  function fetchAndPush() {
    try {
      chrome.runtime.sendMessage({ type: 'GET_QUEUE_DATA' }, res => {
        if (!chrome.runtime.lastError && res && res.ok) pushToPage(res.data, res.settings, res.feishuCase, res.lastSync);
      });
    } catch (_) {}
  }
  chrome.runtime.onMessage.addListener(msg => {
    if (!msg) return;
    if (msg.type === 'PCT_XMS_QUEUE_UPDATED') pushToPage(msg.payload, null, null, null);
    else if (msg.type === 'PCT_XMS_SYNC_DONE') window.postMessage({ source: 'PCT_XMS_EXTENSION', type: 'SYNC_DONE', summary: msg.summary }, window.location.origin);
  });
  window.addEventListener('message', event => {
    if (event.source !== window || event.origin !== window.location.origin) return;
    const d = event.data;
    if (!d || d.source !== 'PCT_CRM_V2') return;
    if (d.type === 'REQUEST_QUEUE') fetchAndPush();
    else if (d.type === 'TRIGGER_SCAN') chrome.runtime.sendMessage({ type: 'TRIGGER_XMS_SCAN', clickSearch: Boolean(d.clickSearch), autoPushToSheet: Boolean(d.autoPushToSheet) });
    else if (d.type === 'PUSH_FEISHU_ROW') chrome.runtime.sendMessage({ type: 'STAGE_FEISHU_CRM_ROW', caseData: d.caseData });
    else if (d.type === 'OPEN_XMS') chrome.runtime.sendMessage({ type: 'OPEN_OR_FOCUS_XMS', url: d.url });
  });
  fetchAndPush();
})();
