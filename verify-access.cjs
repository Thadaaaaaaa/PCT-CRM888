const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const html = fs.readFileSync(__dirname+'/index.html','utf8');
function codeBetween(start,end){return html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));}
const ctx = vm.createContext({
MANAGER_CATEGORY_ID:'manager-id',
CATS:[{id:'manager-id',name:'Renamed manager'},{id:'alternate',name:' Manager '},{id:'public',name:'Operations'}],
DATA:[{id:'one',category:'manager-id'},{id:'two',category:'alternate'},{id:'three',category:'public'}]
});
vm.runInContext(codeBetween('function isManagerCategory(','\nasync function selectCategory'),ctx);
vm.runInContext(codeBetween('function getSearchableCatalogItems(','\nfunction catalogActionIcon'),ctx);
assert.deepEqual(Array.from(ctx.getSearchableCatalogItems(),r=>r.id),['three']);
ctx.DATA.push({id:'late-manager-entry',category:'manager-id'});
assert.equal(ctx.getSearchableCatalogItems().length,1,'New Manager items are excluded too');
assert(html.includes('getSearchableCatalogItems().map(item=>({item, score: scoreItem(item, q)}))'));
assert(html.includes('managerGateIsOpen() ? DATA : getSearchableCatalogItems()'),'Locked safe-copy omits Manager items');
assert(html.includes('ต้องปลดล็อกก่อน Export'),'Full backup cannot bypass Manager UI gate');

