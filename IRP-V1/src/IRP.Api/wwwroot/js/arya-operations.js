/* وضعیت: فرم پیمانکار از API عمومی TextBox و ویژگی value کنترل arya-calendar-picker استفاده می‌کند؛ هیچ ساختار داخلی کنترل تاریخ دست‌کاری نمی‌شود. */
'use strict';
let editingContractorVersion=null;
function resetContractorForm(){editingContractorId=null;editingContractorVersion=null;$('contractorForm').reset();$('saveContractorBtn').textContent='ثبت پیمانکار';$('cancelContractorEdit').style.display='none';$('contractorForm').scrollIntoView({behavior:'smooth',block:'center'});refreshDateControls()}
function editContractor(id){const c=contractors.find(x=>Number(x.id)===Number(id));if(!c)return;editingContractorId=Number(id);editingContractorVersion=c.version;const f=$('contractorForm');for(const key of ['name','phone','nationalId','address','bankName','accountNumber','iban']){const control=f.elements[key];if(!control)continue;const value=c[key]??'';const textBox=window.AryaControls?.textbox,instance=textBox?.init?.(control);if(instance?.update)instance.update({value});else control.value=String(value)}for(const [id,value] of [['contractStartDate',c.contractStartDate],['contractEndDate',c.contractEndDate]]){const picker=f.querySelector('arya-calendar-picker[data-date-key="'+id+'"]');if(picker)picker.value=value||''}$('saveContractorBtn').textContent='ذخیره تغییرات';$('cancelContractorEdit').style.display='';f.scrollIntoView({behavior:'auto',block:'center'})}
async function setContractorStatus(id,isActive,version){const effectiveFrom=$('contractorStatusDate').value;if(!effectiveFrom){toast('ابتدا تاریخ اثر تغییر وضعیت را انتخاب کنید.');return}try{await api('/api/contractors/'+id+'/status',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({isActive,effectiveFrom,version})});await loadContractors();await loadDevices();toast(isActive?'پیمانکار از تاریخ انتخاب‌شده فعال شد.':'پیمانکار از تاریخ انتخاب‌شده غیرفعال شد.')}catch(e){toast(e.message)}}
async function loadContractors(){try{contractors=await api('/api/contractors');setDataOptions('deviceContractor','بدون پیمانکار',contractors.filter(c=>c.isActive),c=>c.id,c=>c.name);$('contractorRows').innerHTML=contractors.map(c=>{const period=(c.contractStartDate?dateFmt(c.contractStartDate):'—')+' تا '+(c.contractEndDate?dateFmt(c.contractEndDate):'—');return '<tr><td>'+c.id+'</td><td>'+esc(c.name)+'</td><td>'+esc(c.phone||'—')+'</td><td>'+esc(c.nationalId||'—')+'</td><td>'+esc(period)+'</td><td><span class="pill">'+(c.isActive?'فعال':'غیرفعال')+'</span></td><td><button class="btn ghost" onclick="editContractor('+c.id+')">ویرایش</button> <button class="btn '+(c.isActive?'danger':'')+'" onclick="setContractorStatus('+c.id+','+(!c.isActive)+','+c.version+')">'+(c.isActive?'غیرفعال‌سازی':'فعال‌سازی')+'</button> <button class="btn ghost" onclick="deleteItem(\'/api/contractors/'+c.id+'\',\'پیمانکار\',loadContractors,c.version)">حذف</button></td></tr>'}).join('')||emptyRow(7)}catch(e){toast(e.message)}}
let cachedRates=[];
async function loadRates(){try{cachedRates=await api('/api/rates');$('rateRows').innerHTML=cachedRates.map(x=>'<tr><td>'+esc(dateFmt(x.effectiveDate))+'</td><td>'+(x.deviceCode?esc(x.deviceCode):'<span class="pill blue">عمومی</span>')+'</td><td>'+esc(x.rateType)+'</td><td>'+fmtMoney(x.amount)+'</td><td><button class="btn ghost" onclick="editRate('+x.id+')">ویرایش</button> <button class="btn ghost" onclick="deleteItem(\'/api/rates/'+x.id+'\',\'تعرفه\',loadRates,x.version)">حذف</button></td></tr>').join('')||emptyRow(5)}catch(e){toast(e.message)}}
async function deleteItem(path,label,refresh,version){if(version===undefined||version===null){toast('نسخه رکورد در دسترس نیست؛ فهرست را تازه‌سازی کنید.');return}if(!await aryaDialog('confirm','این '+label+' به فهرست حذف‌شده‌ها منتقل شود؟ امکان بازیابی وجود دارد.'))return;try{const separator=path.includes('?')?'&':'?';await api(path+separator+'version='+encodeURIComponent(version),{method:'DELETE'});await refresh();await loadSummary();toast(label+' به فهرست حذف‌شده‌ها منتقل شد.')}catch(e){toast('انتقال '+label+' به فهرست حذف‌شده‌ها انجام نشد: '+e.message)}}
function editDevice(id){const d=devices.find(x=>x.id===id);if(!d)return;editingDeviceId=id;editingDeviceVersion=d.version;const f=$('deviceForm');for(const k of ['code','name','identityMode','licensePlate','type','workRole','ownerName'])f.elements[k].value=d[k]||'';f.elements.contractorId.value=d.contractorId||'';$('deviceIdentityMode').dispatchEvent(new Event('change'));f.scrollIntoView({behavior:'smooth',block:'center'});f.querySelector('button[type=submit]').textContent='ذخیره تغییرات'}
async function setDeviceStatus(id,isActive,version){try{await api('/api/devices/'+id+'/status',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({isActive,version})});await loadDevices();toast(isActive?'دستگاه فعال شد.':'دستگاه غیرفعال شد.')}catch(e){toast(e.message)}}
function editRate(id){const x=cachedRates.find(r=>r.id===id);if(!x)return;editingRateId=id;editingRateVersion=x.version;const f=$('rateForm');f.elements.effectiveDate.value=x.effectiveDate;refreshDateControls();f.elements.deviceCode.value=x.deviceCode;f.elements.rateType.value=x.rateType;f.elements.amount.value=companySettings?.currencyUnit==='toman'?x.amount/10:x.amount;f.querySelector('button[type=submit]').textContent='ذخیره تغییرات';f.scrollIntoView({behavior:'smooth',block:'center'})}
function emptyRow(n){return '<tr><td colspan="'+n+'" class="empty">اطلاعاتی برای نمایش وجود ندارد.</td></tr>'}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
let editingWeightId=null,editingWeightVersion=null;
function resetWeightForm(){editingWeightId=null;editingWeightVersion=null;$('weightForm').reset();$('saveWeightBtn').textContent='ثبت و محاسبه عملیات';$('cancelWeightEdit').hidden=true;refreshDateControls()}
$('weightForm').addEventListener('submit',async e=>{e.preventDefault();if(e.target.dataset.loading==='true')return;const f=new FormData(e.target),payload={operationDate:f.get('operationDate'),operationTime:f.get('operationTime')||null,deviceCode:f.get('deviceCode'),baseName:'',baseCategoryName:'',cargoType:f.get('cargoType'),origin:f.get('origin'),pella:f.get('pella'),destination:f.get('destination'),weight:Number(f.get('weight')),services:1,version:editingWeightVersion};try{const x=await api(editingWeightId?'/api/operations/weight/'+editingWeightId:'/api/operations/weight',{method:editingWeightId?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});toast(editingWeightId?'عملیات وزنی ویرایش شد.':'عملیات ثبت شد؛ مبلغ محاسبه‌شده: '+fmtMoney(x.amount)+' '+moneyUnit());resetWeightForm();await Promise.all([loadSummary(),loadRecords()])}catch(err){toast(err.message)}});
$('fuelForm').addEventListener('submit',async e=>{
 e.preventDefault();if(e.target.dataset.loading==='true')return;const f=new FormData(e.target),payload={operationDate:f.get('operationDate'),deviceCode:f.get('deviceCode'),fuelType:f.get('fuelType'),purchase:0,consumption:Number(f.get('consumption')),version:editingFuelVersion};
 if(payload.consumption<=0)return toast('مقدار مصرف باید بیشتر از صفر باشد.');
 try{
  await api(editingFuelId?'/api/operations/fuel/'+editingFuelId:'/api/operations/fuel',{method:editingFuelId?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  toast(editingFuelId?'گردش سوخت ویرایش شد.':'گردش سوخت ثبت شد.');resetFuelForm();await loadFuel();
 }catch(err){toast(err.message)}
});
let editingHourId=null,editingHourVersion=null;
function resetHourForm(){editingHourId=null;editingHourVersion=null;$('hoursForm').reset();$('saveHourBtn').textContent='ثبت ساعات کارکرد';$('cancelHourEdit').hidden=true;refreshDateControls()}
$('hoursForm').addEventListener('submit',async e=>{e.preventDefault();if(e.target.dataset.loading==='true')return;const f=new FormData(e.target),start=f.get('startTime'),end=f.get('endTime'),breakHours=Number(f.get('breakHours')||0);let total=0;if(start&&end){const [sh,sm]=start.split(':').map(Number),[eh,em]=end.split(':').map(Number);total=(eh*60+em-sh*60-sm)/60;if(total<0)total+=24;if(breakHours>total)return toast('مدت توقف نمی‌تواند از کل بازه بیشتر باشد.');total=Math.max(0,total-breakHours)}const payload={operationDate:f.get('operationDate'),deviceCode:f.get('deviceCode'),regularHours:total,overtimeHours:0,startTime:start||null,endTime:end||null,breakHours,workType:f.get('workType'),isApproved:f.get('isApproved')==='true',notes:f.get('notes'),version:editingHourVersion};try{await api(editingHourId?'/api/operations/hours/'+editingHourId:'/api/operations/hours',{method:editingHourId?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});toast(editingHourId?'ساعات کارکرد ویرایش شد.':'ساعات کارکرد با موفقیت ثبت شد.');resetHourForm();await Promise.all([loadSummary(),loadHours()])}catch(err){toast(err.message)}});
$('deviceIdentityMode').addEventListener('change',e=>{
 const byPlate=e.target.value==='plate';
 $('deviceNameField').style.display=byPlate?'none':'';
 $('devicePlateField').style.display=byPlate?'':'none';
 $('deviceName').required=!byPlate;
 $('devicePlate').required=byPlate;
});
let editingDeviceId=null,editingDeviceVersion=null,editingRateId=null,editingRateVersion=null;
$('deviceForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target),payload={code:f.get('code'),name:f.get('name'),identityMode:f.get('identityMode'),licensePlate:f.get('licensePlate'),type:f.get('type'),workRole:f.get('workRole'),contractorId:f.get('contractorId')?Number(f.get('contractorId')):null,ownerName:String(f.get('ownerName')||'').trim()||null,version:editingDeviceVersion};try{await api(editingDeviceId?'/api/devices/'+editingDeviceId:'/api/devices',{method:editingDeviceId?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});toast(editingDeviceId?'دستگاه ویرایش شد.':'دستگاه ثبت شد.');editingDeviceId=null;editingDeviceVersion=null;e.target.reset();e.target.querySelector('button[type=submit]').textContent='ثبت دستگاه';$('deviceIdentityMode').dispatchEvent(new Event('change'));await loadDevices()}catch(err){toast(err.message)}});
$('contractorStatusDate').value=localTodayIso();refreshDateControls();
$('contractorForm').addEventListener('submit',async e=>{e.preventDefault();const form=e.target,textBox=window.AryaControls?.textbox,readField=name=>{const control=form.querySelector('[name="'+name+'"]');return String((textBox?.get?.(control)??control?.value)??'').trim()};const payload={name:readField('name'),phone:readField('phone'),nationalId:readField('nationalId'),address:readField('address'),bankName:readField('bankName'),accountNumber:readField('accountNumber'),iban:readField('iban'),contractStartDate:readField('contractStartDate')||null,contractEndDate:readField('contractEndDate')||null,version:editingContractorVersion};if(!payload.name){toast('نام پیمانکار را وارد کنید.');return}const btn=$('saveContractorBtn'),contractorId=editingContractorId;btn.disabled=true;try{if(contractorId){const updated=await api('/api/contractors/'+contractorId,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});if(Number(updated?.id)!==Number(contractorId)||String(updated?.name??'')!==String(payload.name??''))throw new Error('پاسخ سرور با اطلاعات ویرایش‌شده پیمانکار مطابقت ندارد.');toast('اطلاعات پیمانکار ویرایش شد.')}else{await post('/api/contractors',payload);toast('پیمانکار ثبت شد.')}resetContractorForm();await loadContractors();if(contractorId&&!contractors.some(c=>Number(c.id)===Number(contractorId)&&String(c.name)===String(payload.name)))throw new Error('اطلاعات ویرایش‌شده از سرور دریافت نشد؛ فهرست پیمانکاران به‌روزرسانی نشده است.')}catch(err){toast(err.message)}finally{btn.disabled=false}});
$('rateForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target),payload={effectiveDate:f.get('effectiveDate'),deviceCode:f.get('deviceCode'),rateType:f.get('rateType'),amount:Number(f.get('amount')),version:editingRateVersion};try{await api(editingRateId?'/api/rates/'+editingRateId:'/api/rates',{method:editingRateId?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});toast(editingRateId?'تعرفه ویرایش شد.':'تعرفه ثبت شد.');editingRateId=null;editingRateVersion=null;e.target.reset();e.target.querySelector('button[type=submit]').textContent='ثبت تعرفه';await loadRates()}catch(err){toast(err.message)}});
let unifiedHistoryRefreshTimer=null;
function scheduleUnifiedHistoryRefresh(){
 if(!$('page-records')?.classList.contains('active'))return;
 clearTimeout(unifiedHistoryRefreshTimer);
 unifiedHistoryRefreshTimer=setTimeout(()=>{if(document.visibilityState==='visible')loadUnifiedHistory(false)},220);
}
let unifiedHistoryRows=[],filteredHistoryRows=[],historyPage=0,historyPageSize=50,historySortKey='occurredAtUtc',historySortDesc=true;
const historyTypeLabels={weight:'عملیات وزنی',hours:'ساعات کارکرد',fuel:'سوخت'};
const historyActionLabels={create:'ثبت جدید',update:'ویرایش',delete:'حذف',legacy:'ثبت قبلی'};
function historySnapshot(row){try{return JSON.parse(row.afterJson||row.beforeJson||'{}')}catch{return {}}}
function historyValue(row,key){const x=historySnapshot(row);return x[key]??''}
function historyDetail(row){
 const x=historySnapshot(row);
 if(row.entityType==='weight')return 'وزن: '+fmtWeight(x.weight)+' | خدمات: '+fmt(x.services)+' | مبلغ: '+fmtMoney(x.amount)+' | مبنا: '+esc(x.baseCategoryName||x.baseName||'—');
 if(row.entityType==='hours')return 'موظفی: '+fmt(x.regularHours)+' | اضافه‌کاری: '+fmt(x.overtimeHours)+' | مبلغ: '+fmtMoney(x.amount);
 return 'خرید: '+fmt(x.purchase)+' لیتر | مصرف: '+fmt(x.consumption)+' لیتر';
}
function renderUnifiedHistory(){
 const start=historyPage*historyPageSize,rows=filteredHistoryRows;
 $('historyRows').innerHTML=rows.map(row=>{
  const x=historySnapshot(row),date=x.operationDate||'—',device=x.deviceCode||'—';
  const canEdit=row.action!=='delete';
  const changed=row.action==='update'&&row.beforeJson&&row.afterJson;
  return '<tr><td>'+fmt(row.id)+'</td><td>'+esc(dateFmt(row.occurredAtUtc,{dateStyle:'short',timeStyle:'medium'}))+'</td><td>'+esc(historyTypeLabels[row.entityType]||row.entityType)+'</td><td><span class="pill">'+esc(historyActionLabels[row.action]||row.action)+'</span></td><td>'+esc(dateFmt(date))+'</td><td>'+esc(device)+'</td><td>'+historyDetail(row)+'</td><td>'+esc(row.username||'—')+'</td><td>'+(changed?'<button class="btn ghost" onclick="showHistoryDiff('+row.id+')">مشاهده</button>':'—')+(canEdit?'<button class="btn ghost" onclick="editHistoryRecord('+row.id+')">ویرایش</button>':'')+'</td></tr>';
 }).join('')||'<tr><td colspan="9" class="empty">رکوردی با این فیلترها پیدا نشد.</td></tr>';
 $('historyCount').textContent=fmt(historyTotal)+' رویداد';
 $('historyPageInfo').textContent=historyTotal?'نمایش '+fmt(start+1)+' تا '+fmt(Math.min(start+rows.length,historyTotal)):'بدون رکورد';
 $('historyPageLabel').textContent='صفحه '+fmt(historyPage+1)+' از '+fmt(Math.max(1,Math.ceil(historyTotal/historyPageSize)));
 $('historyPrev').disabled=historyPage<=0;$('historyNext').disabled=start+historyPageSize>=historyTotal;
}
let historyTotal=0,historyFilterTimer=null;
async function loadUnifiedHistory(showToast=false,preservePage=false){
 try{
  if(!preservePage)historyPage=0;
  const q=new URLSearchParams({take:String(historyPageSize),skip:String(historyPage*historyPageSize)});
  const term=$('historySearch')?.value?.trim()||'',type=$('historyType')?.value||'',action=$('historyAction')?.value||'';
  const from=$('historyFrom')?.value||'',to=$('historyTo')?.value||'';
  if(term)q.set('search',term);if(type)q.set('entityType',type);if(action)q.set('action',action);
  if(from)q.set('fromUtc',from+'T00:00:00Z');if(to)q.set('toUtc',to+'T23:59:59.999Z');
  const result=await api('/api/operations/history?'+q);
  unifiedHistoryRows=result.rows||[];filteredHistoryRows=[...unifiedHistoryRows];historyTotal=Number(result.total||0);
  sortHistoryPage();renderUnifiedHistory();
  if(showToast)toast('سوابق جامع به‌روزرسانی شد.');
  return true;
 }catch(e){toast('دریافت سوابق جامع ناموفق بود: '+e.message);return false}
}
function sortHistoryPage(){
 filteredHistoryRows.sort((a,b)=>{
  const av=historySortKey==='id'?Number(a.id):historySortKey==='occurredAtUtc'?Date.parse(a.occurredAtUtc):historySortKey==='entityType'?a.entityType:historySortKey==='action'?a.action:historySortKey==='operationDate'?String(historyValue(a,'operationDate')):String(historyValue(a,'deviceCode'));
  const bv=historySortKey==='id'?Number(b.id):historySortKey==='occurredAtUtc'?Date.parse(b.occurredAtUtc):historySortKey==='entityType'?b.entityType:historySortKey==='action'?b.action:historySortKey==='operationDate'?String(historyValue(b,'operationDate')):String(historyValue(b,'deviceCode'));
  const cmp=typeof av==='number'&&typeof bv==='number'?av-bv:String(av).localeCompare(String(bv),'fa');return historySortDesc?-cmp:cmp;
 });
}
function filterUnifiedHistory(){clearTimeout(historyFilterTimer);historyFilterTimer=setTimeout(()=>loadUnifiedHistory(false),250)}
function sortUnifiedHistory(key){if(historySortKey===key)historySortDesc=!historySortDesc;else{historySortKey=key;historySortDesc=true}sortHistoryPage();renderUnifiedHistory()}
function changeUnifiedHistoryPage(delta){historyPage=Math.max(0,Math.min(Math.ceil(historyTotal/historyPageSize)-1,historyPage+delta));loadUnifiedHistory(false,true)}
function resetUnifiedHistoryFilters(){['historySearch','historyType','historyAction','historyFrom','historyTo'].forEach(id=>{const el=$(id);if(el)el.value=''});refreshDateControls();loadUnifiedHistory()}
async function showHistoryDiff(id){
 const row=unifiedHistoryRows.find(x=>Number(x.id)===Number(id));if(!row)return;
 const before=historySnapshot({...row,afterJson:null}),after=historySnapshot(row);
 const keys=[...new Set([...Object.keys(before),...Object.keys(after)])];
 const labels={operationDate:'تاریخ عملیات',deviceCode:'دستگاه',baseName:'مبنا',baseCategoryName:'دسته‌بندی',weight:'وزن',services:'خدمات',regularHours:'موظفی',overtimeHours:'اضافه‌کاری',purchase:'خرید سوخت',consumption:'مصرف سوخت',amount:'مبلغ'};
 const lines=keys.filter(k=>String(before[k]??'')!==String(after[k]??'')).map(k=>(labels[k]||k)+': '+String(before[k]??'—')+' ← '+String(after[k]??'—'));
 await aryaDialog('alert',lines.join('\n')||'تغییری ثبت نشده است.');
}
function editHistoryRecord(id){
 const row=unifiedHistoryRows.find(x=>Number(x.id)===Number(id));if(!row||row.action==='delete')return;
 if(row.entityType==='weight')return editWeightOperation(Number(row.entityId));
 if(row.entityType==='hours')return editHourOperation(Number(row.entityId));
 if(row.entityType==='fuel')return editFuel(Number(row.entityId));
}
const operationGridSort={weight:{key:'operationDate',desc:true},hours:{key:'operationDate',desc:true},fuel:{key:'operationDate',desc:true}};
let hourRowsData=[];
function sortOperationRows(type,key){
 const state=operationGridSort[type];if(!state)return;
 if(state.key===key)state.desc=!state.desc;else{state.key=key;state.desc=true}
 if(type==='weight')filterRecords();else if(type==='hours')filterHourRows();else if(type==='fuel')filterFuelRows();
}
function sortGridRows(rows,type){
 const state=operationGridSort[type];if(!state)return rows;
 return [...rows].sort((a,b)=>{
  const av=a[state.key],bv=b[state.key];
  const cmp=typeof av==='number'&&typeof bv==='number'?av-bv:String(av??'').localeCompare(String(bv??''),'fa');
  return state.desc?-cmp:cmp;
 });
}
let hourSearchTimer=null;
function filterHourRows(){clearTimeout(hourSearchTimer);hourSearchTimer=setTimeout(()=>loadHours(),250)}
function renderHourRows(rows){
 $('hourRows').innerHTML=rows.map(x=>'<tr><td>'+esc(dateFmt(x.operationDate))+'</td><td>'+esc(x.deviceCode)+'</td><td>'+esc(x.startTime||'—')+'</td><td>'+esc(x.endTime||'—')+'</td><td>'+fmt(x.breakHours)+'</td><td>'+esc(x.workType||'—')+'</td><td>'+(x.isApproved?'تأیید شده':'در انتظار')+'</td><td>'+esc(x.notes||'—')+'</td><td>'+fmt(Number(x.regularHours||0)+Number(x.overtimeHours||0))+'</td><td><button class="btn ghost" onclick="editHourOperation('+x.id+')">ویرایش</button> <button class="btn ghost" onclick="deleteItem(&quot;/api/operations/hours/'+x.id+'&quot;,&quot;ساعات کارکرد&quot;,loadHours,x.version)">حذف</button></td></tr>').join('')||emptyRow(10);
}
const operationPageSize=100,operationPages={weight:{page:0,total:0},hours:{page:0,total:0},fuel:{page:0,total:0},fuelPurchases:{page:0,total:0}};
function renderOperationPager(type,bodyId){
 const state=operationPages[type],body=$(bodyId),wrap=body?.closest('.table-wrap');if(!wrap)return;
 const id=type+'OperationPager';let pager=$(id);
 if(!pager){pager=document.createElement('div');pager.id=id;pager.className='arya-data-pager';wrap.insertAdjacentElement('afterend',pager)}
 const pages=Math.max(1,Math.ceil(state.total/operationPageSize)),start=state.total?state.page*operationPageSize+1:0,end=Math.min((state.page+1)*operationPageSize,state.total);
 pager.innerHTML='<span>نمایش '+fmt(start)+' تا '+fmt(end)+' از '+fmt(state.total)+' رکورد</span><div><button type="button" class="btn ghost" onclick="changeOperationPage(\''+type+'\',-1)" '+(state.page<=0?'disabled':'')+'>قبلی</button><span>صفحه '+fmt(state.page+1)+' از '+fmt(pages)+'</span><button type="button" class="btn ghost" onclick="changeOperationPage(\''+type+'\',1)" '+(state.page+1>=pages?'disabled':'')+'>بعدی</button></div>';
}
function changeOperationPage(type,delta){
 const state=operationPages[type],pages=Math.max(1,Math.ceil(state.total/operationPageSize));
 state.page=Math.max(0,Math.min(pages-1,state.page+delta));
 if(type==='weight')loadRecords(true);else if(type==='hours')loadHours(true);else if(type==='fuel')loadFuel(true,false);else if(type==='fuelPurchases')loadFuelPurchases(true);
}
async function loadRecords(preservePage=false){
 try{
  const state=operationPages.weight;if(!preservePage)state.page=0;
  const q=new URLSearchParams({take:String(operationPageSize),skip:String(state.page*operationPageSize)});
  if($('recordFrom').value)q.set('from',$('recordFrom').value);if($('recordTo').value)q.set('to',$('recordTo').value);
  const search=$('recordSearch')?.value?.trim()||'';if(search)q.set('search',search);q.set('_refresh',String(Date.now()));
  const result=await api('/api/operations/weight?'+q);records=result.rows||[];state.total=Number(result.total||0);
  renderRecords(sortGridRows(records,'weight'));renderOperationPager('weight','recordRows');return true;
 }catch(e){toast('دریافت دوباره سوابق عملیات ناموفق بود: '+e.message);return false}
}
function renderRecords(rows){
 const body=$('recordRows');
 if(!body)return;
 body.innerHTML=(rows||[]).map(x=>{
  const id=Number(x.id);
  return '<tr><td>'+esc(dateFmt(x.operationDate))+'</td><td>'+esc(x.operationTime||'—')+'</td><td>'+esc(x.deviceCode||'—')+'</td><td>'+esc(x.cargoType||'—')+'</td><td>'+fmtWeight(x.weight)+'</td><td>'+esc(x.origin||'—')+'</td><td>'+esc(x.pella||'—')+'</td><td>'+esc(x.destination||'—')+'</td><td>'+fmtMoney(x.amount)+'</td><td><button class="btn ghost" onclick="editWeightOperation('+id+')">ویرایش</button> <button class="btn ghost" onclick="deleteItem(&quot;/api/operations/weight/'+id+'&quot;,&quot;عملیات وزنی&quot;,loadRecords,x.version)">حذف</button></td></tr>';
 }).join('')||emptyRow(10);
}
async function refreshRecords(button){const old=button?.textContent;if(button){button.disabled=true;button.textContent='در حال دریافت...'}try{const results=await loadUnifiedHistory();if(results)toast('سوابق از سرور به‌روزرسانی شد.')}finally{if(button){button.disabled=false;button.textContent=old||'به‌روزرسانی'}}}
async function editWeightOperation(id){
 const f=$('weightForm'),controls=[...f.querySelectorAll('input,select,button')];
 f.dataset.loading='true';controls.forEach(el=>el.disabled=true);
 try{
  const x=await api('/api/operations/weight/'+id);if(!x)return;
  editingWeightId=id;editingWeightVersion=x.version;go('weight');
  f.elements.operationDate.value=x.operationDate;f.elements.operationTime.value=x.operationTime||'';f.elements.deviceCode.value=x.deviceCode;f.elements.cargoType.value=x.cargoType||'';f.elements.origin.value=x.origin||'';f.elements.pella.value=x.pella||'';f.elements.destination.value=x.destination||'';
  f.elements.weight.value=Number(companySettings?.weightUnit==='kg'?x.weight*1000:x.weight);
  refreshDateControls();$('saveWeightBtn').textContent='ذخیره تغییرات';$('cancelWeightEdit').hidden=false;
  f.scrollIntoView({behavior:'smooth',block:'center'});
 }catch(err){toast(err.message)}
 finally{f.dataset.loading='false';controls.forEach(el=>el.disabled=false)}
}
let fuelRows=[],editingFuelId=null,editingFuelVersion=null;
function resetFuelForm(){editingFuelId=null;editingFuelVersion=null;$('fuelForm').reset();$('saveFuelBtn').textContent='ثبت گردش سوخت';$('cancelFuelEdit').style.display='none';refreshDateControls()}
let fuelSearchTimer=null;
function filterFuelRows(){clearTimeout(fuelSearchTimer);fuelSearchTimer=setTimeout(()=>loadFuel(false,false),250)}
function renderFuelRows(rows){
 $('fuelRows').innerHTML=rows.map(x=>'<tr><td>'+fmt(x.id)+'</td><td>'+esc(dateFmt(x.operationDate))+'</td><td>'+esc(x.deviceCode)+'</td><td>'+esc(x.fuelType||'—')+'</td><td>'+fmt(x.consumption)+'</td><td><button class="btn ghost" onclick="editFuel('+x.id+')">ویرایش</button> <button class="btn ghost" onclick="deleteItem(&quot;/api/operations/fuel/'+x.id+'&quot;,&quot;مصرف سوخت&quot;,loadFuel,x.version)">حذف</button></td></tr>').join('')||emptyRow(6);
}
async function loadFuel(preservePage=false,refreshInventory=true){
 try{
  const state=operationPages.fuel;if(!preservePage)state.page=0;
  const q=new URLSearchParams({take:String(operationPageSize),skip:String(state.page*operationPageSize)});
  if($('fuelFrom').value)q.set('from',$('fuelFrom').value);if($('fuelTo').value)q.set('to',$('fuelTo').value);
  const search=$('fuelSearch')?.value?.trim()||'';if(search)q.set('search',search);
  const result=await api('/api/operations/fuel?'+q);fuelRows=result.rows||[];state.total=Number(result.total||0);
  renderFuelRows(sortGridRows(fuelRows,'fuel'));renderOperationPager('fuel','fuelRows');
  if(refreshInventory)await loadFuelInventory();
 }catch(e){toast('دریافت اطلاعات سوخت ناموفق بود: '+e.message)}
}
async function refreshFuel(button){const old=button?.textContent;if(button){button.disabled=true;button.textContent='در حال دریافت...'}try{await loadFuel();}finally{if(button){button.disabled=false;button.textContent=old||'به‌روزرسانی'}}}
async function editFuel(id){
 const f=$('fuelForm'),controls=[...f.querySelectorAll('input,select,button')];
 f.dataset.loading='true';controls.forEach(el=>el.disabled=true);
 try{
  const x=await api('/api/operations/fuel/'+id);if(!x)return;
  editingFuelId=id;editingFuelVersion=x.version;f.elements.operationDate.value=x.operationDate;f.elements.deviceCode.value=x.deviceCode;f.elements.fuelType.value=x.fuelType||'سوخت دولتی از شرکت نفت';f.elements.consumption.value=x.consumption;
  refreshDateControls();$('saveFuelBtn').textContent='ذخیره تغییرات';$('cancelFuelEdit').style.display='';
  f.scrollIntoView({behavior:'smooth',block:'center'});
 }catch(err){toast(err.message)}
 finally{f.dataset.loading='false';controls.forEach(el=>el.disabled=false)}
}


async function loadFuelTypes(){try{const rows=await api('/api/fuel/types');document.querySelectorAll('select[name="fuelType"], arya-combobox[name="fuelType"]').forEach(select=>{const selected=select.value;select.innerHTML=rows.map(x=>'<option value="'+esc(x.name)+'">'+esc(x.name)+'</option>').join('');if(rows.some(x=>x.name===selected))select.value=selected});$('fuelTypeList').textContent=rows.map(x=>x.name).join(' · ')||'هنوز نوع سوختی تعریف نشده است.'}catch(e){toast(e.message)}}
$('fuelTypeForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target);try{await post('/api/fuel/types',{name:f.get('name')});e.target.reset();toast('نوع سوخت اضافه شد.');await loadFuelTypes()}catch(err){toast(err.message)}});
async function loadFuelInventory(){try{const rows=await api('/api/fuel/inventory');$('fuelInventoryRows').innerHTML=rows.map(x=>'<tr><td>'+esc(x.fuelType)+'</td><td>'+fmt(x.purchased)+'</td><td>'+fmt(x.consumed)+'</td><td><b>'+fmt(x.balance)+'</b></td></tr>').join('');const total=rows.find(x=>x.fuelType==='مجموع مخزن');if(total){$('fuelTotalPurchase').textContent=fmt(total.purchased);$('fuelTotalConsumption').textContent=fmt(total.consumed);$('fuelTotalBalance').textContent=fmt(total.balance)}}catch(e){toast(e.message)}}
async function loadFuelPurchases(preservePage=false){
 try{
  const state=operationPages.fuelPurchases;if(!preservePage)state.page=0;
  const q=new URLSearchParams({take:String(operationPageSize),skip:String(state.page*operationPageSize)});
  const result=await api('/api/fuel/purchases?'+q),rows=result.rows||[];state.total=Number(result.total||0);
  $('fuelPurchaseRows').innerHTML=rows.map(x=>'<tr><td>'+esc(dateFmt(x.operationDate))+'</td><td>'+esc(x.fuelType)+'</td><td>'+fmt(x.quantity)+'</td><td>'+fmtMoney(x.totalAmount)+'</td><td>'+esc(x.supplier||'—')+'</td><td>'+esc(x.invoiceNumber||'—')+'</td><td><button class="btn ghost" onclick="deleteItem(&quot;/api/fuel/purchases/'+x.id+'&quot;,&quot;ورودی مخزن&quot;,loadFuelPurchases,x.version)">حذف</button></td></tr>').join('')||emptyRow(7);
  renderOperationPager('fuelPurchases','fuelPurchaseRows');
 }catch(e){toast(e.message)}
}
$('fuelPurchaseForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target),payload={operationDate:f.get('operationDate'),fuelType:f.get('fuelType'),quantity:Number(f.get('quantity')),unitPrice:Number(f.get('unitPrice')),supplier:f.get('supplier'),invoiceNumber:f.get('invoiceNumber'),notes:f.get('notes')};try{await post('/api/fuel/purchases',payload);e.target.reset();refreshDateControls();toast('ورود سوخت به مخزن ثبت شد.');await Promise.all([loadFuelInventory(),loadFuelPurchases()])}catch(err){toast(err.message)}});
async function loadFinance(){try{const [rows,summary,contractors,journal,trialBalance]=await Promise.all([api('/api/finance/transactions'),api('/api/finance/summary'),api('/api/reports/contractor-monthly'),api('/api/finance/journal'),api('/api/finance/trial-balance')]);$('financeJournalRows').innerHTML=journal.map(x=>'<tr><td>'+esc(dateFmt(x.date))+'</td><td>'+esc(x.account)+'</td><td>'+fmtMoney(x.debit)+'</td><td>'+fmtMoney(x.credit)+'</td><td>'+esc(x.description||x.reference||'—')+'</td></tr>').join('')||emptyRow(5);$('financeTrialBalanceRows').innerHTML=trialBalance.map(x=>'<tr><td>'+esc(x.account)+'</td><td>'+fmtMoney(x.debit)+'</td><td>'+fmtMoney(x.credit)+'</td><td>'+fmtMoney(x.balance)+'</td></tr>').join('')||emptyRow(4);$('financeIncome').textContent=fmtMoney(summary.income);$('financeExpense').textContent=fmtMoney(summary.expense);$('financeBalance').textContent=fmtMoney(summary.balance);$('financeGross').textContent=fmtMoney(contractors.reduce((s,x)=>s+Number(x.grossAmount||0),0));$('financeRetention').textContent=fmtMoney(contractors.reduce((s,x)=>s+Number(x.retentionAmount||0),0));$('financeNet').textContent=fmtMoney(contractors.reduce((s,x)=>s+Number(x.netAmount||0),0));$('financeContractorRows').innerHTML=contractors.map(x=>'<tr><td>'+esc(x.contractorName||'—')+'</td><td>'+fmtMoney(x.grossAmount)+'</td><td>'+fmtMoney(x.retentionAmount)+'</td><td>'+fmtMoney(x.netAmount)+'</td></tr>').join('')||emptyRow(4);$('financeRows').innerHTML=rows.map(x=>'<tr><td>'+esc(dateFmt(x.transactionDate))+'</td><td><span class="pill">'+(x.direction==='income'?'دریافت':'پرداخت')+'</span></td><td>'+esc(x.category)+'</td><td>'+fmtMoney(x.amount)+'</td><td>'+esc(x.party||'—')+'</td><td>'+esc(x.account||'—')+'</td><td>'+esc(x.description||'—')+'</td><td><button class="btn ghost" onclick="deleteItem(&quot;/api/finance/transactions/'+x.id+'&quot;,&quot;تراکنش مالی&quot;,loadFinance,x.version)">حذف</button></td></tr>').join('')||emptyRow(8)}catch(e){toast(e.message)}}
$('financeForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target),payload={transactionDate:f.get('transactionDate'),direction:f.get('direction'),category:f.get('category'),amount:Number(f.get('amount')),party:f.get('party'),account:f.get('account'),reference:f.get('reference'),description:f.get('description')};try{await post('/api/finance/transactions',payload);e.target.reset();refreshDateControls();toast('تراکنش مالی ثبت شد.');await loadFinance()}catch(err){toast(err.message)}});

async function loadHours(preservePage=false){
 try{
  const state=operationPages.hours;if(!preservePage)state.page=0;
  const q=new URLSearchParams({take:String(operationPageSize),skip:String(state.page*operationPageSize)});
  if($('hourFrom')?.value)q.set('from',$('hourFrom').value);if($('hourTo')?.value)q.set('to',$('hourTo').value);
  const search=$('hourSearch')?.value?.trim()||'';if(search)q.set('search',search);q.set('_refresh',String(Date.now()));
  const result=await api('/api/operations/hours?'+q);hourRowsData=result.rows||[];state.total=Number(result.total||0);
  renderHourRows(sortGridRows(hourRowsData,'hours'));renderOperationPager('hours','hourRows');return true;
 }catch(e){toast('دریافت دوباره ساعات کارکرد ناموفق بود: '+e.message);return false}
}
async function refreshHours(button){const old=button?.textContent;if(button){button.disabled=true;button.textContent='در حال دریافت...'}try{if(await loadHours())toast('سوابق ساعات از سرور به‌روزرسانی شد.')}finally{if(button){button.disabled=false;button.textContent=old||'به‌روزرسانی'}}}
async function editHourOperation(id){
 const f=$('hoursForm'),controls=[...f.querySelectorAll('input,select,button')];
 f.dataset.loading='true';controls.forEach(el=>el.disabled=true);
 try{
  const x=await api('/api/operations/hours/'+id);if(!x)return;
  editingHourId=id;editingHourVersion=x.version;go('hours');
  f.elements.operationDate.value=x.operationDate;f.elements.deviceCode.value=x.deviceCode;f.elements.startTime.value=x.startTime||'';f.elements.endTime.value=x.endTime||'';f.elements.breakHours.value=x.breakHours||0;f.elements.workType.value=x.workType||'';f.elements.isApproved.value=String(!!x.isApproved);f.elements.notes.value=x.notes||'';
  refreshDateControls();$('saveHourBtn').textContent='ذخیره تغییرات';$('cancelHourEdit').hidden=false;
  f.scrollIntoView({behavior:'smooth',block:'center'});
 }catch(err){toast(err.message)}
 finally{f.dataset.loading='false';controls.forEach(el=>el.disabled=false)}
}
let recordsSearchTimer=null;
function filterRecords(){clearTimeout(recordsSearchTimer);recordsSearchTimer=setTimeout(()=>loadRecords(),250)}
async function exportXlsx(){try{let q=new URLSearchParams();if($('reportFrom').value)q.set('from',$('reportFrom').value);if($('reportTo').value)q.set('to',$('reportTo').value);const b=await api('/api/export/weight-xlsx?'+q);downloadBlob(b,'گزارش-عملیات-وزنی.xlsx');toast('فایل صفحه‌گسترده آماده شد.')}catch(e){toast(e.message)}}

let pellas=[],baseCategories=[],editingPellaId=null,editingBaseCategoryId=null;

/* وضعیت مرحله E: فهرست حذف‌شده‌ها و بازیابی فقط برای مدیر اجرایی/مدیر سامانه نمایش داده می‌شود. */
async function loadDeletedRecords(){
 try{
  const rows=await api('/api/soft-delete');
  const labels={contractor:'پیمانکار',device:'دستگاه',rate:'تعرفه',weight:'عملیات وزنی',hours:'ساعات کارکرد',fuel:'گردش سوخت','fuel-purchase':'خرید سوخت',finance:'تراکنش مالی','base-mapping':'نگاشت مبنا'};
  $('deletedRows').innerHTML=rows.map(x=>'<tr><td>'+esc(labels[x.entity]||x.entity)+'</td><td>'+esc(x.label)+'</td><td>'+esc(x.deletedAtUtc?dateFmt(x.deletedAtUtc):'—')+'</td><td>'+esc(x.deletedBy||'—')+'</td><td><button class="btn" onclick="restoreDeletedRecord(\''+x.entity+'\','+x.id+','+x.version+')">بازیابی</button></td></tr>').join('')||emptyRow(5);
 }catch(e){toast('دریافت فهرست حذف‌شده‌ها انجام نشد: '+e.message)}
}
async function restoreDeletedRecord(entity,id,version){
 if(!await aryaDialog('confirm','این رکورد بازیابی شود؟'))return;
 try{
  await api('/api/soft-delete/'+encodeURIComponent(entity)+'/'+id+'/restore?version='+encodeURIComponent(version),{method:'POST'});
  await loadDeletedRecords();await loadSummary();toast('رکورد با موفقیت بازیابی شد.');
 }catch(e){toast('بازیابی انجام نشد: '+e.message)}
}
