/* وضعیت: ماژول اطلاعات پایه، گزارش‌ها و ورود اطلاعات؛ وابستگی‌ها از طریق قراردادهای مشترک رابط مصرف می‌شوند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
'use strict';
async function loadPellas(){try{pellas=await api('/api/pellas');const activePellas=pellas.filter(x=>x.isActive);setDataOptions('mapPella','انتخاب پله',activePellas,x=>x.name,x=>x.name);setDataOptions('weightPella','انتخاب پله',activePellas,x=>x.name,x=>x.name);$('pellaRows').innerHTML=pellas.map(x=>'<tr><td>'+esc(x.name)+'</td><td><span class="pill">'+(x.isActive?'فعال':'غیرفعال')+'</span></td><td><button class="btn ghost" onclick="editPella('+x.id+')">ویرایش</button> <button class="btn secondary" onclick="setPellaStatus('+x.id+','+(!x.isActive)+')">'+(x.isActive?'غیرفعال‌سازی':'فعال‌سازی')+'</button></td></tr>').join('')||emptyRow(3);$('mapPella').value=$('mapPella').value}catch(e){toast(e.message)}}
function resetPellaForm(){editingPellaId=null;$('pellaForm').reset();$('savePellaBtn').textContent='ثبت پله';$('cancelPellaEdit').style.display='none'}
function editPella(id){const x=pellas.find(y=>y.id===id);if(!x)return;editingPellaId=id;$('pellaName').value=x.name;$('savePellaBtn').textContent='ذخیره تغییرات';$('cancelPellaEdit').style.display=''}
async function setPellaStatus(id,isActive){try{await api('/api/pellas/'+id+'/status',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({isActive})});await loadPellas();toast(isActive?'پله فعال شد.':'پله غیرفعال شد؛ سوابق قبلی بدون تغییر می‌مانند.')}catch(e){toast(e.message)}}
$('pellaForm').addEventListener('submit',async e=>{e.preventDefault();try{await api(editingPellaId?'/api/pellas/'+editingPellaId:'/api/pellas',{method:editingPellaId?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:$('pellaName').value.trim()})});resetPellaForm();await loadPellas();toast('پله ذخیره شد.')}catch(e){toast(e.message)}});
document.getElementById('baseCategorySearch')?.addEventListener('input',e=>{const q=e.target.value.trim().toLocaleLowerCase();document.querySelectorAll('#baseCategoryRows tr').forEach(row=>{row.style.display=!q||row.textContent.toLocaleLowerCase().includes(q)?'':'none'})});
async function loadBaseCategories(){try{baseCategories=await api('/api/base-categories');const activeCategories=baseCategories.filter(x=>x.isActive);setDataOptions('mapBaseCategory','انتخاب دسته‌بندی',activeCategories,x=>x.id,x=>x.name);setDataOptions('weightCategory','انتخاب دسته‌بندی',activeCategories,x=>x.name,x=>x.name);setDataOptions('dashBase','همه دسته‌بندی‌ها',activeCategories,x=>x.name,x=>x.name);const q=($('baseCategorySearch')?.value||'').trim().toLocaleLowerCase();const shown=baseCategories.filter(x=>!q||String(x.name).toLocaleLowerCase().includes(q));$('baseCategoryRows').innerHTML=shown.map(x=>'<tr><td><span class="arya-category-name"><i>▤</i><b>'+esc(x.name)+'</b></span></td><td><span class="pill '+(x.isActive?'arya-active':'arya-inactive')+'">'+(x.isActive?'فعال':'غیرفعال')+'</span></td><td><div class="arya-row-actions"><button class="btn ghost" onclick="editBaseCategory('+x.id+')">ویرایش</button><button class="btn secondary" onclick="setBaseCategoryStatus('+x.id+','+(!x.isActive)+')">'+(x.isActive?'غیرفعال‌سازی':'فعال‌سازی')+'</button></div></td></tr>').join('')||emptyRow(3);$('baseCategoryTotal').textContent=fmt(baseCategories.length);$('baseCategoryActive').textContent=fmt(baseCategories.filter(x=>x.isActive).length);$('baseCategoryInactive').textContent=fmt(baseCategories.filter(x=>!x.isActive).length);$('baseCategoryMappings').textContent=fmt((baseMappings||[]).filter(x=>x.isAssigned).length);$('mapBaseCategory').value=$('mapBaseCategory').value}catch(e){toast(e.message)}}
function resetBaseCategoryForm(){editingBaseCategoryId=null;$('baseCategoryForm').reset();$('saveBaseCategoryBtn').textContent='ثبت دسته‌بندی';$('cancelBaseCategoryEdit').style.display='none'}
function editBaseCategory(id){const x=baseCategories.find(y=>y.id===id);if(!x)return;editingBaseCategoryId=id;$('baseCategoryName').value=x.name;$('saveBaseCategoryBtn').textContent='ذخیره تغییرات';$('cancelBaseCategoryEdit').style.display=''}
async function setBaseCategoryStatus(id,isActive){try{await api('/api/base-categories/'+id+'/status',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({isActive})});await loadBaseCategories();toast(isActive?'دسته‌بندی فعال شد.':'دسته‌بندی غیرفعال شد؛ سوابق قبلی بدون تغییر می‌مانند.')}catch(e){toast(e.message)}}
$('baseCategoryForm').addEventListener('submit',async e=>{e.preventDefault();try{await api(editingBaseCategoryId?'/api/base-categories/'+editingBaseCategoryId:'/api/base-categories',{method:editingBaseCategoryId?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:$('baseCategoryName').value.trim()})});resetBaseCategoryForm();await loadBaseCategories();toast('دسته‌بندی ذخیره شد.')}catch(e){toast(e.message)}});
function refreshWeightBaseOptions(){setDataOptions('weightCategory','انتخاب دسته‌بندی',baseCategories.filter(x=>x.isActive),x=>x.name,x=>x.name)}
async function loadBaseMappings(){try{const rows=await api('/api/base-mappings');baseMappings=rows;refreshWeightBaseOptions();$('baseMappingRows').innerHTML=rows.map(x=>'<tr><td>'+esc(x.cargoType)+'</td><td>'+esc(x.pella)+'</td><td>'+esc(x.baseName||'—')+'</td><td>'+esc(x.baseCategoryName||(x.isAssigned?'—':'نیازمند تعیین مبنا'))+'</td><td>'+(x.isAssigned?'<span class="pill">تخصیص‌یافته</span>':'<button class="btn" onclick="assignBaseMapping('+x.id+')">تعیین مبنا</button>')+' <button class="btn ghost" onclick="deleteBaseMapping('+x.id+')">حذف</button></td></tr>').join('')||emptyRow(5)}catch(e){toast(e.message)}}
function assignBaseMapping(id){const x=baseMappings.find(y=>y.id===id);if(!x)return;$('mapCargo').value=x.cargoType;$('mapPella').value=x.pella;$('mapBase').value=x.baseName||'';$('mapBaseCategory').value=x.baseCategoryId||'';$('mapBase').focus();toast('نام مبنا و دسته‌بندی این کلید را انتخاب و ثبت کنید.')}
async function revalidateScaleRows(){const rows=window.irpScalePreviewRows||[];for(const row of rows){row.errors=(row.errors||[]).filter(e=>!e.includes('کلید مبنا')&&!e.includes('مبنای این نوع بار')&&!e.includes('دسته‌بندی فعال')&&!e.includes('انتخاب پله')&&!e.includes('پله انتخاب‌شده'));if(!row.pella){row.errors.push('انتخاب پله برای تعیین مبنا الزامی است.');}else if(!pellas.some(p=>p.name===row.pella)){row.errors.push('پله انتخاب‌شده در فهرست پله‌های فعال وجود ندارد؛ پله را اصلاح کنید.');}else{const m=baseMappings.find(x=>x.matchKey===scaleMappingKey(row.cargoType,row.pella));if(!m)row.errors.push('کلید مبنا تعریف نشده است؛ آن را دسته‌بندی کنید یا پله را اصلاح کنید.');else if(!m.isAssigned)row.errors.push('این کلید مبنا هنوز تخصیص نیافته است.');else{row.baseName=m.baseName;row.baseCategoryName=m.baseCategoryName;}}row.canImport=!(row.errors||[]).length;}if($('scaleReadyCount'))$('scaleReadyCount').textContent=fmt(rows.filter(x=>x.canImport).length);if($('scalePreviewRows'))filterScaleRows();}
async function saveBaseMapping(){const cargo=$('mapCargo').value.trim(),pella=$('mapPella').value,base=$('mapBase').value.trim(),categoryId=Number($('mapBaseCategory').value);if(!cargo||!pella||!base||!categoryId)return toast('نوع بار، پله، نام مبنا و دسته‌بندی را کامل کنید.');try{const key=scaleMappingKey(cargo,pella),existing=baseMappings.find(x=>x.matchKey===key);await post('/api/base-mappings',{cargoType:cargo,pella,baseName:base,baseCategoryId:categoryId,version:existing?.version??null});$('mapCargo').value='';$('mapPella').value='';$('mapBase').value='';$('mapBaseCategory').value='';await loadBaseMappings();await revalidateScaleRows();toast('نگاشت مبنا و دسته‌بندی ذخیره شد؛ اعتبار ردیف‌های بارگذاری‌شده دوباره بررسی شد.')}catch(e){toast(e.message)}}
let contractorReportRows=[];
async function loadContractorMonthlyReport(){
 try{
  const q=new URLSearchParams();
  if($('reportFrom')?.value)q.set('from',$('reportFrom').value);
  if($('reportTo')?.value)q.set('to',$('reportTo').value);
  contractorReportRows=await api('/api/reports/contractor-monthly'+(q.size?'?'+q:''));
  $('contractorMonthlyRows').innerHTML=contractorReportRows.map(x=>'<tr><td><b>'+esc(x.contractorName)+'</b></td><td>'+fmtWeight(x.weight)+'</td><td>'+fmt(x.services)+'</td><td>'+fmt(x.regularHours)+'</td><td>'+fmt(x.overtimeHours)+'</td><td>'+fmt(x.fuelPurchase)+'</td><td>'+fmt(x.fuelConsumption)+'</td><td>'+fmtMoney(x.grossAmount)+'</td><td>'+fmtMoney(x.retentionAmount)+'</td><td><b>'+fmtMoney(x.netAmount)+'</b></td></tr>').join('')||emptyRow(10);
 }catch(e){toast(e.message)}
}
async function exportContractorMonthlyXlsx(){
 try{
  const q=new URLSearchParams();
  if($('reportFrom')?.value)q.set('from',$('reportFrom').value);
  if($('reportTo')?.value)q.set('to',$('reportTo').value);
  const blob=await api('/api/reports/contractor-monthly-xlsx'+(q.size?'?'+q:''));
  downloadBlob(blob,'گزارش-ماهانه-پیمانکار.xlsx');
 }catch(e){toast(e.message)}
}
async function loadBaseCategoryReport(){try{const q=new URLSearchParams();if($('reportFrom')?.value)q.set('from',$('reportFrom').value);if($('reportTo')?.value)q.set('to',$('reportTo').value);const rows=await api('/api/reports/base-categories'+(q.size?'?'+q:''));$('baseCategoryReportRows').innerHTML=rows.map(x=>'<tr><td>'+esc(x.category||'بدون دسته‌بندی')+'</td><td>'+fmtWeight(x.weight)+'</td><td>'+fmt(x.services)+'</td><td>'+fmtMoney(x.amount)+'</td><td>'+fmt(x.rows)+'</td></tr>').join('')||emptyRow(5)}catch(e){toast(e.message)}}
async function deleteBaseMapping(id){const item=baseMappings.find(x=>x.id===id);if(!item)return toast('نگاشت انتخاب‌شده در فهرست نیست؛ فهرست را تازه‌سازی کنید.');if(!await aryaDialog('confirm','این نگاشت به فهرست حذف‌شده‌ها منتقل شود؟ امکان بازیابی وجود دارد.'))return;try{await api('/api/base-mappings/'+id+'?version='+encodeURIComponent(item.version),{method:'DELETE'});await loadBaseMappings()}catch(e){toast(e.message)}}
async function previewScaleXlsx(){
 const f=$('xlsxFile').files[0];if(!f)return toast('ابتدا فایل صفحه‌گسترده را انتخاب کنید.');
 try{const fd=new FormData();fd.append('file',f);const r=await fetchWithTimeout('/api/import/scale-preview-xlsx',{method:'POST',headers:{Authorization:'Bearer '+token},body:fd},60000);const x=await r.json();if(!r.ok)throw new Error(x.message||'اعتبارسنجی فایل ناموفق بود.');scaleImportDevices=x.devices||[];pellas=(x.pellas||[]).map(name=>({name}));baseMappings=await api('/api/base-mappings');renderScalePreview(x);toast('اطلاعات بارگذاری شد؛ ردیف‌های معتبر: '+fmt(x.ready)+' از '+fmt(x.total))}
 catch(e){toast(e.message)}
}
function scaleCellFilter(row,field){return String(row[field]??'').toLocaleLowerCase('fa').includes(String($('scaleFilter_'+field)?.value||'').trim().toLocaleLowerCase('fa'))}
function filterScaleRows(){
 const selected=[...($('scaleCodeSlicer')?.selectedOptions||[])].map(x=>x.value);
 const fields=['cargoType','weight','operationTime','operationDate','vehiclePlate','pella','loadingDeviceCode','service','carrierDeviceCode'];
 const rows=window.irpScalePreviewRows||[];
 const visible=rows.filter(x=>(!selected.length||selected.includes(x.carrierDeviceCode))&&fields.every(f=>scaleCellFilter(x,f)));
 $('scaleVisibleCount').textContent=fmt(visible.length)+' ردیف از '+fmt(rows.length);
 $('scalePreviewRows').innerHTML=visible.map(x=>{
  const i=rows.indexOf(x),opts='<option value="">— انتخاب نشده —</option>'+scaleImportDevices.map(d=>'<option value="'+esc(d.code)+'" '+(d.code===x.loadingDeviceCode?'selected':'')+'>'+esc(d.code+' — '+d.name)+'</option>').join(''),pellaOpts='<option value="">— انتخاب نشده —</option>'+pellas.map(p=>'<option value="'+esc(p.name)+'" '+(p.name===x.pella?'selected':'')+'>'+esc(p.name)+'</option>').join('');
  const error=x.errors?.length?'<span class="pill amber">'+esc(x.errors.join('، '))+'</span>'+(x.errors.some(e=>e.includes('پلاک'))?'<br><button class="btn ghost" onclick="registerUnknownPlate(\''+encodeURIComponent(x.vehiclePlate)+'\')">+ ثبت دستگاه</button>':''):'<span class="pill">معتبر</span>';
  return '<tr><td>'+esc(x.cargoType)+'</td><td>'+fmt(x.weight)+'</td><td>'+esc(x.operationTime)+'</td><td>'+esc(x.operationDate)+'</td><td>'+esc(x.vehiclePlate)+'</td><td><select class="scale-edit" onchange="updateScaleRow('+i+',\'pella\',this.value)">'+pellaOpts+'</select></td><td><select class="scale-edit" onchange="updateScaleRow('+i+',\'loadingDeviceCode\',this.value)">'+opts+'</select></td><td>'+fmt(x.service)+'</td><td>'+esc(x.carrierDeviceCode||'—')+'</td><td>'+error+'</td></tr>';
 }).join('')||'<tr><td colspan="10" class="empty">ردیفی با این فیلترها یافت نشد.</td></tr>';
}
function scaleMappingKey(c,p){const clean=x=>String(x||'').normalize('NFKC').replace(/ي/g,'ی').replace(/ك/g,'ک').trim().replace(/\s+/g,' ').toUpperCase();return clean(c)+'|'+clean(p)}
async function updateScaleRow(index,field,value){
 const row=window.irpScalePreviewRows?.[index];if(!row)return;row[field]=value;
 if(field==='loadingDeviceCode'){row.errors=(row.errors||[]).filter(x=>!x.includes('دستگاه بارگیری'));if(value&&!scaleImportDevices.some(d=>d.code===value&&(d.workRole||'').trim()==='بارکننده'))row.errors.push('دستگاه بارگیری باید فعال و دارای نقش بارکننده.')}
 if(field==='pella'){
  row.errors=(row.errors||[]).filter(x=>!x.includes('کلید مبنا')&&!x.includes('مبنای این نوع بار')&&!x.includes('پله در فهرست')&&!x.includes('پله انتخاب‌شده')&&!x.includes('انتخاب پله')&&!x.includes('دسته‌بندی فعال'));
  row.baseName='';
  if(!value.trim())row.errors.push('انتخاب پله برای تعیین مبنا الزامی است.');
  else if(!pellas.some(p=>p.name===value))row.errors.push('پله انتخاب‌شده در فهرست فعال وجود ندارد؛ پله را اصلاح کنید.');
  else{
   await post('/api/base-mappings/discover',{items:[{cargoType:row.cargoType,pella:value}]});
   await loadBaseMappings();
   const m=baseMappings.find(x=>x.matchKey===scaleMappingKey(row.cargoType,value));
   if(!m||!m.isAssigned)row.errors.push('کلید مبنا برای این نوع بار و پله تعریف/تخصیص نیافته است؛ آن را در بخش مبنا دسته‌بندی کنید یا پله را اصلاح کنید.');
   else{row.baseName=m.baseName;row.baseCategoryName=m.baseCategoryName;}
  }
 }
 row.canImport=!(row.errors||[]).length;
 $('scaleReadyCount').textContent=fmt(window.irpScalePreviewRows.filter(x=>x.canImport).length);
 filterScaleRows();
}
function renderScalePreview(result){
 window.irpScalePreviewRows=result.rows||[];
 const codes=[...new Set(window.irpScalePreviewRows.map(x=>x.carrierDeviceCode).filter(Boolean))];
 $('scalePreviewArea').innerHTML='<div class="notice">کل ردیف‌ها: <b>'+fmt(result.total)+'</b> | معتبر: <b id="scaleReadyCount">'+fmt(window.irpScalePreviewRows.filter(x=>x.canImport).length)+'</b> | نمایش: <b id="scaleVisibleCount">'+fmt(result.total)+'</b></div><div class="scale-slicer"><label>فیلتر سریع کد ماشین (اسلایسر)</label><select id="scaleCodeSlicer" multiple size="3" onchange="filterScaleRows()">'+codes.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('')+'</select><small>برای انتخاب چند کد، در رایانه Ctrl و در موبایل لمس چندگانه را استفاده کنید.</small></div><div class="table-wrap scale-table-wrap"><table class="scale-table"><thead><tr><th>نوع بار</th><th>وزن</th><th>ساعت</th><th>تاریخ</th><th>پلاک</th><th>پله</th><th>بارگیری</th><th>سرویس</th><th>کد</th><th>اعتبار</th></tr><tr class="scale-filters">'+['cargoType','weight','operationTime','operationDate','vehiclePlate','pella','loadingDeviceCode','service','carrierDeviceCode'].map(f=>'<th><input id="scaleFilter_'+f+'" data-arya-type="text" placeholder="فیلتر" oninput="filterScaleRows()"></th>').join('')+'<th></th></tr></thead><tbody id="scalePreviewRows"></tbody></table></div><div class="form-actions"><button class="btn" id="rebuildScaleBtn" onclick="finalizeScaleImport()">بازسازی دیتابیس و ثبت خلاصه</button><span class="muted">ردیف‌های فاقد اطلاعات اجباری یا دارای پلاک ناشناخته ثبت نمی‌شوند.</span></div>';
 filterScaleRows();
}
function registerUnknownPlate(value){const plate=decodeURIComponent(value);go('devices');$('deviceIdentityMode').value='plate';$('deviceIdentityMode').dispatchEvent(new Event('change'));$('devicePlate').value=plate;$('deviceName').value='';toast('پلاک به فرم دستگاه منتقل شد؛ کد، نوع و سایر مشخصات را کامل و ثبت کنید.')}
async function finalizeScaleImport(){
 const rows=window.irpScalePreviewRows||[];if(!rows.length)return;
 const invalid=rows.filter(x=>!x.cargoType||!x.pella||!x.vehiclePlate||!x.operationDate||!x.operationTime||!(Number(x.weight)>0)||!x.carrierDeviceCode||(x.errors||[]).length);
 if(invalid.length){const baseErrors=invalid.filter(x=>(x.errors||[]).some(e=>e.includes('کلید مبنا')||e.includes('مبنای')||e.includes('پله'))).length;return toast('ثبت متوقف شد: '+fmt(invalid.length)+' ردیف نامعتبر است؛ '+fmt(baseErrors)+' ردیف خطای پله/مبنا دارند. ابتدا کلیدها را در بخش مبنا تعیین کنید یا پله را اصلاح کنید.');}
 const btn=$('rebuildScaleBtn');btn.disabled=true;btn.textContent='در حال بازسازی دیتابیس...';
 try{
  const payload=rows.map(x=>({serviceNumber:x.service,cargoType:x.cargoType,operationDate:x.operationDate,operationTime:x.operationTime,weight:Number(x.weight),vehiclePlate:x.vehiclePlate,pella:x.pella||null,loadingDeviceCode:x.loadingDeviceCode||null,carrierDeviceCode:x.carrierDeviceCode}));
  const result=await post('/api/import/scale-finalize',{rows:payload});
  toast('بازسازی انجام شد؛ ردیف خام: '+fmt(result.imported)+' | سرویس: '+fmt(result.totalServices)+' | خلاصه دیتابیس: '+fmt(result.summaries));
  window.irpScalePreviewRows=[];$('scalePreviewArea').innerHTML='';$('xlsxFile').value='';
  await Promise.all([loadSummary(),loadRecords()]);
 }catch(e){toast(e.message)}
 finally{btn.disabled=false;btn.textContent='بازسازی دیتابیس و ثبت خلاصه'}
}
async function downloadTemplate(){try{const b=await api('/api/import/weight-template-xlsx');downloadBlob(b,'قالب-ورود-باسکول.xlsx')}catch(e){toast(e.message)}}
function downloadBlob(b,name){const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
async function importXlsx(){const f=$('xlsxFile').files[0];if(!f){toast('ابتدا فایل صفحه‌گسترده را انتخاب کنید.');return}try{const fd=new FormData();fd.append('file',f);const r=await fetchWithTimeout('/api/import/weight-xlsx',{method:'POST',headers:{Authorization:'Bearer '+token},body:fd},60000);const x=await r.json();if(!r.ok)throw new Error((x.errors||[x.message||'خطا در ورود فایل']).join(' | '));toast('ثبت گروهی موفق؛ تعداد ردیف: '+fmt(x.imported)+' | وزن: '+fmt(x.totalWeight));$('xlsxFile').value='';await loadSummary()}catch(e){toast(e.message)}}
(async function startApp(){
 // Preview access is checked before database readiness: the status endpoint is intentionally DB-independent.
 let previewEnabled=false;
 for(let attempt=0;attempt<3;attempt++){
  try{
   const status=await fetchWithTimeout('/api/auth/preview-status',{cache:'no-store'},12000);
   if(status.ok){const mode=await status.json();previewEnabled=mode.enabled===true;break;}
  }catch{}
  if(attempt<2)await wait(800*(attempt+1));
 }
 if(previewEnabled){
  token='';currentUserRole='Manager';
  showShell('کاربر آزمایشی','Manager');
  void boot();
  return;
 }
 if(token){
  try{const payload=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));currentUserRole=currentUserRole||payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role']||payload.role||'';}catch{}
  showShell(localStorage.getItem('irp_user')||'کاربر',currentUserRole);boot();
 }
})();
// Restore any unsubmitted form values saved immediately before an update.
restoreUpdateFormDrafts();
if(localStorage.getItem(ARYA_UPDATE_DRAFT_KEY)&&document.body){
 const updateDraftObserver=new MutationObserver(()=>{
  restoreUpdateFormDrafts();
  if(!localStorage.getItem(ARYA_UPDATE_DRAFT_KEY))updateDraftObserver.disconnect();
 });
 updateDraftObserver.observe(document.body,{childList:true,subtree:true});
}

