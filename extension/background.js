/* ==========================================================================
   PCT Ops Helper v2.0 — Background Service Worker (Manifest V3)
   1. Hourly Auto-Scan XMS via chrome.alarms (60 min) -> Auto-Append Order Schedules (dedup by SO)
   2. Live Queue Bridge -> PCT-CRM
   3. Single-Case Feishu (sheet=837dc7) Staging Buffer
   ========================================================================== */
'use strict';

const STORAGE_KEY = 'pct_xms_queue_v2';
const SETTINGS_KEY = 'pct_xms_settings_v2';
const SEEN_KEY = 'pct_xms_seen_so_v2';
const SYNCED_SO_KEY = 'pct_xms_synced_so_v2';
const FEISHU_CASE_KEY = 'pct_feishu_crm_case_v2';
const SYNC_LOG_KEY = 'pct_xms_last_sync_v2';
const HOURLY_ALARM_NAME = 'pct_xms_hourly_sync';

const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbwrhRqiS1gTyUqDD7xvBIT5ATi3P425qLwKU8jvuwX1luUlqa2KhjDdDNwrQpoS3ioZ/exec';

const XMS_ORDER_HOME_URL =
  'https://sg2.asp.mi.com/workbench/index#@platform/OrderHome?title=Service%20Order%20Management&breadcrumb=%5B%22Work%20Order%22%2C%22Service%20Order%22%2C%22Service%20Order%20Management%22%5D';

const CRM_URL = 'https://thadaaaaaaa.github.io/PCT-CRM888/';

const DEFAULT_SETTINGS = {
  hourlyAutoSync: true,
  notifyNew: true,
  filterOnlyUnassigned: false,
  appsScriptUrl: DEFAULT_APPS_SCRIPT_URL
};

async function getSettings() {
  const res = await chrome.storage.local.get(SETTINGS_KEY);
  return Object.assign({}, DEFAULT_SETTINGS, res[SETTINGS_KEY] || {});
}

async function getQueueData() {
  const res = await chrome.storage.local.get(STORAGE_KEY);
  return res[STORAGE_KEY] || {
    orders: [], totalVisible: 0, readyAssignCount: null,
    scannedAt: null, pageUrl: XMS_ORDER_HOME_URL, sourceTitle: '售后工作台'
  };
}

async function getFeishuCase() {
  const res = await chrome.storage.local.get(FEISHU_CASE_KEY);
  return res[FEISHU_CASE_KEY] || null;
}

async function getLastSyncLog() {
  const res = await chrome.storage.local.get(SYNC_LOG_KEY);
  return res[SYNC_LOG_KEY] || null;
}

function updateBadge(count) {
  const n = Number(count) || 0;
  chrome.action.setBadgeBackgroundColor({ color: n > 0 ? '#FF6900' : '#64748B' });
  chrome.action.setBadgeText({ text: n > 0 ? (n > 99 ? '99+' : String(n)) : '' });
}

async function configureHourlyAlarm() {
  const settings = await getSettings();
  await chrome.alarms.clear(HOURLY_ALARM_NAME);
  if (settings.hourlyAutoSync) {
    chrome.alarms.create(HOURLY_ALARM_NAME, { periodInMinutes: 60 });
  }
}

function todayBangkokIso() {
  const bkk = new Date(Date.now() + 7 * 3600 * 1000);
  return `${bkk.getUTCFullYear()}-${String(bkk.getUTCMonth() + 1).padStart(2, '0')}-${String(bkk.getUTCDate()).padStart(2, '0')}`;
}

async function broadcastToCrmTabs(msg) {
  try {
    const tabs = await chrome.tabs.query({
      url: ['http://localhost:4173/*', 'http://127.0.0.1:4173/*', 'https://thadaaaaaaa.github.io/*']
    });
    for (const tab of tabs) {
      if (tab.id) chrome.tabs.sendMessage(tab.id, msg).catch(() => {});
    }
  } catch (_) {}
}

