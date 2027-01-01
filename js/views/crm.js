/* ==========================================================================
   PCT × Xiaomi Fleet Hub V2 — Customer & Service Templates (Full Original Logic)
   Preserves 100%: 4-product survey sets, quick choices, 6 statuses, Reason Codes,
   Column Q/O exact format, 3-language LINE@ auto-translator & import, and
   per-case saved copy table while saving — styled in clean Facebook Web UI.
   ========================================================================== */
(function () {
  'use strict';
  window.PCT = window.PCT || {};
  window.PCT.views = window.PCT.views || {};

  function getLogic() {
    return window.PCT_CRM_LOGIC;
  }

  function ensureLineState(draft) {
    const logic = getLogic();
    if (!logic.LINE_LANGUAGES[draft.lineLanguage]) draft.lineLanguage = 'th';
    if (!draft.lineMessages || typeof draft.lineMessages !== 'object') draft.lineMessages = {};
  }

  function getLineMessage(draft) {
    const logic = getLogic();
    ensureLineState(draft);
    if (Object.prototype.hasOwnProperty.call(draft.lineMessages, draft.lineLanguage)) {
      return draft.lineMessages[draft.lineLanguage];
    }
    return logic.buildLineMessage(draft, draft.lineLanguage);
  }

  function openClassCriteriaModal() {
    const criteriaCard = (window.PCT.state.catalog.items || []).find(it =>
      String(it.title || '').includes('เกณฑ์เลือก Class')
    );
    const body = criteriaCard && criteriaCard.desc
      ? `<div style="white-space:pre-line;font-size:13.5px;line-height:1.7;">${window.PCT.config.escapeHtml(criteriaCard.desc)}</div>`
      : `<div style="font-size:13.5px;line-height:1.7;">
          <p><strong>Class I (มาตรฐาน):</strong> ติดตั้งจุดมาตรฐาน ความสูงไม่เกิน 3 เมตร ไม่มีความเสี่ยงสูง</p>
          <p><strong>Class II (ปานกลาง):</strong> มีงานเดินท่อ/สายไฟเพิ่ม ถอดเครื่องเก่า หรือพื้นที่จำกัด</p>
          <p><strong>Class III (ซับซ้อน/ที่สูง):</strong> ความสูง 3–6 เมตร งานเสี่ยงสูง หรือเงื่อนไขพิเศษหน้างาน</p>
        </div>`;
    window.PCT.ui.openModal({
      title: 'เกณฑ์เลือก Class ความยากงาน',
      bodyHtml: body,
      footerHtml: `<button type="button" class="btn btn-primary" onclick="window.PCT.ui.closeModal()">เข้าใจแล้ว</button>`
    });
  }

  function renderSurveyFieldsHtml(draft) {
    const logic = getLogic();
    const { escapeHtml } = window.PCT.config;
    const questions = logic.questionsFor(draft.productType);
    if (!Array.isArray(draft.answers) || draft.answers.length < questions.length) {
      draft.answers = Array.from({ length: Math.max(10, questions.length) }, (_, i) => (draft.answers && draft.answers[i]) || '');
    }

    return questions.map((q, i) => {
      // Exact original Air Question #2 (index 1) has 3 dedicated sub-fields!
      if (draft.productType === 'air' && i === 1) {
        return `
          <div style="padding:12px 14px;border-radius:12px;background:var(--bg);margin-bottom:10px;">
            <div style="font-size:13px;font-weight:700;margin-bottom:8px;line-height:1.45;">${i + 1}. ${escapeHtml(q)}</div>
            <div class="form-grid cols-3">
              <div class="field">
                <label for="crmAirFloor">ชั้นที่ติดตั้ง</label>
                <input id="crmAirFloor" class="input" style="background:var(--surface);" placeholder="เช่น ชั้น 2 / ชั้น 12" value="${escapeHtml(draft.airFloor || '')}" />
              </div>
              <div class="field">
                <label for="crmAirOutdoor">จุดติดตั้งคอยล์ร้อน</label>
                <input id="crmAirOutdoor" class="input" style="background:var(--surface);" placeholder="เช่น ระเบียง สูง 2 เมตร" value="${escapeHtml(draft.airOutdoor || '')}" />
              </div>
              <div class="field">
                <label for="crmAirIndoor">จุดติดตั้งคอยล์เย็น</label>
                <input id="crmAirIndoor" class="input" style="background:var(--surface);" placeholder="เช่น ห่างฝ้า 50 ซม." value="${escapeHtml(draft.airIndoor || '')}" />
              </div>
            </div>
          </div>`;
      }

      const choices = draft.productType === 'air' ? logic.AIR_CHOICE_OPTIONS[i] : null;
      const isYesNo = draft.productType === 'air' && logic.AIR_YESNO_INDICES.has(i);
      const isShort = draft.productType === 'air' && logic.AIR_SHORTTEXT_INDICES.has(i);
      const val = draft.answers[i] || '';

      return `
        <div style="padding:12px 14px;border-radius:12px;background:var(--bg);margin-bottom:10px;">
          <div style="font-size:13px;font-weight:700;margin-bottom:8px;line-height:1.45;">${i + 1}. ${escapeHtml(q)}</div>
          ${choices ? `
            <div class="choice-pills" style="margin-bottom:8px;">
              ${choices.map(opt => `
                <button type="button" class="choice-pill ${val === opt ? 'is-selected' : ''}" data-ans-choice="${i}" data-choice-val="${escapeHtml(opt)}">${escapeHtml(opt)}</button>
              `).join('')}
            </div>` : ''}
          ${isYesNo ? `
            <div class="choice-pills" style="margin-bottom:8px;">
              ${['ใช่', 'ไม่ใช่'].map(opt => `
                <button type="button" class="choice-pill ${val === opt ? 'is-selected' : ''}" data-ans-choice="${i}" data-choice-val="${opt}">${opt}</button>
              `).join('')}
            </div>` : ''}
          <input class="input" style="background:var(--surface);" data-ans-idx="${i}" placeholder="${isShort ? 'เช่น 5 เมตร / 10 เมตร' : 'พิมพ์คำตอบเพิ่มเติม...'}" value="${escapeHtml(val)}" />
        </div>`;
    }).join('');
  }

  function renderReasonPillsHtml() {
    const { escapeHtml } = window.PCT.config;
    const codes = window.PCT.state.crm.reasonCodes || [];
    return codes.map((code, idx) => `
      <span style="display:inline-flex;align-items:center;gap:4px;">
        <button type="button" class="choice-pill" data-insert-reason="${escapeHtml(code)}" title="คลิกเพื่อใส่ในช่อง Noted">${escapeHtml(code)}</button>
        <button type="button" class="icon-btn icon-btn-sm" style="width:24px;height:24px;" data-del-reason="${idx}" title="ลบรหัสนี้">${window.PCT.ui.icon('x', 11)}</button>
      </span>
    `).join('');
  }

  function renderSavedCasesTableHtml() {
    const { escapeHtml, statusBadgeClass } = window.PCT.config;
    const { icon } = window.PCT.ui;
    const logic = getLogic();
    const st = window.PCT.state.crm;
    const q = (st.caseSearch || '').trim().toLowerCase();
    const list = (st.savedCases || []).filter(c => {
      if (!q) return true;
      return `${c.so || ''} ${c.customerName || ''} ${c.phone || ''} ${c.model || ''} ${c.postcode || ''} ${c.noted || ''}`.toLowerCase().includes(q);
    });

    if (!list.length) {
      return `
        <div class="empty-state" style="padding:28px 16px;">
          <div class="empty-state-icon">${icon('clipboard-list', 22)}</div>
          <div style="font-weight:700;color:var(--text);">ยังไม่มีรายการเคสที่บันทึกไว้ในเครื่อง</div>
          <div style="font-size:12.5px;margin-top:4px;">เมื่อกด “บันทึกเคส” รายการจะแสดงที่นี่ทันที เพื่อให้กด Copy ส่งเป็นรายเคสหรือกลับมาแก้ไขได้ตลอดเวลา</div>
        </div>`;
    }

    return `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th class="sticky-col">Service Order</th>
              <th>ลูกค้า / เบอร์โทร</th>
              <th>สินค้า & โซน</th>
              <th>วันนัดหมาย</th>
              <th>สถานะ</th>
              <th style="text-align:right;">คัดลอกส่งรายเคส / จัดการ</th>
            </tr>
          </thead>
          <tbody>
            ${list.map(c => {
              const zone = window.PCT.config.findPostcodeZone(c.postcode);
              const statusLabel = logic.STATUS_LABELS[c.status] || c.status || '-';
              const timeStr = c.lastEditedAt ? new Date(c.lastEditedAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : '';
              return `
                <tr>
                  <td class="sticky-col">
                    <div class="mono" style="font-weight:700;font-size:12.5px;">${escapeHtml(c.so || 'ไม่ระบุ SO')}</div>
                    <div style="font-size:11px;color:var(--text-secondary);">${escapeHtml(logic.toDMY(c.caseReceivedDate))} ${timeStr ? `· ${timeStr}` : ''}</div>
                  </td>
                  <td>
                    <div style="font-weight:600;">${escapeHtml(c.customerName || '-')}</div>
                    <div class="mono" style="font-size:12px;color:var(--text-secondary);">${escapeHtml(c.phone || '-')}</div>
                  </td>
                  <td>
                    <div style="font-weight:600;max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(c.model || c.productType)}</div>
                    ${zone
                      ? `<span class="badge" style="background:${zone.color}22;color:var(--text);border:1px solid ${zone.color}66;margin-top:2px;">${escapeHtml(c.postcode)} · ${escapeHtml(zone.label)}</span>`
                      : `<span class="mono" style="font-size:11.5px;color:var(--text-secondary);">${escapeHtml(c.postcode || '-')}</span>`}
                  </td>
                  <td style="white-space:nowrap;">
                    <div style="font-weight:600;">${escapeHtml(logic.toDMY(c.apptDate) || '-')}</div>
                    <div style="font-size:11.5px;color:var(--text-secondary);">${escapeHtml(c.apptTime || '')}</div>
                  </td>
                  <td><span class="badge ${statusBadgeClass(statusLabel)}">${escapeHtml(statusLabel)}</span></td>
                  <td style="text-align:right;white-space:nowrap;">
                    <div style="display:inline-flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;">
                      <button type="button" class="btn btn-soft btn-sm" data-case-copy-q="${escapeHtml(c.id)}" title="คัดลอกสรุปเคส Column Q">${icon('copy', 13)}<span>Copy เคส</span></button>
                      <button type="button" class="btn btn-sm" style="background:#ECFDF5;color:#047857;border:1px solid #A7F3D0;" data-case-feishu="${escapeHtml(c.id)}" title="ส่งไปวางลง Feishu (837dc7)">🚀 Feishu</button>
                      <button type="button" class="btn btn-sm" data-case-copy-line="${escapeHtml(c.id)}" title="คัดลอกข้อความ LINE@">${icon('globe', 13)}<span>Copy LINE@</span></button>
                      <button type="button" class="btn btn-sm" data-case-load="${escapeHtml(c.id)}" title="โหลดกลับมาแก้ไข">${icon('edit', 13)}<span>แก้ไข</span></button>
                      <button type="button" class="icon-btn icon-btn-sm" style="color:var(--danger);" data-case-del="${escapeHtml(c.id)}" title="ลบ">${icon('trash', 13)}</button>
                    </div>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  }

  function renderWorkspaceTab(mount) {
    const logic = getLogic();
    const st = window.PCT.state.crm;
    const draft = st.draft;
    ensureLineState(draft);
    const { escapeHtml } = window.PCT.config;
    const { icon } = window.PCT.ui;

    const prodLabels = {
      air: 'เครื่องปรับอากาศ (Air — 10 ข้อ)',
      washer: 'เครื่องซักผ้า (Washing Machine — 5 ข้อ)',
      fridge: 'ตู้เย็น (Refrigerator — 5 ข้อ)',
      repair: 'งานซ่อม (Repair — 3 ข้อ)'
    };

    mount.innerHTML = `
      <!-- LIVE ORDER SCHEDULES QUEUE STRIP (1-Click Load into CRM Form) -->
      <div class="panel" style="margin-bottom:14px;border-left:4px solid #FF6900;">
        <div class="panel-header" style="margin-bottom:10px;">
          <div>
            <h3 class="panel-title" style="font-size:15px;">📥 คิวเคสจาก Order Schedules (รอติดต่อ / รอลง Feishu)</h3>
            <p class="panel-sub">คลิกที่เคสเพื่อดึงข้อมูลลูกค้าเข้าฟอร์ม CRM อัตโนมัติ (เชื่อมตรงชีท Order Schedules)</p>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <button type="button" class="btn btn-primary btn-sm" id="crmQueueFilterAllBtn">รอติดต่อ</button>
            <button type="button" class="btn btn-soft btn-sm" id="crmQueueFilterFeishuBtn">📋 รอลง Feishu</button>
            <button type="button" class="btn btn-soft btn-sm" id="crmRefreshSheetQueueBtn">🔄 รีเฟรช</button>
            <a href="https://mi-p.feishu.cn/sheets/ByETsEvWuhIPVRtSu7McB3TWnTg?sheet=837dc7" target="_blank" rel="noopener noreferrer" class="btn btn-sm" style="background:#ECFDF5;color:#047857;border:1px solid #A7F3D0;text-decoration:none;">Feishu (837dc7) ↗</a>
          </div>
        </div>
        <div id="crmSheetQueueStrip" style="display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;">
          <div style="font-size:12.5px;color:var(--text-muted);padding:6px 2px;">กำลังโหลดคิวงานจาก Order Schedules...</div>
        </div>
      </div>

      <!-- FULL 100% WIDTH SPACIOUS FORM (Zero cramped columns!) -->
      <div class="panel" style="margin-bottom:16px;">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">
              ${icon('headset', 18)}
              <span>Customer Case Workspace ${st.editingId ? '<span class="badge badge-warning">กำลังแก้ไขเคสเดิม</span>' : ''}</span>
            </h2>
            <p class="panel-sub">ฟอร์มรับเคส 4 สินค้า · บันทึกกลับ Order Schedules และส่งวาง Feishu (837dc7) ในคลิกเดียว</p>
          </div>
          <button type="button" class="btn btn-sm" id="crmNewCaseBtn">${icon('refresh', 14)}<span>ล้างข้อมูล / เคสใหม่</span></button>
        </div>

        <!-- Lookup Existing SO from Google Sheet + Quick Smart Import Row -->
        <div class="form-grid" style="margin-bottom:16px;">
          <div style="display:flex;gap:8px;padding:10px 12px;border-radius:12px;background:var(--bg);border:1px solid var(--border);align-items:center;">
            <input id="crmLookupInput" class="input" style="flex:1;min-width:140px;background:var(--surface);" placeholder="ค้นหา SO เดิมจาก Google Sheet (ASTH...)" />
            <button type="button" class="btn btn-soft btn-sm" id="crmLookupBtn" style="height:38px;">${icon('search', 14)}<span>ดึงข้อมูล SO</span></button>
          </div>
          <div style="padding:10px 12px;border-radius:12px;background:var(--bg);border:1px solid var(--border);">
            <textarea id="crmLineImport" class="textarea" rows="1" style="min-height:38px;height:38px;padding:8px 12px;background:var(--surface);font-size:12.5px;" placeholder="วางข้อความที่มี Customer / Service Order / Model เพื่อดึงลงฟอร์มอัตโนมัติ..."></textarea>
          </div>
        </div>

        <!-- Spacious 3-Column Core Selectors (Zero truncated text!) -->
        <div class="form-grid cols-3" style="margin-bottom:14px;">
          <div class="field">
            <label for="crmReceivedDate">วันที่รับเคส</label>
            <input id="crmReceivedDate" type="date" class="input" value="${escapeHtml(draft.caseReceivedDate || logic.todayISO())}" />
          </div>
          <div class="field">
            <label for="crmProductType">ประเภทสินค้า</label>
            <select id="crmProductType" class="select">
              ${Object.entries(prodLabels).map(([k, lbl]) => `<option value="${k}" ${draft.productType === k ? 'selected' : ''}>${lbl}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="crmStatus">สถานะการโทร/ดำเนินงาน</label>
            <select id="crmStatus" class="select">
              ${logic.STATUS_DEFS.map(s => `<option value="${s.key}" ${draft.status === s.key ? 'selected' : ''}>${escapeHtml(s.label)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="crmCustomerType">ประเภทลูกค้า</label>
            <select id="crmCustomerType" class="select">
              <option value="general" ${draft.customerType === 'general' ? 'selected' : ''}>ทั่วไป (General)</option>
              <option value="vip" ${draft.customerType === 'vip' ? 'selected' : ''}>VIP</option>
              <option value="kol" ${draft.customerType === 'kol' ? 'selected' : ''}>KOL</option>
            </select>
          </div>
          <div class="field">
            <label for="crmTransType">Type (ประเภทงาน)</label>
            <select id="crmTransType" class="select">
              ${logic.TRANSACTION_TYPES.map(t => `<option value="${escapeHtml(t)}" ${draft.transactionType === t ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="crmCls">
              <span>Difficulty (Class)</span>
              <button type="button" id="crmClassInfoBtn" style="border:none;background:transparent;color:var(--brand);font-size:11.5px;font-weight:700;cursor:pointer;padding:0;">ดูเกณฑ์ Class</button>
            </label>
            <select id="crmCls" class="select">
              <option value="" ${!draft.cls ? 'selected' : ''}>— ไม่ระบุ —</option>
              <option value="Class I" ${draft.cls === 'Class I' ? 'selected' : ''}>Class I</option>
              <option value="Class II" ${draft.cls === 'Class II' ? 'selected' : ''}>Class II</option>
              <option value="Class III" ${draft.cls === 'Class III' ? 'selected' : ''}>Class III</option>
            </select>
          </div>
        </div>

        <!-- Customer Identity, Model & Appointment (Spacious 3-Column Grid) -->
        <div class="form-grid cols-3" style="margin-bottom:14px;">
          <div class="field"><label for="crmSo">Service Order ID *</label><input id="crmSo" class="input mono" placeholder="ASTH..." value="${escapeHtml(draft.so || '')}" /></div>
          <div class="field"><label for="crmDo">Delivery Order Number</label><input id="crmDo" class="input mono" placeholder="DO..." value="${escapeHtml(draft.doNumber || '')}" /></div>
          <div class="field"><label for="crmName">ชื่อลูกค้า</label><input id="crmName" class="input" placeholder="ชื่อ-นามสกุล" value="${escapeHtml(draft.customerName || '')}" /></div>
          <div class="field"><label for="crmPhone">เบอร์โทรศัพท์ลูกค้า</label><input id="crmPhone" class="input mono" placeholder="08x-xxx-xxxx" value="${escapeHtml(draft.phone || '')}" /></div>
          <div class="field"><label for="crmPhone2">เบอร์ติดต่อสำรอง (Secondary)</label><input id="crmPhone2" class="input mono" placeholder="-" value="${escapeHtml(draft.secondaryContact || '')}" /></div>
          <div class="field"><label for="crmLineId">Line ID</label><input id="crmLineId" class="input" placeholder="-" value="${escapeHtml(draft.lineId || '')}" /></div>
          <div class="field"><label for="crmModel">รุ่นสินค้า (Model / Type)</label><input id="crmModel" class="input" placeholder="เช่น Mijia AC Pro Eco 12000BTU" value="${escapeHtml(draft.model || '')}" /></div>
          <div class="field"><label for="crmUnits">จำนวนเครื่อง (Unit Count)</label><input id="crmUnits" type="number" min="1" class="input tabular" value="${escapeHtml(draft.unitCount || '1')}" /></div>
          <div class="field" id="crmConcealWrap" style="${draft.productType === 'air' ? '' : 'opacity:0.45;pointer-events:none;'}">
            <label for="crmConceal">เดินท่อฝังผนัง (Conceal)</label>
            <select id="crmConceal" class="select">
              <option value="" ${!draft.conceal ? 'selected' : ''}>— ไม่ระบุ —</option>
              <option value="No" ${draft.conceal === 'No' ? 'selected' : ''}>No</option>
              <option value="Yes" ${draft.conceal === 'Yes' ? 'selected' : ''}>Yes</option>
            </select>
          </div>
          <div class="field form-span-2">
            <label for="crmAddress">ที่อยู่ติดตั้ง (วางที่อยู่ลงท้ายรหัส 5 หลัก ระบบดึงโซนให้อัตโนมัติ)</label>
            <textarea id="crmAddress" class="textarea" rows="2" placeholder="บ้านเลขที่ ซอย ถนน แขวง เขต รหัสไปรษณีย์">${escapeHtml(draft.address || '')}</textarea>
          </div>
          <div class="field">
            <label for="crmPostcode">
              <span>รหัสไปรษณีย์</span>
              <span id="crmZoneLiveBadge"></span>
            </label>
            <input id="crmPostcode" class="input mono" maxlength="5" placeholder="เช่น 10110" value="${escapeHtml(draft.postcode || '')}" />
          </div>
          <div class="field"><label for="crmApptDate">วันนัดหมายติดตั้ง</label><input id="crmApptDate" type="date" class="input" value="${escapeHtml(draft.apptDate || '')}" /></div>
          <div class="field"><label for="crmApptTime">เวลานัดหมาย</label><input id="crmApptTime" class="input" placeholder="เช่น 09:00-12:00 หรือ 10:00" value="${escapeHtml(draft.apptTime || '')}" /></div>
          <div class="field"><label for="crmReq">Customer Request</label><input id="crmReq" class="input" placeholder="คำขอพิเศษจากลูกค้า" value="${escapeHtml(draft.customerRequest || '')}" /></div>
          <div class="field form-span-2"><label for="crmNoted">Noted (หมายเหตุลง Column Q)</label><textarea id="crmNoted" class="textarea" rows="2" placeholder="หมายเหตุ หรือคลิกเลือกจาก Reason Codes ด้านล่าง">${escapeHtml(draft.noted || '')}</textarea></div>
          <div class="field"><label for="crmNoted2">Noted 2 (หมายเหตุภายใน / คอลัมน์ R)</label><input id="crmNoted2" class="input" placeholder="หมายเหตุเพิ่มเติม" value="${escapeHtml(draft.noted2 || '')}" /></div>
        </div>

        <!-- Standard Reason Codes Accordion -->
        <div class="accordion-item" id="crmReasonAcc" style="border:1px solid var(--border);box-shadow:none;">
          <button type="button" class="accordion-trigger" id="crmReasonToggle">
            <span style="display:inline-flex;align-items:center;gap:8px;font-size:13.5px;">
              ${icon('info', 16)}<span>Standard Reason Codes (คลิกเพื่อใส่ใน Noted)</span>
            </span>
            <span class="accordion-chevron">${icon('chevron-down', 16)}</span>
          </button>
          <div class="accordion-body">
            <div class="accordion-inner">
              <div class="accordion-content">
                <div class="choice-pills" id="crmReasonPills" style="margin-bottom:10px;">${renderReasonPillsHtml()}</div>
                <div style="display:flex;gap:6px;">
                  <input id="crmNewReasonInput" class="input" style="height:34px;font-size:12.5px;" placeholder="เพิ่มรหัสเหตุผลใหม่ เช่น RS15 - ..." />
                  <button type="button" class="btn btn-soft btn-sm" id="crmAddReasonBtn">+ เพิ่ม</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Dynamic Survey Questions (Exact Original 4-Product Sets!) -->
        <div style="margin-top:16px;">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
            <h3 class="panel-title" style="font-size:15px;">
              ${icon('clipboard-list', 17)}
              <span id="crmSurveyHeading">รายการสอบถามหน้างาน · ${escapeHtml(prodLabels[draft.productType] || prodLabels.air)}</span>
            </h3>
          </div>
          <div id="crmSurveyMount">${renderSurveyFieldsHtml(draft)}</div>
        </div>
      </div>

      <!-- SIDE-BY-SIDE 2-COLUMN PREVIEW CARDS BELOW FORM (Wide & Comfortable!) -->
      <div class="form-grid" id="crmOutputSection" style="margin-bottom:16px;align-items:stretch;">
        <!-- Left Card: Column Q / O Bundled Summary -->
        <div class="panel" style="margin:0;display:flex;flex-direction:column;">
          <div class="panel-header" style="margin-bottom:10px;">
            <div>
              <h3 class="panel-title" style="font-size:15.5px;">${icon('clipboard-list', 17)}<span>สรุปเคสอัตโนมัติ (Column Q)</span></h3>
              <p class="panel-sub">ตรงตามฟอร์แมต Google Sheet เดิม 100% พร้อมส่งกลุ่มช่าง</p>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="crmCopyQBtn">${icon('copy', 14)}<span>คัดลอก Column Q</span></button>
          </div>
          <pre id="crmOPreview" style="margin:0;flex:1;padding:14px;border-radius:10px;background:var(--bg);border:1px solid var(--border);font-family:var(--font-sans);font-size:12.5px;line-height:1.6;white-space:pre-wrap;min-height:240px;max-height:360px;overflow-y:auto;"></pre>
        </div>

        <!-- Right Card: Exact 3-Language LINE@ Message Generator -->
        <div class="panel" style="margin:0;display:flex;flex-direction:column;">
          <div class="panel-header" style="margin-bottom:10px;">
            <div>
              <h3 class="panel-title" style="font-size:15.5px;">${icon('globe', 17)}<span>ข้อความส่งลูกค้าทาง LINE@ (3 ภาษา)</span></h3>
              <p class="panel-sub">เลือกภาษาและแก้ไขก่อนส่งได้ทันที</p>
            </div>
            <button type="button" class="btn btn-soft btn-sm" id="crmLineResetBtn">รีเซ็ตข้อความ</button>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
            <div class="seg-group" id="crmLangSeg">
              ${Object.entries(logic.LINE_LANGUAGES).map(([code, meta]) => `
                <button type="button" class="seg-btn ${draft.lineLanguage === code ? 'is-active' : ''}" data-line-lang="${code}">${escapeHtml(meta.label)}</button>
              `).join('')}
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="crmCopyLineBtn">${icon('copy', 14)}<span>คัดลอก LINE@</span></button>
          </div>
          <textarea id="crmLineEditor" class="textarea" rows="10" style="flex:1;font-size:13px;line-height:1.6;min-height:240px;"></textarea>
        </div>
      </div>

      <!-- SAVED CASES TABLE (Per-Case Copy while Saving!) -->
      <section class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">${icon('clipboard-list', 18)}<span>รายการเคสที่บันทึกแล้ว (Copy ส่งเป็นรายเคสขณะทำงาน)</span></h2>
            <p class="panel-sub">กด Copy เคส / Copy LINE@ ส่งลูกค้าได้ทันทีทีละรายการ</p>
          </div>
          <input id="crmCaseSearchInput" type="search" class="input" style="max-width:260px;height:36px;" placeholder="ค้นหา SO, ชื่อลูกค้า, เบอร์โทร..." value="${escapeHtml(st.caseSearch || '')}" />
        </div>
        <div id="crmSavedCasesMount">${renderSavedCasesTableHtml()}</div>
      </section>

      <!-- STICKY FLOATING ACTION & 1-TAP COPY BAR (Always within thumb/cursor reach!) -->
      <div class="crm-sticky-bar" role="region" aria-label="แถบเครื่องมือบันทึกและคัดลอกด่วน">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-sm" id="crmSaveSheetBtn">${icon('save', 15)}<span>บันทึกเข้า Order Schedules</span></button>
          <button type="button" class="btn btn-sm" style="background:#10B981;color:#fff;" id="crmPushFeishuBtn">🚀 ส่งไปวาง Feishu (837dc7)</button>
          <button type="button" class="btn btn-sm" style="background:rgba(255,255,255,0.12);color:#fff;" id="crmSaveLocalBtn">${icon('check-circle', 14)}<span>เก็บในเครื่อง</span></button>
        </div>

        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm" style="background:rgba(255,255,255,0.14);color:#fff;" id="crmStickyCopyQ">${icon('copy', 14)}<span>Copy Column Q</span></button>
          <div class="crm-sticky-lang" id="crmStickyLangSeg">
            ${[['th', 'ไทย'], ['en', 'EN'], ['zh', '中文']].map(([code, lbl]) => `
              <button type="button" class="${draft.lineLanguage === code ? 'is-active' : ''}" data-sticky-lang="${code}">${lbl}</button>
            `).join('')}
          </div>
          <button type="button" class="btn btn-sm" style="background:#16A34A;color:#fff;" id="crmStickyCopyLine">${icon('copy', 14)}<span>Copy LINE@</span></button>
          <button type="button" class="btn btn-sm" style="background:rgba(255,255,255,0.08);color:#D1D5DB;" id="crmScrollPreviewBtn" title="เลื่อนลงดูข้อความเต็ม">${icon('chevron-down', 14)}</button>
        </div>
      </div>
    `;

    // ---- Reactive Refresh & Event Binding ----
    function refreshPreviews() {
      const oPreview = document.getElementById('crmOPreview');
      if (oPreview) oPreview.textContent = logic.buildColumnO(draft);

      const lineEditor = document.getElementById('crmLineEditor');
      if (lineEditor && document.activeElement !== lineEditor) {
        lineEditor.value = getLineMessage(draft);
      }

      const copyLineBtn = document.getElementById('crmCopyLineBtn');
      if (copyLineBtn) {
        const langMeta = logic.LINE_LANGUAGES[draft.lineLanguage] || logic.LINE_LANGUAGES.th;
        copyLineBtn.innerHTML = `${icon('copy', 15)}<span>คัดลอกข้อความ ${escapeHtml(langMeta.label)}</span>`;
      }

      const zoneBadge = document.getElementById('crmZoneLiveBadge');
      if (zoneBadge) {
        const zone = window.PCT.config.findPostcodeZone(draft.postcode);
        if (zone) {
          zoneBadge.innerHTML = `<span class="badge" style="background:${zone.color};color:${zone.textColor || '#fff'};padding:1px 8px;font-size:11px;">${escapeHtml(zone.label)}</span>`;
        } else if (draft.postcode && draft.postcode.length === 5) {
          zoneBadge.innerHTML = `<span class="badge badge-neutral" style="padding:1px 7px;font-size:11px;">นอก 6 โซน</span>`;
        } else {
          zoneBadge.innerHTML = '';
        }
      }
    }

    function bindSurveyListeners() {
      const sm = document.getElementById('crmSurveyMount');
      if (!sm) return;
      sm.querySelectorAll('[data-ans-idx]').forEach(inp => {
        inp.addEventListener('input', () => {
          const i = Number(inp.getAttribute('data-ans-idx'));
          draft.answers[i] = inp.value;
          sm.querySelectorAll(`[data-ans-choice="${i}"]`).forEach(b => {
            b.classList.toggle('is-selected', b.getAttribute('data-choice-val') === inp.value);
          });
          refreshPreviews();
        });
      });
      sm.querySelectorAll('[data-ans-choice]').forEach(btn => {
        btn.addEventListener('click', () => {
          const i = Number(btn.getAttribute('data-ans-choice'));
          const v = btn.getAttribute('data-choice-val');
          draft.answers[i] = draft.answers[i] === v ? '' : v;
          const inp = sm.querySelector(`[data-ans-idx="${i}"]`);
          if (inp) inp.value = draft.answers[i];
          sm.querySelectorAll(`[data-ans-choice="${i}"]`).forEach(b => {
            b.classList.toggle('is-selected', b.getAttribute('data-choice-val') === draft.answers[i]);
          });
          refreshPreviews();
        });
      });
      ['crmAirFloor', 'crmAirOutdoor', 'crmAirIndoor'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const prop = id === 'crmAirFloor' ? 'airFloor' : id === 'crmAirOutdoor' ? 'airOutdoor' : 'airIndoor';
        el.addEventListener('input', () => { draft[prop] = el.value; refreshPreviews(); });
      });
    }

    function bindSavedTableListeners() {
      const tm = document.getElementById('crmSavedCasesMount');
      if (!tm) return;
      tm.querySelectorAll('[data-case-copy-q]').forEach(btn => {
        btn.addEventListener('click', () => {
          const c = st.savedCases.find(x => x.id === btn.getAttribute('data-case-copy-q'));
          if (c) window.PCT.ui.copyText(logic.buildColumnO(c), `คัดลอกข้อมูลเคส ${c.so || c.customerName} แล้ว`);
        });
      });
      tm.querySelectorAll('[data-case-feishu]').forEach(btn => {
        btn.addEventListener('click', () => {
          const c = st.savedCases.find(x => x.id === btn.getAttribute('data-case-feishu'));
          if (c) pushCaseToFeishuExtension(c);
        });
      });
      tm.querySelectorAll('[data-case-copy-line]').forEach(btn => {
        btn.addEventListener('click', () => {
          const c = st.savedCases.find(x => x.id === btn.getAttribute('data-case-copy-line'));
          if (c) window.PCT.ui.copyText(getLineMessage(c), `คัดลอกข้อความ LINE@ (${c.so || c.customerName}) แล้ว`);
        });
      });
      tm.querySelectorAll('[data-case-load]').forEach(btn => {
        btn.addEventListener('click', () => {
          const c = st.savedCases.find(x => x.id === btn.getAttribute('data-case-load'));
          if (!c) return;
          st.draft = JSON.parse(JSON.stringify(c));
          st.editingId = c.id;
          renderWorkspaceTab(mount);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          window.PCT.ui.toast(`โหลดเคส ${c.so || c.customerName} มาแก้ไขแล้ว`, 'success');
        });
      });
      tm.querySelectorAll('[data-case-del]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-case-del');
          st.savedCases = st.savedCases.filter(x => x.id !== id);
          window.PCT.store.saveCrmCases();
          tm.innerHTML = renderSavedCasesTableHtml();
          bindSavedTableListeners();
          window.PCT.ui.toast('ลบรายการออกจากประวัติแล้ว', 'warning');
        });
      });
    }

    function saveDraftToLocalHistory() {
      if (!draft.so && !draft.customerName) {
        window.PCT.ui.toast('กรุณากรอก Service Order ID หรือชื่อลูกค้าอย่างน้อย 1 ช่อง', 'warning');
        return null;
      }
      const now = Date.now();
      draft.lastEditedAt = now;
      const copy = JSON.parse(JSON.stringify(draft));
      if (st.editingId) {
        copy.id = st.editingId;
        const idx = st.savedCases.findIndex(x => x.id === st.editingId);
        if (idx >= 0) st.savedCases[idx] = copy;
        else st.savedCases.unshift(copy);
      } else {
        copy.id = 'case_' + now + '_' + Math.random().toString(36).slice(2, 6);
        st.editingId = copy.id;
        st.savedCases.unshift(copy);
      }
      window.PCT.store.saveCrmCases();
      const tm = document.getElementById('crmSavedCasesMount');
      if (tm) {
        tm.innerHTML = renderSavedCasesTableHtml();
        bindSavedTableListeners();
      }
      return copy;
    }

    // Bind standard fields -> draft
    const fieldMap = [
      ['crmReceivedDate', 'caseReceivedDate'],
      ['crmStatus', 'status'],
      ['crmCustomerType', 'customerType'],
      ['crmTransType', 'transactionType'],
      ['crmCls', 'cls'],
      ['crmConceal', 'conceal'],
      ['crmSo', 'so'],
      ['crmDo', 'doNumber'],
      ['crmName', 'customerName'],
      ['crmPhone', 'phone'],
      ['crmPhone2', 'secondaryContact'],
      ['crmLineId', 'lineId'],
      ['crmModel', 'model'],
      ['crmUnits', 'unitCount'],
      ['crmPostcode', 'postcode'],
      ['crmApptDate', 'apptDate'],
      ['crmApptTime', 'apptTime'],
      ['crmReq', 'customerRequest'],
      ['crmNoted', 'noted'],
      ['crmNoted2', 'noted2']
    ];
    fieldMap.forEach(([id, prop]) => {
      const el = document.getElementById(id);
      if (!el) return;
      const handler = () => {
        draft[prop] = el.value;
        refreshPreviews();
      };
      el.addEventListener('input', handler);
      el.addEventListener('change', handler);
    });

    // Address auto-extracts 5-digit postcode if typed/pasted at the end
    document.getElementById('crmAddress').addEventListener('input', e => {
      draft.address = e.target.value;
      const extracted = logic.extractPostcode(draft.address);
      if (extracted && !draft.postcode) {
        draft.postcode = extracted;
        document.getElementById('crmPostcode').value = extracted;
      }
      refreshPreviews();
    });

    // Product Type changes dynamic survey questions + LINE@ template
    document.getElementById('crmProductType').addEventListener('change', e => {
      draft.productType = e.target.value;
      draft.lineMessages = {}; // Regenerate localized LINE@ text for new product type
      document.getElementById('crmSurveyHeading').textContent = `รายการสอบถามหน้างาน · ${prodLabels[draft.productType] || ''}`;
      const concealWrap = document.getElementById('crmConcealWrap');
      if (concealWrap) {
        concealWrap.style.opacity = draft.productType === 'air' ? '1' : '0.45';
        concealWrap.style.pointerEvents = draft.productType === 'air' ? '' : 'none';
      }
      document.getElementById('crmSurveyMount').innerHTML = renderSurveyFieldsHtml(draft);
      bindSurveyListeners();
      refreshPreviews();
    });

    // Class Criteria Modal
    document.getElementById('crmClassInfoBtn').addEventListener('click', openClassCriteriaModal);

    // Reason Codes Accordion + Insert + Add + Delete
    document.getElementById('crmReasonToggle').addEventListener('click', () => {
      document.getElementById('crmReasonAcc').classList.toggle('is-open');
    });

    function bindReasonEvents() {
      const wrap = document.getElementById('crmReasonPills');
      if (!wrap) return;
      wrap.querySelectorAll('[data-insert-reason]').forEach(btn => {
        btn.addEventListener('click', () => {
          const code = btn.getAttribute('data-insert-reason');
          const notedEl = document.getElementById('crmNoted');
          draft.noted = draft.noted ? `${draft.noted}\n${code}` : code;
          notedEl.value = draft.noted;
          refreshPreviews();
          window.PCT.ui.toast(`เพิ่ม "${code}" ลงใน Noted แล้ว`, 'success');
        });
      });
      wrap.querySelectorAll('[data-del-reason]').forEach(btn => {
        btn.addEventListener('click', () => {
          st.reasonCodes.splice(Number(btn.getAttribute('data-del-reason')), 1);
          window.PCT.store.saveReasonCodes();
          wrap.innerHTML = renderReasonPillsHtml();
          bindReasonEvents();
        });
      });
    }
    bindReasonEvents();

    document.getElementById('crmAddReasonBtn').addEventListener('click', () => {
      const inp = document.getElementById('crmNewReasonInput');
      const val = inp.value.trim();
      if (!val) return;
      st.reasonCodes.push(val);
      window.PCT.store.saveReasonCodes();
      inp.value = '';
      document.getElementById('crmReasonPills').innerHTML = renderReasonPillsHtml();
      bindReasonEvents();
      window.PCT.ui.toast('เพิ่ม Reason Code ใหม่แล้ว', 'success');
    });

    // LINE@ Smart Import Parser (exact original regexes)
    document.getElementById('crmLineImport').addEventListener('input', e => {
      const text = e.target.value;
      const pick = patterns => {
        for (const p of patterns) {
          const m = text.match(p);
          if (m && m[1]) return m[1].trim();
        }
        return '';
      };
      const customer = pick([/^Customer\s*:\s*(.+)$/im, /^ชื่อลูกค้า\s*:\s*(.+)$/im]);
      const so = pick([/^Service\s*Order\s*:\s*(.+)$/im, /^Service\s*Order\s+(.+)$/im, /^SO\s*:\s*(.+)$/im]);
      const model = pick([/^Model\s*:\s*(.+)$/im, /^Type\s*:\s*(.+)$/im]);
      let changed = false;
      if (customer) {
        draft.customerName = customer.replace(/^คุณ\s*/, '').trim();
        document.getElementById('crmName').value = draft.customerName;
        changed = true;
      }
      if (so) {
        draft.so = so.split(/\s+/)[0];
        document.getElementById('crmSo').value = draft.so;
        changed = true;
      }
      if (model) {
        draft.model = model;
        document.getElementById('crmModel').value = draft.model;
        changed = true;
      }
      if (changed) {
        draft.lineMessages = {};
        refreshPreviews();
      }
    });

    // LINE@ 3-Language Switcher & Custom Editor (synced with Sticky Bar!)
    const selectLang = lang => {
      draft.lineLanguage = lang;
      mount.querySelectorAll('[data-line-lang]').forEach(x => x.classList.toggle('is-active', x.getAttribute('data-line-lang') === lang));
      mount.querySelectorAll('[data-sticky-lang]').forEach(x => x.classList.toggle('is-active', x.getAttribute('data-sticky-lang') === lang));
      document.getElementById('crmLineEditor').value = getLineMessage(draft);
      refreshPreviews();
    };
    mount.querySelectorAll('[data-line-lang]').forEach(btn => {
      btn.addEventListener('click', () => selectLang(btn.getAttribute('data-line-lang')));
    });
    mount.querySelectorAll('[data-sticky-lang]').forEach(btn => {
      btn.addEventListener('click', () => selectLang(btn.getAttribute('data-sticky-lang')));
    });

    document.getElementById('crmLineEditor').addEventListener('input', e => {
      ensureLineState(draft);
      draft.lineMessages[draft.lineLanguage] = e.target.value;
    });

    document.getElementById('crmLineResetBtn').addEventListener('click', () => {
      ensureLineState(draft);
      delete draft.lineMessages[draft.lineLanguage];
      document.getElementById('crmLineEditor').value = getLineMessage(draft);
      window.PCT.ui.toast('รีเซ็ตข้อความ LINE@ ตามข้อมูลฟอร์มแล้ว', 'success');
    });

    // Copy Column Q & Copy LINE@ (both Preview Cards & Sticky Bar!)
    const doCopyQ = () => window.PCT.ui.copyText(logic.buildColumnO(draft), 'คัดลอกข้อความสรุปเคส (Column Q) แล้ว');
    const doCopyLine = () => {
      const langMeta = logic.LINE_LANGUAGES[draft.lineLanguage] || logic.LINE_LANGUAGES.th;
      window.PCT.ui.copyText(document.getElementById('crmLineEditor').value, `คัดลอกข้อความ ${langMeta.label} แล้ว`);
    };
    document.getElementById('crmCopyQBtn').addEventListener('click', doCopyQ);
    document.getElementById('crmStickyCopyQ').addEventListener('click', doCopyQ);
    document.getElementById('crmCopyLineBtn').addEventListener('click', doCopyLine);
    document.getElementById('crmStickyCopyLine').addEventListener('click', doCopyLine);
    document.getElementById('crmScrollPreviewBtn').addEventListener('click', () => {
      document.getElementById('crmOutputSection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // Lookup SO from Google Sheet
    document.getElementById('crmLookupBtn').addEventListener('click', async () => {
      const so = document.getElementById('crmLookupInput').value.trim();
      if (!so) return window.PCT.ui.toast('กรุณากรอกเลข SO ที่ต้องการค้นหา', 'warning');
      const btn = document.getElementById('crmLookupBtn');
      btn.disabled = true;
      try {
        const res = await window.PCT.api.lookupOrderBySO(so);
        const d = res && res.data;
        if (!d) return window.PCT.ui.toast(`ไม่พบเลข SO ${so} ใน Google Sheet`, 'warning');
        draft.so = d.so || so;
        draft.doNumber = d.doNumber || d.deliveryOrder || '';
        draft.customerName = d.customerName || d.name || '';
        draft.phone = d.phone || '';
        draft.address = d.address || '';
        draft.postcode = d.postcode || d.postCode || logic.extractPostcode(d.address);
        draft.model = d.model || '';
        draft.apptDate = window.PCT.config.normalizeIso(d.apptDate || d.appointmentDate);
        draft.apptTime = d.apptTime || d.appointmentTime || '';
        draft.noted = d.columnQContent || d.noted || '';
        draft.noted2 = d.noted2 || '';
        draft.cls = d.cls || d.difficulty || '';
        draft.conceal = d.conceal || '';
        if (d.status) draft.status = d.status;
        if (d.productType) draft.productType = d.productType;
        draft.lineMessages = {};
        renderWorkspaceTab(mount);
        window.PCT.ui.toast(`โหลดข้อมูล SO ${so} (แถว ${d.rowNumber || '-'}) จากแท็บ Orders แล้ว`, 'success');
      } catch (err) {
        window.PCT.ui.toast('ค้นหาไม่สำเร็จ: ' + err.message, 'danger');
      } finally {
        btn.disabled = false;
      }
    });

    // Save Local Only (Instant)
    document.getElementById('crmSaveLocalBtn').addEventListener('click', () => {
      const saved = saveDraftToLocalHistory();
      if (saved) window.PCT.ui.toast(`บันทึกเคส ${saved.so || saved.customerName} ไว้ในรายการรายเคสแล้ว`, 'success');
    });

    // Save to Google Sheet + Local History
    document.getElementById('crmSaveSheetBtn').addEventListener('click', async () => {
      const saved = saveDraftToLocalHistory();
      if (!saved) return;
      if (!saved.so) return window.PCT.ui.toast('บันทึกในเครื่องแล้ว (หากต้องการส่งเข้า Google Sheet กรุณาระบุเลข SO)', 'warning');
      const btn = document.getElementById('crmSaveSheetBtn');
      btn.disabled = true;
      try {
        const saveRes = await window.PCT.api.saveCRMCase({
          columnA: saved.caseReceivedDate,
          so: saved.so,
          doNumber: saved.doNumber,
          customerName: saved.customerName,
          phone: saved.phone,
          address: saved.address,
          postcode: saved.postcode,
          statusLabel: logic.STATUS_LABELS[saved.status] || saved.status,
          fillOnFile: 'No',
          apptDate: saved.apptDate,
          apptTime: saved.apptTime,
          model: saved.model,
          customerType: saved.customerType === 'general' ? 'General' : saved.customerType.toUpperCase(),
          transactionType: saved.transactionType,
          difficulty: saved.cls,
          productType: saved.productType,
          conceal: saved.conceal,
          columnQContent: logic.buildColumnO(saved),
          noted2: saved.noted2
        });
        window.PCT.ui.toast(`✅ บันทึกเคส ${saved.so} ลงแท็บ Orders (แถว ${saveRes.rowNumber || '-'}) เรียบร้อย`, 'success');
        loadOrderSchedulesQueueStrip();
      } catch (err) {
        window.PCT.ui.toast('บันทึกในเครื่องแล้ว แต่ส่งเข้า Google Sheet ไม่สำเร็จ: ' + err.message, 'warning');
      } finally {
        btn.disabled = false;
      }
    });

    // Reset / New Case
    document.getElementById('crmNewCaseBtn').addEventListener('click', () => {
      st.draft = logic.blankCase();
      st.editingId = null;
      renderWorkspaceTab(mount);
      window.PCT.ui.toast('พร้อมรับเคสลูกค้าใหม่แล้ว', 'success');
    });

    // Saved Cases Search
    document.getElementById('crmCaseSearchInput').addEventListener('input', e => {
      st.caseSearch = e.target.value;
      document.getElementById('crmSavedCasesMount').innerHTML = renderSavedCasesTableHtml();
      bindSavedTableListeners();
    });

    async function pushCaseToFeishuExtension(c) {
      const payload = {
        caseReceivedDate: c.caseReceivedDate || '',
        so: c.so || '',
        doNumber: c.doNumber || '',
        customerName: c.customerName || '',
        phone: c.phone || '',
        address: c.address || '',
        postcode: c.postcode || '',
        callStatus: logic.STATUS_LABELS[c.status] || c.status || '',
        appointmentDate: c.apptDate || '',
        appointmentTime: c.apptTime || '',
        model: c.model || '',
        vip: c.vip || 'General',
        serviceType: c.serviceType || c.productType || '',
        difficulty: c.cls || c.difficulty || '',
        conceal: c.conceal || '',
        noted: logic.buildColumnO(c) || c.noted || ''
      };
      window.postMessage({ source: 'PCT_CRM_V2', type: 'PUSH_FEISHU_ROW', caseData: payload }, window.location.origin);
      const vals = [
        payload.caseReceivedDate, payload.so, payload.doNumber, payload.customerName,
        payload.phone, payload.address, payload.postcode, payload.callStatus,
        payload.appointmentDate, payload.appointmentTime, payload.model, payload.vip,
        payload.serviceType, payload.difficulty, payload.conceal, payload.noted
      ].map(v => String(v || '').replace(/[\t\r\n]+/g, ' ').trim());
      const tsv = vals.join('\t');
      const htmlTable = `<table><tbody><tr>${vals.map(v => `<td>${escapeHtml(v)}</td>`).join('')}</tr></tbody></table>`;
      try {
        if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
          await navigator.clipboard.write([
            new ClipboardItem({
              'text/html': new Blob([htmlTable], { type: 'text/html' }),
              'text/plain': new Blob([tsv], { type: 'text/plain' })
            })
          ]);
          window.PCT.ui.toast(`🚀 ส่งเคส ${payload.so || payload.customerName} + คัดลอกตารางแนวนอนพร้อมวาง Feishu แล้ว!`, 'success');
          return;
        }
      } catch (_) {}
      window.PCT.ui.copyText(tsv, `🚀 ส่งเคส ${payload.so || payload.customerName} เข้า PCT Ops Helper แล้ว!`);
    }

    document.getElementById('crmPushFeishuBtn')?.addEventListener('click', () => {
      pushCaseToFeishuExtension(draft);
    });

    let queueFilterMode = 'pending'; // 'pending' | 'feishu'

    async function loadOrderSchedulesQueueStrip() {
      const strip = document.getElementById('crmSheetQueueStrip');
      if (!strip) return;
      const bAll = document.getElementById('crmQueueFilterAllBtn');
      const bFs = document.getElementById('crmQueueFilterFeishuBtn');
      if (bAll) bAll.className = queueFilterMode === 'pending' ? 'btn btn-primary btn-sm' : 'btn btn-soft btn-sm';
      if (bFs) bFs.className = queueFilterMode === 'feishu' ? 'btn btn-primary btn-sm' : 'btn btn-soft btn-sm';
      try {
        const res = await window.PCT.api.fetchDashboard({ dateField: 'coming' });
        if (res && res.isFallback) {
          strip.innerHTML = `<div style="font-size:12.5px;color:#B91C1C;padding:6px 2px;">⚠️ ยังเชื่อมต่อชีท Order Schedules ไม่ได้ — กด <strong>🔄 รีเฟรช</strong> เพื่อลองใหม่</div>`;
          return;
        }
        const raw = (res && res.orders && Array.isArray(res.orders.items)) ? res.orders.items : [];
        const pending = raw.filter(o => {
          const stStr = String(o.status || '').toLowerCase();
          if (/cancel|closed/.test(stStr)) return false;
          if (queueFilterMode === 'feishu') {
            const fill = String(o.fillOnFile || '').trim().toLowerCase();
            return stStr.includes('confirm') && (fill === '' || fill === 'no');
          }
          return !/complete/.test(stStr);
        }).slice(0, 15);
        if (!pending.length) {
          strip.innerHTML = `<div style="font-size:12.5px;color:var(--text-muted);padding:4px 2px;">${queueFilterMode === 'feishu' ? 'ไม่มีเคส Confirm ที่รอลง Feishu แล้ว ✅' : 'ยังไม่มีเคสรอติดต่อในคิว Order Schedules'}</div>`;
          return;
        }
        strip.innerHTML = pending.map((o, idx) => `
          <button type="button" data-sheet-q-idx="${idx}" style="flex:0 0 238px;text-align:left;padding:9px 11px;border-radius:10px;border:1px solid ${queueFilterMode === 'feishu' ? '#F59E0B' : 'var(--border)'};background:${queueFilterMode === 'feishu' ? '#FFFBEB' : 'var(--bg)'};cursor:pointer;display:flex;flex-direction:column;gap:3px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <strong class="mono" style="font-size:12px;color:#EA580C;">${escapeHtml(o.so || '-')}</strong>
              <span class="badge badge-neutral" style="font-size:10px;">${escapeHtml(o.status || 'New')}</span>
            </div>
            <div style="font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(o.name || 'ไม่ระบุชื่อ')}</div>
            <div style="font-size:11px;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(o.model || '-')} · ${escapeHtml(o.postCode || '')}</div>
          </button>
        `).join('');
        strip.querySelectorAll('[data-sheet-q-idx]').forEach(btn => {
          btn.addEventListener('click', () => {
            const o = pending[Number(btn.getAttribute('data-sheet-q-idx'))];
            if (!o) return;
            draft.so = o.so || '';
            draft.doNumber = o.deliveryOrder || '';
            draft.customerName = o.name || '';
            draft.phone = o.phone || '';
            draft.address = o.address || '';
            draft.postcode = o.postCode || '';
            draft.model = o.model || '';
            if (/wash|ซักผ้า|wm/i.test(draft.model)) draft.productType = 'washer';
            else if (/fridge|ตู้เย็น/i.test(draft.model)) draft.productType = 'fridge';
            else draft.productType = 'air';
            st.editingId = null;
            renderWorkspaceTab(mount);
            if (queueFilterMode === 'feishu') {
              pushCaseToFeishuExtension(draft);
            } else {
              window.PCT.ui.toast(`โหลดเคส ${o.so} จาก Order Schedules เข้าฟอร์ม CRM แล้ว`, 'success');
            }
          });
        });
      } catch (_) {
        strip.innerHTML = `<div style="font-size:12px;color:var(--text-muted);">ไม่สามารถโหลดคิวจาก Order Schedules ได้ในขณะนี้</div>`;
      }
    }

    document.getElementById('crmQueueFilterAllBtn')?.addEventListener('click', () => { queueFilterMode = 'pending'; loadOrderSchedulesQueueStrip(); });
    document.getElementById('crmQueueFilterFeishuBtn')?.addEventListener('click', () => { queueFilterMode = 'feishu'; loadOrderSchedulesQueueStrip(); });
    document.getElementById('crmRefreshSheetQueueBtn')?.addEventListener('click', loadOrderSchedulesQueueStrip);
    loadOrderSchedulesQueueStrip();

    bindSurveyListeners();
    bindSavedTableListeners();
    refreshPreviews();
  }

  function renderTemplatesTab(mount, rerender) {
    const { icon } = window.PCT.ui;
    const items = window.PCT.views.portal.getCategoryItems('cust');
    mount.innerHTML = `
      <div class="panel-header" style="margin-bottom:12px;">
        <div>
          <h2 class="panel-title">${icon('folder', 18)}<span>โฟลเดอร์และเทมเพลตข้อความบริการ (${items.length} รายการ)</span></h2>
          <p class="panel-sub">รวม Air Conditioner Template, Washing Machine Template, ขอคืนเงิน, Mi Home และเกณฑ์ Class</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm owner-only" id="crmAddTplBtn">${icon('plus', 14)}<span>เพิ่มเทมเพลต</span></button>
      </div>
      <div id="crmTemplatesMount">${window.PCT.views.portal.renderCardsHtml(items, { catId: 'cust', defaultColor: '#1877F2' })}</div>
    `;
    document.getElementById('crmAddTplBtn').addEventListener('click', () => {
      window.PCT.views.portal.openItemEditorModal('cust', null, rerender);
    });
    window.PCT.views.portal.bindCardActions(mount, 'cust', rerender);
  }

  function renderCapacityTab(mount) {
    const { CAPACITY_SHEET_URL, escapeHtml } = window.PCT.config;
    const { icon } = window.PCT.ui;
    mount.innerHTML = `
      <section class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">${icon('truck', 18)}<span>ตารางคิวรถและกำลังทีมติดตั้ง (Capacity)</span></h2>
            <p class="panel-sub">เปิด Google Sheet ตารางรถได้ทันที (เลี่ยงการฝัง iframe ที่ถูก Google บล็อกด้วย CSP จนขึ้นกล่องดำ)</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-soft" id="capCopyTplBtn">${icon('copy', 15)}<span>คัดลอก Template เคส</span></button>
            <a href="${escapeHtml(CAPACITY_SHEET_URL)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">${icon('external-link', 15)}<span>เปิด Google Sheet ตารางรถ</span></a>
          </div>
        </div>
        <div style="padding:18px;border-radius:12px;background:var(--bg);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
          <div style="font-size:13.5px;color:var(--text-secondary);">
            <strong>คำแนะนำสีในตาราง:</strong> สามารถเช็กคิวรถว่างตามโซนสีทั้ง 6 โซนร่วมกับหน้า <strong>Scheduling & Zones</strong> ได้ทันที
          </div>
          <button type="button" class="btn btn-sm" id="capGoZonesBtn">${icon('map-pin', 14)}<span>ไปหน้าแผนที่ 6 โซน</span></button>
        </div>
      </section>
    `;
    document.getElementById('capCopyTplBtn').addEventListener('click', () => {
      window.PCT.ui.copyText(getLogic().buildColumnO(window.PCT.state.crm.draft), 'คัดลอก Template เคสปัจจุบันแล้ว');
    });
    document.getElementById('capGoZonesBtn').addEventListener('click', () => window.PCT.app.navigate('ops'));
  }

  function render(container) {
    const st = window.PCT.state.crm;
    const { icon } = window.PCT.ui;

    container.innerHTML = `
      <div class="view-enter">
        <section class="page-hero">
          <div class="page-hero-left">
            ${window.PCT.icons.categorySquircle('cust', 46)}
            <div>
              <div class="page-eyebrow">Customer & Service Templates</div>
              <h1 class="page-title">ศูนย์รับเคสลูกค้า ชุดคำถาม & แปลภาษา LINE@</h1>
              <p class="page-desc">ครบทุกชุดคำถามเดิม (Air / Washer / Fridge / Repair), แปลภาษา 3 ภาษา และตาราง Copy ส่งเป็นรายเคส</p>
            </div>
          </div>
          <div class="page-hero-actions">
            <a href="https://chat.line.biz/" target="_blank" rel="noopener noreferrer" class="btn btn-soft">${icon('external-link', 15)}<span>เปิด LINE OA Chat</span></a>
          </div>
        </section>

        <div class="subtabs" role="tablist">
          <button type="button" class="subtab-btn ${st.subtab === 'workspace' ? 'is-active' : ''}" data-crm-tab="workspace">${icon('edit', 15)}<span>รับเคส & แปลภาษา LINE@</span></button>
          <button type="button" class="subtab-btn ${st.subtab === 'templates' ? 'is-active' : ''}" data-crm-tab="templates">${icon('folder', 15)}<span>โฟลเดอร์ & เทมเพลต (${window.PCT.views.portal.getCategoryItems('cust').length})</span></button>
          <button type="button" class="subtab-btn ${st.subtab === 'capacity' ? 'is-active' : ''}" data-crm-tab="capacity">${icon('truck', 15)}<span>ตารางคิวรถ (Capacity)</span></button>
        </div>

        <div id="crmTabMount"></div>
      </div>
    `;

    const mount = document.getElementById('crmTabMount');
    const rerender = () => render(container);
    if (st.subtab === 'workspace') renderWorkspaceTab(mount);
    else if (st.subtab === 'templates') renderTemplatesTab(mount, rerender);
    else renderCapacityTab(mount);

    container.querySelectorAll('[data-crm-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        st.subtab = btn.getAttribute('data-crm-tab');
        render(container);
      });
    });
  }

  window.PCT.views.crm = { render };
})();
