/**
 * PCT Order & Feishu Helper — Unified Background Service Worker (Side Panel v3.1)
 * - Opens Chrome Side Panel when clicking toolbar icon
 * - Fetches live Order Capacity CSV from Google Sheets using Chrome Google session
 * - Extracts rendered text & URL from active Xiaomi ASP tab (Service Order & Sales Order VIP)
 * - Bridges PCT-CRM (sheet=837dc7) & PCT-Technician (sheet=WHY0De 18-col + real images + CDP)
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
      error: 'ไม่สามารถดึงข้อมูลชีทได้ (กรุณาเปิดไฟล์ Google Sheet ใน Chrome และตรวจสอบว่าล็อกอินบัญชีที่มีสิทธิ์เข้าถึงแล้ว)'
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

  if (!tab || !tab.id) {
    return { ok: false, error: 'ไม่พบแท็บ Xiaomi ASP ที่เปิดอยู่ (กรุณาเปิดหน้า Service Order หรือ Sales Order บน sg2.asp.mi.com ก่อนครับ)' };
  }
  if (!/asp\.mi\.com/i.test(String(tab.url || ''))) {
    return { ok: false, error: 'แท็บปัจจุบันไม่ใช่หน้า Xiaomi ASP (กรุณาเปิดหน้า sg2.asp.mi.com แล้วลองกดดึงใหม่)' };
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
    if (!combinedText.trim()) {
      return { ok: false, error: 'หน้า Xiaomi ASP ยังโหลดไม่เสร็จ กรุณารอสักครู่แล้วกดดึงใหม่' };
    }
    return { ok: true, url, text: combinedText, tabTitle: tab.title || '' };
  } catch (err) {
    return { ok: false, error: 'อ่านหน้า Xiaomi ASP ไม่สำเร็จ: ' + String(err && err.message ? err.message : err) };
  }
}

// ---------- Part 2: Feishu Broadcast & Technician Media/CDP ----------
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
  const data = await chrome.storage.local.get(['pctApiUrl', 'pctSession']);
  return { apiUrl: data.pctApiUrl || DEFAULT_TECH_API_URL, session: data.pctSession || null };
}

async function pctTechApi(action, payload = {}) {
  const cfg = await getTechConfig();
  const resp = await fetch(cfg.apiUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, token: cfg.session ? cfg.session.token : '', payload })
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
  if (mime.includes('json') || mime.includes('text/html')) return { ok: false, error: 'Non-media response (' + mime + ')' };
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

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return;
  (async () => {
    try {
      // Order Capacity & Xiaomi ASP
      if (msg.type === 'FETCH_ORDER_CAPACITY_CSV') return sendResponse(await fetchSheetCsv(msg.sheetId, msg.gid));
      if (msg.type === 'READ_XIAOMI_ASP_TAB') return sendResponse(await readActiveAspTab());

      // CRM Feishu (837dc7)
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

      // Technician Feishu (WHY0De)
      if (msg.type === 'PCT_TOGGLE_TECH_PANEL' || msg.type === 'PCT_TRIGGER_FEISHU_PASTE') {
        const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
        let tab = tabs && tabs[0];
        if (!tab || !/feishu\.cn|larkoffice\.com|larksuite\.com/i.test(String(tab.url || ''))) {
          const fsTabs = await chrome.tabs.query({
            url: ['https://*.feishu.cn/sheets/*', 'https://*.larkoffice.com/sheets/*', 'https://*.larksuite.com/sheets/*'],
            lastFocusedWindow: true
          });
          if (fsTabs && fsTabs.length) tab = fsTabs[0];
        }
        if (!tab || !tab.id || !/feishu\.cn|larkoffice\.com|larksuite\.com/i.test(String(tab.url || ''))) {
          return sendResponse({ ok: false, error: 'กรุณาเปิดชีท Feishu (WHY0De) ก่อน' });
        }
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
      if (msg.type === 'PCT_GET_JOBS') return sendResponse(await pctTechApi('getMyJobs', {}));
      if (msg.type === 'PCT_FETCH_MEDIA') return sendResponse(await fetchMediaFile(msg.url, msg.fileName));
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

      sendResponse({ ok: false, error: 'Unknown message' });
    } catch (err) {
      sendResponse({ ok: false, error: String(err && err.message ? err.message : err) });
    }
  })();
  return true;
});
