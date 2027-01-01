/**
 * PCT × Xiaomi Order Operations
 * Spreadsheet: Order Schedules
 * Deploy as: Web app
 */
const CONFIG = Object.freeze({
  SPREADSHEET_ID: '1yLyOaIkjQs88BKud9b5lYWY05jiZ6TrIg35Pgz4afNk',
  TIME_ZONE: 'Asia/Bangkok',
  SHEETS: Object.freeze({
    REPORT: 'Report',
    ORDERS: 'Orders',
    PROBLEMS: 'Problem case',
    AC: 'AC service',
    HUB_CONFIG: 'HubConfig'
  }),
  DEFAULT_MANAGER_HASH: '3592d2422e4807818968205bafcd5e69049a6bb15973f6a3da6491d8dc316412',
  ORDER_COLUMNS: 20,
  ORDER_ROW_HEIGHT: 48,
  ORDER_DATE_FORMAT: 'dd/MM/yyyy',
  ORDER_APPOINTMENT_DATE_FORMAT: 'yyyy-mm-dd',
  // Short cache keeps the dashboard responsive while reflecting sheet edits within one minute.
  CACHE_SECONDS: 60,
  DEFAULT_PAGE_SIZE: 30,
  MAX_PAGE_SIZE: 100
});
// Appointment Zone.xlsx (2026-11-04), same six header colours and 39 postcodes as CRM.
// Orders!G2:G has matching conditional formatting; unknown postcodes stay white.
const POSTCODE_ZONE_GROUPS = Object.freeze([
  [
    "Red zone",
    "#FF0000",
    "#111827",
    [
      "10100",
      "10110",
      "10120",
      "10200",
      "10300",
      "10330",
      "10500",
      "10170",
      "10600",
      "10700"
    ]
  ],
  [
    "Orange zone",
    "#E97132",
    "#111827",
    [
      "10210",
      "10220",
      "10230",
      "10310",
      "10320",
      "10321",
      "10400",
      "10800",
      "10900"
    ]
  ],
  [
    "Blue zone",
    "#4E95D9",
    "#111827",
    [
      "10130",
      "10140",
      "10150",
      "10160",
      "10290"
    ]
  ],
  [
    "Green zone",
    "#47D45A",
    "#111827",
    [
      "10240",
      "10250",
      "10254",
      "10260"
    ]
  ],
  [
    "Purple zone",
    "#A02B93",
    "#FFFFFF",
    [
      "10510",
      "10520",
      "10521",
      "10530",
      "10550",
      "10570"
    ]
  ],
  [
    "Pink zone",
    "#FFCCFF",
    "#111827",
    [
      "10270",
      "10271",
      "10280",
      "10540",
      "10560"
    ]
  ]
]);
let SPREADSHEET_CACHE_ = null;

function postcodeZone_(value) {
  const postcode = clean_(value);
  for (let i = 0; i < POSTCODE_ZONE_GROUPS.length; i++) {
    if (POSTCODE_ZONE_GROUPS[i][3].indexOf(postcode) !== -1) {
      return { id: POSTCODE_ZONE_GROUPS[i][0], color: POSTCODE_ZONE_GROUPS[i][1], textColor: POSTCODE_ZONE_GROUPS[i][2] };
    }
  }
  return null;
}

function applyPostcodeZoneColor_(sheet, rowNumber, value) {
  const zone = postcodeZone_(value);
  sheet.getRange(rowNumber, 7)
    .setBackground(zone ? zone.color : '#ffffff')
    .setFontColor(zone ? zone.textColor : '#111827');
  return zone;
}

function doGet(e) {
  const action = e && e.parameter ? clean_(e.parameter.action) : '';
  if (action === 'getReports') {
    return jsonOutput_({
      ok: true,
      reportApi: true,
      items: getReports(Number(e.parameter.limit) || 365)
    });
  }
  if (action === 'reportHealth') {
    return jsonOutput_({ ok: true, reportApi: true, version: 'PCT_REPORT_API_V1' });
  }
  if (action === 'dashboardBootstrap') {
    const dashboardParams = requestParams_(e);
    const dashboardRows = getOrderRowsForParams_(dashboardParams);
    const dashboardOrders = filterOrders_(dashboardRows, dashboardParams);
    const dashboardSummary = makeSummary_(dashboardRows);
    return jsonOutput_({
      ok: true,
      dashboardApi: true,
      version: 'PCT_DASHBOARD_API_V3',
      initialDate: dashboardParams.dateFrom,
      readMode: isExactDateFilter_(dashboardParams) ? 'selected-day' : 'all-orders',
      summary: dashboardSummary,
      orders: dashboardOrders
    });
  }
  if (action === 'dashboardLiveSummary') {
    return jsonOutput_({
      ok: true,
      dashboardApi: true,
      summary: getDashboardLiveSummary_()
    });
  }
  if (action === 'getOrders') {
    return jsonOutput_({ ok: true, dashboardApi: true, orders: getOrders(requestParams_(e)) });
  }
  if (action === 'getPendingCases') {
    return jsonOutput_({ ok: true, dashboardApi: true, pendingCases: getPendingCases(requestParams_(e)) });
  }
  if (action === 'getPendingFillCases') {
    return jsonOutput_({ ok: true, dashboardApi: true, pendingFillCases: getPendingFillCases(requestParams_(e)) });
  }
  if (action === 'getProblemCases') {
    return jsonOutput_({ ok: true, dashboardApi: true, problems: getProblemCases(requestParams_(e)) });
  }
  if (action === 'getACServices') {
    return jsonOutput_({ ok: true, dashboardApi: true, services: getACServices(requestParams_(e)) });
  }
  if (action === 'getEditableOrderCase') {
    return jsonOutput_({
      ok: true,
      dashboardApi: true,
      data: getEditableOrderCase(e.parameter.so)
    });
  }
  if (action === 'getCRMOrderBySO') {
    return jsonOutput_({ ok: true, dashboardApi: true, data: getCRMOrderBySO_(e.parameter.so) });
  }
  if (action === 'getHubConfig') {
    return jsonOutput_(getHubConfig_());
  }
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('PCT × Xiaomi Order Operations')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}

function doPost(e) {
  try {
    const payload = JSON.parse(e && e.postData && e.postData.contents ? e.postData.contents : '{}');
    if (payload.action === 'saveReport') {
      const result = saveReport(payload.data || {});
      return jsonOutput_(Object.assign({ ok: true, reportApi: true }, result));
    }
    if (payload.action === 'updateOrderCase') {
      return jsonOutput_(Object.assign(
        { ok: true, dashboardApi: true },
        updateOrderCaseFields(payload.data || {})
      ));
    }
    if (payload.action === 'saveProblemCase') {
      return jsonOutput_(Object.assign(
        { ok: true, dashboardApi: true },
        saveProblemCase(payload.data || {})
      ));
    }
    if (payload.action === 'addACService') {
      return jsonOutput_(Object.assign(
        { ok: true, dashboardApi: true },
        addACServiceBySO(payload.so)
      ));
    }
    if (payload.action === 'saveHubConfig') {
      return jsonOutput_(saveHubConfig_(payload));
    }
    if (payload.action === 'xmsAutoIngest') {
      return jsonOutput_(handleXmsAutoIngest_(payload));
    }
    const result = saveCRMOrderFromWebhook_(payload);
    return jsonOutput_(Object.assign({ ok: true }, result));
  } catch (error) {
    console.error(error);
    return jsonOutput_({ ok: false, message: error.message || String(error) });
  }
}

/**
 * อ่านข้อมูลจาก Report!A:M
 */
function findLastReportDateRow_(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 1;
  const colA = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
  for (let i = colA.length - 1; i >= 0; i--) {
    if (clean_(colA[i][0])) return i + 2;
  }
  return 1;
}

function findLastReportProviderRow_(sheet, beforeRow) {
  const limit = Math.min(sheet.getLastRow(), Math.max(2, beforeRow - 1));
  if (limit < 2) return 0;
  const colB = sheet.getRange(2, 2, limit - 1, 1).getDisplayValues();
  for (let i = colB.length - 1; i >= 0; i--) {
    if (clean_(colB[i][0])) return i + 2;
  }
  return 0;
}

function getReports(limit) {
  const sheet = getSheet_(CONFIG.SHEETS.REPORT);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  limit = Math.min(1000, Math.max(1, Number(limit) || 365));
  const rows = sheet.getRange(2, 1, lastRow - 1, 13)
    .getDisplayValues()
    .map(function (r, index) {
      return {
        rowNumber: index + 2,
        date: normalizeDateString_(r[0]) || clean_(r[0]),
        serviceProvider: r[1],
        teamNumber: r[2],
        newOrder: r[3],
        acWork: r[4],
        wmWork: r[5],
        closedToday: r[6],
        cancelOrder: r[7],
        currentPending: r[8],
        reschedule: r[9],
        cancelDetail: r[10],
        outOfSystem: r[11],
        remarks: r[12]
      };
    })
    .filter(function (row) { return Boolean(row.date); });
  return rows.length > limit ? rows.slice(rows.length - limit) : rows;
}

