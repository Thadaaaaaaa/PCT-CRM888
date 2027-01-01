/**
 * PCT Helper v4.1 — Offscreen Clipboard Worker
 * Performs OS clipboard reads/writes (text & PNG images) inside an isolated
 * extension offscreen document so Feishu's active spreadsheet cell NEVER loses focus!
 */
'use strict';

function readClipboardText() {
  const ta = document.getElementById('clip-ta');
  ta.value = '';
  ta.focus();
  document.execCommand('paste');
  return String(ta.value || '');
}

function writeClipboardText(text) {
  const ta = document.getElementById('clip-ta');
  ta.value = String(text == null ? '' : text);
  ta.focus();
  ta.select();
  const ok = document.execCommand('copy');
  ta.value = '';
  return ok;
}

function base64ToBlob(b64, mime) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime || 'image/png' });
}

async function ensurePngDataUrlAndBlob(base64, mimeType) {
  const mime = String(mimeType || 'image/png').toLowerCase();
  const rawBlob = base64ToBlob(base64, mime);
  if (mime === 'image/png') {
    return { pngBlob: rawBlob, pngDataUrl: 'data:image/png;base64,' + base64 };
  }
  const bmp = await createImageBitmap(rawBlob);
  const cv = document.createElement('canvas');
  cv.width = bmp.width;
  cv.height = bmp.height;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.drawImage(bmp, 0, 0);
  if (bmp.close) bmp.close();
  const pngBlob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const pngDataUrl = cv.toDataURL('image/png');
  return { pngBlob, pngDataUrl };
}

async function writeClipboardPng(base64, mimeType) {
  const { pngBlob, pngDataUrl } = await ensurePngDataUrlAndBlob(base64, mimeType);
  // Method 1: Native ClipboardItem (fastest, cleanest binary PNG)
  try {
    if (navigator.clipboard && navigator.clipboard.write) {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
      return { ok: true, method: 'clipboard-item' };
    }
  } catch (_) {}

  // Method 2: ContentEditable <img> + execCommand('copy') (works without focus/user-activation!)
  const host = document.getElementById('clip-img-host');
  host.innerHTML = '';
  const img = document.createElement('img');
  img.src = pngDataUrl;
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = () => reject(new Error('Image decode failed'));
  });
  host.appendChild(img);
  const range = document.createRange();
  range.selectNodeContents(host);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  host.focus();
  const ok = document.execCommand('copy');
  sel.removeAllRanges();
  host.innerHTML = '';
  if (!ok) throw new Error('execCommand(copy) for PNG returned false');
  return { ok: true, method: 'execCommand-img' };
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.target !== 'offscreen') return;
  (async () => {
    try {
      if (msg.type === 'OFFSCREEN_READ_CLIPBOARD') {
        return sendResponse({ ok: true, text: readClipboardText() });
      }
      if (msg.type === 'OFFSCREEN_WRITE_TEXT') {
        const ok = writeClipboardText(msg.text);
        return sendResponse({ ok });
      }
      if (msg.type === 'OFFSCREEN_WRITE_PNG') {
        const res = await writeClipboardPng(msg.base64, msg.mimeType);
        return sendResponse(res);
      }
      sendResponse({ ok: false, error: 'Unknown offscreen action' });
    } catch (err) {
      sendResponse({ ok: false, error: String(err && err.message ? err.message : err) });
    }
  })();
  return true;
});
