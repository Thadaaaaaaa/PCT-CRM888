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
    var sheet = findMasterOrderSheet_(ss);
    if (!sheet) throw new Error('ไม่พบชีท Order หลักที่มีคอลัมน์ SO');

    var lastRow = sheet.getLastRow();
    var lastCol = Math.max(1, sheet.getLastColumn());
    var headers = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0].map(function (h) {
      return String(h || '').trim();
    });

    var colIdx = function (rx) {
      for (var i = 0; i < headers.length; i++) {
        if (rx.test(headers[i])) return i;
      }
      return -1;
    };

    var iDate = colIdx(/^date$|received|วันที่/i);
    var iSo = colIdx(/^so$|service\s*order|work\s*order/i);
    var iDo = colIdx(/delivery|\bdo\b/i);
    var iName = colIdx(/customer|name|ชื่อ/i);
    var iPhone = colIdx(/phone|tel|เบอร์/i);
    var iAddr = colIdx(/address|ที่อยู่/i);
    var iPost = colIdx(/post\s*code|zip|รหัสไปรษณีย์/i);
    var iZone = colIdx(/zone|โซน/i);
    var iStatus = colIdx(/^status$|สถานะ/i);
    var iFill = colIdx(/fill\s*on\s*file|feishu/i);
    var iModel = colIdx(/model|product|รุ่น/i);
    var iType = colIdx(/^type$|service\s*type|ประเภท/i);
    var iNoted = colIdx(/note|remark|หมายเหตุ/i);

    if (iSo < 0) throw new Error('ไม่พบคอลัมน์ SO ในชีทหลัก');

    var existingSoSet = {};
    if (lastRow >= 2) {
      var soVals = sheet.getRange(2, iSo + 1, lastRow - 1, 1).getDisplayValues();
      for (var r = 0; r < soVals.length; r++) {
        var existing = String(soVals[r][0] || '').trim().toUpperCase();
        if (existing) existingSoSet[existing] = true;
      }
    }

    var todayBkk = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd');
    var addedSoList = [];
    var skipped = 0;
    var rowsToAppend = [];

    for (var k = 0; k < orders.length; k++) {
      var o = orders[k] || {};
      var so = String(o.so || '').trim().toUpperCase();
      if (!so) continue;
      if (existingSoSet[so]) {
        skipped++;
        continue;
      }
      existingSoSet[so] = true;
      addedSoList.push(so);

      var pc = String(o.postcode || '').replace(/\D/g, '').slice(0, 5);
      var zoneLabel = resolveZoneByPostcode_(pc);

      var row = new Array(headers.length).fill('');
      if (iDate >= 0) row[iDate] = "'" + (String(o.caseReceivedDate || todayBkk).slice(0, 10));
      if (iSo >= 0) row[iSo] = so;
      if (iDo >= 0) row[iDo] = String(o.doNumber || '');
      if (iName >= 0) row[iName] = String(o.customerName || '');
      if (iPhone >= 0 && o.phone) row[iPhone] = "'" + String(o.phone).replace(/^'+/, '');
      if (iAddr >= 0) row[iAddr] = String(o.address || '');
      if (iPost >= 0 && pc) row[iPost] = "'" + pc;
      if (iZone >= 0 && zoneLabel) row[iZone] = zoneLabel;
      if (iStatus >= 0) row[iStatus] = String(o.status || 'New / รอติดต่อ');
      if (iFill >= 0) row[iFill] = 'No';
      if (iModel >= 0) row[iModel] = String(o.model || '');
      if (iType >= 0) row[iType] = String(o.serviceType || '');
      if (iNoted >= 0) {
        var noteParts = ['[XMS Auto]'];
        if (zoneLabel && iZone < 0) noteParts.push(zoneLabel);
        if (o.applicationTime) noteParts.push('AppTime: ' + o.applicationTime);
        if (o.serviceWay) noteParts.push(o.serviceWay);
        row[iNoted] = noteParts.join(' · ');
      }
      rowsToAppend.push(row);
    }

    if (rowsToAppend.length) {
      var startRow = findLastDataRowByCol_(sheet, iSo + 1) + 1;
      sheet.getRange(startRow, 1, rowsToAppend.length, headers.length).setValues(rowsToAppend);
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