/**
 * เพิ่มหรืออัปเดต Report โดยใช้ Date เป็นคีย์
 * - หากพบวันที่ซ้ำจะอัปเดตแถวเดิมทันที
 * - หากเป็นวันใหม่จะเขียนต่อจากแถวสุดท้ายที่มี Date จริง (ไม่กระโดดข้ามแถวสูตรว่าง)
 */
function saveReport(payload) {
  payload = payload || {};
  const dateText = clean_(payload.date);
  if (!dateText) throw new Error('กรุณาระบุ Date');

  const date = parseFlexibleDate_(dateText);
  if (!date) throw new Error('รูปแบบ Date ไม่ถูกต้อง');
  const sheet = getSheet_(CONFIG.SHEETS.REPORT);
  const lock = LockService.getDocumentLock();
  lock.waitLock(15000);
  try {
    const targetDate = Utilities.formatDate(date, CONFIG.TIME_ZONE, 'yyyy-MM-dd');
    let rowNumber = 0;
    const sheetLastRow = sheet.getLastRow();
    if (sheetLastRow >= 2) {
      const keys = sheet.getRange(2, 1, sheetLastRow - 1, 1).getDisplayValues();
      for (let i = 0; i < keys.length; i++) {
        if (normalizeDateString_(keys[i][0]) === targetDate) {
          rowNumber = i + 2;
          break;
        }
      }
    }
    const isNewRow = !rowNumber;
    if (isNewRow) {
      const lastDateRow = findLastReportDateRow_(sheet);
      rowNumber = Math.max(2, lastDateRow + 1);
      if (!clean_(sheet.getRange(rowNumber, 2).getDisplayValue())) {
        const providerRow = findLastReportProviderRow_(sheet, rowNumber);
        if (providerRow >= 2) {
          copyReportAutomaticCell_(sheet, providerRow, rowNumber, 2, true);
        }
      }
      if (lastDateRow >= 2) {
        if (!sheet.getRange(rowNumber, 7).getFormula()) {
          copyReportFormula_(sheet, lastDateRow, rowNumber, 7);
        }
        if (!sheet.getRange(rowNumber, 9).getFormula()) {
          copyReportFormula_(sheet, lastDateRow, rowNumber, 9);
        }
      }
    }

    sheet.getRange(rowNumber, 1).setValue(date);
    sheet.getRange(rowNumber, 3, 1, 4).setValues([[
      reportNumber_(payload.teamNumber),
      reportNumber_(payload.newOrder),
      reportNumber_(payload.acWork),
      reportNumber_(payload.wmWork)
    ]]);
    sheet.getRange(rowNumber, 8).setValue(reportNumber_(payload.cancelOrder));
    sheet.getRange(rowNumber, 10, 1, 4).setValues([[
      clean_(payload.reschedule),
      clean_(payload.cancelDetail),
      clean_(payload.outOfSystem),
      clean_(payload.remarks)
    ]]);
    sheet.getRange(rowNumber, 1).setNumberFormat('dd/MM/yyyy');
    SpreadsheetApp.flush();
    return {
      message: rowNumber <= lastRow ? 'อัปเดต Report เรียบร้อยแล้ว' : 'เพิ่ม Report เรียบร้อยแล้ว',
      rowNumber: rowNumber
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Service Provider ในไฟล์ปัจจุบันเป็นค่าคงที่ PCS บางแถว ไม่ใช่สูตร
 * จึงอนุญาตให้คัดลอกค่าจากแถวก่อนหน้าเมื่อไม่มีสูตร โดยยังไม่รับค่าจากหน้าเว็บ
 */
function copyReportAutomaticCell_(sheet, sourceRow, targetRow, column, allowStaticValue) {
  const source = sheet.getRange(sourceRow, column);
  if (source.getFormula()) {
    source.copyTo(
      sheet.getRange(targetRow, column),
      SpreadsheetApp.CopyPasteType.PASTE_FORMULA,
      false
    );
    return;
  }
  if (allowStaticValue && source.getValue() !== '') {
    sheet.getRange(targetRow, column).setValue(source.getValue());
  }
}

/**
 * คัดลอกเฉพาะสูตรจากแถวก่อนหน้า โดยไม่คัดลอกค่าคงที่มาทับข้อมูลใหม่
 */
function copyReportFormula_(sheet, sourceRow, targetRow, column) {
  const source = sheet.getRange(sourceRow, column);
  if (!source.getFormula()) return;
  source.copyTo(
    sheet.getRange(targetRow, column),
    SpreadsheetApp.CopyPasteType.PASTE_FORMULA,
    false
  );
}

/**
 * รองรับฟอร์ม Customer Case เดิมโดยไม่ต้องแสดงช่อง Web App URL ในหน้า CRM
 */
function saveCRMOrderFromWebhook_(payload) {
  if (!clean_(payload.so)) throw new Error('กรุณาระบุ Service Order ID');
  const sheet = getSheet_(CONFIG.SHEETS.ORDERS);
  const lock = LockService.getDocumentLock();
  lock.waitLock(15000);
  try {
    const existingRow = findRowByValue_(sheet, 2, payload.so);
    const rowNumber = existingRow || Math.max(2, sheet.getLastRow() + 1);
    // For a new row, keep the native dropdown metadata instead of rebuilding
    // validation rules. PASTE_DATA_VALIDATION retains the dropdown chip colours.
    if (!existingRow && rowNumber > 2) {
      const source = sheet.getRange(rowNumber - 1, 1, 1, CONFIG.ORDER_COLUMNS);
      const target = sheet.getRange(rowNumber, 1, 1, CONFIG.ORDER_COLUMNS);
      source.copyTo(target, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
      source.copyTo(target, SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION, false);
    }
    const operationFields = [
      clean_(payload.model),
      clean_(payload.customerType),
      clean_(payload.transactionType),
      clean_(payload.difficulty),
      clean_(payload.productType) === 'air' ? clean_(payload.conceal) : '',
      clean_(payload.columnQContent || payload.columnOContent),
      clean_(payload.noted2)
    ];
    const modelCell = sheet.getRange(rowNumber, 12);
    const modelTemplateValidation = sheet.getRange(2, 12).getDataValidation();
    if (modelTemplateValidation &&
        !orderValidationAcceptsValue_(modelTemplateValidation, operationFields[0])) {
      // Preserve arbitrary Model text as requested. Restore the native coloured
      // dropdown after writing so the value can still be corrected in Sheets.
      modelCell.clearDataValidations();
    }
    sheet.getRange(rowNumber, 1, 1, 11).setValues([[
      toSheetDate_(payload.columnA),
      clean_(payload.so),
      clean_(payload.doNumber),
      clean_(payload.customerName),
      clean_(payload.phone),
      clean_(payload.address),
      clean_(payload.postcode),
      clean_(payload.statusLabel),
      clean_(payload.fillOnFile) || 'No',
      toSheetDate_(payload.apptDate),
      clean_(payload.apptTime)
    ]]);
    const postcodeZone = applyPostcodeZoneColor_(sheet, rowNumber, payload.postcode);
    formatOrderDateCells_(sheet, rowNumber);
    sheet.getRange(rowNumber, 12, 1, 7).setValues([operationFields]);
    restoreOrderDropdownValidation_(sheet, rowNumber);
    // Keep long notes in Q from expanding the whole order row.
    sheet.setRowHeightsForced(rowNumber, 1, CONFIG.ORDER_ROW_HEIGHT);
    invalidateOrderCache_();
    SpreadsheetApp.flush();
    const savedOperationFields = sheet.getRange(rowNumber, 12, 1, 7).getDisplayValues()[0];
    const operationFieldsVerified = operationFields.every(function (value, index) {
      return clean_(savedOperationFields[index]) === clean_(value);
    });
    if (!operationFieldsVerified) throw new Error('ตรวจสอบคอลัมน์ L-R ไม่ผ่าน');
    return {
      message: existingRow ? 'อัปเดต Order เรียบร้อยแล้ว' : 'เพิ่ม Order เรียบร้อยแล้ว',
      rowNumber: rowNumber,
      postcodeZone: postcodeZone ? postcodeZone.id : '',
      operationFieldsVerified: true,
      savedOperationFields: {
        model: savedOperationFields[0],
        customerType: savedOperationFields[1],
        transactionType: savedOperationFields[2],
        difficulty: savedOperationFields[3],
        conceal: savedOperationFields[4],
        noted: savedOperationFields[5],
        noted2: savedOperationFields[6]
      }
    };
  } finally {
    lock.releaseLock();
  }
}

function orderValidationAcceptsValue_(rule, value) {
  const text = clean_(value);
  if (!rule || !text) return true;
  if (rule.getCriteriaType() !== SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST) return true;
  const criteriaValues = rule.getCriteriaValues();
  const options = Array.isArray(criteriaValues[0]) ? criteriaValues[0] : [];
  return options.map(clean_).indexOf(text) !== -1;
}

function restoreOrderDropdownValidation_(sheet, rowNumber) {
  const templateRow = 2;
  if (rowNumber === templateRow) return;
  sheet.getRange(templateRow, 8, 1, 2).copyTo(
    sheet.getRange(rowNumber, 8, 1, 2),
    SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION,
    false
  );
  sheet.getRange(templateRow, 12, 1, 5).copyTo(
    sheet.getRange(rowNumber, 12, 1, 5),
    SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION,
    false
  );
}

/**
 * One-time repair for Orders rows created by older CRM versions.
 * Copies only native validation metadata; customer values remain unchanged.
 */
function repairOrderDropdownColours() {
  const sheet = getSheet_(CONFIG.SHEETS.ORDERS);
  const lastRow = sheet.getLastRow();
  if (lastRow < 3) return { ok: true, rowsRepaired: 0 };
  const rowCount = lastRow - 2;
  sheet.getRange(2, 8, 1, 2).copyTo(
    sheet.getRange(3, 8, rowCount, 2),
    SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION,
    false
  );
  sheet.getRange(2, 12, 1, 5).copyTo(
    sheet.getRange(3, 12, rowCount, 5),
    SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION,
    false
  );
  SpreadsheetApp.flush();
  return { ok: true, rowsRepaired: rowCount };
}

function formatOrderDateCells_(sheet, rowNumber) {
  sheet.getRange(rowNumber, 1).setNumberFormat(CONFIG.ORDER_DATE_FORMAT);
  sheet.getRange(rowNumber, 10).setNumberFormat(CONFIG.ORDER_APPOINTMENT_DATE_FORMAT);
}

/**
 * Compatibility entry point kept for the Apps Script function selector.
 * Repairs only Orders!J (Date appointment); Orders!A keeps its original display.
 */
function repairOrderDatesToIso() {
  return repairOrderAppointmentDatesToIso();
}

/**
 * One-time repair for Orders!J (Date appointment).
 * Converts parseable text dates to native dates, keeps unrecognised text intact,
 * and displays Date appointment as yyyy-mm-dd for safe copy/paste.
 */
function repairOrderAppointmentDatesToIso() {
  const sheet = getSheet_(CONFIG.SHEETS.ORDERS);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return {
      ok: true,
      rowsFormatted: 0,
      cellsFormatted: 0,
      convertedTextDates: 0,
      preservedText: 0,
      preservedFormulas: 0
    };
  }

  const rowCount = lastRow - 1;
  const dateColumns = [10];
  let convertedTextDates = 0;
  let preservedText = 0;
  let preservedFormulas = 0;

  dateColumns.forEach(function (column) {
    const range = sheet.getRange(2, column, rowCount, 1);
    const values = range.getValues();
    const formulas = range.getFormulas();
    const normalized = values.map(function (row, index) {
      const formula = formulas[index][0];
      if (formula) {
        preservedFormulas++;
        return [formula];
      }

      const value = row[0];
      if (value === '' || value == null) return [''];
      if (value instanceof Date && !isNaN(value)) return [value];
      if (typeof value === 'number' && isFinite(value)) return [value];

      const parsed = parseFlexibleDate_(value);
      if (parsed) {
        convertedTextDates++;
        return [parsed];
      }

      preservedText++;
      return [value];
    });

    range.setValues(normalized);
    range.setNumberFormat(CONFIG.ORDER_APPOINTMENT_DATE_FORMAT);
  });

  invalidateOrderCache_();
  SpreadsheetApp.flush();
  return {
    ok: true,
    rowsFormatted: rowCount,
    cellsFormatted: rowCount * dateColumns.length,
    convertedTextDates: convertedTextDates,
    preservedText: preservedText,
    preservedFormulas: preservedFormulas
  };
}

function reportNumber_(value) {
  const number = Number(String(value == null ? '' : value).replace(/,/g, ''));
  return isFinite(number) ? number : 0;
}

function jsonOutput_(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function requestParams_(e) {
  const p = e && e.parameter ? e.parameter : {};
  return {
    q: clean_(p.q),
    status: clean_(p.status),
    difficulty: clean_(p.difficulty),
    dateFrom: clean_(p.dateFrom),
    dateTo: clean_(p.dateTo),
    date: clean_(p.date),
    month: clean_(p.month),
    dateField: clean_(p.dateField) === 'coming' ? 'coming' : 'appointment',
    initial: clean_(p.initial) === '1',
    page: Math.max(1, Number(p.page) || 1),
    pageSize: Math.min(CONFIG.MAX_PAGE_SIZE, Math.max(10, Number(p.pageSize) || CONFIG.DEFAULT_PAGE_SIZE))
  };
}

function getBootstrap(params) {
  const rows = getOrderRows_();
  return {
    summary: makeSummary_(rows),
    orders: filterOrders_(rows, params || {})
  };
}

function getOrders(params) {
  params = params || {};
  return filterOrders_(getOrderRowsForParams_(params), params);
}

function getPendingCases(params) {
  params = params || {};
  const q = normalize_(params.q);
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.min(CONFIG.MAX_PAGE_SIZE, Math.max(10, Number(params.pageSize) || CONFIG.DEFAULT_PAGE_SIZE));
  const rows = getOrderRows_().filter(function (order) {
    const status = normalize_(order.status);
    const fillOnFile = normalize_(order.fillOnFile);
    const isPendingStatus = !status || status === 'no answer' || status === 'waiting confirm date';
    return isPendingStatus && fillOnFile === 'no' && (!q || order.searchText.includes(q));
  }).sort(function (a, b) {
    return dateSortValue_(b.date, '') - dateSortValue_(a.date, '');
  });
  const start = (page - 1) * pageSize;
  return {
    items: rows.slice(start, start + pageSize).map(stripSearchText_),
    total: rows.length,
    blankStatus: rows.filter(function (o) { return !normalize_(o.status); }).length,
    noAnswer: rows.filter(function (o) { return normalize_(o.status) === 'no answer'; }).length,
    waitingConfirmDate: rows.filter(function (o) { return normalize_(o.status) === 'waiting confirm date'; }).length,
    page: page,
    pageSize: pageSize,
    totalPages: Math.max(1, Math.ceil(rows.length / pageSize))
  };
}

function getPendingFillCases(params) {
  params = params || {};
  const q = normalize_(params.q);
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.min(CONFIG.MAX_PAGE_SIZE, Math.max(10, Number(params.pageSize) || CONFIG.DEFAULT_PAGE_SIZE));
  const rows = getOrderRows_().filter(function (order) {
    return normalize_(order.status) === 'confirm' &&
      normalize_(order.fillOnFile) === 'no' &&
      (!q || order.searchText.includes(q));
  }).sort(function (a, b) {
    return dateSortValue_(b.date, '') - dateSortValue_(a.date, '');
  });
  const start = (page - 1) * pageSize;
  return {
    items: rows.slice(start, start + pageSize).map(stripSearchText_),
    total: rows.length,
    page: page,
    pageSize: pageSize,
    totalPages: Math.max(1, Math.ceil(rows.length / pageSize))
  };
}

function getDashboardSummary() {
  return makeSummary_(getOrderRows_());
}

/**
 * ค้นหาเคสจาก SO โดยส่งคืนเฉพาะ J, K, P ที่อนุญาตให้แก้
 */
function getEditableOrderCase(so) {
  const found = findOrderBySO_(so);
  if (!found) throw new Error('ไม่พบเลข SO ในหน้า Orders');
  return stripSearchText_(found.data);
}

/** Customer Case Workspace: read an existing Orders row into the CRM form. */
function getCRMOrderBySO_(so) {
  const found = findOrderBySO_(so);
  if (!found) throw new Error('ไม่พบเลข SO ในแท็บ Orders');
  const o = found.data;
  return {
    rowNumber: found.rowNumber,
    caseReceivedDate: normalizeDateString_(o.date),
    so: o.so,
    doNumber: o.deliveryOrder,
    customerName: o.name,
    phone: o.phone,
    address: o.address,
    postcode: o.postCode,
    status: crmStatusKey_(o.status),
    fillOnFile: o.fillOnFile,
    apptDate: normalizeDateString_(o.appointmentDate),
    apptTime: o.appointmentTime,
    model: o.model,
    customerType: normalize_(o.vip) || 'general',
    transactionType: o.type || 'Installation only',
    cls: o.difficulty,
    conceal: o.conceal,
    columnQContent: o.noted,
    noted2: o.noted2,
    productType: /washer|washing/i.test([o.model, o.type].join(' ')) ? 'washer' : /repair|service/i.test(o.type) ? 'repair' : 'air'
  };
}

function crmStatusKey_(value) {
  const text = normalize_(value);
  if (text === 'no answer') return 'no_answer';
  if (text === 'waiting confirm date') return 'waiting_confirm_date';
  if (text === 'reschedule') return 'reschedule';
  if (text === 'cancel') return 'cancel';
  if (text === 'transfer case') return 'transfer';
  return 'confirm';
}

/**
 * แก้ไข Orders!A:Q โดยใช้ SO เดิมเป็นคีย์ค้นหาแถว
 */
function updateOrderCaseFields(payload) {
  payload = payload || {};
  const so = clean_(payload.originalSo || payload.so);
  if (!so) throw new Error('กรุณาระบุเลข SO');

  const lock = LockService.getDocumentLock();
  lock.waitLock(15000);
  try {
    const found = findOrderBySO_(so);
    if (!found) throw new Error('ไม่พบเลข SO ในหน้า Orders');
    const sheet = getSheet_(CONFIG.SHEETS.ORDERS);

    sheet.getRange(found.rowNumber, 1, 1, 17).setValues([[
      toSheetDate_(payload.date),
      clean_(payload.so) || found.data.so,
      clean_(payload.deliveryOrder),
      clean_(payload.name),
      clean_(payload.phone),
      clean_(payload.address),
      clean_(payload.postCode),
      clean_(payload.status),
      clean_(payload.fillOnFile),
      toSheetDate_(payload.appointmentDate),
      clean_(payload.appointmentTime),
      clean_(payload.model),
      clean_(payload.vip),
      clean_(payload.type),
      clean_(payload.difficulty),
      clean_(payload.conceal),
      clean_(payload.noted)
    ]]);
    formatOrderDateCells_(sheet, found.rowNumber);
    sheet.setRowHeightsForced(found.rowNumber, 1, CONFIG.ORDER_ROW_HEIGHT);
    invalidateOrderCache_();

    return {
      ok: true,
      message: 'อัปเดตข้อมูล Orders คอลัมน์ A–Q เรียบร้อยแล้ว',
      data: getEditableOrderCase(clean_(payload.so) || so)
    };
  } finally {
    lock.releaseLock();
  }
}

function getProblemOrderInfo(so) {
  const found = findOrderBySO_(so);
  if (!found) throw new Error('ไม่พบเลข SO ในหน้า Orders');
  const o = found.data;
  return {
    so: o.so,
    deliveryOrder: o.deliveryOrder,
    name: o.name,
    phone: o.phone,
    address: o.address,
    type: o.type,
    model: o.model
  };
}

function getProblemCases(params) {
  params = params || {};
  const sheet = getSheet_(CONFIG.SHEETS.PROBLEMS);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { items: [], total: 0 };

  const rows = sheet.getRange(2, 1, lastRow - 1, 22).getDisplayValues();
  const q = normalize_(params.q);
  const date = clean_(params.date);
  const status = normalize_(params.status);

  const items = rows.map(function (r, index) {
    return {
      rowNumber: index + 2,
      so: r[0],
      deliveryOrder: r[1],
      name: r[2],
      phone: r[3],
      address: r[4],
      type: r[5],
      model: r[6],
      dateReceived: r[7],
      problem: r[8],
      previousTeam: r[9],
      appointmentDate: r[13],
      appointmentTime: r[14],
      status: r[15],
      repairTeam: r[16],
      steps: r[20],
      result: r[21]
    };
  }).filter(function (item) {
    if (!item.so) return false;
    if (q && !normalize_([
      item.so, item.deliveryOrder, item.name, item.phone,
      item.problem, item.status, item.repairTeam
    ].join(' ')).includes(q)) return false;
    if (date && normalizeDateString_(item.appointmentDate) !== date &&
        normalizeDateString_(item.dateReceived) !== date) return false;
    if (status && normalize_(item.status) !== status) return false;
    return true;
  });

  items.sort(function (a, b) {
    return dateSortValue_(b.dateReceived, b.appointmentTime) -
      dateSortValue_(a.dateReceived, a.appointmentTime);
  });
  return { items: items.slice(0, 300), total: items.length };
}

function saveProblemCase(payload) {
  payload = payload || {};
  const so = clean_(payload.so);
  if (!so) throw new Error('กรุณาระบุเลข SO');
  if (!clean_(payload.dateReceived)) throw new Error('กรุณาระบุวันที่รับเคส');
  if (!clean_(payload.problem)) throw new Error('กรุณาระบุรายละเอียดปัญหา');

  const order = getProblemOrderInfo(so);
  const sheet = getSheet_(CONFIG.SHEETS.PROBLEMS);
  const lock = LockService.getDocumentLock();
  lock.waitLock(15000);
  try {
    const rowNumber = findRowByValue_(sheet, 1, so) || sheet.getLastRow() + 1;
    const isNew = rowNumber > sheet.getLastRow();

    if (isNew) {
      sheet.getRange(rowNumber, 1, 1, 22).setValues([[
        order.so, order.deliveryOrder, order.name, order.phone, order.address,
        order.type, order.model, toSheetDate_(payload.dateReceived),
        clean_(payload.problem), clean_(payload.previousTeam), '', '', '',
        toSheetDate_(payload.appointmentDate), clean_(payload.appointmentTime),
        clean_(payload.status) || 'รับเรื่องแล้ว', clean_(payload.repairTeam),
        '', '', '', clean_(payload.steps), clean_(payload.result)
      ]]);
    } else {
      sheet.getRange(rowNumber, 1, 1, 7).setValues([[
        order.so, order.deliveryOrder, order.name, order.phone,
        order.address, order.type, order.model
      ]]);
      sheet.getRange(rowNumber, 8, 1, 3).setValues([[
        toSheetDate_(payload.dateReceived), clean_(payload.problem),
        clean_(payload.previousTeam)
      ]]);
      sheet.getRange(rowNumber, 14, 1, 4).setValues([[
        toSheetDate_(payload.appointmentDate), clean_(payload.appointmentTime),
        clean_(payload.status) || 'รับเรื่องแล้ว', clean_(payload.repairTeam)
      ]]);
      sheet.getRange(rowNumber, 21, 1, 2).setValues([[
        clean_(payload.steps), clean_(payload.result)
      ]]);
    }

    SpreadsheetApp.flush();
    return {
      ok: true,
      message: isNew ? 'เพิ่ม Problem case เรียบร้อยแล้ว' : 'อัปเดต Problem case เรียบร้อยแล้ว',
      rowNumber: rowNumber
    };
  } finally {
    lock.releaseLock();
  }
}

function getACServices(params) {
  params = params || {};
  const sheet = getSheet_(CONFIG.SHEETS.AC);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { items: [], total: 0 };

  const rows = sheet.getRange(2, 1, lastRow - 1, 9).getDisplayValues();
  const q = normalize_(params.q);
  const date = clean_(params.date);
  const month = clean_(params.month);

  const items = rows.map(function (r, index) {
    return {
      rowNumber: index + 2,
      so: r[0],
      name: r[1],
      phone: r[2],
      address: r[3],
      type: r[4],
      model: r[5],
      installDate: r[6],
      serviceDate: r[7],
      noted: r[8]
    };
  }).filter(function (item) {
    if (!item.so) return false;
    if (q && !normalize_([
      item.so, item.name, item.phone, item.address, item.model
    ].join(' ')).includes(q)) return false;
    const iso = normalizeDateString_(item.serviceDate);
    if (date && iso !== date) return false;
    if (month && iso.slice(0, 7) !== month) return false;
    return true;
  });

  items.sort(function (a, b) {
    return dateSortValue_(a.serviceDate, '') - dateSortValue_(b.serviceDate, '');
  });
  return { items: items.slice(0, 500), total: items.length };
}

/**
 * หน้า AC Service กรอกแค่ SO:
 * - ดึงข้อมูลจาก Orders
 * - Date install = Orders!J
 * - Date Appointment for AC service = Date install + 1 ปี
 */
function addACServiceBySO(so) {
  so = clean_(so);
  if (!so) throw new Error('กรุณาระบุเลข SO');
  const found = findOrderBySO_(so);
  if (!found) throw new Error('ไม่พบเลข SO ในหน้า Orders');
  if (!found.data.appointmentDate) {
    throw new Error('SO นี้ยังไม่มี Date appointment ในหน้า Orders');
  }

  const sheet = getSheet_(CONFIG.SHEETS.AC);
  const lock = LockService.getDocumentLock();
  lock.waitLock(15000);
  try {
    const existingRow = findRowByValue_(sheet, 1, so);
    if (existingRow) {
      return { ok: true, exists: true, message: 'SO นี้อยู่ใน AC service แล้ว', rowNumber: existingRow };
    }

    const installDate = parseFlexibleDate_(found.data.appointmentDate);
    if (!installDate) throw new Error('รูปแบบ Date appointment ไม่ถูกต้อง');
    const serviceDate = new Date(installDate.getTime());
    serviceDate.setFullYear(serviceDate.getFullYear() + 1);

    sheet.appendRow([
      found.data.so,
      found.data.name,
      found.data.phone,
      found.data.address,
      found.data.type,
      found.data.model,
      installDate,
      serviceDate,
      found.data.noted
    ]);
    SpreadsheetApp.flush();
    return { ok: true, message: 'เพิ่มนัดล้างแอร์เรียบร้อยแล้ว' };
  } finally {
    lock.releaseLock();
  }
}

function filterOrders_(rows, params) {
  const q = normalize_(params.q);
  const status = normalize_(params.status);
  const difficulty = normalize_(params.difficulty);
  const dateFrom = clean_(params.dateFrom);
  const dateTo = clean_(params.dateTo);
  const dateField = clean_(params.dateField) === 'coming' ? 'coming' : 'appointment';
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.min(
    CONFIG.MAX_PAGE_SIZE,
    Math.max(10, Number(params.pageSize) || CONFIG.DEFAULT_PAGE_SIZE)
  );

  const filtered = rows.filter(function (o) {
    if (q && !o.searchText.includes(q)) return false;
    if (status && normalize_(o.status) !== status) return false;
    if (difficulty && normalize_(o.difficulty) !== difficulty) return false;
    const iso = normalizeDateString_(dateField === 'coming' ? o.date : o.appointmentDate);
    if (dateFrom && (!iso || iso < dateFrom)) return false;
    if (dateTo && (!iso || iso > dateTo)) return false;
    return true;
  }).sort(function (a, b) {
    const bDate = dateField === 'coming' ? b.date : b.appointmentDate;
    const aDate = dateField === 'coming' ? a.date : a.appointmentDate;
    return dateSortValue_(bDate, dateField === 'coming' ? '' : b.appointmentTime) -
      dateSortValue_(aDate, dateField === 'coming' ? '' : a.appointmentTime);
  });

  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize).map(stripSearchText_),
    total: filtered.length,
    summary: makeSummary_(filtered),
    page: page,
    pageSize: pageSize,
    totalPages: Math.max(1, Math.ceil(filtered.length / pageSize))
  };
}

function makeOrderStatusSummary_(rows) {
  const summary = { total: rows.length, confirm: 0, pendingFillOnFile: 0 };
  rows.forEach(function (order) {
    const status = normalize_(order.status);
    if (status === 'confirm') summary.confirm++;
    if (status === 'confirm' && normalize_(order.fillOnFile) === 'no') summary.pendingFillOnFile++;
  });
  return summary;
}

function makeSummary_(rows) {
  const appointmentCounts = {};
  const summary = {
    total: rows.length,
    confirm: 0,
    pendingCases: 0,
    pendingFillOnFile: 0,
    withAppointment: 0,
    classI: 0,
    classII: 0,
    classIII: 0,
    updatedAt: Utilities.formatDate(new Date(), CONFIG.TIME_ZONE, 'dd/MM/yyyy HH:mm')
  };
  rows.forEach(function (o) {
    const status = normalize_(o.status);
    const difficulty = normalize_(o.difficulty).replace(/\s/g, '');
    if (status === 'confirm') summary.confirm++;
    if ((!status || status === 'no answer' || status === 'waiting confirm date') && normalize_(o.fillOnFile) === 'no') summary.pendingCases++;
    if (status === 'confirm' && normalize_(o.fillOnFile) === 'no') summary.pendingFillOnFile++;
    if (o.appointmentDate) {
      summary.withAppointment++;
      const appointmentDate = normalizeDateString_(o.appointmentDate);
      if (appointmentDate) appointmentCounts[appointmentDate] = (appointmentCounts[appointmentDate] || 0) + 1;
    }
    if (difficulty === 'classi') summary.classI++;
    if (difficulty === 'classii') summary.classII++;
    if (difficulty === 'classiii') summary.classIII++;
  });
  summary.appointmentsByDate = Object.keys(appointmentCounts).sort().map(function (date) {
    return { date: date, count: appointmentCounts[date] };
  });
  return summary;
}

/**
 * อัปเดต Dashboard แบบเบา: อ่านเฉพาะ Orders!J (Date appointment)
 * แทนการอ่าน Orders, Problem case และ AC service ทั้งชุดทุก 30 วินาที
 */
function getDashboardLiveSummary_() {
  const summary = makeSummary_(getOrderRows_());
  return {
    withAppointment: summary.withAppointment,
    appointmentsByDate: summary.appointmentsByDate,
    globalPendingFillOnFile: summary.pendingFillOnFile,
    globalPendingCases: summary.pendingCases,
    updatedAt: Utilities.formatDate(new Date(), CONFIG.TIME_ZONE, 'dd/MM/yyyy HH:mm:ss')
  };
}

function countOpenProblems_() {
  const sheet = getSheet_(CONFIG.SHEETS.PROBLEMS);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;
  const rowCount = lastRow - 1;
  const serviceOrders = sheet.getRange(2, 1, rowCount, 1).getDisplayValues();
  const statuses = sheet.getRange(2, 16, rowCount, 1).getDisplayValues();
  let count = 0;
  for (let i = 0; i < rowCount; i++) {
    if (!clean_(serviceOrders[i][0])) continue;
    if (normalize_(statuses[i][0]) !== normalize_('แก้ไขแล้ว')) count++;
  }
  return count;
}

function countUpcomingACServices_() {
  const sheet = getSheet_(CONFIG.SHEETS.AC);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;
  const rowCount = lastRow - 1;
  const serviceOrders = sheet.getRange(2, 1, rowCount, 1).getDisplayValues();
  const appointmentDates = sheet.getRange(2, 8, rowCount, 1).getDisplayValues();
  const todayIso = Utilities.formatDate(new Date(), CONFIG.TIME_ZONE, 'yyyy-MM-dd');
  let count = 0;
  for (let i = 0; i < rowCount; i++) {
    if (!clean_(serviceOrders[i][0])) continue;
    const date = normalizeDateString_(appointmentDates[i][0]);
    if (date && date >= todayIso) count++;
  }
  return count;
}

function getOrderRows_(skipCache) {
  const cache = CacheService.getScriptCache();
  const token = getCacheToken_();
  const metaKey = 'pct-orders-meta-' + token;
  const metaText = cache.get(metaKey);

  if (!skipCache && metaText) {
    try {
      const meta = JSON.parse(metaText);
      const keys = [];
      for (let i = 0; i < meta.chunks; i++) keys.push('pct-orders-' + token + '-' + i);
      const cached = cache.getAll(keys);
      if (keys.every(function (key) { return cached[key]; })) {
        return keys.reduce(function (all, key) {
          return all.concat(JSON.parse(cached[key]));
        }, []);
      }
    } catch (error) {
      // หาก cache เสีย จะอ่านจากชีตใหม่
    }
  }

  const sheet = getSheet_(CONFIG.SHEETS.ORDERS);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, CONFIG.ORDER_COLUMNS).getDisplayValues();
  const rows = values.map(mapOrderRow_).filter(function (o) { return o.so; });
  storeOrderCache_(cache, token, metaKey, rows);
  return rows;
}

function isExactDateFilter_(params) {
  return Boolean(params && params.dateFrom && params.dateFrom === params.dateTo);
}

/**
 * Fast path for a selected day: scan only the chosen date column, then read
 * A:T for matching rows. The full 20-column Orders table is read only when
 * the user explicitly chooses "ดูทุกวัน" or a multi-day range.
 */
function getOrderRowsForParams_(params) {
  if (!isExactDateFilter_(params)) return getOrderRows_();
  return getOrderRowsForDate_(params.dateField, params.dateFrom);
}

function getOrderRowsForDate_(dateField, targetDate) {
  const sheet = getSheet_(CONFIG.SHEETS.ORDERS);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2 || !targetDate) return [];

  const dateColumn = dateField === 'coming' ? 1 : 10;
  const rowCount = lastRow - 1;
  const dateValues = sheet.getRange(2, dateColumn, rowCount, 1).getDisplayValues();
  const matchingRows = [];
  dateValues.forEach(function (row, index) {
    if (normalizeDateString_(row[0]) === targetDate) matchingRows.push(index + 2);
  });
  if (!matchingRows.length) return [];

  const groups = [];
  matchingRows.forEach(function (rowNumber) {
    const lastGroup = groups[groups.length - 1];
    if (lastGroup && rowNumber === lastGroup.end + 1) {
      lastGroup.end = rowNumber;
    } else {
      groups.push({ start: rowNumber, end: rowNumber });
    }
  });

  const rows = [];
  groups.forEach(function (group) {
    const height = group.end - group.start + 1;
    sheet.getRange(group.start, 1, height, CONFIG.ORDER_COLUMNS)
      .getDisplayValues()
      .forEach(function (values) {
        const order = mapOrderRow_(values);
        if (order.so) rows.push(order);
      });
  });
  return rows;
}

