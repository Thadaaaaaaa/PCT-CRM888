/* ==========================================================================
   PCT Suite Helper v3.0 — Unified Background Service Worker (Manifest V3)
   Part 1: XMS (Normal & VIP Sales Order) -> Order Schedules -> CRM -> Feishu 837dc7
   Part 2: PCT Technician Admin -> Feishu WHY0De (18-column row + real images + CDP)
   ========================================================================== */
'use strict';

// ---------- Part 1: CRM / XMS Constants ----------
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

// ---------- Part 2: Technician Constants ----------
const DEFAULT_TECH_API_URL =
  'https://script.google.com/macros/s/AKfycbz3NNqb8zRf_3xv-7ulNCYhPNufI-Ju_g96s6y-GiTJI0e7Vui3X1InccYWxbXaREje/exec';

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
      url: ['http://localhost:4173/*', 'http://127.0.0.1:4173/*', 'https://thadaaaaaaa.github.io/PCT-CRM888/*']
    });
    for (const tab of tabs) {
      if (tab.id) chrome.tabs.sendMessage(tab.id, msg).catch(() => {});
    }
  } catch (_) {}
}

async function broadcastToFeishuTabs(msg) {
  try {
    const tabs = await chrome.tabs.query({
      url: ['https://*.feishu.cn/*', 'https://*.larkoffice.com/*', 'https://*.larksuite.com/*']
    });
    for (const tab of tabs) {
      if (tab.id) chrome.tabs.sendMessage(tab.id, msg).catch(() => {});
    }
  } catch (_) {}
}

async function notifyDesktop(title, message) {
  const settings = await getSettings();
  if (!settings.notifyNew) return;
  try {
    chrome.notifications.create('pct_suite_' + Date.now(), {
      type: 'basic', iconUrl: 'icons/icon128.png', title, message, priority: 2
    });
  } catch (_) {}
}

