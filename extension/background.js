/**
 * PCT Order & Feishu Helper — Unified Background Service Worker (v4.0)
 * - Chrome Side Panel on toolbar click
 * - Live Order Capacity CSV fetch (Google Chrome session)
 * - Active Xiaomi ASP tab reader (Service Order & Sales Order VIP)
 * - Live Back Office (admin.html) case reader via chrome.scripting (no page refresh needed!)
 * - Drive media proxy + Admin Token fallback + OffscreenCanvas PNG conversion (zero Feishu CSP error!)
 * - Safe CDP debugger attach/detach + Feishu tab focus transfer
 */
'use strict';

const DEFAULT_SHEET_ID = '1yLyOaIkjQs88BKud9b5lYWY05jiZ6TrIg35Pgz4afNk';
const DEFAULT_GID = '1526247490';
const FEISHU_CASE_KEY = 'pct_feishu_crm_case_v2';
const DEFAULT_TECH_API_URL =
  'https://script.google.com/macros/s/AKfycbz3NNqb8zRf_3xv-7ulNCYhPNufI-Ju_g96s6y-GiTJI0e7Vui3X1InccYWxbXaREje/exec';

if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
}

chrome.action.onClicked.addListener(async (tab) => {
  try {
    if (chrome.sidePanel && chrome.sidePanel.open && tab && tab.windowId) {
      await chrome.sidePanel.open({ windowId: tab.windowId });
    }
  } catch (err) {
    console.error('Side panel open error:', err);
  }
});

// ---------- Part 0: Offscreen Clipboard Document + Auto-Reinject Open Tabs ----------
let creatingOffscreen = null;
async function ensureOffscreenDocument() {
  if (!chrome.offscreen) return false;
  try {
    if (chrome.runtime.getContexts) {
      const ctxs = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
      if (ctxs && ctxs.length > 0) return true;
    }
  } catch (_) {}
  if (creatingOffscreen) { await creatingOffscreen; return true; }
  creatingOffscreen = chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['CLIPBOARD'],
    justification: 'Read and write text and PNG images to clipboard without stealing focus from Feishu cells'
  }).catch(() => {});
  await creatingOffscreen;
  creatingOffscreen = null;
  return true;
}

async function sendOffscreen(msg) {
  const ready = await ensureOffscreenDocument();
  if (!ready) return { ok: false, error: 'Offscreen API unavailable' };
  return new Promise(resolve => {
    chrome.runtime.sendMessage(Object.assign({ target: 'offscreen' }, msg), resp => {
      if (chrome.runtime.lastError) resolve({ ok: false, error: chrome.runtime.lastError.message });
      else resolve(resp || { ok: false, error: 'No offscreen response' });
    });
  });
}

async function reinjectOpenTabs() {
  try {
    const adminTabs = await chrome.tabs.query({
      url: ['https://thadaaaaaaa.github.io/*', 'http://localhost/*', 'http://127.0.0.1/*']
    });
    for (const t of adminTabs) {
      if (t && t.id && /admin\.html|PCT-Technician888/i.test(String(t.url || ''))) {
        chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['tech-admin-bridge.js'] }).catch(() => {});
      }
    }
  } catch (_) {}
  try {
    const fsTabs = await chrome.tabs.query({
      url: ['https://*.feishu.cn/sheets/*', 'https://*.larkoffice.com/sheets/*', 'https://*.larksuite.com/sheets/*']
    });
    for (const t of fsTabs) {
      if (t && t.id && !/sheet=837dc7/i.test(String(t.url || ''))) {
        chrome.scripting.executeScript({ target: { tabId: t.id, allFrames: true }, files: ['tech-page-hook.js'], world: 'MAIN' }).catch(() => {});
        chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['tech-feishu-content.js'] }).catch(() => {});
      }
    }
  } catch (_) {}
}

chrome.runtime.onInstalled.addListener(() => { reinjectOpenTabs(); });
chrome.runtime.onStartup.addListener(() => { reinjectOpenTabs(); });