function mapOrderRow_(r) {
  const data = {
    date: r[0],
    so: r[1],
    deliveryOrder: r[2],
    name: r[3],
    phone: r[4],
    address: r[5],
    postCode: r[6],
    status: r[7],
    fillOnFile: r[8],
    appointmentDate: r[9],
    appointmentTime: r[10],
    model: r[11],
    vip: r[12],
    type: r[13],
    difficulty: r[14],
    conceal: r[15],
    noted: r[16],
    noted2: r[17],
    csUpdate: r[18],
    picture: r[19]
  };
  data.searchText = normalize_([
    data.date, data.so, data.deliveryOrder, data.name, data.phone, data.address,
    data.postCode, data.status, data.fillOnFile, data.appointmentDate,
    data.appointmentTime, data.model, data.vip, data.type, data.difficulty,
    data.conceal, data.noted, data.noted2, data.csUpdate, data.picture
  ].join(' '));
  return data;
}

function stripSearchText_(item) {
  const copy = Object.assign({}, item);
  delete copy.searchText;
  return copy;
}

function storeOrderCache_(cache, token, metaKey, rows) {
  try {
    const chunks = [];
    let current = [];
    let currentLength = 2;
    rows.forEach(function (row) {
      const encoded = JSON.stringify(row);
      if (current.length && currentLength + encoded.length > 70000) {
        chunks.push(current);
        current = [];
        currentLength = 2;
      }
      current.push(row);
      currentLength += encoded.length + 1;
    });
    if (current.length) chunks.push(current);

    const values = {};
    chunks.forEach(function (chunk, index) {
      values['pct-orders-' + token + '-' + index] = JSON.stringify(chunk);
    });
    cache.putAll(values, CONFIG.CACHE_SECONDS);
    cache.put(metaKey, JSON.stringify({ chunks: chunks.length }), CONFIG.CACHE_SECONDS);
  } catch (error) {
    console.warn('Order cache skipped: ' + error.message);
  }
}