async function pushOrdersToOrderSchedules(orders) {
  const list = (Array.isArray(orders) ? orders : []).filter(o => o && (o.so || o.orderNumber));
  if (!list.length) return { ok: true, added: 0, skipped: 0, addedSoList: [] };

  const settings = await getSettings();
  const apiUrl = (settings.appsScriptUrl || DEFAULT_APPS_SCRIPT_URL).trim();
  const syncedRes = await chrome.storage.local.get(SYNCED_SO_KEY);
  const syncedSet = new Set(Array.isArray(syncedRes[SYNCED_SO_KEY]) ? syncedRes[SYNCED_SO_KEY] : []);

  const candidates = list.filter(o => {
    const key = String(o.so || o.orderNumber || '').trim().toUpperCase();
    return key && !syncedSet.has(key);
  });
  if (!candidates.length) {
    const summary = { at: Date.now(), added: 0, skipped: list.length, addedSoList: [], mode: 'local-dedup' };
    await chrome.storage.local.set({ [SYNC_LOG_KEY]: summary });
    return Object.assign({ ok: true }, summary);
  }

  const today = todayBangkokIso();
  const normalized = candidates.map(o => ({
    so: String(o.so || o.orderNumber || '').trim().toUpperCase(),
    doNumber: String(o.orderNumber || o.deliveryOrder || '').trim(),
    customerName: String(o.customerName || '').trim(),
    phone: String(o.customerPhone || '').trim(),
    address: String(o.address || '').trim(),
    postcode: String(o.postcode || '').trim(),
    model: String(o.product || '').trim(),
    customerType: o.isVip ? 'VIP' : String(o.customerType || '').trim(),
    vip: o.isVip ? 'VIP' : String(o.vip || '').trim(),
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
            postcode: item.postcode, model: item.model,
            customerType: item.customerType || '',
            vip: item.vip || '',
            callStatus: 'New / รอติดต่อ',
            noted: `[XMS ${item.vip ? 'VIP' : 'Auto'}] ${item.serviceType || ''} ${item.applicationTime || ''}`.trim()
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

// ---------- Part 2: Technician API, Drive Media Proxy & Chrome Debugger ----------
async function getTechConfig() {
  const data = await chrome.storage.local.get(['pctApiUrl', 'pctSession']);
  return {
    apiUrl: data.pctApiUrl || DEFAULT_TECH_API_URL,
    session: data.pctSession || null
  };
}

async function pctTechApi(action, payload = {}) {
  const cfg = await getTechConfig();
  const resp = await fetch(cfg.apiUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action,
      token: cfg.session ? cfg.session.token : '',
      payload
    })
  });
  const text = await resp.text();
  try {
    return JSON.parse(text);
  } catch (_) {
    return { ok: false, error: 'ไม่สามารถอ่านข้อมูลจากระบบ PCT Technician ได้' };
  }
}

function extractDriveFileId(url) {
  const s = String(url || '');
  const m = s.match(/\/d\/([a-zA-Z0-9_-]+)/) || s.match(/[?&](?:id|fileId)=([a-zA-Z0-9_-]+)/);
  return m ? m[1] : '';
}

function arrayBufferToBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

async function fetchMediaFile(url, fallbackName) {
  const rawUrl = String(url || '').trim();
  const fid = extractDriveFileId(rawUrl);

  if (rawUrl.includes('action=feishuMedia') || rawUrl.includes('action=feishuPng')) {
    try {
      const resp = await fetch(rawUrl, { redirect: 'follow' });
      if (resp.ok) {
        const ct = String(resp.headers.get('content-type') || '').toLowerCase();
        if (ct.includes('json') || ct.includes('text/plain')) {
          const j = JSON.parse(await resp.text());
          if (j && j.ok && j.base64) {
            const mime = j.mimeType || 'image/png';
            const ext = mime.includes('png') ? 'png' : (mime.includes('video') || mime.includes('mp4') ? 'mp4' : 'jpg');
            const baseName = fallbackName || j.name || ('media_' + (fid || Date.now()));
            const name = /\.[a-z0-9]{2,4}$/i.test(baseName) ? baseName : (baseName + '.' + ext);
            return { ok: true, name, mimeType: mime, base64: j.base64 };
          }
        }
      }
    } catch (_) {}
  }

  if (fid) {
    try {
      const res = await pctTechApi('fetchDriveFileBase64', { fileId: fid });
      if (res && res.ok && res.base64) {
        const mime = res.mimeType || 'image/jpeg';
        const ext = mime.includes('png') ? 'png' : (mime.includes('mp4') || mime.includes('video') ? 'mp4' : 'jpg');
        const baseName = fallbackName || res.name || ('media_' + fid);
        const name = /\.[a-z0-9]{2,4}$/i.test(baseName) ? baseName : (baseName + '.' + ext);
        return { ok: true, name, mimeType: mime, base64: res.base64 };
      }
    } catch (_) {}
  }

  const targetUrl = fid ? ('https://lh3.googleusercontent.com/d/' + fid) : rawUrl;
  const resp = await fetch(targetUrl, { redirect: 'follow' });
  if (!resp.ok) return { ok: false, error: 'HTTP ' + resp.status };
  const mime = String(resp.headers.get('content-type') || 'image/jpeg').toLowerCase();
  if (mime.includes('json') || mime.includes('text/html')) {
    return { ok: false, error: 'Non-media response (' + mime + ')' };
  }
  const buf = await resp.arrayBuffer();
  const ext = mime.includes('png') ? 'png' : (mime.includes('mp4') ? 'mp4' : 'jpg');
  const baseName = fallbackName || ('media_' + Date.now());
  const name = /\.[a-z0-9]{2,4}$/i.test(baseName) ? baseName : (baseName + '.' + ext);
  return { ok: true, name, mimeType: mime, base64: arrayBufferToBase64(buf) };
}

const attachedTabs = new Set();
if (chrome.debugger && chrome.debugger.onDetach) {
  chrome.debugger.onDetach.addListener((source) => {
    if (source && source.tabId) attachedTabs.delete(source.tabId);
  });
}

async function ensureDebugger(tabId) {
  if (attachedTabs.has(tabId)) return;
  await chrome.debugger.attach({ tabId }, '1.3');
  attachedTabs.add(tabId);
}

async function detachDebugger(tabId) {
  if (!attachedTabs.has(tabId)) return;
  try { await chrome.debugger.detach({ tabId }); } catch (_) {}
  attachedTabs.delete(tabId);
}

async function cdpPressKey(tabId, key) {
  await ensureDebugger(tabId);
  const target = { tabId };
  const keyMap = {
    Paste: { key: 'v', code: 'KeyV', vk: 86, modifiers: 2, commands: ['paste'] },
    ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', vk: 39 },
    Escape: { key: 'Escape', code: 'Escape', vk: 27 },
    Tab: { key: 'Tab', code: 'Tab', vk: 9 }
  };
  const spec = keyMap[key];
  if (!spec) return { ok: false, error: 'Unsupported key: ' + key };
  await chrome.debugger.sendCommand(target, 'Input.dispatchKeyEvent', {
    type: 'rawKeyDown',
    key: spec.key,
    code: spec.code,
    windowsVirtualKeyCode: spec.vk,
    nativeVirtualKeyCode: spec.vk,
    ...(spec.modifiers ? { modifiers: spec.modifiers } : {}),
    ...(spec.commands ? { commands: spec.commands } : {})
  });
  await chrome.debugger.sendCommand(target, 'Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: spec.key,
    code: spec.code,
    windowsVirtualKeyCode: spec.vk,
    nativeVirtualKeyCode: spec.vk,
    ...(spec.modifiers ? { modifiers: spec.modifiers } : {})
  });
  return { ok: true };
}

