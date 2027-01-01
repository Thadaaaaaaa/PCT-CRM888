/* ==========================================================================
   PCT × Xiaomi Fleet Hub V2 — Shared UI Primitives, Toasts, Modals & Ctrl+K
   ========================================================================== */
(function () {
  'use strict';
  window.PCT = window.PCT || {};

  function icon(name, size = 18, cls = '') {
    const paths = window.PCT.config.ICONS[name] || window.PCT.config.ICONS['sparkles'];
    return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  }

  function toast(message, type = 'success') {
    const stack = document.getElementById('toastStack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = `toast is-${type}`;
    const ic = type === 'danger' ? 'alert-triangle' : type === 'warning' ? 'clock' : 'check-circle';
    el.innerHTML = `${icon(ic, 17)}<span>${window.PCT.config.escapeHtml(message)}</span>`;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity 180ms ease, transform 180ms ease';
      el.style.opacity = '0';
      el.style.transform = 'translate3d(0, 8px, 0)';
      setTimeout(() => el.remove(), 200);
    }, 2900);
  }

  async function copyText(text, label = 'คัดลอกเรียบร้อย') {
    try {
      await navigator.clipboard.writeText(String(text || ''));
      toast(label, 'success');
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = String(text || '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      toast(label, 'success');
    }
  }

  // Smooth 60fps requestAnimationFrame counter for KPI numbers
  function animateCount(el, targetValue, suffix = '') {
    if (!el) return;
    const target = Number(targetValue);
    if (!Number.isFinite(target)) {
      el.textContent = String(targetValue ?? '—');
      return;
    }
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || target === 0) {
      el.textContent = target.toLocaleString('th-TH') + suffix;
      return;
    }
    const duration = 380;
    const start = performance.now();
    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(target * eased);
      el.textContent = current.toLocaleString('th-TH') + suffix;
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // Modal Controller (sticky header & footer guaranteed)
  function openModal({ title, bodyHtml, footerHtml = '', wide = false, onOpen }) {
    const backdrop = document.getElementById('modalBackdrop');
    const dialog = document.getElementById('modalDialog');
    document.getElementById('modalTitle').textContent = title || '';
    document.getElementById('modalBody').innerHTML = bodyHtml || '';
    const footerEl = document.getElementById('modalFooter');
    footerEl.innerHTML = footerHtml || '';
    footerEl.style.display = footerHtml ? 'flex' : 'none';
    dialog.classList.toggle('is-wide', Boolean(wide));
    backdrop.classList.add('is-open');
    backdrop.setAttribute('aria-hidden', 'false');
    if (typeof onOpen === 'function') onOpen(dialog);
  }

  function closeModal() {
    const backdrop = document.getElementById('modalBackdrop');
    backdrop.classList.remove('is-open');
    backdrop.setAttribute('aria-hidden', 'true');
  }

  // Slide-Over Drawer Controller
  function openDrawer({ title, bodyHtml, onOpen }) {
    const backdrop = document.getElementById('drawerBackdrop');
    document.getElementById('drawerTitle').textContent = title || '';
    document.getElementById('drawerBody').innerHTML = bodyHtml || '';
    backdrop.classList.add('is-open');
    backdrop.setAttribute('aria-hidden', 'false');
    if (typeof onOpen === 'function') onOpen(backdrop);
  }

  function closeDrawer() {
    const backdrop = document.getElementById('drawerBackdrop');
    backdrop.classList.remove('is-open');
    backdrop.setAttribute('aria-hidden', 'true');
  }

  // Unified Command Palette (Ctrl+K) — searches Menus, Cards, Postcodes & Error Codes!
  let cmdIndex = [];
  let cmdActiveIdx = 0;

  function buildCommandIndex() {
    const list = [];
    // 1. Live Routes / Menus from customizable navTree
    (window.PCT.state.navTree || window.PCT.config.NAV_GROUPS).forEach(group => {
      (group.items || []).forEach(item => {
        list.push({
          group: 'เมนูหลัก',
          iconHtml: window.PCT.icons.porcelainIcon(item.icon || 'folder', 28, item),
          title: item.label,
          sub: group.label,
          search: `${item.label} ${group.label} ${item.desc || ''} ${item.id}`.toLowerCase(),
          run: () => window.PCT.app.navigate(item.id)
        });
      });
    });

    // 2. Catalog Portal Cards & Templates
    const items = (window.PCT.state.catalog && window.PCT.state.catalog.items) || [];
    items.forEach(card => {
      if (card.category === 'cat_esfziig5' && !window.PCT.state.ownerMode) return;
      list.push({
        group: 'ลิงก์และเทมเพลต',
        iconHtml: window.PCT.icons.brandAppIcon(card.url, card.title, 28, card),
        title: card.title || 'ไม่มีชื่อ',
        sub: (card.desc || '').slice(0, 72) || window.PCT.config.domainLabel(card.url),
        search: `${card.title} ${card.desc} ${card.url || ''}`.toLowerCase(),
        run: () => {
          window.PCT.app.navigate(card.category || 'logi');
          if (card.url) toast(`เปิดหมวดของ "${card.title}" แล้ว`, 'success');
        }
      });
    });

    // 3. Postcode Zones
    const zones = window.PCT.config.getPostcodeZones();
    zones.forEach(z => {
      (z.places || []).forEach(([pc, place]) => {
        list.push({
          group: 'โซนพื้นที่จัดส่ง',
          icon: 'map-pin',
          title: `${pc} · ${z.label} (${z.id})`,
          sub: place,
          search: `${pc} ${place} ${z.label} ${z.id}`.toLowerCase(),
          run: () => {
            window.PCT.app.navigate('ops');
            setTimeout(() => {
              const inp = document.getElementById('zonePostcodeInput');
              if (inp) {
                inp.value = pc;
                inp.dispatchEvent(new Event('input', { bubbles: true }));
              }
            }, 60);
          }
        });
      });
    });

    // 4. Error Codes from Knowledge Base
    const errors = (window.PCT_ERROR_CODE_DATA && window.PCT_ERROR_CODE_DATA.records) || [];
    errors.forEach(rec => {
      list.push({
        group: 'Error Code (คลังความรู้)',
        icon: 'alert-triangle',
        title: `${rec.code} — ${rec.meaning}`,
        sub: `${rec.category || rec.product} · ${(rec.rootCause || '').slice(0, 64)}`,
        search: `${rec.code} ${rec.meaning} ${rec.rootCause || ''} ${rec.category || ''}`.toLowerCase(),
        run: () => {
          window.PCT.state.kb.selectedProduct = rec.product || 'ac';
          window.PCT.state.kb.tab = 'error';
          window.PCT.state.kb.search = rec.code;
          window.PCT.app.navigate('cat_1ysw82rn');
        }
      });
    });

    cmdIndex = list;
  }

  function renderCmdResults(query) {
    const q = String(query || '').trim().toLowerCase();
    const container = document.getElementById('cmdResults');
    const matches = q
      ? cmdIndex.filter(it => it.search.includes(q)).slice(0, 22)
      : cmdIndex.filter(it => it.group === 'เมนูหลัก').slice(0, 10);

    cmdActiveIdx = 0;
    if (!matches.length) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">${icon('search', 22)}</div><div>ไม่พบผลลัพธ์สำหรับ “${window.PCT.config.escapeHtml(query)}”</div></div>`;
      return;
    }

    const grouped = new Map();
    matches.forEach(m => {
      if (!grouped.has(m.group)) grouped.set(m.group, []);
      grouped.get(m.group).push(m);
    });

    let html = '';
    let flatIdx = 0;
    grouped.forEach((arr, grp) => {
      html += `<div class="cmd-group-title">${window.PCT.config.escapeHtml(grp)}</div>`;
      arr.forEach(item => {
        const idx = flatIdx++;
        const thumb = item.iconHtml || `<span style="color:var(--brand);display:inline-flex;">${icon(item.icon || 'sparkles', 17)}</span>`;
        html += `
          <button type="button" class="cmd-item ${idx === 0 ? 'is-selected' : ''}" data-cmd-idx="${idx}">
            ${thumb}
            <span style="min-width:0;flex:1;">
              <div class="cmd-item-title">${window.PCT.config.escapeHtml(item.title)}</div>
              <div class="cmd-item-sub">${window.PCT.config.escapeHtml(item.sub || '')}</div>
            </span>
          </button>`;
      });
    });
    container.innerHTML = html;
    container._matches = matches;
    container.querySelectorAll('.cmd-item').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-cmd-idx'));
        closeCommandPalette();
        if (matches[i]) matches[i].run();
      });
    });
  }

  function openCommandPalette() {
    buildCommandIndex();
    const backdrop = document.getElementById('cmdBackdrop');
    const input = document.getElementById('cmdInput');
    backdrop.classList.add('is-open');
    backdrop.setAttribute('aria-hidden', 'false');
    input.value = '';
    renderCmdResults('');
    setTimeout(() => input.focus(), 30);
    // Lazy-load 667KB Knowledge Base & Error Codes in background on first Ctrl+K open
    if (!window.PCT_ERROR_CODE_DATA && window.PCT.config.loadKnowledgeData) {
      window.PCT.config.loadKnowledgeData().then(() => {
        buildCommandIndex();
        if (backdrop.classList.contains('is-open')) renderCmdResults(input.value);
      });
    }
  }

  function closeCommandPalette() {
    const backdrop = document.getElementById('cmdBackdrop');
    backdrop.classList.remove('is-open');
    backdrop.setAttribute('aria-hidden', 'true');
  }

  function initGlobalOverlays() {
    document.getElementById('modalCloseBtn').innerHTML = icon('x', 17);
    document.getElementById('drawerCloseBtn').innerHTML = icon('x', 17);
    document.getElementById('cmdModalIcon').innerHTML = icon('search', 18);

    document.getElementById('modalCloseBtn').addEventListener('click', closeModal);
    document.getElementById('modalBackdrop').addEventListener('click', e => {
      if (e.target.id === 'modalBackdrop') closeModal();
    });

    document.getElementById('drawerCloseBtn').addEventListener('click', closeDrawer);
    document.getElementById('drawerBackdrop').addEventListener('click', e => {
      if (e.target.id === 'drawerBackdrop') closeDrawer();
    });

    document.getElementById('cmdBackdrop').addEventListener('click', e => {
      if (e.target.id === 'cmdBackdrop') closeCommandPalette();
    });

    const cmdInput = document.getElementById('cmdInput');
    cmdInput.addEventListener('input', () => renderCmdResults(cmdInput.value));
    cmdInput.addEventListener('keydown', e => {
      const container = document.getElementById('cmdResults');
      const items = container.querySelectorAll('.cmd-item');
      if (!items.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        cmdActiveIdx = (cmdActiveIdx + 1) % items.length;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        cmdActiveIdx = (cmdActiveIdx - 1 + items.length) % items.length;
      } else if (e.key === 'Enter') {
        e.preventDefault();
        items[cmdActiveIdx]?.click();
        return;
      } else {
        return;
      }
      items.forEach((el, idx) => el.classList.toggle('is-selected', idx === cmdActiveIdx));
      items[cmdActiveIdx]?.scrollIntoView({ block: 'nearest' });
    });

    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openCommandPalette();
      } else if (e.key === 'Escape') {
        closeCommandPalette();
        closeModal();
        closeDrawer();
      }
    });
  }

  window.PCT.ui = {
    icon,
    toast,
    copyText,
    animateCount,
    openModal,
    closeModal,
    openDrawer,
    closeDrawer,
    openCommandPalette,
    closeCommandPalette,
    initGlobalOverlays
  };
})();