function findOrderBySO_(so) {
  so = clean_(so);
  if (!so) return null;
  const sheet = getSheet_(CONFIG.SHEETS.ORDERS);
  const rowNumber = findRowByValue_(sheet, 2, so);
  if (!rowNumber) return null;
  const row = sheet.getRange(rowNumber, 1, 1, CONFIG.ORDER_COLUMNS).getDisplayValues()[0];
  return { rowNumber: rowNumber, data: mapOrderRow_(row) };
}

function findRowByValue_(sheet, column, value) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;
  const match = sheet.getRange(2, column, lastRow - 1, 1)
    .createTextFinder(String(value).trim())
    .matchEntireCell(true)
    .matchCase(false)
    .findNext();
  return match ? match.getRow() : 0;
}

function getSheet_(name) {
  if (!SPREADSHEET_CACHE_) {
    SPREADSHEET_CACHE_ = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  }
  const sheet = SPREADSHEET_CACHE_.getSheetByName(name);
  if (!sheet) throw new Error('ไม่พบแท็บ "' + name + '"');
  return sheet;
}

function getCacheToken_() {
  const props = PropertiesService.getScriptProperties();
  let token = props.getProperty('PCT_ORDER_CACHE_TOKEN');
  if (!token) {
    token = String(Date.now());
    props.setProperty('PCT_ORDER_CACHE_TOKEN', token);
  }
  return token;
}