// Verify Manager default password hash, custom password override, and access guards
const expectedDefaultHash = crypto.createHash('sha256').update('Precision888@','utf8').digest('hex');
assert(html.includes(`const MANAGER_GATE_DEFAULT_HASH = '${expectedDefaultHash}';`),'Default Manager hash matches Precision888@');
assert(!html.includes('Precision888@'),'Plaintext password never appears anywhere in index.html');
const lsStore = new Map();
const ssStore = new Map();
const mgrCtx = vm.createContext({
  localStorage:{getItem:k=>lsStore.has(k)?lsStore.get(k):null,setItem:(k,v)=>lsStore.set(k,String(v)),removeItem:k=>lsStore.delete(k)},
  sessionStorage:{getItem:k=>ssStore.has(k)?ssStore.get(k):null,setItem:(k,v)=>ssStore.set(k,String(v)),removeItem:k=>ssStore.delete(k),get length(){return ssStore.size;}},
  Object:{keys:obj=>obj===mgrCtx.sessionStorage?Array.from(ssStore.keys()):Object.keys(obj)},
  CATS:[{id:'cat_esfziig5',name:'Manager'},{id:'cust',name:'Customer'}],
  activeCategory:'cat_esfziig5',
  reorderMode:true,
  render(){mgrCtx._rendered=(mgrCtx._rendered||0)+1;},
  showToast(msg){mgrCtx._lastToast=msg;}
});
vm.runInContext(codeBetween('const MANAGER_CATEGORY_ID =','\nlet managerGatePendingCategory = null;'),mgrCtx);
vm.runInContext(codeBetween('function isManagerCategory(','\nasync function selectCategory'),mgrCtx);
vm.runInContext(codeBetween('function managerGateIsOpen(','\nasync function managerGateDigest'),mgrCtx);
assert.equal(mgrCtx.managerGateActiveHash(),expectedDefaultHash);
assert.equal(mgrCtx.managerGateHasCustomPassword(),false);
assert.equal(mgrCtx.managerGateIsOpen(),false);
mgrCtx.managerGateSetUnlocked(true);
assert.equal(mgrCtx.managerGateIsOpen(),true);
const customHash = crypto.createHash('sha256').update('NewManagerPass!99','utf8').digest('hex');
lsStore.set('pct_manager_gate_custom_hash_v1',customHash);
assert.equal(mgrCtx.managerGateActiveHash(),customHash);
assert.equal(mgrCtx.managerGateHasCustomPassword(),true);
assert.equal(mgrCtx.managerGateIsOpen(),false,'Changing active hash invalidates previous session token');
mgrCtx.managerGateSetUnlocked(true);
assert.equal(mgrCtx.managerGateIsOpen(),true);
mgrCtx.managerGateLock(true);
assert.equal(mgrCtx.managerGateIsOpen(),false,'managerGateLock clears session');
assert.equal(mgrCtx.activeCategory,'cust','managerGateLock redirects away from Manager tab');
assert.equal(mgrCtx.getDefaultPublicCategoryId(),'cust','Default public category skips Manager even if Manager is first');
assert(html.includes('id="managerSettingsOverlay"') && html.includes('id="managerSettingsBtn"') && html.includes('id="managerSettingsBannerBtn"'),'Manager Settings UI and triggers exist');
assert(html.includes('const visibleCats = managerGateIsOpen() ? CATS : CATS.filter(c=>!isManagerCategory(c));'),'Add/Edit modal hides Manager category while locked');
assert(html.includes('if(isManagerCategory(newCategory) && !managerGateIsOpen())'),'saveModal guards Manager category');
assert(html.includes('if(catId && isManagerCategory(catId) && !managerGateIsOpen())'),'openCatModal guards Manager category');
assert(html.includes('if(isManagerCategory(cat) && !managerGateIsOpen())'),'render() guards Manager category');
const zone = vm.createContext({window:{}});
vm.runInContext(fs.readFileSync(__dirname+'/data/postcode-zones.js','utf8'),zone);
assert.equal(zone.window.PCT_POSTCODE_ZONE_REFERENCE.length,6);
assert.equal(zone.window.PCT_POSTCODE_ZONE_REFERENCE.reduce((n,g)=>n+g.places.length,0),39);
const expected=[['Red zone','#FF0000',10],['Orange zone','#E97132',9],['Blue zone','#4E95D9',5],['Green zone','#47D45A',4],['Purple zone','#A02B93',6],['Pink zone','#FFCCFF',5]];
assert.deepEqual(Array.from(zone.window.PCT_POSTCODE_ZONES,g=>[g.id,g.color,g.postcodes.length]),expected);
const gs=fs.readFileSync(__dirname+'/GoogleAppsScript_Code.gs','utf8');
const server=vm.createContext({});
vm.runInContext(gs.match(/const POSTCODE_ZONE_GROUPS = Object.freeze\([\s\S]*?\);/)[0]+';globalThis.groups=POSTCODE_ZONE_GROUPS;',server);
for(const g of server.groups){for(const code of g[3]){const match=zone.window.pctFindPostcodeZone(code);assert(match);assert.equal(match.id,g[0]);assert.equal(match.color,g[1]);assert.equal(match.textColor,g[2]);}}
assert.equal(zone.window.pctFindPostcodeZone('10260').id,'Green zone');
assert.equal(zone.window.pctFindPostcodeZone('10270').id,'Pink zone');
assert.equal(zone.window.pctFindPostcodeZone('10210').id,'Orange zone');
assert.equal(zone.window.pctFindPostcodeZone('10230').id,'Orange zone');
assert.equal(zone.window.pctFindPostcodeZone('10230').color,'#E97132');
for(const code of ['10222','11000','1026','105410','',null])assert.equal(zone.window.pctFindPostcodeZone(code),null);
for(const file of ['data/error-codes.js','data/latest-site-data.js','data/postcode-zones.js']){
new vm.Script(fs.readFileSync(__dirname+'/'+file,'utf8'),{filename:file});
}
const toolHtml=fs.readFileSync(__dirname+'/tools/incentive-calculator.html','utf8');
for(const match of toolHtml.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){if(match[1].trim())new vm.Script(match[1]);}
console.log('PASS: Manager/export guards; 6 Appointment Zone groups, 39 postcodes, server parity and unsupported codes.');