async function broadcastToFeishuTabs(msg) {
  try {
    const tabs = await chrome.tabs.query({ url: ['https://mi-p.feishu.cn/sheets/*'] });
    for (const tab of tabs) {
      if (tab.id) chrome.tabs.sendMessage(tab.id, msg).catch(() => {});
    }
  } catch (_) {}
}

async function notifyDesktop(title, message) {
  const settings = await getSettings();
  if (!settings.notifyNew) return;
  try {
    chrome.notifications.create('pct_ops_' + Date.now(), {
      type: 'basic', iconUrl: 'icons/icon128.png', title, message, priority: 2
    });
  } catch (_) {}
}

async function pushOrdersToOrderSchedules(orders) {
  const list = (Array.isArray(orders) ? orders : []).filter(o => o && o.so);
  if (!list.length) return { ok: true, added: 0, skipped: 0, addedSoList: [] };

  const settings = await getSettings();
  const apiUrl = (settings.appsScriptUrl || DEFAULT_APPS_SCRIPT_URL).trim();
  const syncedRes = await chrome.storage.local.get(SYNCED_SO_KEY);
  const syncedSet = new Set(Array.isArray(syncedRes[SYNCED_SO_KEY]) ? syncedRes[SYNCED_SO_KEY] : []);

  const candidates = list.filter(o => !syncedSet.has(String(o.so).trim().toUpperCase()));
  if (!candidates.length) {
    const summary = { at: Date.now(), added: 0, skipped: list.length, addedSoList: [], mode: 'local-dedup' };
    await chrome.storage.local.set({ [SYNC_LOG_KEY]: summary });
    return Object.assign({ ok: true }, summary);
  }

  const today = todayBangkokIso();
  const normalized = candidates.map(o => ({
    so: String(o.so || '').trim().toUpperCase(),
    doNumber: String(o.orderNumber || o.deliveryOrder || '').trim(),
    customerName: String(o.customerName || '').trim(),
    phone: String(o.customerPhone || '').trim(),
    address: String(o.address || '').trim(),
    postcode: String(o.postcode || '').trim(),
    model: String(o.product || '').trim(),
    serviceType: String(o.serviceType || '').trim(),
    serviceWay: String(o.serviceWay || '').trim(),
    applicationTime: String(o.applicationTime || '').trim(),
    caseReceivedDate: today,
    status: 'New / รอติดต่อ'
  }));

  let added = 0, skipped = list.length - candidates.length, addedSoList = [], mode = 'batch';
  try {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'xmsAutoIngest', orders: normalized })
    });
    const json = await res.json().catch(() => null);
    if (json && json.ok && json.xmsIngest === true) {
      added = Number(json.added || 0);
      skipped += Number(json.skipped || 0);
      addedSoList = Array.isArray(json.addedSoList) ? json.addedSoList : [];
    } else {
      throw new Error('FALLBACK_SINGLE');
    }
  } catch (_) {
    mode = 'fallback-single';
    for (const item of normalized) {
      try {
        const chkUrl = `${apiUrl}?action=getCRMOrderBySO&so=${encodeURIComponent(item.so)}&_=${Date.now()}`;
        const chkRes = await fetch(chkUrl).then(r => r.json()).catch(() => null);
        if (chkRes && chkRes.data && chkRes.data.so) {
          skipped++; syncedSet.add(item.so); continue;
        }
        const saveRes = await fetch(apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            columnA: item.caseReceivedDate, so: item.so, doNumber: item.doNumber,
            customerName: item.customerName, phone: item.phone, address: item.address,
            postcode: item.postcode, model: item.model, callStatus: 'New / รอติดต่อ',
            noted: `[XMS Auto] ${item.serviceType || ''} ${item.applicationTime || ''}`.trim()
          })
        }).then(r => r.json()).catch(() => null);
        if (saveRes && saveRes.ok !== false) {
          added++; addedSoList.push(item.so); syncedSet.add(item.so);
        }
      } catch (_) {}
    }
  }

  normalized.forEach(x => syncedSet.add(x.so));
  await chrome.storage.local.set({ [SYNCED_SO_KEY]: Array.from(syncedSet).slice(-600) });
  const summary = { at: Date.now(), added, skipped, addedSoList, mode };
  await chrome.storage.local.set({ [SYNC_LOG_KEY]: summary });

  if (added > 0) {
    await notifyDesktop(
      `บันทึก Order ใหม่ ${added} เคสเข้า Order Schedules แล้ว`,
      addedSoList.slice(0, 3).join(', ') + (addedSoList.length > 3 ? ` (+${addedSoList.length - 3})` : '')
    );
  }
  await broadcastToCrmTabs({ type: 'PCT_XMS_SYNC_DONE', summary });
  return Object.assign({ ok: true }, summary);
}

