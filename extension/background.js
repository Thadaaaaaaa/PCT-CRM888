/**
 * PCT Order Helper v4.2 — Clean 2-Tab Side Panel Service Worker
 * - Opens Chrome Side Panel on toolbar click
 * - Fetches live Order Capacity CSV from Google Sheets using Chrome Google session
 * - Extracts rendered text & URL from active Xiaomi ASP tab (Service Order & Sales Order VIP)
 */
'use strict';

const DEFAULT_SHEET_ID = '1yLyOaIkjQs88BKud9b5lYWY05jiZ6TrIg35Pgz4afNk';
const DEFAULT_GID = '1526247490';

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

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || !msg.type) return;
  (async () => {
    try {
      if (msg.type === 'FETCH_ORDER_CAPACITY_CSV') return sendResponse(await fetchSheetCsv(msg.sheetId, msg.gid));
      if (msg.type === 'READ_XIAOMI_ASP_TAB') return sendResponse(await readActiveAspTab());
      sendResponse({ ok: false, error: 'Unknown message' });
    } catch (err) {
      sendResponse({ ok: false, error: String(err && err.message ? err.message : err) });
    }
  })();
  return true;
});