// ---------- Alarms & Lifecycle ----------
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

// ---------- Unified Message Router ----------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return;
  (async () => {
    try {
      // --- Part 1: CRM & XMS Messages ---
      if (msg.type === 'XMS_SCAN_RESULT') {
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
        return sendResponse({ ok: true, count: payload.orders.length, syncRes });
      }
      if (msg.type === 'PUSH_XMS_TO_SHEET') {
        const list = Array.isArray(msg.orders) && msg.orders.length ? msg.orders : ((await getQueueData()).orders || []);
        return sendResponse(await pushOrdersToOrderSchedules(list));
      }
      if (msg.type === 'STAGE_FEISHU_CRM_ROW') {
        const staged = Object.assign({ stagedAt: Date.now() }, msg.caseData || {});
        await chrome.storage.local.set({ [FEISHU_CASE_KEY]: staged });
        await broadcastToFeishuTabs({ type: 'FEISHU_CRM_CASE_UPDATED', caseData: staged });
        return sendResponse({ ok: true, caseData: staged });
      }
      if (msg.type === 'GET_FEISHU_CRM_ROW') {
        return sendResponse({ ok: true, caseData: await getFeishuCase() });
      }
      if (msg.type === 'CLEAR_FEISHU_CRM_ROW') {
        await chrome.storage.local.remove(FEISHU_CASE_KEY);
        await broadcastToFeishuTabs({ type: 'FEISHU_CRM_CASE_UPDATED', caseData: null });
        return sendResponse({ ok: true });
      }
      if (msg.type === 'GET_QUEUE_DATA') {
        const [data, settings, feishuCase, lastSync, techCaseRes] = await Promise.all([
          getQueueData(), getSettings(), getFeishuCase(), getLastSyncLog(),
          chrome.storage.local.get(['pctActiveCase'])
        ]);
        return sendResponse({ ok: true, data, settings, feishuCase, lastSync, techCase: techCaseRes.pctActiveCase || null });
      }
      if (msg.type === 'SAVE_SETTINGS') {
        const next = Object.assign({}, await getSettings(), msg.settings || {});
        await chrome.storage.local.set({ [SETTINGS_KEY]: next });
        await configureHourlyAlarm();
        return sendResponse({ ok: true, settings: next });
      }
      if (msg.type === 'TRIGGER_XMS_SCAN') {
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
        return sendResponse({ ok: triggered, reason: triggered ? 'OK' : 'TAB_UNREACHABLE' });
      }
      if (msg.type === 'OPEN_OR_FOCUS_URL' || msg.type === 'OPEN_OR_FOCUS_XMS') {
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
        return sendResponse({ ok: true });
      }

      // --- Part 2: Technician -> Feishu (WHY0De) Messages ---
      if (msg.type === 'PCT_TOGGLE_TECH_PANEL') {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        const tab = tabs && tabs[0];
        if (!tab || !tab.id) return sendResponse({ ok: false, error: 'No active tab' });
        try {
          await chrome.tabs.sendMessage(tab.id, { type: 'PCT_TOGGLE_PANEL' });
          return sendResponse({ ok: true });
        } catch (_) {
          await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: ['tech-page-hook.js'], world: 'MAIN' });
          await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['tech-feishu-content.js'] });
          return sendResponse({ ok: true, injected: true });
        }
      }
      if (msg.type === 'PCT_GET_STATE') {
        const cfg = await getTechConfig();
        return sendResponse({ ok: true, apiUrl: cfg.apiUrl, session: cfg.session });
      }
      if (msg.type === 'PCT_LOGIN') {
        const res = await pctTechApi('login', { userId: msg.userId, pin: msg.pin });
        if (res.ok && res.session) await chrome.storage.local.set({ pctSession: res.session });
        return sendResponse(res);
      }
      if (msg.type === 'PCT_LOGOUT') {
        await chrome.storage.local.remove('pctSession');
        return sendResponse({ ok: true });
      }
      if (msg.type === 'PCT_GET_JOBS') {
        return sendResponse(await pctTechApi('getMyJobs', {}));
      }
      if (msg.type === 'PCT_FETCH_MEDIA') {
        return sendResponse(await fetchMediaFile(msg.url, msg.fileName));
      }
      if (msg.type === 'PCT_CDP_PRESS_KEY') {
        const tabId = sender && sender.tab ? sender.tab.id : null;
        if (!tabId) return sendResponse({ ok: false, error: 'No active tab' });
        return sendResponse(await cdpPressKey(tabId, msg.key));
      }
      if (msg.type === 'PCT_SAVE_ACTIVE_CASE') {
        await chrome.storage.local.set({ pctActiveCase: msg.packet || null });
        await broadcastToFeishuTabs({ type: 'PCT_ACTIVE_CASE_UPDATED', packet: msg.packet });
        return sendResponse({ ok: true });
      }
      if (msg.type === 'PCT_GET_ACTIVE_CASE') {
        const data = await chrome.storage.local.get(['pctActiveCase']);
        return sendResponse({ ok: true, packet: data.pctActiveCase || null });
      }
      if (msg.type === 'PCT_CLEAR_ACTIVE_CASE') {
        await chrome.storage.local.remove('pctActiveCase');
        await broadcastToFeishuTabs({ type: 'PCT_ACTIVE_CASE_UPDATED', packet: null });
        return sendResponse({ ok: true });
      }
      if (msg.type === 'PCT_CDP_DETACH') {
        const tabId = sender && sender.tab ? sender.tab.id : null;
        if (tabId) await detachDebugger(tabId);
        return sendResponse({ ok: true });
      }

      sendResponse({ ok: false, error: 'Unknown message: ' + msg.type });
    } catch (err) {
      sendResponse({ ok: false, error: String(err && err.message ? err.message : err) });
    }
  })();
  return true;
});
