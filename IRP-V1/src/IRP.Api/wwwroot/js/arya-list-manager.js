/* وضعیت مرحله B: عملیات افزودن، ویرایش درجا، غیرفعال‌سازی و بازیابی گزینه‌ها از مسیر API و PostgreSQL انجام می‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است. */

/* وضعیت: مدیر فهرست‌های آریا برای پله، دسته‌بندی، نگاشت مبنا، سوخت، دستگاه و پیمانکار؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
const aryaListManager={
 canManage:()=>['Admin','Manager'].includes(currentUserRole),
 error:e=>toast(e?.message||'عملیات فهرست انجام نشد.'),
 async load(key,filter=''){
  let rows=[];
  if(key==='pellas'){rows=await api('/api/pellas');pellas=rows;}
  else if(key.startsWith('base-categories')){rows=await api('/api/base-categories');baseCategories=rows;}
  else if(key==='base-mappings'){rows=await api('/api/base-mappings');baseMappings=rows;}
  else if(key==='fuel-types')rows=await api('/api/fuel/types/manage');
  else if(key==='devices'||key==='devices-all'){rows=await api('/api/devices');devices=rows;}
  else if(key==='contractors'){rows=await api('/api/contractors');contractors=rows;}
  const items=rows.map(x=>{
   if(key==='pellas'||key.startsWith('base-categories')||key==='fuel-types')return {...x,value:key==='base-categories-id'?x.id:x.name,label:x.name,disabled:!x.isActive,canEdit:true,canDelete:!!x.isActive,canRestore:!x.isActive};
   if(key==='devices'||key==='devices-all')return {...x,value:x.code,label:x.code+' — '+(x.name||x.code)+(x.isActive===false?' (غیرفعال)':''),disabled:key==='devices'&&x.isActive===false,canEdit:true,canDelete:x.canDelete===true,canRestore:x.isActive===false};
   if(key==='contractors')return {...x,value:x.id,label:x.name+(x.isActive===false?' (غیرفعال)':''),disabled:x.isActive===false,canEdit:true,canDelete:x.canDelete===true,canRestore:x.isActive===false};
   return {...x,value:x.id,label:x.cargoType+' — '+x.pella+' — '+(x.baseCategoryName||x.baseName||'بدون دسته‌بندی'),canEdit:true,canDelete:true};
  });
  // جستجو فقط در لایه نمایش کنترل انجام می‌شود؛ مجموعه گزینه‌های native همیشه کامل می‌ماند.
  return items;
 },
 async refresh(key){
  if(key==='pellas')await loadPellas();
  else if(key.startsWith('base-categories'))await loadBaseCategories();
  else if(key==='base-mappings')await loadBaseMappings();
  else if(key==='fuel-types')await loadFuelTypes();
  else if(key==='devices'||key==='devices-all')await loadDevices();
  else if(key==='contractors')await loadContractors();
  await window.AryaControls?.refreshLists(key);
 },
 async add(key,initialName=''){
  if(!this.canManage())throw new Error('سطح دسترسی برای افزودن کافی نیست.');
  if(key==='devices'||key==='devices-all'){quickAdd('devices');return}
  if(key==='contractors'){quickAdd('contractors');return}
  if(key==='base-mappings'){await this.refresh('pellas');await this.refresh('base-categories-name');quickAdd('reports');return}
  const normalizedKey=key.startsWith('base-categories')?'base-categories':key;
  const labels={'pellas':'نام پله جدید','base-categories':'نام دسته‌بندی جدید','fuel-types':'نام نوع سوخت جدید'};
  const name=String(initialName||'').trim()||await aryaDialog('prompt',labels[normalizedKey]||'نام مورد جدید را وارد کنید:');
  if(name===null)return;
  if(!name.trim())throw new Error('نام نمی‌تواند خالی باشد.');
  const routes={'pellas':'/api/pellas','base-categories':'/api/base-categories','fuel-types':'/api/fuel/types'};
  await api(routes[normalizedKey],{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:name.trim()})});
  await this.refresh(key);
 },
 async edit(key,item,sourceElement,nextName=null){
  if(!this.canManage())throw new Error('سطح دسترسی برای ویرایش کافی نیست.');
  if(key==='devices'||key==='devices-all'){go('devices');editDevice(item.id);return}
  if(key==='contractors'){go('contractors');editContractor(item.id);return}
  if(key==='base-mappings'){go('reports');assignBaseMapping(item.id);return}
  const name=nextName===null?await aryaDialog('prompt','نام جدید را وارد کنید:',{placeholder:item.name,sourceElement}):String(nextName);
  if(name===null)return;
  if(!name.trim())throw new Error('نام نمی‌تواند خالی باشد.');
  const routes={'pellas':'/api/pellas/','base-categories':'/api/base-categories/','base-categories-id':'/api/base-categories/','base-categories-name':'/api/base-categories/','fuel-types':'/api/fuel/types/'};
  await api(routes[key]+item.id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:name.trim()})});
  await this.refresh(key);
 },
 async remove(key,item,sourceElement){
  if(!this.canManage())throw new Error('سطح دسترسی برای حذف کافی نیست.');
  const label=item.label||item.name||'مورد انتخاب‌شده';
  if(!await aryaDialog('confirm','«'+label+'» حذف یا غیرفعال شود؟',{sourceElement}))return;
  if(key==='pellas'||key.startsWith('base-categories')||key==='fuel-types'){
   const routes={'pellas':'/api/pellas/','base-categories':'/api/base-categories/','base-categories-id':'/api/base-categories/','base-categories-name':'/api/base-categories/','fuel-types':'/api/fuel/types/'};
   await api(routes[key]+item.id+'/status',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({isActive:false})});
  }else if(key==='base-mappings')await api('/api/base-mappings/'+item.id+'?version='+encodeURIComponent(item.version),{method:'DELETE'});
  else if(key==='devices'||key==='devices-all')await api('/api/devices/'+item.id+'?version='+encodeURIComponent(item.version),{method:'DELETE'});
  else if(key==='contractors')await api('/api/contractors/'+item.id+'?version='+encodeURIComponent(item.version),{method:'DELETE'});
  await this.refresh(key);
 },
 async restore(key,item){
  if(!this.canManage())throw new Error('سطح دسترسی برای فعال‌سازی کافی نیست.');
  if(key==='contractors'){go('contractors');$('contractorStatusDate').value=new Date().toISOString().slice(0,10);refreshDateControls();await setContractorStatus(item.id,true);return}
  const routes={'pellas':'/api/pellas/','base-categories':'/api/base-categories/','base-categories-id':'/api/base-categories/','base-categories-name':'/api/base-categories/','fuel-types':'/api/fuel/types/','devices':'/api/devices/','devices-all':'/api/devices/'};
  await api(routes[key]+item.id+'/status',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({isActive:true})});
  await this.refresh(key);
 }
};
const configureAryaLists=()=>{if(window.AryaControls?.configureLists)window.AryaControls.configureLists(aryaListManager);else window.addEventListener('arya-controls-ready',()=>window.AryaControls?.configureLists(aryaListManager),{once:true})};if(document.readyState==='loading')window.addEventListener('DOMContentLoaded',configureAryaLists,{once:true});else configureAryaLists();

