/* وضعیت: هسته مشترک رابط آریا؛ تاریخ‌ها با موتور مستقل سه‌تقویمی مدیریت می‌شوند و به کنترل‌های legacy وابسته نیستند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
/* وضعیت: منطق اصلی رابط کاربری آریا؛ انتقال ساختاری بدون تغییر رفتار. تغییر بعدی نیازمند تأیید مالک پروژه است. */
/* وضعیت مرحله A: فونت پیش‌فرض رابط Kashi است و تنظیم ذخیره‌شدهٔ کاربر بدون تغییر حفظ می‌شود. تغییر این بخش فقط با تأیید مالک پروژه مجاز است. */

'use strict';
let deferredInstallPrompt=null;
let token=localStorage.getItem('irp_token')||'',currentUser='',currentUserRole=localStorage.getItem('irp_role')||'',users=[],editingUserId=null,devices=[],contractors=[],records=[],companySettings=null,baseMappings=[],scaleImportDevices=[];
const appearanceDefaults={mode:'system',skin:'ocean'};
const uiDefaults={font:"'Kashi',Tahoma,Arial,sans-serif",fontSize:14,animation:'slide',speed:240};
let uiPreferences={...uiDefaults};
const appearanceState={mode:localStorage.getItem('irp_theme_mode')||appearanceDefaults.mode,skin:localStorage.getItem('irp_theme_skin')||appearanceDefaults.skin};
const systemThemeQuery=window.matchMedia?window.matchMedia('(prefers-color-scheme: dark)'):null;
function resolveAppearanceMode(){
 if(appearanceState.mode==='dark')return 'dark';
 if(appearanceState.mode==='light')return 'light';
 if(appearanceState.mode==='auto'){const hour=new Date().getHours();return hour>=7&&hour<19?'light':'dark'}
 return systemThemeQuery?.matches?'dark':'light';
}
function applyAppearance(){
 const root=document.documentElement,mode=resolveAppearanceMode();
 root.dataset.theme=mode;root.dataset.skin=appearanceState.skin;
 root.style.colorScheme=mode;
 if(typeof updateTopbarThemeButton==='function')updateTopbarThemeButton();
 const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=mode==='dark'?'#111a28':getComputedStyle(root).getPropertyValue('--navy').trim()||'#101c33';
 document.querySelectorAll('[data-theme-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.themeMode===appearanceState.mode)));
 document.querySelectorAll('[data-quick-theme]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.quickTheme===appearanceState.mode)));
 document.querySelectorAll('[data-skin-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.skinChoice===appearanceState.skin)));
 const help=document.getElementById('themeModeHelp');if(help){const labels={light:'رابط کاربری همیشه با زمینه روشن نمایش داده می‌شود.',dark:'رابط کاربری همیشه با زمینه تاریک نمایش داده می‌شود.',system:'ظاهر برنامه با تنظیم روشن یا تاریک سیستم‌عامل شما هماهنگ می‌شود.',auto:'برنامه بر اساس ساعت محلی دستگاه، از ۷ صبح تا ۷ شب روشن و در ساعات دیگر تاریک می‌شود.'};help.textContent=labels[appearanceState.mode]}
}
function loadUiPreferences(){try{const saved=JSON.parse(localStorage.getItem('irp_ui_preferences')||'{}');uiPreferences={...uiDefaults,...saved}}catch{uiPreferences={...uiDefaults}}applyUiPreferences(true)}
function applyUiPreferences(syncControls=true){const root=document.documentElement;root.style.setProperty('--ui-font',uiPreferences.font);root.style.setProperty('--ui-font-size',uiPreferences.fontSize+'px');root.style.setProperty('--ui-motion-duration',uiPreferences.speed+'ms');root.dataset.motion=uiPreferences.animation;if(syncControls){if($('uiFontFamily'))$('uiFontFamily').value=uiPreferences.font;if($('uiFontSize'))$('uiFontSize').value=String(uiPreferences.fontSize);if($('uiAnimationStyle'))$('uiAnimationStyle').value=uiPreferences.animation;if($('uiAnimationSpeed'))$('uiAnimationSpeed').value=String(uiPreferences.speed)}}
function readUiPreferences(){return {font:$('uiFontFamily').value,fontSize:Number($('uiFontSize').value),animation:$('uiAnimationStyle').value,speed:Number($('uiAnimationSpeed').value)}}
function restoreUiPreferences(value){uiPreferences={...value};localStorage.setItem('irp_ui_preferences',JSON.stringify(uiPreferences));applyUiPreferences(true)}
function saveUiPreferences(){const before={...uiPreferences},next=readUiPreferences();if(JSON.stringify(before)===JSON.stringify(next))return;uiPreferences=next;localStorage.setItem('irp_ui_preferences',JSON.stringify(uiPreferences));applyUiPreferences(false);queueSettingsUndo('تنظیمات ظاهری',()=>restoreUiPreferences(before));}
function resetUiPreferences(){const before={...uiPreferences};restoreUiPreferences(uiDefaults);queueSettingsUndo('تنظیمات ظاهری',()=>restoreUiPreferences(before));}
function restoreAppearanceState(value){appearanceState.mode=value.mode;appearanceState.skin=value.skin;localStorage.setItem('irp_theme_mode',value.mode);localStorage.setItem('irp_theme_skin',value.skin);applyAppearance()}
function setAppearanceMode(mode){if(!['light','dark','system','auto'].includes(mode)||appearanceState.mode===mode)return;const before={...appearanceState};appearanceState.mode=mode;localStorage.setItem('irp_theme_mode',mode);applyAppearance();queueSettingsUndo('حالت نمایش',()=>restoreAppearanceState(before))}
function setAppearanceSkin(skin){if(!['ocean','emerald','violet','amber','rose','graphite'].includes(skin)||appearanceState.skin===skin)return;const before={...appearanceState};appearanceState.skin=skin;localStorage.setItem('irp_theme_skin',skin);applyAppearance();queueSettingsUndo('رنگ‌بندی پوسته',()=>restoreAppearanceState(before))}
function resetAppearance(){const before={...appearanceState};restoreAppearanceState({mode:'system',skin:'ocean'});queueSettingsUndo('پوسته',()=>restoreAppearanceState(before))}
document.querySelectorAll('[data-theme-mode]').forEach(b=>b.addEventListener('click',()=>setAppearanceMode(b.dataset.themeMode)));
document.querySelectorAll('[data-quick-theme]').forEach(b=>b.addEventListener('click',()=>setAppearanceMode(b.dataset.quickTheme)));
document.querySelectorAll('[data-skin-choice]').forEach(b=>b.addEventListener('click',()=>setAppearanceSkin(b.dataset.skinChoice)));
if(systemThemeQuery){const onSystemThemeChange=()=>{if(appearanceState.mode==='system')applyAppearance()};if(systemThemeQuery.addEventListener)systemThemeQuery.addEventListener('change',onSystemThemeChange);else if(systemThemeQuery.addListener)systemThemeQuery.addListener(onSystemThemeChange)}
applyAppearance();
if(appearanceState.mode==='auto')setInterval(()=>{if(appearanceState.mode==='auto')applyAppearance()},60000);
class FormBase{
 constructor(form){this.form=form;if(!form)return;form.classList.add('irp-form-base');form.dataset.formBase='true';form.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="range"]):not([type="submit"]):not([type="button"]),select,textarea').forEach(control=>control.classList.add('irp-form-control'));form.querySelectorAll('button,input[type="submit"]').forEach(button=>button.classList.add('irp-form-button'));form.querySelectorAll('.date-control').forEach(control=>control.classList.add('irp-date-control'));form.querySelectorAll('button[type="submit"],input[type="submit"]').forEach(button=>button.classList.add('irp-form-submit'));}
 static enhance(form){if(!form||form.dataset.formBase==='true')return form;return new this(form)}
 static enhanceAll(root=document){root.querySelectorAll('form').forEach(form=>{const C=['weightForm','hoursForm','fuelForm'].includes(form.id)?OperationForm:FormBase;C.enhance(form)})}
 static create({id,fields=[],submitText='ذخیره'}) {
  const form=document.createElement('form');if(id)form.id=id;form.className='irp-form-base';
  const grid=document.createElement('div');grid.className='form-grid';
  for(const field of fields){
   const wrap=document.createElement('div');wrap.className='field';
   const label=document.createElement('label');label.textContent=field.label||field.name||'';wrap.appendChild(label);
   let input;
   if(field.type==='select'){input=document.createElement('select');for(const option of field.options||[]){const item=document.createElement('option');item.value=option.value;item.textContent=option.label;input.appendChild(item)}}
   else{input=document.createElement('input');input.type=field.type||'text';input.dataset.aryaType=input.type==='number'?(field.step&&field.step!=='1'?'decimal':'integer'):['password','search','email','tel','url'].includes(input.type)?input.type:'text';if(field.step)input.step=field.step;if(field.min!==undefined)input.min=field.min}
   input.name=field.name||'';input.required=!!field.required;if(field.placeholder)input.placeholder=field.placeholder;wrap.appendChild(input);grid.appendChild(wrap);
  }
  form.appendChild(grid);const actions=document.createElement('div');actions.className='form-actions';
  const submit=document.createElement('button');submit.type='submit';submit.className='btn irp-form-submit';submit.textContent=submitText;actions.appendChild(submit);form.appendChild(actions);
  FormBase.enhance(form);return form;
 }
}
class OperationForm extends FormBase{
 constructor(form){super(form);if(form)form.dataset.formFamily='operation'}
}
const $=id=>document.getElementById(id);
function postDesktopUpdateSettings(){
 if(!window.chrome?.webview)return;
 const payload={type:'arya-update-settings',enabled:$('updateAutoEnabled')?.checked??true,startTime:$('updateStartTime')?.value||'02:00',endTime:$('updateEndTime')?.value||'05:00',intervalMinutes:Number($('updateIntervalMinutes')?.value||60)};
 window.chrome.webview.postMessage(payload);
 const state=$('desktopUpdateState');if(state)state.textContent='تنظیمات ذخیره شد.';
}
function requestDesktopUpdateCheck(){
 if(window.chrome?.webview){window.chrome.webview.postMessage({type:'arya-check-updates'});const state=$('desktopUpdateState');if(state)state.textContent='درخواست بررسی ارسال شد؛ جزئیات دریافت در نوار وضعیت پایین برنامه نمایش داده می‌شود.';toast('درخواست بررسی به‌روزرسانی ارسال شد.')}
 else{openSettingsDetail('updates');toast('بررسی به‌روزرسانی در نسخه دسکتاپ در دسترس است.')}
}
const ARYA_UPDATE_DRAFT_KEY='arya_update_form_draft_v1';
function updateDraftControlKey(el,index){return index+'|'+el.tagName+'|'+(el.id||'')+'|'+(el.name||'')}
function snapshotUpdateFormDrafts(){
 const controls=[...document.querySelectorAll('input,textarea,select,arya-combobox')];
 const entries=controls.map((el,index)=>{
  const type=(el.type||'').toLowerCase();
  if(['password','file','hidden','submit','button','reset','image'].includes(type))return null;
  let value;
  if(el instanceof HTMLInputElement&&(type==='checkbox'||type==='radio'))value=el.checked;
  else if(el instanceof HTMLSelectElement&&el.multiple)value=[...el.selectedOptions].map(option=>option.value);
  else value=el.value;
  return {key:updateDraftControlKey(el,index),tag:el.tagName,type,value};
 }).filter(Boolean);
 const snapshot={savedAt:Date.now(),entries};
 const serialized=JSON.stringify(snapshot);
 if(serialized.length>4_000_000)throw new Error('حجم اطلاعات فرم‌های باز بیش از ظرفیت ذخیره امن است؛ ابتدا فرم‌ها را ثبت کنید.');
 localStorage.setItem(ARYA_UPDATE_DRAFT_KEY,serialized);
}
let aryaUpdateDraftSnapshot=null;
const aryaUpdateDraftRestored=new Set();
function restoreUpdateFormDrafts(){
 if(!aryaUpdateDraftSnapshot){
  try{aryaUpdateDraftSnapshot=JSON.parse(localStorage.getItem(ARYA_UPDATE_DRAFT_KEY)||'null')}catch{localStorage.removeItem(ARYA_UPDATE_DRAFT_KEY);return}
  if(!aryaUpdateDraftSnapshot||!Array.isArray(aryaUpdateDraftSnapshot.entries))return;
  if(Date.now()-Number(aryaUpdateDraftSnapshot.savedAt||0)>7*24*60*60*1000){localStorage.removeItem(ARYA_UPDATE_DRAFT_KEY);aryaUpdateDraftSnapshot=null;return}
 }
 const controls=[...document.querySelectorAll('input,textarea,select,arya-combobox')];
 for(let index=0;index<controls.length;index++){
  const el=controls[index],key=updateDraftControlKey(el,index);
  const entry=aryaUpdateDraftSnapshot.entries.find(item=>item.key===key);
  if(!entry||aryaUpdateDraftRestored.has(key)||entry.tag!==el.tagName)continue;
  if(el instanceof HTMLInputElement&&(entry.type==='checkbox'||entry.type==='radio'))el.checked=!!entry.value;
  else if(el instanceof HTMLSelectElement&&el.multiple&&Array.isArray(entry.value)){
   const selected=new Set(entry.value);[...el.options].forEach(option=>option.selected=selected.has(option.value));
  }else if('value' in el)el.value=entry.value??'';
  aryaUpdateDraftRestored.add(key);
  el.dispatchEvent(new Event('input',{bubbles:true}));
  el.dispatchEvent(new Event('change',{bubbles:true}));
 }
 if(aryaUpdateDraftRestored.size>=aryaUpdateDraftSnapshot.entries.length){
  localStorage.removeItem(ARYA_UPDATE_DRAFT_KEY);
  aryaUpdateDraftSnapshot=null;
  aryaUpdateDraftRestored.clear();
 }
}
async function getOfflineQueueStatusForUpdate(){
 if(!('serviceWorker' in navigator))return {queued:0,failed:0};
 const registration=await navigator.serviceWorker.getRegistration();
 const worker=navigator.serviceWorker.controller||registration?.active;
 if(!worker)throw new Error('وضعیت صف عملیات آفلاین قابل بررسی نیست؛ صفحه را یک‌بار بازخوانی و دوباره تلاش کنید.');
 return await new Promise((resolve,reject)=>{
  const channel=new MessageChannel();
  const timeout=setTimeout(()=>{channel.port1.close();reject(new Error('پاسخ صف عملیات آفلاین دریافت نشد.'))},5000);
  channel.port1.onmessage=event=>{clearTimeout(timeout);channel.port1.close();resolve(event.data||{})};
  try{worker.postMessage({type:'GET_QUEUE_STATUS'},[channel.port2])}
  catch(error){clearTimeout(timeout);channel.port1.close();reject(error)}
 });
}
if(window.chrome?.webview){
 const updatePanel=$('desktopUpdateSettings');if(updatePanel)updatePanel.hidden=false;
 window.chrome.webview.addEventListener('message',event=>{
  const data=event.data;if(data?.type!=='arya-update-preferences')return;
  $('updateAutoEnabled').checked=!!data.enabled;$('updateStartTime').value=data.startTime||'02:00';$('updateEndTime').value=data.endTime||'05:00';$('updateIntervalMinutes').value=String(data.intervalMinutes||60);
  const state=$('desktopUpdateState');if(state)state.textContent=data.enabled?'به‌روزرسانی خودکار فعال است.':'به‌روزرسانی خودکار غیرفعال است.';
 });
 window.chrome.webview.addEventListener('message',event=>{
  if(event.data?.type!=='arya-cancel-update-preparation')return;
  aryaPreparingForUpdate=false;
  if(document.body)document.body.inert=false;
  delete document.documentElement.dataset.updatePreparing;
 });
 window.chrome.webview.addEventListener('message',async event=>{
  if(event.data?.type!=='arya-prepare-update')return;
  aryaPreparingForUpdate=true;
  document.documentElement.dataset.updatePreparing='true';
  if(document.body)document.body.inert=true;
  try{
   const queueStatus=await getOfflineQueueStatusForUpdate();
   const queued=Number(queueStatus.queued||0),failed=Number(queueStatus.failed||0);
   if(queued>0||failed>0)throw new Error('برای جلوگیری از ازدست‌رفتن اطلاعات، ابتدا عملیات آفلاین را همگام‌سازی و موارد ناموفق را بررسی کنید. در صف: '+queued+'، ناموفق: '+failed);
   const deadline=Date.now()+60000;
   while(apiInFlight>0&&Date.now()<deadline)await wait(100);
   if(apiInFlight>0)throw new Error('عملیات ذخیره‌سازی هنوز کامل نشده است.');
   // Preserve open, unsubmitted form values locally before the desktop closes.
   snapshotUpdateFormDrafts();
   // Browser storage writes are synchronous; pending API writes have now received their server responses.
   localStorage.setItem('arya_update_last_prepare',new Date().toISOString());
   window.chrome.webview.postMessage({type:'arya-update-ready',ok:true});
  }catch(error){
   aryaPreparingForUpdate=false;
   if(document.body)document.body.inert=false;
   delete document.documentElement.dataset.updatePreparing;
   window.chrome.webview.postMessage({type:'arya-update-ready',ok:false,error:String(error?.message||error)});
  }
 });
 ['updateAutoEnabled','updateStartTime','updateEndTime','updateIntervalMinutes'].forEach(id=>$(id)?.addEventListener('change',postDesktopUpdateSettings));
}else{const info=$('webUpdateInfo');if(info)info.hidden=false;}

/* وضعیت: گزینه‌های واحد پول پیش و پس از ارتقای arya-select به‌صورت سازگار تنظیم می‌شوند. */
function normalizeCurrencyOptions(){
 const el=$('settingCurrency');if(!el)return;
 el.setAttribute('lang','fa');el.setAttribute('dir','rtl');el.setAttribute('translate','no');
 const labels=['\\u0631\\u06cc\\u0627\\u0644','\\u062a\\u0648\\u0645\\u0627\\u0646'];
 const values=['rial','toman'];
 const getOptions=()=>{
  const options=el.options;
  return options&&typeof options.length==='number'
   ?Array.from(options)
   :Array.from(el.querySelectorAll(':scope > option'));
 };
 values.forEach((value,i)=>{
  let option=getOptions()[i];
  if(!option){
   option=document.createElement('option');
   if(typeof el.add==='function')el.add(option);
   else el.append(option);
   option=getOptions()[i]||option;
  }
  option.value=value;
  option.textContent=labels[i];
  option.setAttribute?.('lang','fa');
  option.setAttribute?.('translate','no');
 });
 while(getOptions().length>2){
  if(el.options&&typeof el.remove==='function')el.remove(2);
  else getOptions()[2]?.remove();
 }
}
normalizeCurrencyOptions();
loadUiPreferences();
const numberFormatter=new Intl.NumberFormat('fa-IR-u-nu-arabext',{useGrouping:true,maximumFractionDigits:2});
const fmt=v=>numberFormatter.format(Number(v||0));
function dashboardChangeText(value){if(value===null||value===undefined||!Number.isFinite(Number(value)))return 'مبنای مقایسه موجود نیست';const n=Number(value);return (n>0?'▲ ':n<0?'▼ ':'● ')+fmt(Math.abs(n))+'٪ نسبت به بازه قبل'}
function setDashboardChange(id,value){const el=$(id);if(!el)return;el.textContent=dashboardChangeText(value);el.className='arya-kpi-change '+(value===null||value===undefined?'neutral':Number(value)>0?'positive':Number(value)<0?'negative':'neutral')}
const fmtMoney=v=>numberFormatter.format((companySettings?.currencyUnit==='toman'?Number(v||0)/10:Number(v||0)));
const fmtWeight=v=>fmt(companySettings?.weightUnit==='kg'?Number(v||0)*1000:Number(v||0));
const weightUnit=()=>companySettings?.weightUnit==='kg'?'کیلوگرم':'تن';
const moneyUnit=()=>String(companySettings?.currencyUnit||'rial').toLowerCase()==='toman'?'تومان':'ریال';
/* وضعیت: موتور تاریخ آریا سه تقویم شمسی، میلادی و قمری ام‌القری را با مقدار داخلی ISO مدیریت می‌کند؛ قرارداد ورودی‌ها و hidden fieldها حفظ شده است. تغییر بعدی این بخش نیازمند تأیید مالک پروژه است. */
/* وضعیت: تنظیمات تقویم از طریق آداپتور مستقل تاریخ تزریق می‌شود؛ موتور تبدیل و کنترل popup در ماژول arya-calendar-picker نگهداری می‌شود. تغییر این پل نیازمند تأیید مالک پروژه است. */
window.AryaCalendarSettings=()=>companySettings?.calendarType;
const dateFmt=(iso,options={})=>{
 if(!iso)return '';
 const dateOnly=String(iso).length===10;
 const date=dateOnly?new Date(String(iso)+'T00:00:00Z'):new Date(iso);
 if(!Number.isFinite(date.getTime()))return '';
 return new Intl.DateTimeFormat('fa-IR-u-nu-arabext',{
  calendar:window.AryaDateAdapter?.currentCalendar?.()||'persian',
  ...options,
  ...(dateOnly?{timeZone:'UTC'}:{})
 }).format(date);
};
function jalaliInputValue(iso){return window.AryaDateAdapter?.format(iso)||''}
window.refreshDateControls();
FormBase.enhanceAll();
const formBaseObserver=new MutationObserver(changes=>changes.forEach(change=>change.addedNodes.forEach(node=>{
 if(node.nodeType!==1)return;
 if(node.matches?.('form'))FormBase.enhance(node);else FormBase.enhanceAll(node);
})));
formBaseObserver.observe(document.body,{childList:true,subtree:true});
document.addEventListener('submit',e=>{const missing=[...e.target.querySelectorAll('[data-date-required="true"]')].find(x=>!x.value);if(missing){e.preventDefault();e.stopImmediatePropagation();document.querySelector('[data-date-key="'+missing.dataset.dateValue+'"]')?.focus();toast('لطفاً تاریخ را انتخاب کنید.')}},true);

let apiInFlight=0;
let aryaPreparingForUpdate=false;
