/**
 * PCT × Xiaomi Order Operations — FIXED Report Functions for GoogleAppsScript_Code.gs
 *
 * แก้ไขบั๊กสำคัญในฟังก์ชัน getReports() และ saveReport():
 * 1. เดิมใช้ sheet.getLastRow() ซึ่งนับแถวที่มีสูตรเตรียมไว้ล่วงหน้าในคอลัมน์ G/I (แถว 230–268)
 *    ทำให้ตอนกดบันทึกวันใหม่ ระบบกระโดดข้าม 39 แถวว่างไปเขียนที่แถว 269 และ Service Provider หาย
 * 2. เวอร์ชันนี้หาแถวสุดท้ายที่มี Date จริงในคอลัมน์ A (findLastReportDateRow_)
 *    แล้วเขียนต่อแถวถัดไปทันที โดยยังคงใช้สูตรเดิมในคอลัมน์ G และ I และคัดลอก Service Provider (PCS) มาครบ
 *
 * วิธีนำขึ้นระบบจริง:
 * 1. เปิด Google Sheet "Order Schedules" -> ส่วนขยาย (Extensions) -> Apps Script
 * 2. แทนที่ฟังก์ชัน getReports และ saveReport เดิมด้วยโค้ดด้านล่างนี้
 * 3. กด Deploy -> Manage deployments -> Edit (รูปดินสอ) -> เลือก New version -> Deploy
 */

function findLastReportDateRow_(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 1;
  const colA = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
  for (let i = colA.length - 1; i >= 0; i--) {
    if (clean_(colA[i][0])) {
      return i + 2;
    }
  }
  return 1;
}

function findLastReportProviderRow_(sheet, beforeRow) {
  const limit = Math.min(sheet.getLastRow(), Math.max(2, beforeRow - 1));
  if (limit < 2) return 0;
  const colB = sheet.getRange(2, 2, limit - 1, 1).getDisplayValues();
  for (let i = colB.length - 1; i >= 0; i--) {
    if (clean_(colB[i][0])) {
      return i + 2;
    }
  }
  return 0;
}

/**
 * อ่านข้อมูลจริงจาก Report!A:M (กรองแถวสูตรที่ยังไม่มี Date ออกก่อนตัด limit)
 */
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
 * - หากเป็นวันใหม่จะเขียนต่อจาก "แถวสุดท้ายที่มี Date จริง" (ไม่กระโดดข้ามแถวสูตรว่าง!)
 * - เว็บเขียนเฉพาะ A, C:F, H, J:M และไม่ทับสูตรใน G, I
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

      // เติม Service Provider จากแถวข้อมูลจริงล่าสุด (เช่น PCS) หากช่อง B ของแถวนี้ยังว่าง
      if (!clean_(sheet.getRange(rowNumber, 2).getDisplayValue())) {
        const providerRow = findLastReportProviderRow_(sheet, rowNumber);
        if (providerRow >= 2) {
          copyReportAutomaticCell_(sheet, providerRow, rowNumber, 2, true);
        }
      }

      // คัดลอกสูตร G และ I เฉพาะกรณีที่แถวเป้าหมายยังไม่มีสูตรเดิมอยู่แล้ว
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
      message: isNewRow ? 'เพิ่ม Report ลงแถวที่ ' + rowNumber + ' เรียบร้อยแล้ว' : 'อัปเดต Report แถวที่ ' + rowNumber + ' เรียบร้อยแล้ว',
      rowNumber: rowNumber,
      date: targetDate
    };
  } finally {
    lock.releaseLock();
  }
}