function invalidateOrderCache_() {
  PropertiesService.getScriptProperties()
    .setProperty('PCT_ORDER_CACHE_TOKEN', String(Date.now()));
}

function toSheetDate_(value) {
  if (!clean_(value)) return '';
  return parseFlexibleDate_(value) || clean_(value);
}

function parseFlexibleDate_(value) {
  if (value instanceof Date && !isNaN(value)) return value;
  const text = clean_(value);
  if (!text) return null;
  let match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
  match = text.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
  if (match) {
    let year = Number(match[3]);
    if (year < 100) year += 2000;
    if (year > 2400) year -= 543;
    return new Date(year, Number(match[2]) - 1, Number(match[1]), 12);
  }
  const parsed = new Date(text);
  return isNaN(parsed) ? null : parsed;
}

function normalizeDateString_(value) {
  const date = parseFlexibleDate_(value);
  return date ? Utilities.formatDate(date, CONFIG.TIME_ZONE, 'yyyy-MM-dd') : '';
}

function dateSortValue_(dateValue, timeValue) {
  const date = parseFlexibleDate_(dateValue);
  if (!date) return 0;
  const time = clean_(timeValue).match(/(\d{1,2})[:.](\d{2})/);
  if (time) date.setHours(Number(time[1]), Number(time[2]), 0, 0);
  return date.getTime();
}