chrome.alarms.onAlarm.addListener(async alarm => {
  if (alarm.name !== HOURLY_ALARM_NAME) return;
  const settings = await getSettings();
  if (!settings.hourlyAutoSync) return;
  const xmsTabs = await chrome.tabs.query({ url: 'https://sg2.asp.mi.com/*' });
  if (xmsTabs.length) {
    for (const tab of xmsTabs) {
      if (tab.id) chrome.tabs.sendMessage(tab.id, { type: 'XMS_RUN_SCAN', clickSearch: true, autoPushToSheet: true }).catch(() => {});
    }
    return;
  }
  // If no XMS tab is open (or browser was minimized/tab closed), open XMS in a background tab, scan & push, then close!
  try {
    const bgTab = await chrome.tabs.create({ url: XMS_ORDER_HOME_URL, active: false });
    if (bgTab && bgTab.id) {
      const tabId = bgTab.id;
      setTimeout(() => {
        chrome.tabs.sendMessage(tabId, { type: 'XMS_RUN_SCAN', clickSearch: true, autoPushToSheet: true }).catch(() => {});
      }, 6500);
      setTimeout(() => {
        chrome.tabs.remove(tabId).catch(() => {});
      }, 16000);
    }
  } catch (_) {}
});

chrome.notifications.onClicked.addListener(async () => {
  const crmTabs = await chrome.tabs.query({ url: ['https://thadaaaaaaa.github.io/PCT-CRM888/*', 'http://localhost:4173/*'] });
  if (crmTabs.length && crmTabs[0].id) {
    chrome.tabs.update(crmTabs[0].id, { active: true });
    if (crmTabs[0].windowId) chrome.windows.update(crmTabs[0].windowId, { focused: true });
  } else {
    chrome.tabs.create({ url: CRM_URL });
  }
});

