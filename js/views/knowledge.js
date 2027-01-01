/* ==========================================================================
   PCT × Xiaomi Fleet Hub V2 — Unified Knowledge Base & Error Code Lookup
   ========================================================================== */
(function () {
  'use strict';
  window.PCT = window.PCT || {};
  window.PCT.views = window.PCT.views || {};

  const PROD_META = [
    { id: 'ac', label: 'เครื่องปรับอากาศ', sub: 'Mijia Air Conditioner Pro Eco 5-Star', icon: 'wind', accent: '#0EA5E9' },
    { id: 'washer', label: 'เครื่องซักผ้า', sub: 'Xiaomi Washer & Dryer 10.5kg', icon: 'droplets', accent: '#10B981' },
    { id: 'fridge', label: 'ตู้เย็น', sub: 'Xiaomi Refrigerator 510L', icon: 'snowflake', accent: '#8B5CF6' }
  ];

  function getMergedProductData(prodId) {
    const kb = window.PCT_KB_DATA || { base: {}, extra: {} };
    const b = (kb.base && kb.base[prodId]) || { general: [], qa: [] };
    const e = (kb.extra && kb.extra[prodId]) || { general: [], qa: [] };
    const errors = ((window.PCT_ERROR_CODE_DATA && window.PCT_ERROR_CODE_DATA.records) || []).filter(r => r.product === prodId);
    return {
      general: [...(b.general || []), ...(e.general || [])],
      qa: [...(b.qa || []), ...(e.qa || [])],
      errors
    };
  }

  function render(container) {
    // Lazy-load heavy 667KB KB + Error Codes bundle on first visit to Knowledge Base!
    if (!window.PCT_KB_DATA || !window.PCT_ERROR_CODE_DATA) {
      container.innerHTML = `
        <div class="view-enter">
          <section class="page-hero">
            <div class="page-hero-left">
              ${window.PCT.icons.categorySquircle('cat_1ysw82rn', 46)}
              <div>
                <div class="page-eyebrow">Technical Knowledge Base</div>
                <h1 class="page-title">คลังความรู้ คู่มือช่าง และ Error Code</h1>
                <p class="page-desc">กำลังโหลดฐานข้อมูลคลังความรู้และ Error Code...</p>
              </div>
            </div>
          </section>
          <div class="portal-grid">
            <div class="panel"><div class="skeleton" style="height:120px;"></div></div>
            <div class="panel"><div class="skeleton" style="height:120px;"></div></div>
            <div class="panel"><div class="skeleton" style="height:120px;"></div></div>
          </div>
        </div>`;
      window.PCT.config.loadKnowledgeData().then(() => {
        if (window.PCT.state.route === 'cat_1ysw82rn') render(container);
      });
      return;
    }

    const st = window.PCT.state.kb;
    const { escapeHtml } = window.PCT.config;
    const { icon } = window.PCT.ui;
    const allErrors = (window.PCT_ERROR_CODE_DATA && window.PCT_ERROR_CODE_DATA.records) || [];

    const q = (st.search || '').trim().toLowerCase();

    container.innerHTML = `
      <div class="view-enter">
        <section class="page-hero">
          <div class="page-hero-left">
            ${window.PCT.icons.categorySquircle('cat_1ysw82rn', 46)}
            <div>
              <div class="page-eyebrow">Technical Knowledge Base</div>
              <h1 class="page-title">คลังความรู้ คู่มือช่าง และ Error Code</h1>
              <p class="page-desc">ค้นหาอาการเสีย วิธีแก้ไข และรหัส Error Code ทุกกลุ่มสินค้าได้ในช่องเดียว (หรือกด Ctrl+K จากทุกหน้า)</p>
            </div>
          </div>
          ${st.selectedProduct ? `<div class="page-hero-actions"><button type="button" class="btn" id="kbBackBtn">${icon('chevron-left', 15)}<span>กลับไปเลือกสินค้า</span></button></div>` : ''}
        </section>

        <!-- Single Unified Search Bar (Zero duplicate search boxes!) -->
        <section class="panel" style="padding:16px 18px;">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <div style="position:relative;flex:1;min-width:240px;">
              <span style="position:absolute;left:12px;top:50%;transform:translateY(-50%);color:var(--text-muted);display:inline-flex;">${icon('search', 16)}</span>
              <input id="kbSearchInput" type="search" class="input" style="padding-left:38px;" placeholder="พิมพ์ค้นหา Error Code (เช่น F1.1, E1), อาการ (เช่น น้ำหยด, ไม่เย็น) หรือคำถาม..." value="${escapeHtml(st.search)}" />
            </div>
            ${st.search ? `<button type="button" class="btn btn-sm" id="kbClearSearch">ล้างคำค้น</button>` : ''}
          </div>
          <div style="display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:10px;">
            <span style="font-size:12px;color:var(--text-muted);margin-right:4px;">ค้นหายอดนิยม:</span>
            ${['F1.1', 'F2.1', 'ไม่เย็น', 'น้ำหยด', 'ไม่ปั่น', 'รับประกัน'].map(tag => `
              <button type="button" class="btn btn-sm" style="height:27px;font-size:12px;border-radius:999px;" data-kb-tag="${tag}">${tag}</button>
            `).join('')}
          </div>
        </section>

        <div id="kbContentMount"></div>
      </div>
    `;

    const mount = document.getElementById('kbContentMount');

    function renderProductSelector() {
      mount.innerHTML = `
        <div class="portal-grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr));align-items:stretch;">
          ${PROD_META.map((p, idx) => {
            const d = getMergedProductData(p.id);
            return `
              <article class="portal-card lift-hover stagger-item" style="--i:${idx};cursor:pointer;height:100%;" data-select-prod="${p.id}">
                <div style="display:flex;align-items:center;gap:12px;min-width:0;">
                  <div style="width:44px;height:44px;border-radius:12px;background:${p.accent}1A;color:${p.accent};display:grid;place-items:center;flex-shrink:0;">
                    ${icon(p.icon, 22)}
                  </div>
                  <div style="min-width:0;flex:1;">
                    <h3 class="portal-card-title">${escapeHtml(p.label)}</h3>
                    <div style="font-size:12.5px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(p.sub)}">${escapeHtml(p.sub)}</div>
                  </div>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;flex:1;align-content:flex-start;">
                  <span class="badge badge-neutral">${d.general.length} หัวข้อทั่วไป</span>
                  <span class="badge badge-info">${d.qa.length} Q&A</span>
                  <span class="badge badge-danger">${d.errors.length} Error Code</span>
                </div>
                <div class="portal-card-actions" style="justify-content:space-between;margin-top:auto;">
                  <span style="font-size:12.5px;font-weight:600;color:var(--brand);">เปิดคลังข้อมูลสินค้านี้</span>
                  <span style="color:var(--brand);display:inline-flex;">${icon('chevron-right', 16)}</span>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `;

      mount.querySelectorAll('[data-select-prod]').forEach(card => {
        card.addEventListener('click', () => {
          st.selectedProduct = card.getAttribute('data-select-prod');
          render(container);
        });
      });
    }

    function renderAccordions(records, type) {
      if (!records.length) {
        return `<div class="empty-state"><div class="empty-state-icon">${icon('search', 22)}</div><div>ไม่พบข้อมูลที่ตรงกับคำค้นหา</div></div>`;
      }
      return records.slice(0, 60).map((rec, i) => {
        if (type === 'error') {
          const steps = Array.isArray(rec.troubleshootingSteps) && rec.troubleshootingSteps.length
            ? rec.troubleshootingSteps.map((s, idx) => `${idx + 1}. ${s}`).join('\n')
            : (rec.troubleshooting || '');
          const sevBadge = rec.severity === 'critical' ? 'badge-danger' : 'badge-warning';
          return `
            <div class="accordion-item ${i === 0 ? 'is-open' : ''}">
              <button type="button" class="accordion-trigger">
                <span style="display:flex;align-items:center;gap:10px;min-width:0;">
                  <span class="badge ${sevBadge} mono">${escapeHtml(rec.code)}</span>
                  <span style="font-weight:700;">${escapeHtml(rec.meaning)}</span>
                </span>
                <span class="accordion-chevron">${icon('chevron-down', 16)}</span>
              </button>
              <div class="accordion-body">
                <div class="accordion-inner">
                  <div class="accordion-content">
                    ${rec.rootCause ? `<div style="margin-bottom:8px;"><strong>สาเหตุหลัก:</strong> ${escapeHtml(rec.rootCause)}</div>` : ''}
                    ${steps ? `<div style="margin-bottom:10px;"><strong>แนวทางตรวจสอบและแก้ไข:</strong>\n${escapeHtml(steps)}</div>` : ''}
                    <button type="button" class="btn btn-soft btn-sm" data-copy-kb="${escapeHtml(`${rec.code} (${rec.meaning})\nสาเหตุ: ${rec.rootCause || '-'}\nแนวทางแก้ไข:\n${steps}`)}">${icon('copy', 13)}<span>คัดลอกแนวทางแก้ไข</span></button>
                  </div>
                </div>
              </div>
            </div>`;
        }
        const title = type === 'qa' ? rec.q : rec.topic;
        const body = type === 'qa' ? rec.a : rec.detail;
        return `
          <div class="accordion-item ${i === 0 ? 'is-open' : ''}">
            <button type="button" class="accordion-trigger">
              <span>${escapeHtml(title)}</span>
              <span class="accordion-chevron">${icon('chevron-down', 16)}</span>
            </button>
            <div class="accordion-body">
              <div class="accordion-inner">
                <div class="accordion-content">
                  <div style="margin-bottom:10px;">${escapeHtml(body)}</div>
                  <button type="button" class="btn btn-soft btn-sm" data-copy-kb="${escapeHtml(`${title}\n${body}`)}">${icon('copy', 13)}<span>คัดลอกคำตอบ</span></button>
                </div>
              </div>
            </div>
          </div>`;
      }).join('');
    }

    function bindAccordionEvents() {
      mount.querySelectorAll('.accordion-trigger').forEach(btn => {
        btn.addEventListener('click', () => btn.closest('.accordion-item').classList.toggle('is-open'));
      });
      mount.querySelectorAll('[data-copy-kb]').forEach(btn => {
        btn.addEventListener('click', () => {
          window.PCT.ui.copyText(btn.getAttribute('data-copy-kb'), 'คัดลอกข้อมูลคลังความรู้แล้ว');
        });
      });
    }

    // Global cross-product search when no specific product is selected
    if (!st.selectedProduct && !q) {
      renderProductSelector();
    } else if (!st.selectedProduct && q) {
      const errHits = allErrors.filter(r => `${r.code} ${r.meaning} ${r.rootCause || ''} ${r.troubleshooting || ''}`.toLowerCase().includes(q));
      const qaHits = [];
      PROD_META.forEach(p => {
        const d = getMergedProductData(p.id);
        d.qa.forEach(item => {
          if (`${item.q} ${item.a}`.toLowerCase().includes(q)) qaHits.push({ q: `[${p.label}] ${item.q}`, a: item.a });
        });
        d.general.forEach(item => {
          if (`${item.topic} ${item.detail}`.toLowerCase().includes(q)) qaHits.push({ q: `[${p.label}] ${item.topic}`, a: item.detail });
        });
      });

      mount.innerHTML = `
        <div class="panel">
          <h3 class="panel-title" style="margin-bottom:12px;">ผลลัพธ์ Error Code (${errHits.length})</h3>
          ${renderAccordions(errHits, 'error')}
        </div>
        <div class="panel">
          <h3 class="panel-title" style="margin-bottom:12px;">ผลลัพธ์ Q&A และข้อมูลทั่วไป (${qaHits.length})</h3>
          ${renderAccordions(qaHits, 'qa')}
        </div>
      `;
      bindAccordionEvents();
    } else {
      const meta = PROD_META.find(p => p.id === st.selectedProduct) || PROD_META[0];
      const d = getMergedProductData(meta.id);
      const filterList = (list, fields) => !q ? list : list.filter(it => fields.some(f => String(it[f] || '').toLowerCase().includes(q)));
      const gen = filterList(d.general, ['topic', 'detail']);
      const qa = filterList(d.qa, ['q', 'a']);
      const errs = filterList(d.errors, ['code', 'meaning', 'rootCause', 'troubleshooting']);

      mount.innerHTML = `
        <div class="subtabs">
          <button type="button" class="subtab-btn ${st.tab === 'qa' ? 'is-active' : ''}" data-kb-tab="qa">คำถามพบบ่อย Q&A (${qa.length})</button>
          <button type="button" class="subtab-btn ${st.tab === 'error' ? 'is-active' : ''}" data-kb-tab="error">Error Code (${errs.length})</button>
          <button type="button" class="subtab-btn ${st.tab === 'general' ? 'is-active' : ''}" data-kb-tab="general">ข้อมูลทั่วไป (${gen.length})</button>
        </div>
        <div>
          ${st.tab === 'error' ? renderAccordions(errs, 'error') : st.tab === 'general' ? renderAccordions(gen, 'general') : renderAccordions(qa, 'qa')}
        </div>
      `;

      mount.querySelectorAll('[data-kb-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
          st.tab = btn.getAttribute('data-kb-tab');
          render(container);
        });
      });
      bindAccordionEvents();
    }

    // Bind search & tags
    const searchInp = document.getElementById('kbSearchInput');
    let debounce;
    searchInp.addEventListener('input', () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => {
        st.search = searchInp.value;
        render(container);
        const nextInp = document.getElementById('kbSearchInput');
        if (nextInp) {
          nextInp.focus();
          nextInp.setSelectionRange(nextInp.value.length, nextInp.value.length);
        }
      }, 160);
    });
    document.getElementById('kbClearSearch')?.addEventListener('click', () => {
      st.search = '';
      render(container);
    });
    document.getElementById('kbBackBtn')?.addEventListener('click', () => {
      st.selectedProduct = null;
      render(container);
    });
    container.querySelectorAll('[data-kb-tag]').forEach(btn => {
      btn.addEventListener('click', () => {
        st.search = btn.getAttribute('data-kb-tag');
        render(container);
      });
    });
  }

  window.PCT.views.knowledge = { render };
})();