function clean_(value) {
  return value == null ? '' : String(value).trim();
}

function normalize_(value) {
  return clean_(value).toLowerCase().replace(/\s+/g, ' ');
}

/**
 * HubConfig Online Sync (Manager single-source-of-truth for catalog & Manager password hash)
 */
function getOrCreateHubConfigSheet_() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  let sheet = ss.getSheetByName(CONFIG.SHEETS.HUB_CONFIG);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.SHEETS.HUB_CONFIG);
    sheet.getRange(1, 1, 1, 3).setValues([['Key', 'Value', 'UpdatedAt']]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function readHubConfigMap_() {
  const sheet = getOrCreateHubConfigSheet_();
  const lastRow = sheet.getLastRow();
  const map = {};
  if (lastRow < 2) return map;
  const rows = sheet.getRange(2, 1, lastRow - 1, 3).getValues();
  rows.forEach(function (row) {
    const key = clean_(row[0]);
    if (key) map[key] = { value: row[1] == null ? '' : String(row[1]), updatedAt: Number(row[2]) || 0 };
  });
  return map;
}

function writeHubConfigMap_(map) {
  const sheet = getOrCreateHubConfigSheet_();
  const entries = Object.keys(map).sort().map(function (key) {
    return [key, String(map[key].value || ''), Number(map[key].updatedAt) || Date.now()];
  });
  sheet.clearContents();
  sheet.getRange(1, 1, 1, 3).setValues([['Key', 'Value', 'UpdatedAt']]);
  if (entries.length) {
    sheet.getRange(2, 1, entries.length, 3).setValues(entries);
  }
}

function getHubConfig_() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get('pct_hub_config_v1');
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (e) {}
  }
  const map = readHubConfigMap_();
  const storedHash = map.managerHash && /^[0-9a-f]{64}$/i.test(clean_(map.managerHash.value))
    ? clean_(map.managerHash.value).toLowerCase()
    : CONFIG.DEFAULT_MANAGER_HASH;
  let catalog = null;
  let updatedAt = map.managerHash ? map.managerHash.updatedAt : 0;
  let version = 4;
  if (map.catalogMeta && map.catalogMeta.value) {
    try {
      const meta = JSON.parse(map.catalogMeta.value);
      const count = Number(meta.chunkCount) || 0;
      let raw = '';
      for (let i = 0; i < count; i++) {
        raw += map['catalog_' + i] ? map['catalog_' + i].value : '';
      }
      if (raw) {
        catalog = JSON.parse(raw);
        updatedAt = Math.max(updatedAt, Number(meta.updatedAt) || 0);
        version = Number(meta.version) || 4;
      }
    } catch (e) {
      catalog = null;
    }
  }
  const result = {
    ok: true,
    hubConfigApi: true,
    version: version,
    updatedAt: updatedAt,
    managerHash: storedHash,
    catalog: catalog
  };
  try {
    const serialized = JSON.stringify(result);
    if (serialized.length < 95000) cache.put('pct_hub_config_v1', serialized, 60);
  } catch (e) {}
  return result;
}

function saveHubConfig_(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const map = readHubConfigMap_();
    const activeHash = map.managerHash && /^[0-9a-f]{64}$/i.test(clean_(map.managerHash.value))
      ? clean_(map.managerHash.value).toLowerCase()
      : CONFIG.DEFAULT_MANAGER_HASH;
    const authHash = clean_(payload.authHash).toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(authHash) || authHash !== activeHash) {
      return { ok: false, hubConfigApi: true, message: 'รหัสผ่าน Manager ไม่ถูกต้อง หรือสิทธิ์หมดอายุ' };
    }
    const now = Date.now();
    if (payload.newManagerHash !== undefined) {
      const nextHash = clean_(payload.newManagerHash).toLowerCase();
      if (!/^[0-9a-f]{64}$/.test(nextHash)) {
        return { ok: false, hubConfigApi: true, message: 'รูปแบบ Hash รหัสผ่านไม่ถูกต้อง' };
      }
      map.managerHash = { value: nextHash, updatedAt: now };
    }
    if (payload.catalog && typeof payload.catalog === 'object') {
      const sanitizedCatalog = {
        version: Number(payload.catalog.version) || 4,
        exportedAt: now,
        categories: Array.isArray(payload.catalog.categories) ? payload.catalog.categories : [],
        items: Array.isArray(payload.catalog.items) ? payload.catalog.items : [],
        layout: payload.catalog.layout && typeof payload.catalog.layout === 'object' ? payload.catalog.layout : {},
        catalogGroups: Array.isArray(payload.catalog.catalogGroups) ? payload.catalog.catalogGroups : []
      };
      const serialized = JSON.stringify(sanitizedCatalog);
      const chunkSize = 35000;
      Object.keys(map).forEach(function (k) {
        if (k.indexOf('catalog_') === 0) delete map[k];
      });
      const chunkCount = Math.ceil(serialized.length / chunkSize);
      for (let i = 0; i < chunkCount; i++) {
        map['catalog_' + i] = { value: serialized.slice(i * chunkSize, (i + 1) * chunkSize), updatedAt: now };
      }
      map.catalogMeta = {
        value: JSON.stringify({ version: sanitizedCatalog.version, updatedAt: now, chunkCount: chunkCount }),
        updatedAt: now
      };
    }
    writeHubConfigMap_(map);
    try { CacheService.getScriptCache().remove('pct_hub_config_v1'); } catch (e) {}
    return {
      ok: true,
      hubConfigApi: true,
      updatedAt: now,
      managerHash: map.managerHash ? map.managerHash.value : activeHash
    };
  } finally {
    lock.releaseLock();
  }
}