chrome.runtime.onInstalled.addListener(async () => {
  await configureHourlyAlarm();
  updateBadge(((await getQueueData()).orders || []).length);
});
chrome.runtime.onStartup.addListener(() => { configureHourlyAlarm(); });

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return;
  if (msg.type === 'XMS_SCAN_RESULT') {
    (async () => {
      const payload = {
        orders: Array.isArray(msg.orders) ? msg.orders : [],
        totalVisible: Number(msg.totalVisible) || 0,
        readyAssignCount: msg.readyAssignCount != null ? Number(msg.readyAssignCount) : null,
        scannedAt: msg.scannedAt || Date.now(),
        pageUrl: msg.pageUrl || XMS_ORDER_HOME_URL,
        sourceTitle: msg.sourceTitle || '售后工作台',
        tabId: sender && sender.tab ? sender.tab.id : null
      };
      await chrome.storage.local.set({ [STORAGE_KEY]: payload });
      updateBadge(payload.orders.length > 0 ? payload.orders.length : (payload.readyAssignCount || 0));
      let syncRes = null;
      if (msg.autoPushToSheet && payload.orders.length) {
        syncRes = await pushOrdersToOrderSchedules(payload.orders);
      } else if (payload.orders.length) {
        const res = await chrome.storage.local.get(SEEN_KEY);
        const seen = new Set(Array.isArray(res[SEEN_KEY]) ? res[SEEN_KEY] : []);
        const fresh = payload.orders.filter(o => o.so && !seen.has(o.so));
        if (fresh.length) {
          fresh.forEach(o => seen.add(o.so));
          await chrome.storage.local.set({ [SEEN_KEY]: Array.from(seen).slice(-500) });
          if ((await getSettings()).hourlyAutoSync) syncRes = await pushOrdersToOrderSchedules(fresh);
        }
      }
      await broadcastToCrmTabs({ type: 'PCT_XMS_QUEUE_UPDATED', payload });
      sendResponse({ ok: true, count: payload.orders.length, syncRes });
    })();
    return true;
  }
  if (msg.type === 'PUSH_XMS_TO_SHEET') {
    (async () => {
      const list = Array.isArray(msg.orders) && msg.orders.length ? msg.orders : ((await getQueueData()).orders || []);
      sendResponse(await pushOrdersToOrderSchedules(list));
    })();
    return true;
  }
  if (msg.type === 'STAGE_FEISHU_CRM_ROW') {
    (async () => {
      const staged = Object.assign({ stagedAt: Date.now() }, msg.caseData || {});
      await chrome.storage.local.set({ [FEISHU_CASE_KEY]: staged });
      await broadcastToFeishuTabs({ type: 'FEISHU_CRM_CASE_UPDATED', caseData: staged });
      sendResponse({ ok: true, caseData: staged });
    })();
    return true;
  }
  if (msg.type === 'GET_FEISHU_CRM_ROW') {
    (async () => sendResponse({ ok: true, caseData: await getFeishuCase() }))();
    return true;
  }
  if (msg.type === 'CLEAR_FEISHU_CRM_ROW') {
    (async () => {
      await chrome.storage.local.remove(FEISHU_CASE_KEY);
      await broadcastToFeishuTabs({ type: 'FEISHU_CRM_CASE_UPDATED', caseData: null });
      sendResponse({ ok: true });
    })();
    return true;
  }
  if (msg.type === 'GET_QUEUE_DATA') {
    (async () => {
      const [data, settings, feishuCase, lastSync] = await Promise.all([
        getQueueData(), getSettings(), getFeishuCase(), getLastSyncLog()
      ]);
      sendResponse({ ok: true, data, settings, feishuCase, lastSync });
    })();
    return true;
  }
  if (msg.type === 'SAVE_SETTINGS') {
    (async () => {
      const next = Object.assign({}, await getSettings(), msg.settings || {});
      await chrome.storage.local.set({ [SETTINGS_KEY]: next });
      await configureHourlyAlarm();
      sendResponse({ ok: true, settings: next });
    })();
    return true;
  }
  if (msg.type === 'TRIGGER_XMS_SCAN') {
    (async () => {
      const xmsTabs = await chrome.tabs.query({ url: 'https://sg2.asp.mi.com/*' });
      if (!xmsTabs.length) return sendResponse({ ok: false, reason: 'NO_XMS_TAB' });
      let triggered = false;
      for (const tab of xmsTabs) {
        if (!tab.id) continue;
        try {
          await chrome.tabs.sendMessage(tab.id, { type: 'XMS_RUN_SCAN', clickSearch: Boolean(msg.clickSearch), autoPushToSheet: Boolean(msg.autoPushToSheet) });
          triggered = true;
        } catch (_) {}
      }
      sendResponse({ ok: triggered, reason: triggered ? 'OK' : 'TAB_UNREACHABLE' });
    })();
    return true;
  }
  if (msg.type === 'OPEN_OR_FOCUS_URL' || msg.type === 'OPEN_OR_FOCUS_XMS') {
    (async () => {
      const targetUrl = msg.url || XMS_ORDER_HOME_URL;
      const pattern = msg.matchPattern || (msg.type === 'OPEN_OR_FOCUS_XMS' ? 'https://sg2.asp.mi.com/*' : null);
      if (pattern) {
        const tabs = await chrome.tabs.query({ url: pattern });
        if (tabs.length && tabs[0].id) {
          await chrome.tabs.update(tabs[0].id, { active: true });
          if (tabs[0].windowId) await chrome.windows.update(tabs[0].windowId, { focused: true });
          return sendResponse({ ok: true });
        }
      }
      await chrome.tabs.create({ url: targetUrl });
      sendResponse({ ok: true });
    })();
    return true;
  }
});
