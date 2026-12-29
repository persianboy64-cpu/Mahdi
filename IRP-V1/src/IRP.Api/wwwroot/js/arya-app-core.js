/* وضعیت: هسته مشترک رابط؛ parsing تاریخ فقط از parser واحد controls/date.js انجام می‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است. */
/* وضعیت: منطق اصلی رابط کاربری آریا؛ انتقال ساختاری بدون تغییر رفتار. تغییر بعدی نیازمند تأیید مالک پروژه است. */

'use strict';
let deferredInstallPrompt=null;
let token=localStorage.getItem('irp_token')||'',currentUser='',currentUserRole=localStorage.getItem('irp_role')||'',users=[],editingUserId=null,devices=[],contractors=[],records=[],companySettings=null,baseMappings=[],scaleImportDevices=[];
const appearanceDefaults={mode:'system',skin:'ocean'};
const uiDefaults={font:'Tahoma,Arial,sans-serif',fontSize:14,animation:'slide',speed:240};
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
const calendarName=()=>companySettings?.calendarType==='gregorian'?'gregory':companySettings?.calendarType==='hijri'?'islamic-umalqura':'persian';

const dateFmt=(iso,options={})=>{if(!iso)return '';const d=new Date(iso.length===10?iso+'T00:00:00':iso);return new Intl.DateTimeFormat('fa-IR-u-nu-arabext',{calendar:calendarName(),...options}).format(d)};
const dateLocale=()=>'fa-IR-u-nu-arabext';
const calendarFormatter=()=>new Intl.DateTimeFormat('en-US-u-ca-'+calendarName()+'-nu-latn',{year:'numeric',month:'numeric',day:'numeric'});
const getCalendarParts=d=>{const p=calendarFormatter().formatToParts(d);return {year:Number(p.find(x=>x.type==='year')?.value),month:Number(p.find(x=>x.type==='month')?.value),day:Number(p.find(x=>x.type==='day')?.value)}};
const toIsoDate=d=>d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0');
const fromIsoDate=s=>{const p=String(s||'').split('-').map(Number);return p.length===3&&p.every(Number.isFinite)?new Date(Date.UTC(p[0],p[1]-1,p[2])):new Date()};
const localTodayIso=()=>{const d=new Date();return toIsoDate(new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())))};
const datePopup=$('datePickerPopup')||(()=>{
 const popup=document.createElement('div');
 popup.id='datePickerPopup';
 popup.className='date-picker-popup hidden';
 popup.setAttribute('role','dialog');
 popup.setAttribute('aria-label','انتخاب تاریخ');
 (document.body||document.documentElement).appendChild(popup);
 return popup;
})();function ensureDatePopup(){if(!datePopup.isConnected)(document.body||document.documentElement).appendChild(datePopup);return datePopup}let activeDateInput=null,activeDateMonth=null;
/* وضعیت: همگام‌سازی مقدار تاریخ برنامه‌ای، اعتبارسنجی سفارشی DatePicker را نیز تازه می‌کند؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
function refreshDateControls(){
 document.querySelectorAll('.date-display').forEach(input=>{
  const hidden=document.querySelector('[data-date-value="'+input.dataset.dateKey+'"]');
  if(hidden?.value){
   input.value=jalaliInputValue(hidden.value);
   input.dispatchEvent(new Event('change',{bubbles:true}));
  }else if(!input.matches(':focus'))input.value='';
 });
 ensureDatePopup().classList.add('hidden')
}
function jalaliInputValue(iso){const p=getCalendarParts(fromIsoDate(iso));return [p.year,p.month,p.day].map(x=>String(x).padStart(2,'0')).join('/')}
function parseConfiguredCalendarDate(value){
 const raw=String(value??'').replace(/[۰-۹٠-٩]/g,c=>{const n=c.charCodeAt(0);return String(n>=0x660&&n<=0x669?n-0x660:n-0x6f0)}).replace(/[\s\u200e\u200f]/g,'');
 if(!raw)return null;

 let year,month,day;
 if(/^\d{8}$/.test(raw)){year=Number(raw.slice(0,4));month=Number(raw.slice(4,6));day=Number(raw.slice(6,8))}
 else{
  const parts=raw.split(/[\/.-]/);
  if(parts.length<1||parts.length>3||parts.some(part=>!/^\d{1,4}$/.test(part)))return null;
  const current=getCalendarParts(fromIsoDate(localTodayIso()));
  if(parts.length===1){year=current.year;month=current.month;day=Number(parts[0])}
  else if(parts.length===2){year=current.year;day=Number(parts[0]);month=Number(parts[1])}
  else if(parts[0].length===4){year=Number(parts[0]);month=Number(parts[1]);day=Number(parts[2])}
  else{day=Number(parts[0]);month=Number(parts[1]);year=parts[2].length===2?1400+Number(parts[2]):Number(parts[2])}
 }
 if(![year,month,day].every(Number.isInteger)||year<1||month<1||month>12||day<1||day>31)return null;
 const iso=calendarDateToIso(year,month,day);
 if(!iso)return null;
 const actual=getCalendarParts(fromIsoDate(iso));
 return actual.year===year&&actual.month===month&&actual.day===day?iso:null;
}
function commitManualDateInput(input){
 const hidden=document.querySelector('[data-date-value="'+input.dataset.dateKey+'"]'),raw=input.value.trim();
 if(!raw){input.setCustomValidity('');if(hidden&&hidden.value){hidden.value='';hidden.dispatchEvent(new Event('change',{bubbles:true}))}return true}
 const iso=parseConfiguredCalendarDate(raw);
 if(!iso){input.setCustomValidity('تاریخ معتبر نیست؛ نمونه: ۱۴۰۵/۰۱/۰۱');input.reportValidity();return false}
 input.setCustomValidity('');input.value=jalaliInputValue(iso);
 if(hidden&&hidden.value!==iso){hidden.value=iso;hidden.dispatchEvent(new Event('change',{bubbles:true}))}
 return true
}

/* وضعیت: پل اتصال DatePicker به موتور تقویم آریا؛ منطق تقویم در میزبان باقی می‌ماند. */
window.AryaDateAdapter={parse:parseConfiguredCalendarDate,format:jalaliInputValue,commit:commitManualDateInput,step(input,delta){const hidden=document.querySelector('[data-date-value="'+input.dataset.dateKey+'"]');const iso=hidden?.value||parseConfiguredCalendarDate(input.value);if(!iso)return null;const date=fromIsoDate(iso);date.setUTCDate(date.getUTCDate()+delta);const next=toIsoDate(date);if(hidden&&hidden.value!==next){hidden.value=next;hidden.dispatchEvent(new Event('change',{bubbles:true}))}return jalaliInputValue(next)}};