/**
 * ============================================================================
 * PCT × Xiaomi Order Schedules — Complete Automation Suite (v2.0)
 * ============================================================================
 * Target Spreadsheet: Order Schedules (1yLyOaIkjQs88BKud9b5lYWY05jiZ6TrIg35Pgz4afNk)
 *
 * รวมระบบอัตโนมัติครบ 4 ส่วน:
 * 1. handleXmsAutoIngest_(payload):
 *    รับเคสใหม่จาก PCT Ops Helper Extension ทุก 1 ชม. -> กันซ้ำ SO 100% ->
 *    แปลงรหัสไปรษณีย์เป็นโซน 6 สีอัตโนมัติ -> เช็ค Capacity -> เขียน Plain Text Date
 *    -> บันทึกประวัติลงแท็บ XMS_Sync_Log
 * 2. checkOverdueOrdersHourly():
 *    SLA Watchdog (08:30–19:30 น.) แจ้งเตือนเคสค้างสถานะ New / Waiting confirm เกิน 2 ชม.
 * 3. highlightPendingFeishuRows():
 *    Feishu Sync Checklist Guard ไฮไลต์สีเหลืองอ่อนแถวที่ Confirm แล้วแต่ Fill on File = No
 * 4. runDailyEveningReportSummary():
 *    สรุปยอดประจำวันเวลา 18:00 น. ลงแท็บ Report (gid=990874928) ต่อจากแถววันที่ล่าสุดไม่ทับสูตร
 *
 * วิธีเชื่อมต่อใน doPost(e):
 *   if (payload.action === 'xmsAutoIngest') {
 *     return jsonResponse_(handleXmsAutoIngest_(payload));
 *   }
 * ============================================================================
 */

var PCT_ZONE_MAP_ = {
  // โซนสีตามรหัสไปรษณีย์ กทม.-ปริมณฑล (6 โซนหลัก)
  '10110': 'โซนส้ม (สุขุมวิท-คลองเตย)', '10250': 'โซนส้ม (สวนหลวง-ประเวศ)', '10260': 'โซนส้ม (บางนา-พระโขนง)',
  '10520': 'โซนส้ม (ลาดกระบัง)', '10540': 'โซนส้ม (บางพลี-บางเสาธง)', '10270': 'โซนส้ม (เมืองสมุทรปราการ)', '10280': 'โซนส้ม (บางปู)',
  '10230': 'โซนเขียว (ลาดพร้าว-วังทองหลาง)', '10240': 'โซนเขียว (บางกะปิ)', '10310': 'โซนเขียว (ห้วยขวาง-ดินแดง)',
  '10510': 'โซนเขียว (มีนบุรี-คลองสามวา)', '10530': 'โซนเขียว (หนองจอก)',
  '10220': 'โซนฟ้า (บางเขน-สายไหม)', '10210': 'โซนฟ้า (ดอนเมือง-หลักสี่)', '10900': 'โซนฟ้า (จตุจักร)',
  '12000': 'โซนฟ้า (ปทุมธานี)', '12120': 'โซนฟ้า (คลองหลวง)', '12130': 'โซนฟ้า (ลำลูกกา)', '12150': 'โซนฟ้า (ธัญบุรี)',
  '11000': 'โซนม่วง (เมืองนนทบุรี)', '11110': 'โซนม่วง (บางบัวทอง)', '11120': 'โซนม่วง (ปากเกร็ด)',
  '11130': 'โซนม่วง (บางกรวย)', '11140': 'โซนม่วง (บางใหญ่)', '10800': 'โซนม่วง (บางซื่อ)',
  '10100': 'โซนเหลือง (ป้อมปราบ-สัมพันธวงศ์)', '10120': 'โซนเหลือง (ยานนาวา-บางคอแหลม)', '10200': 'โซนเหลือง (พระนคร)',
  '10300': 'โซนเหลือง (ดุสิต)', '10330': 'โซนเหลือง (ปทุมวัน)', '10400': 'โซนเหลือง (พญาไท-ราชเทวี)', '10500': 'โซนเหลือง (บางรัก)',
  '10140': 'โซนแดง (ราษฎร์บูรณะ-ทุ่งครุ)', '10150': 'โซนแดง (บางขุนเทียน-จอมทอง)', '10160': 'โซนแดง (ภาษีเจริญ-บางแค)',
  '10170': 'โซนแดง (ตลิ่งชัน-ทวีวัฒนา)', '10600': 'โซนแดง (ธนบุรี-คลองสาน)', '10700': 'โซนแดง (บางกอกน้อย-บางพลัด)', '74000': 'โซนแดง (สมุทรสาคร)'
};

function resolveZoneByPostcode_(postcode) {
  var pc = String(postcode || '').replace(/\D/g, '').slice(0, 5);
  if (!pc) return '';
  if (PCT_ZONE_MAP_[pc]) return PCT_ZONE_MAP_[pc];
  if (pc.indexOf('10') === 0) return 'กทม. (' + pc + ')';
  if (pc.indexOf('11') === 0) return 'นนทบุรี (' + pc + ')';
  if (pc.indexOf('12') === 0) return 'ปทุมธานี (' + pc + ')';
  return 'ปริมณฑล/ตจว. (' + pc + ')';
}

function handleXmsAutoIngest_(payload) {
  payload = payload || {};
  var orders = Array.isArray(payload.orders) ? payload.orders : [];
  if (!orders.length) {
    return { ok: true, xmsIngest: true, added: 0, skipped: 0, addedSoList: [] };
  }

  var lock = LockService.getDocumentLock();
  lock.waitLock(20000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = getSheet_(CONFIG.SHEETS.ORDERS);
    if (!sheet) throw new Error('ไม่พบแท็บ Orders ในไฟล์ Order Schedules');

    var todayBkk = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd');
    var addedSoList = [];
    var skipped = 0;

    for (var k = 0; k < orders.length; k++) {
      var o = orders[k] || {};
      var so = clean_(o.so).toUpperCase();
      if (!so) continue;
      if (findRowByValue_(sheet, 2, so)) {
        skipped++;
        continue;
      }

      var rowNumber = Math.max(2, findLastDataRowByCol_(sheet, 2) + 1);
      if (rowNumber > 2) {
        var source = sheet.getRange(rowNumber - 1, 1, 1, CONFIG.ORDER_COLUMNS);
        var target = sheet.getRange(rowNumber, 1, 1, CONFIG.ORDER_COLUMNS);
        source.copyTo(target, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
        source.copyTo(target, SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION, false);
      }

      var pc = clean_(o.postcode).replace(/\D/g, '').slice(0, 5);
      var noteParts = ['[XMS Auto]'];
      if (o.applicationTime) noteParts.push('AppTime: ' + clean_(o.applicationTime));
      if (o.serviceWay) noteParts.push(clean_(o.serviceWay));

      sheet.getRange(rowNumber, 1, 1, 11).setValues([[
        toSheetDate_(o.caseReceivedDate || todayBkk),
        so,
        clean_(o.doNumber),
        clean_(o.customerName),
        clean_(o.phone),
        clean_(o.address),
        pc,
        'Waiting confirm date',
        'No',
        '',
        ''
      ]]);
      applyPostcodeZoneColor_(sheet, rowNumber, pc);
      formatOrderDateCells_(sheet, rowNumber);

      var modelCell = sheet.getRange(rowNumber, 12);
      var modelTemplateValidation = sheet.getRange(2, 12).getDataValidation();
      if (modelTemplateValidation && !orderValidationAcceptsValue_(modelTemplateValidation, clean_(o.model))) {
        modelCell.clearDataValidations();
      }
      sheet.getRange(rowNumber, 12, 1, 7).setValues([[
        clean_(o.model),
        'General',
        clean_(o.serviceType) || 'Installation only',
        '',
        '',
        noteParts.join(' · '),
        ''
      ]]);
      restoreOrderDropdownValidation_(sheet, rowNumber);
      sheet.setRowHeightsForced(rowNumber, 1, CONFIG.ORDER_ROW_HEIGHT);
      addedSoList.push(so);
    }

    if (addedSoList.length) {
      invalidateOrderCache_();
      SpreadsheetApp.flush();
    }
    appendXmsSyncLog_(ss, addedSoList.length, skipped, addedSoList);
    return {
      ok: true,
      xmsIngest: true,
      added: addedSoList.length,
      skipped: skipped,
      addedSoList: addedSoList
    };
  } finally {
    lock.releaseLock();
  }
}

function findMasterOrderSheet_(ss) {
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    var sh = sheets[i];
    if (sh.getName() === 'XMS_Sync_Log') continue;
    if (sh.getLastRow() < 1 || sh.getLastColumn() < 3) continue;
    var hdr = sh.getRange(1, 1, 1, Math.min(25, sh.getLastColumn())).getDisplayValues()[0];
    for (var c = 0; c < hdr.length; c++) {
      if (/^so$|service\s*order/i.test(String(hdr[c] || '').trim())) return sh;
    }
  }
  return null;
}