// ---------- Part 1: Order Capacity CSV & Xiaomi ASP Active Tab Reader ----------
async function fetchSheetCsv(sheetId, gid) {
  const sid = String(sheetId || DEFAULT_SHEET_ID).trim();
  const g = String(gid == null || gid === '' ? DEFAULT_GID : gid).trim();
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sid)}/export?format=csv&gid=${encodeURIComponent(g)}&_ts=${Date.now()}`;

  const resp = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    redirect: 'follow',
    cache: 'no-store'
  });

  const text = await resp.text();
  const ct = String(resp.headers.get('content-type') || '').toLowerCase();

  if (!resp.ok || ct.includes('text/html') || /^\s*<!doctype html/i.test(text) || /^\s*<html/i.test(text)) {
    return {
      ok: false,
      needAuth: true,
      status: resp.status,
      error: 'ไม่สามารถดึงข้อมูลชีทได้ (กรุณาเปิดไฟล์ Google Sheet ใน Chrome และล็อกอินบัญชีที่มีสิทธิ์)'
    };
  }
  return { ok: true, csv: text, sheetId: sid, gid: g, fetchedAt: new Date().toISOString() };
}

async function readActiveAspTab() {
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  let tab = tabs && tabs[0];

  if (!tab || !/asp\.mi\.com/i.test(String(tab.url || ''))) {
    const aspTabs = await chrome.tabs.query({ url: ['https://*.asp.mi.com/*'], lastFocusedWindow: true });
    if (aspTabs && aspTabs.length) tab = aspTabs[0];
  }

  if (!tab || !tab.id || !/asp\.mi\.com/i.test(String(tab.url || ''))) {
    return { ok: false, error: 'ไม่พบแท็บ Xiaomi ASP (กรุณาเปิดหน้า Service Order หรือ Sales Order บน sg2.asp.mi.com ก่อน)' };
  }

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      func: () => ({
        url: location.href,
        text: document.body ? (document.body.innerText || '') : ''
      })
    });
    const frames = (results || []).map(r => r && r.result).filter(Boolean);
    const combinedText = frames.map(f => f.text).filter(Boolean).join('\n');
    const url = (frames[0] && frames[0].url) || tab.url || '';
    if (!combinedText.trim()) return { ok: false, error: 'หน้า Xiaomi ASP ยังโหลดไม่เสร็จ' };
    return { ok: true, url, text: combinedText, tabTitle: tab.title || '' };
  } catch (err) {
    return { ok: false, error: 'อ่านหน้า Xiaomi ASP ไม่สำเร็จ: ' + String(err && err.message ? err.message : err) };
  }
}

// ---------- Part 2: Live Back Office Case Reader (works even without refreshing admin.html!) ----------
async function readCaseFromOpenAdminTab() {
  const tabs = await chrome.tabs.query({
    url: ['https://thadaaaaaaa.github.io/*', 'http://localhost/*', 'http://127.0.0.1/*']
  });
  const adminTab = tabs.find(t => /admin\.html|PCT-Technician888/i.test(String(t.url || '')));
  if (!adminTab || !adminTab.id) {
    return { ok: false, reason: 'NO_ADMIN_TAB' };
  }
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: adminTab.id },
      world: 'MAIN',
      func: () => {
        let token = '';
        try {
          const raw = localStorage.getItem('pct.v35.session') || sessionStorage.getItem('pct.v35.session');
          if (raw) token = (JSON.parse(raw) || {}).token || '';
        } catch (_) {}
        const apiUrl = (window.PCT && window.PCT.getApiUrl) ? window.PCT.getApiUrl() : '';
        let pkt = window.__PCT_LAST_FEISHU_PACKET__ || null;
        if (!pkt) {
          try {
            const node = document.getElementById('pct-feishu-staged-json');
            if (node && node.textContent) pkt = JSON.parse(node.textContent);
          } catch (_) {}
        }
        if (pkt && Array.isArray(pkt.cols) && pkt.cols.length) {
          return Object.assign({}, pkt, {
            adminToken: pkt.adminToken || token,
            apiUrl: pkt.apiUrl || apiUrl
          });
        }
        return { _sessionOnly: true, adminToken: token, apiUrl };
      }
    });
    const res = results && results[0] && results[0].result;
    if (res && !res._sessionOnly && Array.isArray(res.cols) && res.cols.length) {
      await saveActiveTechCase(res);
      return { ok: true, packet: res, source: 'admin-tab' };
    }
    if (res && (res.adminToken || res.apiUrl)) {
      const updates = {};
      if (res.apiUrl) updates.pctApiUrl = res.apiUrl;
      if (res.adminToken) updates.pctSession = { token: res.adminToken };
      await chrome.storage.local.set(updates);
    }
    return { ok: false, reason: 'NO_PACKET_ON_ADMIN_TAB' };
  } catch (err) {
    return { ok: false, reason: String(err && err.message ? err.message : err) };
  }
}

async function saveActiveTechCase(packet) {
  const updates = { pctActiveCase: packet || null };
  if (packet && packet.apiUrl) updates.pctApiUrl = packet.apiUrl;
  if (packet && packet.adminToken) updates.pctSession = { token: packet.adminToken };
  await chrome.storage.local.set(updates);
  await broadcastToFeishuTabs({ type: 'PCT_ACTIVE_CASE_UPDATED', packet: packet || null });
}

// ---------- Part 3: Feishu Broadcast, Drive Media Fetch & OffscreenCanvas PNG Conversion ----------
async function broadcastToFeishuTabs(msg) {
  try {
    const tabs = await chrome.tabs.query({
      url: ['https://*.feishu.cn/*', 'https://*.larkoffice.com/*', 'https://*.larksuite.com/*']
    });
    for (const t of tabs) {
      if (t && t.id) chrome.tabs.sendMessage(t.id, msg).catch(() => {});
    }
  } catch (_) {}
}

async function getTechConfig() {
  const data = await chrome.storage.local.get(['pctApiUrl', 'pctSession', 'pctActiveCase']);
  const pkt = data.pctActiveCase || {};
  return {
    apiUrl: pkt.apiUrl || data.pctApiUrl || DEFAULT_TECH_API_URL,
    token: pkt.adminToken || (data.pctSession && data.pctSession.token) || ''
  };
}

async function pctTechApi(action, payload = {}) {
  const cfg = await getTechConfig();
  const resp = await fetch(cfg.apiUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, token: cfg.token, payload })
  });
  const text = await resp.text();
  try { return JSON.parse(text); } catch (_) { return { ok: false, error: 'ไม่สามารถอ่านข้อมูลจากระบบ PCT Technician ได้' }; }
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

function base64ToBlob(b64, mime) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime || 'image/jpeg' });
}

async function convertImageBase64ToPng(b64, mime) {
  const m = String(mime || '').toLowerCase();
  if (m === 'image/png' || m.startsWith('video/')) return { mimeType: m || 'image/png', base64: b64 };
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas !== 'function') {
    return { mimeType: m || 'image/jpeg', base64: b64 };
  }
  try {
    const rawBlob = base64ToBlob(b64, m || 'image/jpeg');
    const bmp = await createImageBitmap(rawBlob);
    const cv = new OffscreenCanvas(bmp.width, bmp.height);
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, bmp.width, bmp.height);
    ctx.drawImage(bmp, 0, 0);
    if (bmp.close) bmp.close();
    const pngBlob = await cv.convertToBlob({ type: 'image/png' });
    const pngBuf = await pngBlob.arrayBuffer();
    return { mimeType: 'image/png', base64: arrayBufferToBase64(pngBuf) };
  } catch (_) {
    return { mimeType: m || 'image/jpeg', base64: b64 };
  }
}

async function fetchMediaFile(url, fallbackName) {
  const rawUrl = String(url || '').trim();
  const fid = extractDriveFileId(rawUrl);

  // 1. Try GAS feishuMedia proxy (JSON { ok, mimeType, base64, name })
  if (rawUrl.includes('action=feishuMedia') || rawUrl.includes('action=feishuPng')) {
    try {
      const resp = await fetch(rawUrl, { redirect: 'follow' });
      if (resp.ok) {
        const ct = String(resp.headers.get('content-type') || '').toLowerCase();
        if (ct.includes('json') || ct.includes('text/plain')) {
          const j = JSON.parse(await resp.text());
          if (j && j.ok && j.base64) {
            const conv = await convertImageBase64ToPng(j.base64, j.mimeType || 'image/png');
            const ext = conv.mimeType.includes('png') ? 'png' : (conv.mimeType.includes('video') ? 'mp4' : 'jpg');
            const baseName = fallbackName || j.name || ('media_' + (fid || Date.now()));
            const name = /\.[a-z0-9]{2,4}$/i.test(baseName) ? baseName : (baseName + '.' + ext);
            return { ok: true, name, mimeType: conv.mimeType, base64: conv.base64 };
          }
        }
      }
    } catch (_) {}
  }

  // 2. Fallback: Authenticated fetchDriveFileBase64 using synced Admin Token
  if (fid) {
    try {
      const res = await pctTechApi('fetchDriveFileBase64', { fileId: fid });
      if (res && res.ok && res.base64) {
        const conv = await convertImageBase64ToPng(res.base64, res.mimeType || 'image/jpeg');
        const ext = conv.mimeType.includes('png') ? 'png' : (conv.mimeType.includes('video') ? 'mp4' : 'jpg');
        const baseName = fallbackName || res.name || ('media_' + fid);
        const name = /\.[a-z0-9]{2,4}$/i.test(baseName) ? baseName : (baseName + '.' + ext);
        return { ok: true, name, mimeType: conv.mimeType, base64: conv.base64 };
      }
    } catch (_) {}
  }

  // 3. Fallback: Direct public lh3 image URL
  const targetUrl = fid ? ('https://lh3.googleusercontent.com/d/' + fid) : rawUrl;
  const resp = await fetch(targetUrl, { redirect: 'follow' });
  if (!resp.ok) return { ok: false, error: 'HTTP ' + resp.status };
  const mime = String(resp.headers.get('content-type') || 'image/jpeg').toLowerCase();
  if (mime.includes('json') || mime.includes('text/html')) {
    return { ok: false, error: 'ไม่ได้สิทธิ์เข้าถึงไฟล์ (' + mime + ')' };
  }
  const buf = await resp.arrayBuffer();
  const conv = await convertImageBase64ToPng(arrayBufferToBase64(buf), mime);
  const ext = conv.mimeType.includes('png') ? 'png' : (conv.mimeType.includes('mp4') ? 'mp4' : 'jpg');
  const baseName = fallbackName || ('media_' + Date.now());
  const name = /\.[a-z0-9]{2,4}$/i.test(baseName) ? baseName : (baseName + '.' + ext);
  return { ok: true, name, mimeType: conv.mimeType, base64: conv.base64 };
}

// ---------- Part 4: Safe Chrome Debugger (CDP Paste & ArrowRight) ----------
const attachedTabs = new Set();
if (chrome.debugger && chrome.debugger.onDetach) {
  chrome.debugger.onDetach.addListener((source) => {
    if (source && source.tabId) attachedTabs.delete(source.tabId);
  });
}

async function ensureDebugger(tabId) {
  if (attachedTabs.has(tabId)) return;
  try {
    await chrome.debugger.attach({ tabId }, '1.3');
    attachedTabs.add(tabId);
  } catch (err) {
    // If stale debugger attached, try detach then re-attach once
    try { await chrome.debugger.detach({ tabId }); } catch (_) {}
    await chrome.debugger.attach({ tabId }, '1.3');
    attachedTabs.add(tabId);
  }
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
    type: 'rawKeyDown', key: spec.key, code: spec.code,
    windowsVirtualKeyCode: spec.vk, nativeVirtualKeyCode: spec.vk,
    ...(spec.modifiers ? { modifiers: spec.modifiers } : {}),
    ...(spec.commands ? { commands: spec.commands } : {})
  });
  await chrome.debugger.sendCommand(target, 'Input.dispatchKeyEvent', {
    type: 'keyUp', key: spec.key, code: spec.code,
    windowsVirtualKeyCode: spec.vk, nativeVirtualKeyCode: spec.vk,
    ...(spec.modifiers ? { modifiers: spec.modifiers } : {})
  });
  return { ok: true };
}

async function findAndFocusFeishuTab() {
  const active = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  let tab = active && active[0];
  if (!tab || !/feishu\.cn|larkoffice\.com|larksuite\.com/i.test(String(tab.url || ''))) {
    const fsTabs = await chrome.tabs.query({
      url: ['https://*.feishu.cn/sheets/*', 'https://*.larkoffice.com/sheets/*', 'https://*.larksuite.com/sheets/*']
    });
    tab = fsTabs.find(t => /WHY0De/i.test(String(t.url || ''))) || fsTabs[0];
  }
  if (!tab || !tab.id) return null;
  try {
    await chrome.tabs.update(tab.id, { active: true });
    if (tab.windowId) await chrome.windows.update(tab.windowId, { focused: true });
  } catch (_) {}
  return tab;
}

// ---------- Unified Message Router ----------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return;
  (async () => {
    try {
      if (msg.type === 'PCT_SIDEPANEL_INIT') {
        reinjectOpenTabs();
        return sendResponse({ ok: true });
      }
      if (msg.type === 'PCT_OFFSCREEN_READ_CLIPBOARD') return sendResponse(await sendOffscreen({ type: 'OFFSCREEN_READ_CLIPBOARD' }));
      if (msg.type === 'PCT_OFFSCREEN_WRITE_TEXT') return sendResponse(await sendOffscreen({ type: 'OFFSCREEN_WRITE_TEXT', text: msg.text }));
      if (msg.type === 'PCT_OFFSCREEN_WRITE_PNG') return sendResponse(await sendOffscreen({ type: 'OFFSCREEN_WRITE_PNG', base64: msg.base64, mimeType: msg.mimeType }));

      if (msg.type === 'FETCH_ORDER_CAPACITY_CSV') return sendResponse(await fetchSheetCsv(msg.sheetId, msg.gid));
      if (msg.type === 'READ_XIAOMI_ASP_TAB') return sendResponse(await readActiveAspTab());
      if (msg.type === 'PCT_READ_ADMIN_CASE') return sendResponse(await readCaseFromOpenAdminTab());

      if (msg.type === 'STAGE_FEISHU_CRM_ROW') {
        const staged = Object.assign({ stagedAt: Date.now() }, msg.caseData || {});
        await chrome.storage.local.set({ [FEISHU_CASE_KEY]: staged });
        await broadcastToFeishuTabs({ type: 'FEISHU_CRM_CASE_UPDATED', caseData: staged });
        return sendResponse({ ok: true, caseData: staged });
      }
      if (msg.type === 'GET_FEISHU_CRM_ROW') {
        const r = await chrome.storage.local.get(FEISHU_CASE_KEY);
        return sendResponse({ ok: true, caseData: r[FEISHU_CASE_KEY] || null });
      }
      if (msg.type === 'CLEAR_FEISHU_CRM_ROW') {
        await chrome.storage.local.remove(FEISHU_CASE_KEY);
        await broadcastToFeishuTabs({ type: 'FEISHU_CRM_CASE_UPDATED', caseData: null });
        return sendResponse({ ok: true });
      }

      if (msg.type === 'PCT_TOGGLE_TECH_PANEL' || msg.type === 'PCT_TRIGGER_FEISHU_PASTE') {
        const tab = await findAndFocusFeishuTab();
        if (!tab || !tab.id) return sendResponse({ ok: false, error: 'กรุณาเปิดชีท Feishu (WHY0De) ก่อน' });
        const actionType = msg.type === 'PCT_TRIGGER_FEISHU_PASTE' ? 'PCT_START_AUTO_PASTE' : 'PCT_TOGGLE_PANEL';
        try {
          await chrome.tabs.sendMessage(tab.id, { type: actionType });
          return sendResponse({ ok: true });
        } catch (_) {
          await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: ['tech-page-hook.js'], world: 'MAIN' });
          await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['tech-feishu-content.js'] });
          setTimeout(() => { chrome.tabs.sendMessage(tab.id, { type: actionType }).catch(() => {}); }, 350);
          return sendResponse({ ok: true, injected: true });
        }
      }

      if (msg.type === 'PCT_GET_STATE') {
        const cfg = await getTechConfig();
        return sendResponse({ ok: true, apiUrl: cfg.apiUrl, session: cfg.token ? { token: cfg.token } : null });
      }
      if (msg.type === 'PCT_FETCH_MEDIA') return sendResponse(await fetchMediaFile(msg.url, msg.fileName));
      if (msg.type === 'PCT_CDP_PRESS_KEY') {
        const tabId = sender && sender.tab ? sender.tab.id : null;
        if (!tabId) return sendResponse({ ok: false, error: 'No active tab' });
        return sendResponse(await cdpPressKey(tabId, msg.key));
      }
      if (msg.type === 'PCT_SAVE_ACTIVE_CASE') {
        await saveActiveTechCase(msg.packet || null);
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