function monthBounds(anchor){const target=getCalendarParts(anchor);let first=null,last=null;for(let n=-40;n<=40;n++){const d=new Date(anchor.getTime()+n*86400000),p=getCalendarParts(d);if(p.year===target.year&&p.month===target.month){if(!first)first=d;last=d}}return {first,last}}
function calendarDateToIso(year,month,day){const calendar=calendarName(),gregorianYear=calendar==='gregory'?year:calendar==='islamic-umalqura'?Math.floor(year*.970224+621.5774):year+621,guess=new Date(Date.UTC(gregorianYear,month-1,Math.min(day,28)));for(let n=-370;n<=370;n++){const d=new Date(guess.getTime()+n*86400000),p=getCalendarParts(d);if(p.year===year&&p.month===month&&p.day===day)return toIsoDate(d)}return null}
function calendarMonthStart(year,month){const iso=calendarDateToIso(year,month,1);return iso?fromIsoDate(iso):new Date(Date.UTC(year+621,month-1,1))}
function renderDatePicker(){if(!activeDateInput||!activeDateMonth)return;ensureDatePopup();const bounds=monthBounds(activeDateMonth),solar=calendarName()!=='gregory',title=new Intl.DateTimeFormat('fa-IR-u-ca-'+calendarName()+'-nu-arabext',{month:'long',year:'numeric'}).format(activeDateMonth),week=solar?['ش','ی','د','س','چ','پ','ج']:['ی','د','س','چ','پ','ج','ش'],offset=solar?(bounds.first.getUTCDay()+1)%7:bounds.first.getUTCDay(),count=Math.round((bounds.last-bounds.first)/86400000)+1,hidden=document.querySelector('[data-date-value="'+activeDateInput.dataset.dateKey+'"]'),selected=hidden?.value||'',today=localTodayIso();let cells='';for(let i=0;i<42;i++){const day=i-offset+1;if(day<1||day>count){cells+='<button type="button" class="date-picker-day empty" tabindex="-1"></button>';continue}const d=new Date(bounds.first.getTime()+(day-1)*86400000),iso=toIsoDate(d),p=getCalendarParts(d),cls='date-picker-day'+(iso===selected?' selected':'')+(iso===today?' today':'');cells+='<button type="button" class="'+cls+'" data-date-iso="'+iso+'">'+new Intl.NumberFormat(dateLocale()).format(p.day)+'</button>'}const current=getCalendarParts(activeDateMonth),years=Array.from({length:31},(_,i)=>current.year+15-i);datePopup.innerHTML='<div class="date-picker-head"><button type="button" data-date-nav="-1" aria-label="ماه قبل">‹</button><select class="date-picker-month" data-mc-internal aria-label="انتخاب ماه">'+Array.from({length:12},(_,i)=>'<option value="'+(i+1)+'" '+(i+1===current.month?'selected':'')+'>'+aryaMonthNames[i]+'</option>').join('')+'</select><select class="date-picker-year" data-mc-internal aria-label="انتخاب سال">'+years.map(y=>'<option value="'+y+'" '+(y===current.year?'selected':'')+'>'+new Intl.NumberFormat(dateLocale(),{useGrouping:false}).format(y)+'</option>').join('')+'</select><button type="button" data-date-nav="1" aria-label="ماه بعد">›</button></div><div class="date-picker-grid">'+week.map(x=>'<span class="date-picker-weekday">'+x+'</span>').join('')+cells+'</div><div class="date-picker-foot"><button type="button" data-date-today>امروز</button><button type="button" data-date-clear>پاک کردن</button></div>';datePopup.querySelectorAll('[data-date-nav]').forEach(b=>b.addEventListener('click',()=>{activeDateMonth=new Date(activeDateMonth.getTime()+Number(b.dataset.dateNav)*20*86400000);renderDatePicker()}));datePopup.querySelector('.date-picker-month').addEventListener('change',e=>{activeDateMonth=calendarMonthStart(current.year,Number(e.target.value));renderDatePicker()});datePopup.querySelector('.date-picker-year').addEventListener('change',e=>{activeDateMonth=calendarMonthStart(Number(e.target.value),current.month);renderDatePicker()});datePopup.querySelectorAll('[data-date-iso]').forEach(b=>b.addEventListener('click',()=>selectDate(b.dataset.dateIso)));datePopup.querySelector('[data-date-today]').addEventListener('click',()=>selectDate(today));datePopup.querySelector('[data-date-clear]').addEventListener('click',()=>selectDate(''));datePopup.classList.remove('hidden');const rect=activeDateInput.getBoundingClientRect(),popupHeight=datePopup.offsetHeight,popupWidth=datePopup.offsetWidth,top=rect.bottom+6+popupHeight>window.innerHeight?Math.max(8,rect.top-popupHeight-6):rect.bottom+6,left=Math.max(8,Math.min(window.innerWidth-popupWidth-8,rect.left));datePopup.style.top=top+'px';datePopup.style.left=left+'px'}
function selectDate(iso){const hidden=document.querySelector('[data-date-value="'+activeDateInput.dataset.dateKey+'"]');if(hidden){hidden.value=iso;hidden.dispatchEvent(new Event('change',{bubbles:true}))}activeDateInput.value=iso?jalaliInputValue(iso):'';datePopup.classList.add('hidden');activeDateInput=null}
/* وضعیت: L3 ـ تقویم اصلی باید رنگ‌های محاسبه‌شدهٔ میزبان را روی Popup متصل‌شده به body اعمال کند؛ تغییر بعدی فقط با تأیید مالک پروژه. */
function openDatePicker(input){activeDateInput=input;const theme=getComputedStyle(input),bg=theme.getPropertyValue('--arya-control-bg').trim(),ink=theme.getPropertyValue('--arya-control-ink').trim(),border=theme.getPropertyValue('--arya-control-border').trim();if(bg)datePopup.style.backgroundColor=bg;if(ink)datePopup.style.color=ink;if(border)datePopup.style.borderColor=border;const hidden=document.querySelector('[data-date-value="'+input.dataset.dateKey+'"]');activeDateMonth=hidden?.value?fromIsoDate(hidden.value):fromIsoDate(localTodayIso());renderDatePicker()}
document.querySelectorAll('.date-display').forEach(input=>{input.removeAttribute('readonly');input.setAttribute('inputmode','numeric');input.setAttribute('placeholder','۱۴۰۵/۰۱/۰۱');const wrap=input.parentElement;if(!wrap.querySelector('.date-open-btn')){const btn=document.createElement('button');btn.type='button';btn.className='date-open-btn';btn.textContent='▦';btn.setAttribute('aria-label','باز کردن تقویم');btn.addEventListener('click',()=>openDatePicker(input));wrap.appendChild(btn)}input.addEventListener('click',()=>openDatePicker(input));input.addEventListener('change',()=>commitManualDateInput(input));input.addEventListener('blur',()=>commitManualDateInput(input))});
document.addEventListener('pointerdown',e=>{if(!datePopup.contains(e.target)&&!e.target.closest('.date-display'))datePopup.classList.add('hidden')});
window.addEventListener('resize',()=>{if(!datePopup.classList.contains('hidden'))renderDatePicker()});
document.querySelectorAll('form').forEach(form=>form.addEventListener('reset',()=>setTimeout(refreshDateControls,0)));
FormBase.enhanceAll();
const formBaseObserver=new MutationObserver(changes=>changes.forEach(change=>change.addedNodes.forEach(node=>{
 if(node.nodeType!==1)return;
 if(node.matches?.('form'))FormBase.enhance(node);else FormBase.enhanceAll(node);
})));
formBaseObserver.observe(document.body,{childList:true,subtree:true});
document.addEventListener('submit',e=>{const missing=[...e.target.querySelectorAll('[data-date-required="true"]')].find(x=>!x.value);if(missing){e.preventDefault();e.stopImmediatePropagation();document.querySelector('[data-date-key="'+missing.dataset.dateValue+'"]')?.focus();toast('لطفاً تاریخ را انتخاب کنید.')}},true);

let apiInFlight=0;
let aryaPreparingForUpdate=false;
