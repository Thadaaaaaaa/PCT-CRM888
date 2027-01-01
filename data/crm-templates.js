/* Exact CRM Survey Questions, Statuses, Reason Codes, Column Q/O Builder & 3-Language LINE@ Templates */
(function () {
  'use strict';
  const CRM_SURVEY_QUESTIONS_AIR = [
'มีแอร์เครื่องเก่าหรือไม่ (ขนาดกี่ BTU)(ใช้สารทำความเย็น R32 หรือไม่) **หากเป็นจุดติดตั้งใหม่ ให้ลูกค้าเตรียมเมนไฟไว้**',
'จุดติดตั้งคอยล์ร้อนและคอยล์เย็นอยู่ชั้นไหน | คอยล์ร้อนห่างจากพื้นกี่เมตร (หากความสูงเกิน 6 เมตร เราไม่สามารถติดตั้งได้) | คอยล์เย็นห่างจากฝ้ากี่เมตร (สำหรับรูท่อแอร์ที่มีอยู่แล้ว) (พื้นที่ว่างรวมประมาณ 50 เซนติเมตร)',
'เซอร์กิตเบรกเกอร์ (Circuit Breaker)',
'จำเป็นต้องเจาะรูหรือไม่(รูเดิมเป็นของขนาดกี่ BTU)(หากใช้รูเดิมไม่ได้อาจจะต้องเจาะใหม่)(ความหนาของกำแพง)',
'สายไฟสำหรับจุดติดตั้ง',
'ระยะทางจาก เบรคเกอร์ ถึงตำแหน่งติดตั้งเครื่องปรับอากาศภายใน เท่าไร (ช่างจะเตรียมสายไฟไว้)',
'สายไฟจำเป็นต้องเดินเข้าฝ้าเพดานหรือไม่ (บางบ้านเป็นตึกไม่มีฝ้า)',
'รางครอบท่อ (Casing)',
'มีข้อจำกัดจากนิติบุคคลหรือไม่ เวลาในการใช้เสียงได้กี่โมงถึงกี่โมง ติดตั้งวันเสาร์ได้ไหม (ที่จอดรถ / การขออนุญาตใช้ลิฟต์)',
'ข้อมูลการอยู่หน้างานของลูกค้า / ผู้ประสานงาน และรายละเอียดเพิ่มเติม'
];
// คำถาม Air ที่มีคำตอบแบบเลือกชัดเจน (เลข index เริ่มจาก 0)
const AIR_YESNO_INDICES = new Set([6]);
const AIR_SHORTTEXT_INDICES = new Set([5]);
const AIR_CHOICE_OPTIONS = {
2:['มีของเดิม','ไม่มี ต้องติดตั้งใหม่'],
4:['มีสายเดิม','ต้องเดินสายใหม่'],
7:['มีของเดิม','เตรียมไปด้วย','ไม่ต้องการใช้']
};
// Drafted to mirror the Air question set's depth — wording can be adjusted any time.
// Reduced to 5 essential questions per spec (kept original items 1,2,3,9,10).
const CRM_SURVEY_QUESTIONS_WASHER = [
'มีปลั๊กไฟที่ใช้งานได้ มีสายกราวด์หรือไม่ (ใช้ปลั๊กเดิมได้หรือต้องเดินใหม่)',
'มีก๊อกน้ำที่ใช้งานได้หรือไม่ หรือจำเป็นต้องต่อท่อน้ำเข้าใหม่',
'มีจุดท่อน้ำทิ้งหรือไม่ ระยะห่างจากตัวเครื่องเท่าไร',
'มีข้อจำกัดจากนิติบุคคลหรือไม่ เวลาในการใช้เสียงได้กี่โมงถึงกี่โมง ติดตั้งวันเสาร์ได้ไหม (ที่จอดรถ / การขออนุญาตใช้ลิฟต์)',
'คุณลูกค้าอยู่ที่หน้างานวันติดตั้งหรือไม่ (หากไม่อยู่แจ้งว่าทางช่างจะมีการติดตั้งที่หน้างานและวีดีโอคอลช่วงก่อนติดตั้งและหลังติดตั้งเพื่อให้ลูกค้าตรวจสอบ)'
];
// Repair (AC & Washing Machine) — only 3 questions; item 3 is copied verbatim from the Air question set.
const CRM_SURVEY_QUESTIONS_REPAIR = [
'ปัญหาที่พบ',
'ระยะเวลาที่พบปัญหา',
'มีข้อจำกัดจากนิติบุคคลหรือไม่ เวลาในการใช้เสียงได้กี่โมงถึงกี่โมง ติดตั้งวันเสาร์ได้ไหม (ที่จอดรถ / การขออนุญาตใช้ลิฟต์)'
];
const CRM_REMINDER_TEXT = 'ห้ามเลื่อนนัด\nหมายเหตุ : หากพบปัญหาที่ไม่เป็นไปตามขั้นตอนการทำงาน หรือปัญหาใดๆรบกวนติดต่อเข้ามายัง Fleet/Manager เพื่อรับทราบและแก้ไขปัญหาโดยเร็วที่สุด **หากมีการเลื่อนวันหรือยกเลิกให้แจ้งทาง Fleet/Manager ก่อนออกจากพื้นที่เท่านั้น**';
const CRM_STATUS_DEFS = [
{key:'confirm', label:'🟢 Confirm'},
{key:'reschedule', label:'🟠 Reschedule'},
{key:'cancel', label:'🔴 Cancel'},
{key:'no_answer', label:'🔴 No answer'},
{key:'waiting_confirm_date', label:'🔵 Waiting confirm date'},
{key:'transfer_case', label:'⚫ Transfer case'}
];
const CRM_STATUS_LABELS = {
confirm:'Confirm', reschedule:'Reschedule', cancel:'Cancel',
no_answer:'No answer', waiting_confirm_date:'Waiting confirm date',
transfer_case:'Transfer case'
};
const CRM_SURVEY_QUESTIONS_FRIDGE = [
'มีปลั๊กไฟที่ใช้งานได้ มีสายกราวด์หรือไม่ (ใช้ปลั๊กเดิมได้หรือต้องเดินใหม่)',
'ขนาดของพื้นที่ติดตั้ง กว้าง ยาว และ สูงเท่าไหร่',
'จุดติดตั้งผ่านประตูหรือไม่ ขนาดกว้าง ยาว สูงเท่าไหร่ หากขนาดไม่พอ รบกวนลูกค้าเตรียมพื้นที่ให้ทีมช่างสามารถนำสินค้าเข้าไปติดตั้งได้',
'มีข้อจำกัดจากนิติบุคคลหรือไม่ เวลาในการใช้เสียงได้กี่โมงถึงกี่โมง ติดตั้งวันเสาร์ได้ไหม (ที่จอดรถ / การขออนุญาตใช้ลิฟต์)',
'คุณลูกค้าอยู่ที่หน้างานวันติดตั้งหรือไม่ (หากไม่อยู่แจ้งว่าทางช่างจะมีการติดตั้งที่หน้างานและวีดีโอคอลช่วงก่อนติดตั้งและหลังติดตั้งเพื่อให้ลูกค้าตรวจสอบ)'
];
function crmQuestionsFor(productType){
if(productType === 'fridge') return CRM_SURVEY_QUESTIONS_FRIDGE;
if(productType === 'washer') return CRM_SURVEY_QUESTIONS_WASHER;
if(productType === 'repair') return CRM_SURVEY_QUESTIONS_REPAIR;
return CRM_SURVEY_QUESTIONS_AIR;
}
function toDMY(isoDate){
if(!isoDate) return '';
const parts = isoDate.split('-');
if(parts.length!==3) return isoDate;
const [y,m,d] = parts;
return `${d}/${m}/${y}`;
}
function todayISO(date = new Date()){
  const parts = new Intl.DateTimeFormat('en-US', {timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return values.year + '-' + values.month + '-' + values.day;
}
function blankCrmCase(){
return {
id: null, status:'waiting_confirm_date', cls:'', productType:'air', customerType:'general',
transactionType:'Installation only',
caseReceivedDate: todayISO(),
so:'', doNumber:'', customerName:'', phone:'', secondaryContact:'', lineId:'',
address:'', postcode:'', apptDate:'', apptTime:'', model:'', unitCount:'1',
customerRequest:'', noted:'', noted2:'', conceal:'',
airFloor:'', airOutdoor:'', airIndoor:'',
lineLanguage:'th', lineMessages:{},
answers: new Array(10).fill(''),
lastEditedAt:null, history:[]
};
}
let crmDraft = blankCrmCase();
const CRM_TRANSACTION_TYPES = ['Installation only','Delivery and installation','Repair','Installation only Fee','Return of goods'];
function crmExtractPostcode(addr){
const m = (addr||'').match(/(\d{5})\s*$/);
return m ? m[1] : '';
}
function formatAppointmentTimeForPost(value){
const time = String(value == null ? '' : value).trim();
const match = time.match(/^([01]?\d|2[0-3])[:.]([0-5]\d)(?::00)?$/);
return match ? `${match[1].padStart(2,'0')}.${match[2]}` : time;
}
function crmBuildColumnO(c){
const questions = crmQuestionsFor(c.productType);
const lines = [];
if(c.cls) lines.push(c.cls);
if(c.customerType && c.customerType!=='general') lines.push(`Customer Type : ${c.customerType.toUpperCase()}`);
lines.push(`Service Order : ${c.so||''}`);
lines.push(`Type : ${c.model||''}`);
lines.push(`Customer : ${c.customerName||''}`);
lines.push(`Contact : ${c.phone||''}`);
lines.push(`Secondary Contact : ${c.secondaryContact||'-'}`);
lines.push(`Line ID : ${c.lineId||'-'}`);
lines.push(`Address : ${c.address||''}`);
const expectedTime = [toDMY(c.apptDate), formatAppointmentTimeForPost(c.apptTime)].filter(Boolean).join('\t');
lines.push(`Expected Time : ${expectedTime}`.trim());
lines.push(`Unit Count : ${c.unitCount||'1'}`);
lines.push(`Customer request: ${c.customerRequest||'-'}`);
lines.push(`Noted : ${c.noted||''}`);
lines.push('');
lines.push('รายการสอบถาม');
questions.forEach((q, i)=>{
lines.push(`${i+1}.${q}`);
if(c.productType==='air' && i===1){
lines.push(`- ชั้นที่ติดตั้ง: ${c.airFloor||''}`);
lines.push(`- จุดติดตั้งคอยล์ร้อน: ${c.airOutdoor||''}`);
lines.push(`- จุดติดตั้งคอยล์เย็น: ${c.airIndoor||''}`);
} else {
lines.push(c.answers[i] || '');
}
});
lines.push('');
lines.push(CRM_REMINDER_TEXT);
return lines.join('\n');
}
const CRM_CUSTOMER_NOTE_TEXT_AIR = 'หมายเหตุ:\n- หากเป็นจุดติดตั้งใหม่ รบกวนเตรียมเมนไฟไว้หน้างานติดตั้ง\n- หากเข้าติดตั้งไม่ได้ตามเวลานัด ช่างจำเป็นต้องไปจุดถัดไปตามกำหนดเวลา รบกวนเตรียมพื้นที่ให้พร้อมก่อนเวลานัด\n- แนะนำติดตั้งแอป Mi Home เพื่อเชื่อมต่ออุปกรณ์ให้ใช้งานได้เต็มประสิทธิภาพ\n- แนะนำให้ลูกค้าหรือผู้แทนอยู่ตรวจสอบและยืนยันความเรียบร้อยหลังการติดตั้ง\n\n**ค่าใช้จ่ายเพิ่มเติมหน้างาน (ถ้ามี) ต้อง Scan QR Code บัญชีของบริษัทเท่านั้น**';
const CRM_CUSTOMER_NOTE_TEXT_WASHER = 'หมายเหตุ:\n- หากเป็นจุดติดตั้งใหม่ รบกวนเตรียมเมนไฟไว้หน้างานติดตั้ง\n- หากเข้าติดตั้งไม่ได้ตามเวลานัด ช่างจำเป็นต้องไปจุดถัดไปตามกำหนดเวลา รบกวนเตรียมพื้นที่ให้พร้อมก่อนเวลานัด\n- แนะนำติดตั้งแอป Mi Home เพื่อเชื่อมต่ออุปกรณ์ให้ใช้งานได้เต็มประสิทธิภาพ\n- แนะนำให้ลูกค้าหรือผู้แทนอยู่ตรวจสอบและยืนยันความเรียบร้อยหลังการติดตั้ง\n\n**ค่าใช้จ่ายเพิ่มเติมหน้างาน (ถ้ามี) ต้อง Scan QR Code บัญชีของบริษัทเท่านั้น**';
const CRM_CUSTOMER_NOTE_TEXT_REPAIR = 'หมายเหตุ:\n- หากเข้าซ่อมไม่ได้ตามเวลานัด ช่างจำเป็นต้องไปจุดถัดไปตามกำหนดเวลา รบกวนเตรียมพื้นที่ให้พร้อมก่อนเวลานัด\n- แนะนำติดตั้งแอป Mi Home เพื่อเชื่อมต่ออุปกรณ์ให้ใช้งานได้เต็มประสิทธิภาพ\n- แนะนำให้ลูกค้าหรือผู้แทนอยู่ตรวจสอบและยืนยันความเรียบร้อยหลังงานซ่อม\n\n**ค่าใช้จ่ายเพิ่มเติมหน้างาน (ถ้ามี) ต้อง Scan QR Code บัญชีของบริษัทเท่านั้น**';
const CRM_LINE_LANGUAGES = {
th:{label:'ไทย',flag:'🇹🇭'}, en:{label:'English',flag:'🇬🇧'}, zh:{label:'中文',flag:'🇨🇳'}
};
const CRM_STANDARD_REASON_CODES_KEY = 'pctStandardReasonCodes_v1';
const CRM_STANDARD_REASON_CODES_DEFAULT = [
'RS02 - Customer Requested New Date/Time',
'RS03 - Unable to Contact Customer',
'RS05 - Site Not Ready',
'RS11 - Additional Work / Site Condition',
'RS12 - Customer Cancelled / Postponed',
'AC01 - Installation Area Not Ready',
'AC03 - Electrical System Not Ready'
];
function crmNormalizeReasonCodes(values){
if(!Array.isArray(values)) return [...CRM_STANDARD_REASON_CODES_DEFAULT];
const seen=new Set(), result=[];
values.forEach(value=>{
const code=String(value||'').trim().slice(0,160);
const key=code.toLocaleLowerCase();
if(code&&!seen.has(key)&&result.length<100){seen.add(key);result.push(code);}
});
return result;
}
function crmLoadReasonCodes(){
try{const raw=localStorage.getItem(CRM_STANDARD_REASON_CODES_KEY);if(raw!==null)return crmNormalizeReasonCodes(JSON.parse(raw));}catch(error){}
return [...CRM_STANDARD_REASON_CODES_DEFAULT];
}
let CRM_STANDARD_REASON_CODES=crmLoadReasonCodes();
function crmRenderReasonCodes(panel,editing){
const list=panel.querySelector('#crmReasonList');
if(!list)return;
list.innerHTML=CRM_STANDARD_REASON_CODES.length?CRM_STANDARD_REASON_CODES.map((code,index)=>`<div class="crm-reason-row"><code>${escapeHtml(code)}</code><div class="crm-reason-row-actions"><button type="button" class="btn secondary crm-reason-copy" data-reason-copy="${index}" aria-label="คัดลอก ${escapeAttr(code)}">คัดลอก</button>${editing?`<button type="button" class="crm-reason-delete" data-reason-delete="${index}" aria-label="ลบ ${escapeAttr(code)}" title="ลบรหัสนี้">ลบ</button>`:''}</div></div>`).join(''):'<div class="crm-reason-empty">ยังไม่มีรหัสเหตุผล — กด “แก้ไข” เพื่อเพิ่มรายการ</div>';
}
function crmSetupReasonCodes(panel){
let expanded=false,editing=false;
const box=panel.querySelector('.crm-reason-codes'),tools=box.closest('.crm-action-tools'),toggle=panel.querySelector('#crmReasonToggle'),edit=panel.querySelector('#crmReasonEditBtn'),content=panel.querySelector('#crmReasonContent'),form=panel.querySelector('#crmReasonAddForm'),input=panel.querySelector('#crmReasonNewCode');
const refresh=()=>{
box.classList.toggle('expanded',expanded);box.classList.toggle('editing',editing);
tools.classList.toggle('reason-expanded',expanded);
toggle.setAttribute('aria-expanded',String(expanded));content.hidden=!expanded;form.hidden=!editing;
edit.setAttribute('aria-pressed',String(editing));edit.textContent=editing?'✓ เสร็จสิ้น':'✎ แก้ไข';
crmRenderReasonCodes(panel,editing);
};
const save=next=>{
const normalized=crmNormalizeReasonCodes(next);
try{localStorage.setItem(CRM_STANDARD_REASON_CODES_KEY,JSON.stringify(normalized));}
catch(error){showToast('บันทึกรหัสไม่สำเร็จ — ตรวจสอบพื้นที่จัดเก็บของเบราว์เซอร์');return false;}
CRM_STANDARD_REASON_CODES=normalized;crmRenderReasonCodes(panel,editing);return true;
};
toggle.onclick=()=>{expanded=!expanded;refresh();};
edit.onclick=()=>{editing=!editing;if(editing)expanded=true;refresh();if(editing)input.focus();};
form.onsubmit=event=>{
event.preventDefault();const value=input.value.trim();if(!value){input.focus();return;}
if(CRM_STANDARD_REASON_CODES.some(code=>code.toLocaleLowerCase()===value.toLocaleLowerCase())){showToast('มีรหัสนี้อยู่แล้ว');input.focus();return;}
if(CRM_STANDARD_REASON_CODES.length>=100){showToast('เพิ่มได้สูงสุด 100 รายการ');return;}
if(save([...CRM_STANDARD_REASON_CODES,value])){input.value='';input.focus();showToast('เพิ่มรหัสแล้ว');}
};
input.onkeydown=event=>{if(event.key==='Escape'){input.value='';input.blur();}};
panel.querySelector('#crmReasonList').onclick=event=>{
const copy=event.target.closest('[data-reason-copy]');if(copy){copyText(CRM_STANDARD_REASON_CODES[Number(copy.dataset.reasonCopy)]||'',copy);return;}
const remove=event.target.closest('[data-reason-delete]');if(remove){const index=Number(remove.dataset.reasonDelete);if(Number.isInteger(index)&&index>=0&&index<CRM_STANDARD_REASON_CODES.length){const next=CRM_STANDARD_REASON_CODES.filter((_,i)=>i!==index);if(save(next))showToast('ลบรหัสแล้ว');}}
};
refresh();
}
const CRM_CUSTOMER_NOTES_I18N = {
en:{
air:'Notes:\n- For a new installation point, please have the main electrical supply ready at the installation site.\n- If installation cannot begin at the appointed time, the technician must continue to the next scheduled location. Please prepare the area before the appointment.\n- We recommend installing the Mi Home app to access all device features.\n- We recommend that the customer or their representative be present to inspect and confirm the completed installation.\n\n**Any additional on-site charges must be paid only by scanning the company account QR Code.**',
washer:'Notes:\n- For a new installation point, please have the main electrical supply ready at the installation site.\n- If installation cannot begin at the appointed time, the technician must continue to the next scheduled location. Please prepare the area before the appointment.\n- We recommend installing the Mi Home app to access all device features.\n- We recommend that the customer or their representative be present to inspect and confirm the completed installation.\n\n**Any additional on-site charges must be paid only by scanning the company account QR Code.**',
repair:'Notes:\n- If the repair cannot begin at the appointed time, the technician must continue to the next scheduled location. Please prepare the area before the appointment.\n- We recommend installing the Mi Home app to access all device features.\n- We recommend that the customer or their representative be present to inspect and confirm the completed repair.\n\n**Any additional on-site charges must be paid only by scanning the company account QR Code.**'
},
zh:{
air:'注意事项：\n- 如为新的安装位置，请提前准备好安装点的主电源。\n- 如无法按预约时间开始安装，技术人员需按计划前往下一服务地点。请在预约前准备好安装区域。\n- 建议安装米家（Mi Home）应用，以便充分使用设备功能。\n- 建议客户或其代表在场检查并确认安装完成情况。\n\n**如现场产生额外费用，仅可扫描本公司账户二维码付款。**',
washer:'注意事项：\n- 如为新的安装位置，请提前准备好安装点的主电源。\n- 如无法按预约时间开始安装，技术人员需按计划前往下一服务地点。请在预约前准备好安装区域。\n- 建议安装米家（Mi Home）应用，以便充分使用设备功能。\n- 建议客户或其代表在场检查并确认安装完成情况。\n\n**如现场产生额外费用，仅可扫描本公司账户二维码付款。**',
repair:'注意事项：\n- 如无法按预约时间开始维修，技术人员需按计划前往下一服务地点。请在预约前准备好现场。\n- 建议安装米家（Mi Home）应用，以便充分使用设备功能。\n- 建议客户或其代表在场检查并确认维修完成情况。\n\n**如现场产生额外费用，仅可扫描本公司账户二维码付款。**'
}
};
function crmBuildLineMessage(c, language){
const lang = CRM_LINE_LANGUAGES[language] ? language : 'th';
const greetingName = c.customerName ? `คุณ${c.customerName}` : 'คุณ..';
const apptDMY = toDMY(c.apptDate);
if(c.productType === 'fridge'){
const messages={
th:`เรียน${greetingName}\nService Order : ${c.so||''}\nModel : ${c.model||''}\nขอยืนยันนัดจัดส่งตู้เย็นวันที่ ${apptDMY||'-'} เวลา ${c.apptTime||'-'} ครับ\n\nรบกวนส่งรูปพื้นที่ติดตั้ง พร้อมขนาดกว้าง ยาว สูง ขนาดประตูทางผ่าน จุดปลั๊กไฟ และลิงก์ Google Maps\nหากประตูแคบกว่าตู้เย็น รบกวนนำประตูออกก่อนช่างเดินทางเข้าไป เนื่องจากทางเราเป็นเพียงผู้จัดส่ง\nกรุณาแจ้งข้อจำกัดนิติบุคคลและผู้ที่จะอยู่รับสินค้าหน้างาน`,
en:`Dear ${c.customerName||'Customer'},\nService Order: ${c.so||''}\nModel: ${c.model||''}\nYour refrigerator delivery is scheduled for ${apptDMY||'-'} at ${c.apptTime||'-'}.\nPlease send photos and dimensions of the installation space (width, length, height), doorway clearance, electrical outlet and Google Maps location. If the doorway is too narrow, please remove the door before the delivery team arrives. Our team provides delivery only. Please confirm building restrictions and who will receive the refrigerator.`,
zh:`尊敬的${c.customerName||'客户'}：\nService Order: ${c.so||''}\nModel: ${c.model||''}\n冰箱预约送货时间：${apptDMY||'-'} ${c.apptTime||'-'}。\n请提供安装空间照片及宽、长、高，通道门尺寸、电源插座照片和 Google Maps 位置。如门宽不足，请在送货人员到达前拆门，我们仅提供送货服务。请告知物业限制以及现场收货人。`
};
return messages[lang];
}
let body;
if(lang === 'en'){
const name = c.customerName || 'Customer';
if(c.productType === 'washer'){
body = `Dear ${name},\nService Order: ${c.so||''}\nModel: ${c.model||''}\nThank you for choosing Xiaomi. We would like to confirm your installation appointment on ${apptDMY||'-'} at ${c.apptTime||'-'}.\n\nTo help us assess the installation site, please send the following wide-angle videos/photos:\n- Washing machine installation location\n- Electrical outlet to be used\n- Drain and water tap locations\n- Google Maps location link`;
} else if(c.productType === 'repair'){
body = `Dear ${name},\nService Order: ${c.so||''}\nModel: ${c.model||''}\nThank you for choosing Xiaomi. We would like to confirm your inspection appointment on ${apptDMY||'-'} at ${c.apptTime||'-'}.\n\nTo help our technician prepare the correct tools, please send:\n- A video/photo clearly showing the issue\n- Google Maps location link`;
} else {
body = `Dear ${name},\nService Order: ${c.so||''}\nModel: ${c.model||''}\nThank you for choosing Xiaomi. We would like to confirm your installation appointment on ${apptDMY||'-'} at ${c.apptTime||'-'}.\n\nTo help us assess the installation site, please send the following wide-angle videos/photos:\n- Indoor and outdoor unit installation locations\n- Electrical wiring, circuit breaker, and drain locations\n- Google Maps location link`;
}
return body + '\n\n' + (CRM_CUSTOMER_NOTES_I18N.en[c.productType] || CRM_CUSTOMER_NOTES_I18N.en.air);
}
if(lang === 'zh'){
const name = c.customerName || '客户';
if(c.productType === 'washer'){
body = `尊敬的${name}：\n服务单号：${c.so||''}\n型号：${c.model||''}\n感谢您选择小米产品。现确认安装预约时间为 ${apptDMY||'-'} ${c.apptTime||'-'}。\n\n为便于我们提前确认安装环境，请提供以下广角视频或照片：\n- 洗衣机安装位置\n- 将要使用的电源插座\n- 排水口和水龙头位置\n- Google 地图位置链接`;
} else if(c.productType === 'repair'){
body = `尊敬的${name}：\n服务单号：${c.so||''}\n型号：${c.model||''}\n感谢您选择小米产品。现确认上门检修时间为 ${apptDMY||'-'} ${c.apptTime||'-'}。\n\n为便于技术人员准备合适的工具，请提供：\n- 能清楚显示故障情况的视频或照片\n- Google 地图位置链接`;
} else {
body = `尊敬的${name}：\n服务单号：${c.so||''}\n型号：${c.model||''}\n感谢您选择小米产品。现确认安装预约时间为 ${apptDMY||'-'} ${c.apptTime||'-'}。\n\n为便于我们提前确认安装环境，请提供以下广角视频或照片：\n- 室内机和室外机的安装位置\n- 电线、断路器和排水口位置\n- Google 地图位置链接`;
}
return body + '\n\n' + (CRM_CUSTOMER_NOTES_I18N.zh[c.productType] || CRM_CUSTOMER_NOTES_I18N.zh.air);
}
if(c.productType === 'washer'){
body = `เรียน${greetingName}\nService Order : ${c.so||''}\nModel : ${c.model||''}\nทางเราขอขอบคุณที่เลือกผลิตภัณฑ์ Xiaomi ขอแจ้งยืนยันกำหนดการเข้าติดตั้งวันที่ ${apptDMY||'-'} เวลา ${c.apptTime||'-'} ครับ\n\nรบกวนขอข้อมูลวีดีโอมุมกว้างและรูปถ่ายเพิ่มเติมเพื่อตรวจสอบหน้างานดังนี้:\n- วีดีโอ/รูปถ่ายจุดติดตั้งเครื่องซักผ้า\n- วีดีโอ/รูปถ่ายจุดปลั๊กไฟที่จะใช้งาน\n- วีดีโอ/รูปถ่ายจุดท่อน้ำทิ้ง/ก๊อกน้ำ\n- ลิ้งค์ Google map`;
} else if(c.productType === 'repair'){
body = `เรียน${greetingName}\nService Order : ${c.so||''}\nModel : ${c.model||''}\nทางเราขอขอบคุณที่เลือกผลิตภัณฑ์ Xiaomi ขอแจ้งยืนยันกำหนดการเข้าตรวจซ่อมวันที่ ${apptDMY||'-'} เวลา ${c.apptTime||'-'} ครับ\n\nรบกวนขอข้อมูลวีดีโอ/รูปถ่ายอาการที่พบเพิ่มเติม เพื่อให้ช่างเตรียมอุปกรณ์ได้ตรงจุด:\n- วีดีโอ/รูปถ่ายอาการที่พบ\n- ลิ้งค์ Google map`;
} else {
body = `เรียน${greetingName}\nService Order : ${c.so||''}\nModel : ${c.model||''}\nทางเราขอขอบคุณที่เลือกผลิตภัณฑ์ Xiaomi ขอแจ้งยืนยันกำหนดการเข้าติดตั้งวันที่ ${apptDMY||'-'} เวลา ${c.apptTime||'-'} ครับ\n\nรบกวนขอข้อมูลวีดีโอมุมกว้างและรูปถ่ายเพิ่มเติมเพื่อตรวจสอบหน้างานดังนี้:\n- วีดีโอ/รูปถ่ายจุดติดตั้งคอยล์ร้อนและคอยล์เย็น\n- วีดีโอ/รูปถ่ายจุดติดตั้งสายไฟ เบรคเกอร์ และจุดท่อน้ำทิ้ง\n- ลิ้งค์ Google map`;
}
return body + '\n\n' + (c.productType === 'washer' ? CRM_CUSTOMER_NOTE_TEXT_WASHER : c.productType === 'repair' ? CRM_CUSTOMER_NOTE_TEXT_REPAIR : CRM_CUSTOMER_NOTE_TEXT_AIR);
}


  window.PCT_CRM_LOGIC = {
    SURVEY_AIR: CRM_SURVEY_QUESTIONS_AIR,
    SURVEY_WASHER: CRM_SURVEY_QUESTIONS_WASHER,
    SURVEY_FRIDGE: CRM_SURVEY_QUESTIONS_FRIDGE,
    SURVEY_REPAIR: CRM_SURVEY_QUESTIONS_REPAIR,
    AIR_YESNO_INDICES,
    AIR_SHORTTEXT_INDICES,
    AIR_CHOICE_OPTIONS,
    REMINDER_TEXT: CRM_REMINDER_TEXT,
    STATUS_DEFS: CRM_STATUS_DEFS,
    STATUS_LABELS: CRM_STATUS_LABELS,
    TRANSACTION_TYPES: CRM_TRANSACTION_TYPES,
    LINE_LANGUAGES: CRM_LINE_LANGUAGES,
    REASON_CODES_DEFAULT: typeof CRM_STANDARD_REASON_CODES_DEFAULT !== 'undefined' ? CRM_STANDARD_REASON_CODES_DEFAULT : [],
    questionsFor: crmQuestionsFor,
    toDMY,
    todayISO,
    blankCase: blankCrmCase,
    extractPostcode: crmExtractPostcode,
    buildColumnO: crmBuildColumnO,
    buildLineMessage: crmBuildLineMessage
  };
})();