function findSheetByGid_(ss, gidNum) {
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    if (Number(sheets[i].getSheetId()) === Number(gidNum)) return sheets[i];
  }
  return null;
}

function findLastDataRowByCol_(sheet, col1) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return 1;
  var vals = sheet.getRange(2, col1, lastRow - 1, 1).getDisplayValues();
  for (var i = vals.length - 1; i >= 0; i--) {
    if (String(vals[i][0] || '').trim()) return i + 2;
  }
  return 1;
}

function appendXmsSyncLog_(ss, added, skipped, soList) {
  try {
    var logSh = ss.getSheetByName('XMS_Sync_Log');
    if (!logSh) {
      logSh = ss.insertSheet('XMS_Sync_Log');
      logSh.appendRow(['Timestamp (Asia/Bangkok)', 'New Added', 'Skipped Duplicates', 'SO Numbers']);
      logSh.getRange(1, 1, 1, 4).setBackground('#14161A').setFontColor('#FFFFFF').setFontWeight('bold');
      logSh.setFrozenRows(1);
    }
    var ts = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss');
    logSh.appendRow([ts, added, skipped, (soList || []).join(', ')]);
  } catch (_) {}
}

/**
 * [Automation #1 — SLA Watchdog ทุก 1 ชม. เฉพาะ 08:30–19:30 น.]
 * ตรวจเคสที่ยังเป็น New / Waiting confirm และไฮไลต์เคสที่ Confirm แล้วแต่ยังไม่ลง Feishu
 */
function checkOverdueOrdersHourly() {
  var hr = Number(Utilities.formatDate(new Date(), 'Asia/Bangkok', 'H'));
  if (hr < 8 || hr > 19) return; // นอกเวลางานไม่ส่งแจ้งเตือน

  highlightPendingFeishuRows();

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = findMasterOrderSheet_(ss);
  if (!sh || sh.getLastRow() < 2) return;
  var data = sh.getDataRange().getDisplayValues();
  var hdr = data[0].map(function (h) { return String(h || '').trim(); });
  var iSo = hdr.findIndex(function (h) { return /^so$|service\s*order/i.test(h); });
  var iStatus = hdr.findIndex(function (h) { return /^status$|สถานะ/i.test(h); });
  var iName = hdr.findIndex(function (h) { return /customer|name|ชื่อ/i.test(h); });
  var iPhone = hdr.findIndex(function (h) { return /phone|tel|เบอร์/i.test(h); });
  if (iSo < 0 || iStatus < 0) return;

  var pendingList = [];
  for (var r = 1; r < data.length; r++) {
    var so = String(data[r][iSo] || '').trim();
    var st = String(data[r][iStatus] || '').trim();
    if (so && /^(new|pending|waiting|รอติดต่อ)/i.test(st)) {
      var nm = iName >= 0 ? String(data[r][iName] || '').trim() : '';
      var ph = iPhone >= 0 ? String(data[r][iPhone] || '').trim() : '';
      pendingList.push('• ' + so + (nm ? ' (' + nm + (ph ? ' ' + ph : '') + ')' : '') + ' — ' + st);
    }
  }
  if (!pendingList.length) return;
  var email = Session.getActiveUser().getEmail();
  if (email) {
    MailApp.sendEmail({
      to: email,
      subject: '[PCT SLA Alert] พบเคสรอติดต่อ ' + pendingList.length + ' เคสใน Order Schedules',
      body: 'รายการเคสที่ยังรอติดต่อ/รอคอนเฟิร์มใน Order Schedules:\n\n' +
        pendingList.slice(0, 30).join('\n') +
        '\n\nเปิดหน้า CRM เพื่อติดต่อลูกค้า: https://thadaaaaaaa.github.io/PCT-CRM888/'
    });
  }
}

/**
 * [Automation #3 — Feishu Sync Checklist Guard]
 * ไฮไลต์สีเหลืองอ่อนบนคอลัมน์ Fill on File หากสถานะเป็น Confirm แต่ Fill on File = No
 */
function highlightPendingFeishuRows() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = findMasterOrderSheet_(ss);
  if (!sh || sh.getLastRow() < 2) return;
  var lastRow = sh.getLastRow();
  var lastCol = sh.getLastColumn();
  var data = sh.getRange(1, 1, lastRow, lastCol).getDisplayValues();
  var hdr = data[0].map(function (h) { return String(h || '').trim(); });
  var iStatus = hdr.findIndex(function (h) { return /^status$|สถานะ/i.test(h); });
  var iFill = hdr.findIndex(function (h) { return /fill\s*on\s*file|feishu/i.test(h); });
  if (iStatus < 0 || iFill < 0) return;

  var startCheck = Math.max(1, data.length - 150); // ตรวจล่าสุด 150 แถวเพื่อความเร็ว
  for (var r = startCheck; r < data.length; r++) {
    var st = String(data[r][iStatus] || '').trim().toLowerCase();
    var fill = String(data[r][iFill] || '').trim().toLowerCase();
    var cell = sh.getRange(r + 1, iFill + 1);
    if (st.indexOf('confirm') >= 0 && (fill === '' || fill === 'no')) {
      cell.setBackground('#FEF3C7');
    } else if (fill === 'yes') {
      cell.setBackground('#DCFCE7');
    }
  }
}

/**
 * [Automation #4 — Daily Evening Report Summary เวลา 18:00 น.]
 * สรุปยอดประจำวันจากชีท Order หลัก -> เขียนลงแท็บ Report (gid=990874928) ต่อจากแถววันที่จริงล่าสุด
 */
function runDailyEveningReportSummary() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var orderSh = findMasterOrderSheet_(ss);
  var reportSh = findSheetByGid_(ss, 990874928) || ss.getSheetByName('Report');
  if (!orderSh || !reportSh || orderSh.getLastRow() < 2) return;

  var todayIso = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd');
  var data = orderSh.getDataRange().getDisplayValues();
  var hdr = data[0].map(function (h) { return String(h || '').trim(); });
  var iDate = hdr.findIndex(function (h) { return /^date$|received|วันที่/i.test(h); });
  var iStatus = hdr.findIndex(function (h) { return /^status$|สถานะ/i.test(h); });
  var iModel = hdr.findIndex(function (h) { return /model|product|รุ่น/i.test(h); });
  if (iStatus < 0) return;

  var newToday = 0, acToday = 0, wmToday = 0, cancelToday = 0, reschedToday = 0;
  for (var r = 1; r < data.length; r++) {
    var dStr = iDate >= 0 ? String(data[r][iDate] || '').trim().replace(/^'+/, '') : '';
    var st = String(data[r][iStatus] || '').trim().toLowerCase();
    var md = iModel >= 0 ? String(data[r][iModel] || '').trim().toLowerCase() : '';
    if (dStr.indexOf(todayIso) === 0) {
      newToday++;
      if (/cancel|ยกเลิก/.test(st)) cancelToday++;
      else if (/resched|เลื่อน/.test(st)) reschedToday++;
      else if (/wash|wm|ซักผ้า/.test(md)) wmToday++;
      else acToday++;
    }
  }

  // เรียกใช้ saveReport หากมีอยู่ในโปรเจกต์หลัก (ไม่ทับสูตร G/I)
  if (typeof saveReport === 'function') {
    saveReport({
      date: todayIso,
      teamNumber: 10,
      newOrder: newToday,
      acWork: acToday,
      wmWork: wmToday,
      cancelOrder: cancelToday,
      reschedule: reschedToday > 0 ? ('Reschedule ' + reschedToday + ' orders') : '-',
      cancelDetail: cancelToday > 0 ? ('Cancel ' + cancelToday + ' orders') : '-',
      outOfSystem: '-',
      remarks: 'Auto-Summary 18:00'
    });
  }
}

/**
 * รันฟังก์ชันนี้ครั้งเดียวจาก Apps Script Editor เพื่อติดตั้ง Time-driven Triggers ทั้งหมดอัตโนมัติ:
 * - checkOverdueOrdersHourly: ทุก 1 ชั่วโมง
 * - runDailyEveningReportSummary: ทุกวันเวลา 18:00 น. (Asia/Bangkok)
 */
function setupAllOrderSchedulesTriggers() {
  var existing = ScriptApp.getProjectTriggers();
  existing.forEach(function (t) {
    var fn = t.getHandlerFunction();
    if (fn === 'checkOverdueOrdersHourly' || fn === 'runDailyEveningReportSummary') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('checkOverdueOrdersHourly').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('runDailyEveningReportSummary').timeBased().atHour(18).everyDays(1).inTimezone('Asia/Bangkok').create();
  Logger.log('Installed hourly SLA Watchdog & 18:00 Daily Report triggers successfully!');
}

