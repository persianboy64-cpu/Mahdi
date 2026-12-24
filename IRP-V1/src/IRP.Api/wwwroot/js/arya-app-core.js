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
   else{input=document.createElement('input');input.type=field.type||'text';if(field.step)input.step=field.step;if(field.min!==undefined)input.min=field.min}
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
 const controls=[...document.querySelectorAll('input,textarea,select')];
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
 const controls=[...document.querySelectorAll('input,textarea,select')];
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

function normalizeCurrencyOptions(){
 const el=$('settingCurrency');if(!el)return;
 el.setAttribute('lang','fa');el.setAttribute('dir','rtl');el.setAttribute('translate','no');
 const labels=['\u0631\u06cc\u0627\u0644','\u062a\u0648\u0645\u0627\u0646'];
 const values=['rial','toman'];
 values.forEach((value,i)=>{
  let option=el.options[i];
  if(!option){option=document.createElement('option');el.add(option);}
  option.value=value;option.textContent=labels[i];option.setAttribute('lang','fa');option.setAttribute('translate','no');
 });
 while(el.options.length>2)el.remove(2);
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
function refreshDateControls(){document.querySelectorAll('.date-display').forEach(input=>{const hidden=document.querySelector('[data-date-value="'+input.dataset.dateKey+'"]');if(hidden?.value)input.value=jalaliInputValue(hidden.value);else if(!input.matches(':focus'))input.value=''});ensureDatePopup().classList.add('hidden')}
function jalaliInputValue(iso){const p=getCalendarParts(fromIsoDate(iso));return [p.year,p.month,p.day].map(x=>String(x).padStart(2,'0')).join('/')}
function parseManualDate(value){const raw=String(value||'').trim().replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));const a=raw.split(/[\/.-]/).map(Number);if(a.length!==3||a.some(x=>!Number.isInteger(x)))return null;let y,m,d;if(a[0]>999){[y,m,d]=a}else{[d,m,y]=a}if(y<1000||m<1||m>12||d<1||d>31)return null;const iso=calendarDateToIso(y,m,d);if(!iso)return null;const p=getCalendarParts(fromIsoDate(iso));return p.year===y&&p.month===m&&p.day===d?iso:null}
function monthBounds(anchor){const target=getCalendarParts(anchor);let first=null,last=null;for(let n=-40;n<=40;n++){const d=new Date(anchor.getTime()+n*86400000),p=getCalendarParts(d);if(p.year===target.year&&p.month===target.month){if(!first)first=d;last=d}}return {first,last}}
function calendarDateToIso(year,month,day){const guess=new Date(Date.UTC(year+621,month-1,Math.min(day,28)));for(let n=-370;n<=370;n++){const d=new Date(guess.getTime()+n*86400000),p=getCalendarParts(d);if(p.year===year&&p.month===month&&p.day===day)return toIsoDate(d)}return null}
function calendarMonthStart(year,month){const iso=calendarDateToIso(year,month,1);return iso?fromIsoDate(iso):new Date(Date.UTC(year+621,month-1,1))}
function renderDatePicker(){if(!activeDateInput||!activeDateMonth)return;ensureDatePopup();const bounds=monthBounds(activeDateMonth),solar=calendarName()!=='gregory',title=new Intl.DateTimeFormat(dateLocale()+'-u-ca-'+calendarName(),{month:'long',year:'numeric'}).format(activeDateMonth),week=solar?['ش','ی','د','س','چ','پ','ج']:['ی','د','س','چ','پ','ج','ش'],offset=solar?(bounds.first.getUTCDay()+1)%7:bounds.first.getUTCDay(),count=Math.round((bounds.last-bounds.first)/86400000)+1,hidden=document.querySelector('[data-date-value="'+activeDateInput.dataset.dateKey+'"]'),selected=hidden?.value||'',today=localTodayIso();let cells='';for(let i=0;i<42;i++){const day=i-offset+1;if(day<1||day>count){cells+='<button type="button" class="date-picker-day empty" tabindex="-1"></button>';continue}const d=new Date(bounds.first.getTime()+(day-1)*86400000),iso=toIsoDate(d),p=getCalendarParts(d),cls='date-picker-day'+(iso===selected?' selected':'')+(iso===today?' today':'');cells+='<button type="button" class="'+cls+'" data-date-iso="'+iso+'">'+new Intl.NumberFormat(dateLocale()).format(p.day)+'</button>'}const current=getCalendarParts(activeDateMonth),years=Array.from({length:31},(_,i)=>current.year+15-i);datePopup.innerHTML='<div class="date-picker-head"><button type="button" data-date-nav="-1" aria-label="ماه قبل">‹</button><select class="date-picker-month" aria-label="انتخاب ماه">'+Array.from({length:12},(_,i)=>'<option value="'+(i+1)+'" '+(i+1===current.month?'selected':'')+'>'+aryaMonthNames[i]+'</option>').join('')+'</select><select class="date-picker-year" aria-label="انتخاب سال">'+years.map(y=>'<option value="'+y+'" '+(y===current.year?'selected':'')+'>'+new Intl.NumberFormat(dateLocale(),{useGrouping:false}).format(y)+'</option>').join('')+'</select><button type="button" data-date-nav="1" aria-label="ماه بعد">›</button></div><div class="date-picker-grid">'+week.map(x=>'<span class="date-picker-weekday">'+x+'</span>').join('')+cells+'</div><div class="date-picker-foot"><button type="button" data-date-today>امروز</button><button type="button" data-date-clear>پاک کردن</button></div>';datePopup.querySelectorAll('[data-date-nav]').forEach(b=>b.addEventListener('click',()=>{activeDateMonth=new Date(activeDateMonth.getTime()+Number(b.dataset.dateNav)*20*86400000);renderDatePicker()}));datePopup.querySelector('.date-picker-month').addEventListener('change',e=>{activeDateMonth=calendarMonthStart(current.year,Number(e.target.value));renderDatePicker()});datePopup.querySelector('.date-picker-year').addEventListener('change',e=>{activeDateMonth=calendarMonthStart(Number(e.target.value),current.month);renderDatePicker()});datePopup.querySelectorAll('[data-date-iso]').forEach(b=>b.addEventListener('click',()=>selectDate(b.dataset.dateIso)));datePopup.querySelector('[data-date-today]').addEventListener('click',()=>selectDate(today));datePopup.querySelector('[data-date-clear]').addEventListener('click',()=>selectDate(''));datePopup.classList.remove('hidden');const rect=activeDateInput.getBoundingClientRect(),popupHeight=datePopup.offsetHeight,popupWidth=datePopup.offsetWidth,top=rect.bottom+6+popupHeight>window.innerHeight?Math.max(8,rect.top-popupHeight-6):rect.bottom+6,left=Math.max(8,Math.min(window.innerWidth-popupWidth-8,rect.left));datePopup.style.top=top+'px';datePopup.style.left=left+'px'}
function selectDate(iso){const hidden=document.querySelector('[data-date-value="'+activeDateInput.dataset.dateKey+'"]');if(hidden){hidden.value=iso;hidden.dispatchEvent(new Event('change',{bubbles:true}))}activeDateInput.value=iso?jalaliInputValue(iso):'';datePopup.classList.add('hidden');activeDateInput=null}
function openDatePicker(input){activeDateInput=input;const hidden=document.querySelector('[data-date-value="'+input.dataset.dateKey+'"]');activeDateMonth=hidden?.value?fromIsoDate(hidden.value):fromIsoDate(localTodayIso());renderDatePicker()}
document.querySelectorAll('.date-display').forEach(input=>{input.removeAttribute('readonly');input.setAttribute('inputmode','numeric');input.setAttribute('placeholder','۱۴۰۵/۰۱/۰۱');const wrap=input.parentElement;if(!wrap.querySelector('.date-open-btn')){const btn=document.createElement('button');btn.type='button';btn.className='date-open-btn';btn.textContent='▦';btn.setAttribute('aria-label','باز کردن تقویم');btn.addEventListener('click',()=>openDatePicker(input));wrap.appendChild(btn)}input.addEventListener('click',()=>openDatePicker(input));input.addEventListener('change',()=>{const hidden=document.querySelector('[data-date-value="'+input.dataset.dateKey+'"]'),iso=parseManualDate(input.value);if(!input.value.trim()){if(hidden)hidden.value='';return}if(!iso){input.setCustomValidity('تاریخ شمسی را به صورت سال/ماه/روز وارد کنید.');input.reportValidity();return}input.setCustomValidity('');if(hidden){hidden.value=iso;hidden.dispatchEvent(new Event('change',{bubbles:true}))}input.value=jalaliInputValue(iso)});input.addEventListener('blur',()=>{if(input.value.trim()&&!parseManualDate(input.value)){input.setCustomValidity('تاریخ معتبر نیست؛ نمونه: ۱۴۰۵/۰۱/۰۱');input.reportValidity()}else input.setCustomValidity('')})});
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
async function fetchWithTimeout(url,opts={},timeoutMs=30000){
 if(aryaPreparingForUpdate)throw new Error('آریا در حال آماده‌سازی برای به‌روزرسانی است؛ درخواست جدید پذیرفته نمی‌شود.');
 apiInFlight++;
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{return await fetch(url,{...opts,signal:controller.signal,cache:opts.cache||'no-store'})}
 catch(err){
  if(err?.name==='AbortError')throw new Error('پاسخ سرور پس از انتظار طولانی دریافت نشد. لطفاً اتصال را بررسی و دوباره تلاش کنید.');
  throw new Error('ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی و دوباره تلاش کنید.');
 }
 finally{
  clearTimeout(timer);
  apiInFlight=Math.max(0,apiInFlight-1);
 }
}
const wait=(ms)=>new Promise(resolve=>setTimeout(resolve,ms));
let serverReadyPromise=null;
function ensureServerReady(){
 if(!serverReadyPromise){
  serverReadyPromise=(async()=>{
   const deadline=Date.now()+90000;let delay=1000;let lastError=null;
   while(Date.now()<deadline){
    try{const r=await fetchWithTimeout('/health/ready',{cache:'no-store'},10000);if(r.ok)return true;lastError=new Error('سرور هنوز آماده پاسخ‌گویی نیست.')}
    catch(e){lastError=e}
    await wait(delay);delay=Math.min(5000,Math.round(delay*1.6));
   }
   throw new Error('سرور هنوز در حال راه‌اندازی است یا پاسخ نمی‌دهد. یک دقیقه دیگر دوباره تلاش کنید.');
  })().catch(e=>{serverReadyPromise=null;throw e});
 }
 return serverReadyPromise;
}
// Wake the preview service as soon as the page opens, instead of making the login request pay the cold-start delay.
void ensureServerReady().catch(()=>{});
window.irpClientDiagnostics=window.irpClientDiagnostics||[];
function recordClientMetric(path,method,status,elapsed,error){
 const item={at:new Date().toISOString(),path:String(path).split('?')[0],method,status,elapsedMs:Math.round(elapsed),error:error||null};
 window.irpClientDiagnostics.push(item);
 if(window.irpClientDiagnostics.length>500)window.irpClientDiagnostics.shift();
}
let dashboardRefreshTimer=null,dashboardRefreshRunning=false,dashboardRefreshPending=false;
function scheduleDashboardRefresh(){
 if(!$('page-dashboard')?.classList.contains('active'))return;
 clearTimeout(dashboardRefreshTimer);
 dashboardRefreshTimer=setTimeout(async()=>{
  if(document.visibilityState!=='visible')return;
  if(dashboardRefreshRunning){dashboardRefreshPending=true;return}
  dashboardRefreshRunning=true;
  try{await loadExecutiveDashboard(false,true)}
  finally{
   dashboardRefreshRunning=false;
   if(dashboardRefreshPending){dashboardRefreshPending=false;scheduleDashboardRefresh()}
  }
 },180);
}
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='visible'&&$('page-dashboard')?.classList.contains('active'))scheduleDashboardRefresh();
});
setInterval(()=>{
 if(document.visibilityState==='visible'&&$('page-dashboard')?.classList.contains('active'))scheduleDashboardRefresh();
},10000);
const api=async(path,opts={})=>{
 if(aryaPreparingForUpdate)throw new Error('آریا در حال آماده‌سازی برای به‌روزرسانی است؛ عملیات جدید پذیرفته نمی‌شود.');
  const method=(opts.method||'GET').toUpperCase();
 const submitForm=method==='GET'?null:(document.activeElement?.form||[...document.querySelectorAll('form[data-irp-busy="1"]')].at(-1)||null);
 const headers={...(opts.headers||{}),Authorization:'Bearer '+token};
 const attempts=method==='GET'?3:1;
 let lastError;
 try{
  for(let attempt=0;attempt<attempts;attempt++){
   let r;const started=performance.now();
   try{r=await fetchWithTimeout(path,{...opts,headers},method==='GET'?30000:45000)}
   catch(e){recordClientMetric(path,method,0,performance.now()-started,e.message);lastError=e;if(method!=='GET'||attempt===attempts-1)throw e;await wait(500*(attempt+1));continue}
   recordClientMetric(path,method,r.status,performance.now()-started,r.ok?null:'HTTP '+r.status);
   if(method==='GET'&&[408,429,502,503,504].includes(r.status)&&attempt<attempts-1){await wait(500*(attempt+1));continue}
   if(r.status===401){logout();throw new Error('نشست شما پایان یافته است؛ دوباره وارد شوید.')}
   if(!r.ok){let msg=await r.text();try{const j=JSON.parse(msg);msg=(j.message||j.title||msg)+(j.requestId?' (شناسه پیگیری: '+j.requestId+')':'')}catch{}throw new Error(msg||'خطا در ارتباط با سرور')}
   if(r.status===204){
    if(method!=='GET'){scheduleDashboardRefresh();scheduleUnifiedHistoryRefresh();}
    return null;
   }
   const result=r.headers.get('content-type')?.includes('json')?await r.json():await r.blob();
   if(method!=='GET'){scheduleDashboardRefresh();scheduleUnifiedHistoryRefresh();}
   return result;
  }
  throw lastError||new Error('خطا در دریافت اطلاعات از سرور');
 }finally{
  if(submitForm?.dataset.irpBusy==='1'){
   delete submitForm.dataset.irpBusy;
   submitForm.querySelectorAll('button[type="submit"],input[type="submit"]').forEach(b=>b.disabled=false);
  }
 }
};
document.addEventListener('submit',e=>{
 const form=e.target;
 if(!(form instanceof HTMLFormElement))return;
 if(form.dataset.irpBusy==='1'){e.preventDefault();e.stopImmediatePropagation();return;}
 form.dataset.irpBusy='1';
 form.querySelectorAll('button[type="submit"],input[type="submit"]').forEach(b=>b.disabled=true);
},true);
const post=(path,data)=>api(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
function toast(msg){$('toast').className='toast';$('toast').textContent=msg;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),3500)}
let settingsUndoActions=[],settingsUndoTimer=null,settingsUndoTicker=null,settingsUndoDeadline=0;
let undoDurationSeconds=Math.min(30,Math.max(3,Number(localStorage.getItem('irp_settings_undo_seconds')||8)));
function updateUndoToast(){const left=Math.max(0,Math.ceil((settingsUndoDeadline-Date.now())/1000));const count=$('undoCountdown');if(count)count.textContent=left+' ثانیه';if(left<=0)clearSettingsUndo()}
function clearSettingsUndo(){clearTimeout(settingsUndoTimer);clearInterval(settingsUndoTicker);settingsUndoTimer=null;settingsUndoTicker=null;settingsUndoActions=[];$('toast').classList.remove('show','undo-toast')}
function queueSettingsUndo(label,undo){settingsUndoActions.push({label,undo});clearTimeout(settingsUndoTimer);clearInterval(settingsUndoTicker);settingsUndoDeadline=Date.now()+undoDurationSeconds*1000;$('toast').className='toast undo-toast show';$('toast').innerHTML='<span>تغییر ذخیره شد: '+esc(label)+'</span><span class="undo-count" id="undoCountdown"></span><button type="button" id="undoSettingsBtn">بازگردانی</button>';$('undoSettingsBtn').onclick=undoSettingsChanges;updateUndoToast();settingsUndoTicker=setInterval(updateUndoToast,250);settingsUndoTimer=setTimeout(clearSettingsUndo,undoDurationSeconds*1000)}
async function undoSettingsChanges(){if(!settingsUndoActions.length)return;const actions=settingsUndoActions.splice(0).reverse();clearTimeout(settingsUndoTimer);clearInterval(settingsUndoTicker);$('undoSettingsBtn').disabled=true;try{for(const item of actions)await item.undo();$('toast').className='toast show';$('toast').textContent='تغییرات به حالت قبل بازگردانده شد.';setTimeout(()=>$('toast').classList.remove('show'),3000)}catch(e){$('toast').className='toast show';$('toast').textContent='بازگردانی کامل نشد: '+(e.message||'خطای ارتباط با سرور');setTimeout(()=>$('toast').classList.remove('show'),5000)}finally{settingsUndoActions=[]}}
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();deferredInstallPrompt=event;$('installAppBtn').hidden=false;});
window.addEventListener('appinstalled',()=>{$('installAppBtn').hidden=true;deferredInstallPrompt=null;toast('برنامه آریا روی دستگاه نصب شد.')});
async function installAryaApp(){
 if(!deferredInstallPrompt)return;
 deferredInstallPrompt.prompt();
 const choice=await deferredInstallPrompt.userChoice;
 if(choice?.outcome==='accepted')toast('درخواست نصب آریا پذیرفته شد.');
 deferredInstallPrompt=null;$('installAppBtn').hidden=true;
}

function notifyServiceWorkerAuth(){if(token&&navigator.serviceWorker?.controller)navigator.serviceWorker.controller.postMessage({type:'AUTH_TOKEN',token});}
function showShell(user,role){currentUser=user||'کاربر';currentUserRole=role||currentUserRole||'';const isAdmin=currentUserRole==='Admin',canManage=isAdmin||currentUserRole==='Manager',isViewer=currentUserRole==='Viewer';document.body.dataset.role=currentUserRole;$('settingsUsersPanel').hidden=!isAdmin;$('usersNav').hidden=!isAdmin;$('usersNav').closest('.nav-entry').hidden=!isAdmin;$('companySettingsPanel').hidden=false;const settingsReadOnlyHint=$('companySettingsReadOnlyHint');if(settingsReadOnlyHint)settingsReadOnlyHint.hidden=isAdmin;document.querySelectorAll('#settingsForm input,#settingsForm select').forEach(el=>el.disabled=!isAdmin);$('baseMappingPanel').hidden=!canManage;$('scaleImportPanel').hidden=!canManage;['deviceForm','contractorForm','rateForm','pellaForm','baseCategoryForm'].forEach(id=>{const form=$(id);if(form){const panel=form.closest('.panel');if(panel)panel.hidden=!canManage}});if(isViewer)['weightForm','hoursForm','fuelForm'].forEach(id=>{const form=$(id);if(form){const panel=form.closest('.panel');if(panel)panel.hidden=true}});$('loginScreen').classList.add('hidden');$('shell').classList.remove('hidden');$('sideUser').textContent=currentUser;const avatar=$('avatar');if(avatar)avatar.textContent=currentUser.slice(0,1);$('todayLabel').textContent=dateFmt(new Date().toISOString(),{dateStyle:'full'});}
async function login(){
 const btn=$('loginBtn');
 if(btn.disabled)return;
 const username=$('username').value.trim(),password=$('password').value;
 if(!username||!password){$('loginError').textContent='نام کاربری و رمز عبور را وارد کنید.';return}
 btn.disabled=true;btn.textContent='در حال ورود...';$('loginError').textContent='';
 try{
  await ensureServerReady();
  let r;
  for(let attempt=0;attempt<3;attempt++){
   try{r=await fetchWithTimeout('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})},15000)}
   catch(e){if(attempt===2)throw e;await wait(700*(attempt+1));continue}
   if([408,429,502,503,504].includes(r.status)&&attempt<2){await wait(700*(attempt+1));continue}
   break;
  }
  if(!r.ok){
   if(r.status===401)throw new Error('نام کاربری یا رمز عبور صحیح نیست.');
   const detail=await r.text();let message=detail;try{const j=JSON.parse(detail);message=(j.message||j.title||detail)+(j.requestId?' (شناسه پیگیری: '+j.requestId+')':'')}catch{}throw new Error(message||'ورود به سامانه انجام نشد.');
  }
  const x=await r.json();
  if(!x?.accessToken||!x?.username)throw new Error('پاسخ ورود از سرور معتبر نیست.');
  token=x.accessToken;
  localStorage.setItem('irp_token',token);
  localStorage.setItem('irp_user',x.username);
  localStorage.setItem('irp_role',x.role||'');
  currentUserRole=x.role||'';
  notifyServiceWorkerAuth();
  showShell(x.username,x.role);
  // Authentication is complete here. Dashboard loading must never keep the login button spinning.
  void boot();
 }catch(e){$('loginError').textContent=e.message||'خطای پیش‌بینی‌نشده در ورود.'}
 finally{btn.disabled=false;btn.textContent='ورود به سامانه'}
}
function logout(){navigator.serviceWorker?.controller?.postMessage({type:'CLEAR_USER_CACHE'});token='';localStorage.removeItem('irp_token');localStorage.removeItem('irp_user');localStorage.removeItem('irp_role');currentUserRole='';$('shell').classList.add('hidden');$('loginScreen').classList.remove('hidden');$('password').value=''}
function toggleMenu(){if($('sidebar').classList.contains('open'))closeMenu();else openMenu()}
function openMenu(){const side=$('sidebar');side.classList.add('open');$('menuBackdrop').classList.add('show');$('mobileMenuButton').setAttribute('aria-expanded','true');document.body.classList.add('menu-open');if(!history.state?.irpMenu)history.pushState({irpMenu:true},'','#menu')}
function closeMenu(){const side=$('sidebar');if(!side.classList.contains('open'))return;side.classList.remove('open');$('menuBackdrop').classList.remove('show');$('mobileMenuButton').setAttribute('aria-expanded','false');document.body.classList.remove('menu-open')}
window.addEventListener('popstate',()=>closeMenu());
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
let settingsReturnPage='dashboard';
function closeSettings(){const target=settingsReturnPage&&settingsReturnPage!=='settings'?settingsReturnPage:'dashboard';go(target)}
function go(page){if(page==='users'){openSettingsDetail('security');loadUsers();return;}const activePage=document.querySelector('.page.active')?.id?.replace('page-','');if(page==='settings'&&activePage&&activePage!=='settings')settingsReturnPage=activePage;if(page==='settings')backToSettingsMenu();document.querySelectorAll('.page').forEach(x=>x.classList.remove('active'));const next=$('page-'+page);next.classList.add('active');if(uiPreferences.animation!=='none'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){next.classList.remove('page-enter');void next.offsetWidth;next.classList.add('page-enter');next.addEventListener('animationend',()=>next.classList.remove('page-enter'),{once:true})}document.querySelectorAll('.nav button[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page===page));const labels={dashboard:'داشبورد مدیریتی',finance:'حسابداری و امور مالی',weight:'ثبت عملیات وزنی',hours:'ثبت ساعات کارکرد',fuel:'مدیریت سوخت',records:'سوابق عملیات',devices:'مدیریت دستگاه‌ها',pellas:'مدیریت پله‌ها',basecategories:'دسته‌بندی مبناها',contractors:'پیمانکاران',rates:'تعرفه‌ها',reports:'گزارش و دریافت فایل',users:'کاربران و سطح دسترسی',settings:'تنظیمات',diagnostics:'عیب‌یابی و بنچمارک'};$('pageCrumb').textContent=labels[page];closeMenu();if(page==='dashboard')loadExecutiveDashboard();if(page==='records'){loadUnifiedHistory();}if(page==='weight')loadRecords();if(page==='hours')loadHours();if(page==='fuel'){loadFuel();loadFuelInventory();loadFuelPurchases();loadFuelTypes()}if(page==='finance')loadFinance();if(page==='devices')loadDevices();if(page==='pellas')loadPellas();if(page==='basecategories')loadBaseCategories();if(page==='contractors')loadContractors();if(page==='rates')loadRates();if(page==='reports'){loadSummary();loadBaseCategoryReport();loadContractorMonthlyReport()}if(page==='settings')loadSettings();if(page==='users')loadUsers();if(page==='diagnostics')renderDiagnostics()}

/* وضعیت: دریافت و نمایش نسخه نصب‌شده آریا در ویندوز، وب و PWA؛ منبع نسخه برای هر محیط جداگانه و قابل ردیابی است. */
let aryaAboutInfo=null;
function renderAboutInfo(info){aryaAboutInfo=info||{};const set=(id,value)=>{const el=$(id);if(el)el.textContent=value||'نامشخص'};set('aboutInstalledVersion',info?.version||'نامشخص');set('aboutPlatform',info?.platform||'نامشخص');set('aboutBuild',info?.build||info?.informationalVersion||info?.version||'نامشخص');set('aboutShellVersion',info?.shellVersion||'برای این محیط در دسترس نیست');const status=$('aboutInfoStatus');if(status)status.textContent='اطلاعات نسخه با موفقیت دریافت شد.';}
async function loadAboutInfo(){
 const status=$('aboutInfoStatus');if(status)status.textContent='در حال دریافت اطلاعات نسخه...';
 if(window.chrome?.webview){if(aryaAboutInfo)renderAboutInfo(aryaAboutInfo);window.chrome.webview.postMessage({type:'arya-get-application-info'});return;}
 const isPwa=window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;
 const unavailable='برای این محیط در دسترس نیست';let shellVersion=unavailable;
 if('serviceWorker' in navigator){try{const registration=await navigator.serviceWorker.getRegistration();const worker=navigator.serviceWorker.controller||registration?.active;if(worker){const result=await new Promise(resolve=>{const channel=new MessageChannel(),timeout=setTimeout(()=>{channel.port1.close();resolve(null)},2500);channel.port1.onmessage=event=>{clearTimeout(timeout);channel.port1.close();resolve(event.data||null)};worker.postMessage({type:'GET_APP_VERSION'},[channel.port2]);});if(result?.shellVersion)shellVersion=result.shellVersion;}}catch{}}
 try{
  const response=await fetch('/app-info',{cache:'no-store'});if(!response.ok)throw new Error('اطلاعات نسخه از سرور دریافت نشد.');
  const data=await response.json();
  renderAboutInfo({version:isPwa&&shellVersion!==unavailable?shellVersion:data.version,build:data.informationalVersion||data.version,platform:isPwa?'وب پیش‌رونده نصب‌شده (PWA)':'نسخه وب در مرورگر',shellVersion});
 }catch(error){
  if(isPwa&&shellVersion!==unavailable){renderAboutInfo({version:shellVersion,build:'نسخه سرویس در دسترس نیست',platform:'وب پیش‌رونده نصب‌شده (PWA) — حالت آفلاین',shellVersion});if(status)status.textContent='نسخه پوسته نصب‌شده نمایش داده شد؛ نسخه سرویس به شبکه نیاز دارد.';}
  else{if(status)status.textContent=error?.message||'دریافت اطلاعات نسخه ناموفق بود.';const v=$('aboutInstalledVersion');if(v)v.textContent='نامشخص';}
 }
}
window.addEventListener('message',event=>{if(event.data?.type==='arya-application-info')renderAboutInfo(event.data);});
if(window.chrome?.webview)window.chrome.webview.addEventListener('message',event=>{if(event.data?.type==='arya-application-info')renderAboutInfo(event.data);});
/* وضعیت: بخش «درباره برنامه» اطلاعات نسخه واقعی میزبان و پوسته نصب‌شده را نمایش می‌دهد؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
const settingsDetailMeta={general:['عمومی و محاسبات','مشخصات شرکت، زبان، تقویم و واحدهای محاسباتی'],security:['حساب و امنیت','مدیریت رمز عبور و سطح دسترسی حساب'],appearance:['ظاهر و تجربه کاربری','پوسته، فونت، اندازه نوشته‌ها و حرکت صفحات'],updates:['به‌روزرسانی','بررسی نسخه جدید و مدیریت دریافت خودکار'],about:['درباره برنامه','معرفی سامانه، قابلیت‌ها و مشخصات نسخه نصب‌شده']};
function openSettingsDetail(key){
 const meta=settingsDetailMeta[key];if(!meta)return;
 $('settingsHomeView').hidden=true;$('settingsDetailView').hidden=false;
 document.querySelectorAll('.settings-detail-panel').forEach(x=>x.hidden=true);
 const panel=$('settingsDetail'+key.charAt(0).toUpperCase()+key.slice(1));if(panel)panel.hidden=false;
 $('settingsDetailTitle').textContent=meta[0];$('settingsDetailDescription').textContent=meta[1];
 const view=$('settingsDetailView');view.classList.remove('settings-view-enter');void view.offsetWidth;
 if(uiPreferences.animation!=='none'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)view.classList.add('settings-view-enter');
 view.scrollIntoView({behavior:uiPreferences.animation==='none'?'auto':'smooth',block:'start'});
 if(key==='general')loadSettings();
 if(key==='security'&&currentUserRole==='Admin')loadUsers();
 if(key==='about')loadAboutInfo();
}
function backToSettingsMenu(){
 $('settingsDetailView').hidden=true;$('settingsHomeView').hidden=false;
 document.querySelectorAll('.settings-detail-panel').forEach(x=>x.hidden=true);
 const home=$('settingsHomeView');home.classList.remove('settings-view-enter');void home.offsetWidth;
 if(uiPreferences.animation!=='none'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)home.classList.add('settings-view-enter');
 home.scrollIntoView({behavior:uiPreferences.animation==='none'?'auto':'smooth',block:'start'});
}
function settingsQuickAction(event,key){
 event?.stopPropagation?.();
 if(key==='updates'){requestDesktopUpdateCheck();return;}
 if(key==='appearance'){
  const next=appearanceState.mode==='dark'?'light':'dark';setAppearanceMode(next);toast('حالت نمایش: '+(next==='dark'?'تاریک':'روشن'));return;
 }
 openSettingsDetail(key);
 if(key==='general')setTimeout(()=>$('settingCompanyName')?.focus(),120);
 if(key==='security')setTimeout(()=>$('selfCurrentPassword')?.focus(),120);
}
function scrollToSettingsGroup(id){const target=$(id);if(!target)return;target.scrollIntoView({behavior:uiPreferences.animation==='none'?'auto':'smooth',block:'start'});target.classList.remove('settings-group-focus');void target.offsetWidth;target.classList.add('settings-group-focus');setTimeout(()=>target.classList.remove('settings-group-focus'),900)}
document.querySelectorAll('.nav button[data-page]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.page)));
function quickAdd(page){
 if(page==='reports'){go(page);requestAnimationFrame(()=>{$('baseMappingPanel')?.scrollIntoView({behavior:'smooth',block:'center'});$('mapCargo')?.focus({preventScroll:true})});return}
 const forms={weight:'weightForm',hours:'hoursForm',fuel:'fuelForm',finance:'financeForm',devices:'deviceForm',contractors:'contractorForm',rates:'rateForm',pellas:'pellaForm',basecategories:'baseCategoryForm',users:'userForm'};
 go(page);const id=forms[page],form=id?$(id):null;if(!form)return;
 if(page==='fuel')resetFuelForm();
 else if(page==='finance'){form.reset();refreshDateControls()}
 else if(page==='weight')resetWeightForm();
 else if(page==='hours')resetHourForm();
 else if(page==='contractors')resetContractorForm();
 else if(page==='pellas')resetPellaForm();
 else if(page==='basecategories')resetBaseCategoryForm();
 else if(page==='users')resetUserForm();
 else if(page==='devices'){editingDeviceId=null;form.reset();form.querySelector('button[type=submit]').textContent='ثبت دستگاه';$('deviceIdentityMode').dispatchEvent(new Event('change'))}
 else if(page==='rates'){editingRateId=null;form.reset();form.querySelector('button[type=submit]').textContent='ثبت تعرفه';refreshDateControls()}
 else {form.reset();refreshDateControls()}
 requestAnimationFrame(()=>{form.scrollIntoView({behavior:'smooth',block:'center'});const first=form.querySelector('input:not([type=hidden]):not([type=checkbox]),select');first?.focus({preventScroll:true})});
}
async function renderDiagnostics(){
 const rows=[...(window.irpClientDiagnostics||[])].slice().reverse();
 const errors=rows.filter(x=>x.status===0||x.status>=400);
 const avg=rows.length?Math.round(rows.reduce((a,x)=>a+x.elapsedMs,0)/rows.length):null;
 $('diagCalls').textContent=fmt(rows.length);$('diagErrors').textContent=fmt(errors.length);$('diagAvg').textContent=avg===null?'—':fmt(avg)+' ms';
 $('diagClientRows').innerHTML=rows.slice(0,100).map(x=>'<tr><td>'+esc(new Date(x.at).toLocaleTimeString())+'</td><td>'+esc(x.method)+'</td><td>'+esc(x.path)+'</td><td>'+fmt(x.status)+'</td><td>'+fmt(x.elapsedMs)+' ms</td><td>'+esc(x.error||'—')+'</td></tr>').join('')||'<tr><td colspan="6" class="empty">هنوز درخواستی ثبت نشده است.</td></tr>';
}
async function runDiagnostics(){
 $('diagDbState').textContent='در حال آزمون…';$('diagDbDetail').textContent='در حال اندازه‌گیری اتصال مستقیم به پایگاه داده…';
 try{
  const result=await api('/api/diagnostics/benchmark');
  $('diagDbState').textContent='متصل';$('diagDbState').className='pill';
  $('diagDb').textContent=fmt(result.medianMs)+' ms';
  $('diagDbDetail').textContent='۵ نمونه: '+result.samples.map(x=>fmt(x)+' ms').join(' | ')+' — کمینه: '+fmt(result.minMs)+' ms، بیشینه: '+fmt(result.maxMs)+' ms';
 }catch(e){$('diagDbState').textContent='خطا';$('diagDbState').className='pill amber';$('diagDbDetail').textContent=e.message}
 try{
  const data=await api('/api/diagnostics/recent?take=100');
  $('diagServerRows').innerHTML=(data.samples||[]).map(x=>'<tr><td>'+esc(x.atUtc)+'</td><td><code>'+esc(x.requestId)+'</code></td><td>'+esc(x.method)+'</td><td>'+esc(x.path)+'</td><td>'+fmt(x.statusCode)+'</td><td>'+fmt(x.elapsedMs)+' ms</td></tr>').join('')||'<tr><td colspan="6" class="empty">درخواستی ثبت نشده است.</td></tr>';
 }catch(e){$('diagServerRows').innerHTML='<tr><td colspan="6">'+esc(e.message)+'</td></tr>'}
 renderDiagnostics();
}
function exportDiagnostics(){
 const payload={generatedAt:new Date().toISOString(),client:window.irpClientDiagnostics||[],serverRows:$('diagServerRows')?.innerText||'',databaseBenchmark:$('diagDbDetail')?.innerText||''};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='گزارش-عیب‌یابی-آریا.json';a.click();URL.revokeObjectURL(url);
}
async function boot(){try{await ensureServerReady();await loadSettings();await Promise.all([loadSummary(),loadDevices(),loadContractors(),loadRates(),loadBaseMappings(),loadPellas(),loadBaseCategories()]);initDashboardFilters();await loadExecutiveDashboard();}catch(e){toast(e.message)}}

$('selfPasswordForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const currentPassword=$('selfCurrentPassword').value,newPassword=$('selfNewPassword').value,confirmPassword=$('selfConfirmPassword').value;
 if(newPassword!==confirmPassword)return toast('رمز جدید و تکرار آن یکسان نیستند.');
 try{
  await post('/api/auth/change-password',{currentPassword,newPassword});
  $('selfPasswordForm').reset();toast('رمز عبور حساب شما با موفقیت تغییر کرد.');
 }catch(err){toast(err.message)}
});
let usersLoaded=false;
const roleNames={Admin:'مدیر سامانه',Manager:'مدیر اجرایی',Operator:'اپراتور',Viewer:'فقط مشاهده'};
async function loadUsers(){
 if(currentUserRole!=='Admin')return;
 try{
  users=await api('/api/users');
  $('userRows').innerHTML=users.map(u=>'<tr><td><b>'+esc(u.username)+'</b></td><td>'+esc(roleNames[u.role]||u.role)+'</td><td><span class="pill '+(u.isActive?'arya-active':'arya-inactive')+'">'+(u.isActive?'فعال':'غیرفعال')+'</span></td><td><div class="arya-row-actions"><button class="btn ghost" onclick="editUser('+u.id+')">ویرایش</button><button class="btn secondary" onclick="toggleUserStatus('+u.id+','+(!u.isActive)+')">'+(u.isActive?'غیرفعال‌سازی':'فعال‌سازی')+'</button><button class="btn ghost" onclick="resetUserPassword('+u.id+')">تغییر رمز</button></div></td></tr>').join('')||emptyRow(4);
  usersLoaded=true;
 }catch(e){toast(e.message)}
}
function resetUserForm(){
 editingUserId=null;$('userForm').reset();$('userPassword').required=true;$('userPasswordHint').textContent='حداقل ۱۰ نویسه';$('userFormTitle').textContent='ایجاد کاربر جدید';$('saveUserBtn').textContent='ثبت کاربر';$('cancelUserEdit').hidden=true;
}
function editUser(id){
 const u=users.find(x=>x.id===id);if(!u)return;
 editingUserId=id;$('userName').value=u.username;$('userRole').value=u.role;$('userPassword').value='';$('userPassword').required=false;$('userPasswordHint').textContent='برای حفظ رمز فعلی خالی بگذارید';$('userFormTitle').textContent='ویرایش حساب کاربری';$('saveUserBtn').textContent='ذخیره تغییرات';$('cancelUserEdit').hidden=false;go('users');
}
$('userForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const username=$('userName').value.trim(),password=$('userPassword').value,role=$('userRole').value;
 try{
  if(editingUserId){
   await api('/api/users/'+editingUserId,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,role})});
   if(password)await post('/api/users/'+editingUserId+'/password',{newPassword:password});
  }else await post('/api/users',{username,password,role});
  resetUserForm();await loadUsers();toast('اطلاعات کاربر ذخیره شد.');
 }catch(e){toast(e.message)}
});
async function toggleUserStatus(id,isActive){
 try{await api('/api/users/'+id+'/status',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({isActive})});await loadUsers();toast('وضعیت حساب به‌روزرسانی شد.')}catch(e){toast(e.message)}
}
async function resetUserPassword(id){
 const value=await aryaDialog('prompt','رمز عبور جدید را وارد کنید (حداقل ۱۰ نویسه):',{password:true,minLength:10});if(value===null)return;
 try{await post('/api/users/'+id+'/password',{newPassword:value});toast('رمز عبور تغییر کرد.')}catch(e){toast(e.message)}
}
async function downloadAdminBackup(){
 try{const blob=await api('/api/admin/backup');downloadBlob(blob,'پشتیبان-آریا-'+new Date().toISOString().slice(0,10)+'.json');toast('نسخه پشتیبان دریافت شد.')}catch(e){toast(e.message)}
}

async function loadSettings(){
 try{
  companySettings=await api('/api/settings');
  const companyName=companySettings.companyName||'سامانه عملیات پیمانکار';
  document.title='سامانه هوشمند مدیریت پیمانکار آریا | '+companyName;
  $('companyNameLabel').textContent=' / '+companyName;
  $('kRetentionLabel').textContent='کسور حسن انجام کار ('+companySettings.retentionPercent+'٪)';
  $('rRetentionLabel').textContent='کسور ('+companySettings.retentionPercent+'٪)';
  $('todayLabel').textContent=dateFmt(new Date().toISOString(),{dateStyle:'full'});
  $('weightInputLabel').textContent='وزن ('+weightUnit()+')';
  $('weightKpiLabel').textContent='مجموع وزن ('+weightUnit()+')';
  $('reportWeightLabel').textContent='وزن ('+weightUnit()+')';
  $('rateAmountLabel').textContent='مبلغ هر واحد ('+moneyUnit()+')';
  if(document.activeElement!==$('settingCompanyName'))$('settingCompanyName').value=companySettings.companyName||'';
  if(document.activeElement!==$('settingLanguage'))$('settingLanguage').value=companySettings.language||'fa';
  if(document.activeElement!==$('settingCalendar'))$('settingCalendar').value=companySettings.calendarType||'jalali';
  if(document.activeElement!==$('settingWeightUnit'))$('settingWeightUnit').value=companySettings.weightUnit||'ton';
  normalizeCurrencyOptions();
  if(document.activeElement!==$('settingCurrency'))$('settingCurrency').value=companySettings.currencyUnit||'rial';
  if(document.activeElement!==$('settingRetention'))$('settingRetention').value=companySettings.retentionPercent??10;
  refreshDateControls();
  $('settingsUpdated').textContent=companySettings.updatedAtUtc?'آخرین ذخیره: '+new Date(companySettings.updatedAtUtc).toLocaleString('fa-IR-u-nu-arabext'):'تنظیمات پیش‌فرض';
 }catch(e){toast(e.message)}
}
function readCompanySettingsForm(){return {companyName:$('settingCompanyName').value.trim(),language:'fa',calendarType:$('settingCalendar').value,weightUnit:$('settingWeightUnit').value,currencyUnit:$('settingCurrency').value,retentionPercent:Number($('settingRetention').value)}}
function companySettingsPayload(value){return {companyName:value.companyName||'',language:value.language||'fa',calendarType:value.calendarType||'jalali',weightUnit:value.weightUnit||'ton',currencyUnit:value.currencyUnit||'rial',retentionPercent:Number(value.retentionPercent??10)}}
let companySettingsSaveQueue=Promise.resolve(),companySettingsInputTimer=null;
async function writeCompanySettings(value){const saved=await api('/api/settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(companySettingsPayload(value))});companySettings=saved;await loadSettings();await loadSummary()}
function scheduleCompanySettingsSave(){clearTimeout(companySettingsInputTimer);companySettingsInputTimer=setTimeout(()=>{companySettingsSaveQueue=companySettingsSaveQueue.then(async()=>{const before=companySettingsPayload(companySettings||{}),next=readCompanySettingsForm();if(JSON.stringify(before)===JSON.stringify(next))return;try{await writeCompanySettings(next);queueSettingsUndo('تنظیمات شرکت',()=>writeCompanySettings(before))}catch(err){await loadSettings();toast('ذخیره تنظیمات انجام نشد: '+err.message)}}).catch(err=>toast(err.message))},350)}
$('settingsForm').addEventListener('submit',e=>e.preventDefault());
['settingCompanyName','settingLanguage','settingCalendar','settingWeightUnit','settingCurrency','settingRetention'].forEach(id=>{const el=$(id);if(!el)return;el.addEventListener('change',scheduleCompanySettingsSave);if(el.matches('input'))el.addEventListener('input',scheduleCompanySettingsSave)});
['uiFontFamily','uiFontSize','uiAnimationStyle','uiAnimationSpeed'].forEach(id=>$(id)?.addEventListener('change',saveUiPreferences));
$('settingUndoSeconds')?.addEventListener('change',()=>{const before=undoDurationSeconds;undoDurationSeconds=Number($('settingUndoSeconds').value)||8;localStorage.setItem('irp_settings_undo_seconds',String(undoDurationSeconds));queueSettingsUndo('مهلت بازگردانی',()=>{undoDurationSeconds=before;localStorage.setItem('irp_settings_undo_seconds',String(before));$('settingUndoSeconds').value=String(before)})});
if($('settingUndoSeconds'))$('settingUndoSeconds').value=String(undoDurationSeconds);
const aryaMonthNames=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
function aryaJalaliParts(d){const p=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'}).formatToParts(d);return Object.fromEntries(p.filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]))}
function aryaJalaliRange(y,m){const a=new Date(Date.UTC(y+620,0,1)),b=new Date(Date.UTC(y+622,0,1));let first=null,last=null;for(let t=a.getTime();t<b.getTime();t+=86400000){const d=new Date(t),p=aryaJalaliParts(d);if(p.year===y&&p.month===m){if(!first)first=d;last=d}}return first?{from:first.toISOString().slice(0,10),to:last.toISOString().slice(0,10)}:null}
function setDataOptions(id,placeholder,items,valueOf,labelOf){const select=$(id);if(!select)return;const current=select.value;const values=(items||[]).map(item=>String(valueOf(item)));select.innerHTML='<option value="">'+esc(placeholder)+'</option>'+(items||[]).map(item=>'<option value="'+esc(valueOf(item))+'">'+esc(labelOf(item))+'</option>').join('');if(values.includes(current))select.value=current;}
/* وضعیت: سال شمسی بدون جداکننده هزارگان نمایش داده می‌شود؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
function formatJalaliYear(year){return new Intl.NumberFormat('fa-IR-u-nu-arabext',{useGrouping:false}).format(year)}
function initDashboardFilters(){const p=aryaJalaliParts(new Date());$('dashYear').innerHTML=[p.year,p.year-1,p.year-2,p.year-3].map(y=>'<option value="'+y+'" '+(y===p.year?'selected':'')+'>'+formatJalaliYear(y)+'</option>').join('');$('dashMonth').innerHTML='<option value="">همه ماه‌های سال</option>'+aryaMonthNames.map((m,i)=>'<option value="'+(i+1)+'" '+(i+1===p.month?'selected':'')+'>'+m+'</option>').join('');setDataOptions('dashDevice','همه دستگاه‌ها',devices.filter(x=>x.isActive!==false),x=>x.code,x=>x.name||x.code);setDataOptions('dashBase','همه دسته‌بندی‌ها',baseCategories.filter(x=>x.isActive!==false),x=>x.name,x=>x.name);setDataOptions('dashContractor','همه پیمانکاران',contractors.filter(x=>x.isActive!==false),x=>x.id,x=>x.name);$('dashMonth').value=String(p.month);$('todayLabel').textContent=new Intl.DateTimeFormat(dateLocale(),{month:'long',year:'numeric'}).format(new Date())}
function resetDashboardFilters(){const p=aryaJalaliParts(new Date());$('dashYear').value=p.year;$('dashMonth').value=p.month;$('dashDevice').value='';$('dashBase').value='';$('dashContractor').value='';loadExecutiveDashboard()}
function aryaEmpty(t){return '<div class="empty">'+t+'</div>'}
/* وضعیت: نمودار روند ماهانه با موتور مشترک chart.html؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
function renderAryaTrend(rows){
 const b=$('dashTrend');if(!rows?.length){b.innerHTML=aryaEmpty('داده‌ای برای نمایش در این بازه وجود ندارد.');return}
 const d=rows.slice(-12),labels=d.map(x=>dateFmt(x.date,{month:'short'}));
 b.innerHTML='<div class="arya-trend-series"><div id="dashTrendWeight"></div><div id="dashTrendServices"></div></div>';
 const render=(id,title,field)=>window.AryaChartEngine?.render($(id),{type:'line',title,width:640,height:210,font:11,legend:'none',values:false,rtl:true,smooth:true,dot:3,line:3,showGrid:true,persian:true,themeAware:true},{names:[title],labels,series:[d.map(x=>Number(x[field])||0)],onSelect:i=>{if(d[i])selectDashboardMonth(d[i].date)}});
 render('dashTrendWeight','تناژ ('+weightUnit()+')','weight');
 render('dashTrendServices','تعداد خدمات','services');
}
/* وضعیت: نمودار توزیع دسته‌بندی با موتور مشترک chart.html؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
function renderAryaBases(rows,total){
 const b=$('dashBaseChart');if(!rows?.length||!total){b.innerHTML=aryaEmpty('توزیع دسته‌بندی ثبت نشده است.');return}
 window.AryaChartEngine?.render(b,{type:'donut',title:'',width:360,height:230,font:11,legend:'bottom',values:true,hole:58,rtl:true,persian:true,themeAware:true},{names:['تناژ'],labels:rows.map(x=>x.category||'بدون دسته‌بندی'),series:[rows.map(x=>Number(x.weight)||0)],onSelect:i=>{if(rows[i])selectDashboardCategory(rows[i].category||'')}});
}
/* وضعیت: نمودار عملکرد دستگاه‌ها با موتور مشترک chart.html؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
function renderAryaDevices(rows){
 const b=$('dashDeviceChart');if(!rows?.length){b.innerHTML=aryaEmpty('عملکرد دستگاهی ثبت نشده است.');return}
 const d=rows.slice(0,8);
 window.AryaChartEngine?.render(b,{type:'hbar',title:'',width:360,height:240,font:10,legend:'none',values:true,gap:35,rtl:true,persian:true,themeAware:true},{names:['تناژ'],labels:d.map(x=>x.name||x.code),series:[d.map(x=>Number(x.weight)||0)],onSelect:i=>{if(d[i])selectDashboardDevice(d[i].code||'')}});
}
/* وضعیت: نمودار عملکرد روزانه با موتور مشترک chart.html؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
function renderAryaDaily(rows){
 const b=$('dashDaily');if(!rows?.length){b.innerHTML=aryaEmpty('داده روزانه موجود نیست.');return}
 const d=rows.slice(-30);
 window.AryaChartEngine?.render(b,{type:'bar',title:'',width:620,height:230,font:10,legend:'none',values:false,gap:35,rtl:true,persian:true,themeAware:true},{names:['تناژ'],labels:d.map(x=>dateFmt(x.date,{day:'numeric'})),series:[d.map(x=>Number(x.weight)||0)],onSelect:i=>{if(d[i])selectDashboardDay(d[i].date)}});
}
function renderAryaContractors(rows){$('dashContractors').innerHTML=rows?.length?rows.slice(0,6).map(x=>'<tr><td>'+esc(x.name)+'</td><td>'+fmt(x.services)+'</td><td>'+fmtWeight(x.weight)+'</td><td>'+fmt(x.amount/1000000)+'</td></tr>').join(''):'<tr><td colspan="4">اطلاعات پیمانکاری ثبت نشده است.</td></tr>';$('dashRanking').innerHTML=rows?.length?rows.slice(0,5).map((x,i)=>'<div><i>'+(i+1).toLocaleString(dateLocale())+'</i><span>'+esc(x.name)+'</span><b>'+fmtWeight(x.weight)+'</b></div>').join(''):aryaEmpty('رتبه‌بندی موجود نیست.')}

// Dashboard animation helpers are defensive because navigation can detach the dashboard during async refreshes.
function animateDashboardNumber(id,value,formatter){const el=$(id),dashboard=$('#page-dashboard');if(!el)return;const target=Number(value)||0;if(!dashboard||dashboard.classList.contains('motion-off')){el.textContent=formatter(target);return}const start=performance.now(),duration=720;function tick(now){if(!el.isConnected)return;const p=Math.min(1,(now-start)/duration),ease=1-Math.pow(1-p,3);el.textContent=formatter(target*ease);if(p<1)requestAnimationFrame(tick)}requestAnimationFrame(tick)}
function toggleDashboardMotion(enabled){const dashboard=$('#page-dashboard');if(dashboard)dashboard.classList.toggle('motion-off',!enabled)}
function selectDashboardMonth(date){const p=aryaJalaliParts(new Date(date+'T00:00:00'));$('dashMonth').value=String(p.month);loadExecutiveDashboard(true)}
function selectDashboardDay(date){const p=aryaJalaliParts(new Date(date+'T00:00:00'));$('dashMonth').value=String(p.month);loadExecutiveDashboard(true)}
function selectDashboardCategory(name){const el=$('dashBase');const option=[...el.options].find(x=>x.value===name);if(option){el.value=name;loadExecutiveDashboard(true)}}
function selectDashboardDevice(code){const el=$('dashDevice');const option=[...el.options].find(x=>x.value===code);if(option){el.value=code;loadExecutiveDashboard(true)}}
/* وضعیت: گیج مصرف سوخت با موتور مشترک؛ اصلاح نمایش و مقیاس با تأیید مالک پروژه در ۱۴۰۵/۱۰/۰۲. تغییر بعدی نیازمند تأیید جداگانه است. */
function updateDashboardGauge(value,purchase){
 const consumed=Math.max(0,Number(value)||0),bought=Math.max(0,Number(purchase)||0),limit=Math.max(bought,consumed,1);
 const host=$('dashFuelGaugeChart');
 if(host&&window.AryaChartEngine?.render){
  host.style.width='100%';host.style.minWidth='0';
  const svg=window.AryaChartEngine.render(host,{type:'gauge',title:'',width:300,height:190,font:12,legend:'none',values:true,min:0,max:limit,low:25,mid:65,rtl:true,persian:true,themeAware:true},{names:['مصرف'],labels:['مصرف سوخت'],series:[[consumed]]});
  if(svg){svg.setAttribute('role','img');svg.setAttribute('aria-label','گیج مصرف سوخت: '+fmt(consumed)+' لیتر از '+fmt(bought)+' لیتر خرید');}
 }
 const label=$('dashFuelGauge');if(label)label.setAttribute('aria-label','مصرف سوخت '+fmt(consumed)+' لیتر از '+fmt(bought)+' لیتر خرید');
 const fuelValue=$('dashFuelValue');if(fuelValue)fuelValue.textContent=fmt(consumed);
}
async function loadExecutiveDashboard(showToast=false,silent=false){const button=document.querySelector('.arya-refresh');if(button)button.classList.add('is-loading');try{const y=Number($('dashYear').value),m=$('dashMonth').value,first=aryaJalaliRange(y,m?Number(m):1),last=m?first:aryaJalaliRange(y,12),q=new URLSearchParams();if(first)q.set('from',first.from);if(last)q.set('to',last.to);for(const [id,key] of [['dashDevice','deviceCode'],['dashBase','baseCategoryName'],['dashContractor','contractorId']])if($(id).value)q.set(key,$(id).value);const x=await api('/api/reports/dashboard?'+q);animateDashboardNumber('dkServices',x.services,fmt);animateDashboardNumber('dkWeight',x.weight,fmtWeight);animateDashboardNumber('dkHours',+x.regularHours + +x.overtimeHours,fmt);animateDashboardNumber('dkFuel',x.fuelConsumption,fmt);animateDashboardNumber('dkAmount',x.grossAmount,fmtMoney);setDashboardChange('dkServicesChange',x.servicesChangePercent);setDashboardChange('dkWeightChange',x.weightChangePercent);setDashboardChange('dkFuelChange',x.fuelChangePercent);setDashboardChange('dkHoursChange',x.hoursChangePercent);setDashboardChange('dkAmountChange',x.amountChangePercent);const dashMoneyUnit=$('dashMoneyUnit');if(dashMoneyUnit)dashMoneyUnit.textContent=moneyUnit()+' · مبلغ ناخالص';$('dashWeightLabel').textContent='تناژ حمل‌شده ('+weightUnit()+')';$('dashFuelValue').textContent=fmt(x.fuelConsumption);$('dashFuelPurchase').textContent=fmt(x.fuelPurchase);$('dashFuelConsumption').textContent=fmt(x.fuelConsumption);$('dashFuelBalance').textContent=fmt(+x.fuelPurchase- +x.fuelConsumption);updateDashboardGauge(x.fuelConsumption,x.fuelPurchase);$('dashActiveDevices').textContent=fmt(x.activeDevices);$('dashActiveContractors').textContent=fmt(x.activeContractors);$('dashOperationRows').textContent=fmt(x.operationRows);renderAryaTrend(x.daily);renderAryaBases(x.bases,x.weight);renderAryaDevices(x.devices);renderAryaDaily(x.daily);renderAryaContractors(x.contractors);$('dashLastRefresh').textContent='آخرین بروزرسانی: '+new Date().toLocaleTimeString('fa-IR-u-nu-arabext',{hour:'2-digit',minute:'2-digit'});$('dashDataNote').textContent='داده‌ها از پایگاه داده سامانه و بر اساس فیلترهای انتخابی دریافت شدند.';if(showToast)toast('داشبورد با فیلترهای انتخابی به‌روزرسانی شد.')}catch(e){if(!silent)toast('بارگذاری داشبورد انجام نشد: '+e.message)}finally{if(button)button.classList.remove('is-loading')}}


async function loadSummary(){try{let q=new URLSearchParams();const from=$('reportFrom')?.value,to=$('reportTo')?.value;if(from)q.set('from',from);if(to)q.set('to',to);const x=await api('/api/reports/summary'+(q.size?'?'+q:''));$('kWeight').textContent=fmtWeight(x.weight);$('kServices').textContent=fmt(x.services);$('kHours').textContent=fmt(Number(x.regularHours)+Number(x.overtimeHours));$('kGross').textContent=fmtMoney(x.grossAmount);$('kRetention').textContent=fmtMoney(x.retentionAmount??x.retention10Percent);$('kNet').textContent=fmtMoney(x.netAmount);$('kOvertime').textContent=fmt(x.overtimeHours);$('scopeNote').textContent=x.amountScope;$('rWeight').textContent=fmtWeight(x.weight);$('rServices').textContent=fmt(x.services);$('rHours').textContent=fmt(Number(x.regularHours)+Number(x.overtimeHours));$('rGross').textContent=fmtMoney(x.grossAmount);$('rRetention').textContent=fmtMoney(x.retentionAmount??x.retention10Percent);$('rNet').textContent=fmtMoney(x.netAmount);$('reportScope').textContent=x.amountScope;drawChart();}catch(e){toast(e.message)}}
async function drawChart(){const box=$('weightChart');try{const q=await api('/api/reports/daily');if(!q.length){box.innerHTML='<div class="empty">هنوز داده‌ای برای نمایش وجود ندارد.</div>';return}const data=q.slice(-7),max=Math.max(...data.map(x=>Number(x.weight)),1);box.innerHTML=data.map(x=>'<div class="bar-col"><span class="bar-val">'+fmtWeight(x.weight)+'</span><div class="bar" title="'+fmt(x.weight)+' تن" style="height:'+Math.max(3,Number(x.weight)/max*72)+'%"></div><span class="bar-label">'+new Date(x.date+'T00:00:00').toLocaleDateString('fa-IR-u-nu-arabext',{day:'numeric',month:'short'})+'</span></div>').join('')}catch(e){box.innerHTML='<div class="empty">نمودار پس از آماده‌سازی گزارش روزانه نمایش داده می‌شود.</div>'}}
async function loadDevices(){try{devices=await api('/api/devices');const activeDevices=devices.filter(d=>d.isActive!==false);setDataOptions('importLoader','انتخاب دستگاه بارکننده',activeDevices.filter(d=>(d.workRole||'').trim()==='بارکننده'),d=>d.code,d=>d.code+' — '+d.name);for(const id of ['weightDevice','hoursDevice','fuelDevice'])setDataOptions(id,'انتخاب دستگاه',activeDevices,d=>d.code,d=>d.code+' — '+d.name);setDataOptions('rateDevice','تعرفه عمومی',devices,d=>d.code,d=>(d.code+' — '+d.name+(d.isActive===false?' (غیرفعال)':'')));setDataOptions('dashDevice','همه دستگاه‌ها',activeDevices,d=>d.code,d=>d.name||d.code);$('kDevices').textContent=fmt(activeDevices.length);$('deviceRows').innerHTML=devices.map(d=>'<tr><td>'+esc(d.code)+'</td><td>'+(d.identityMode==='plate'?'شماره پلاک':'نام / مدل')+'</td><td>'+esc(d.identityMode==='plate'?(d.licensePlate||'—'):d.name)+'</td><td>'+esc(d.type)+'</td><td>'+esc(d.workRole)+'</td><td>'+esc(d.contractor?.name||'—')+'</td><td>'+esc(d.ownerName||'—')+'</td><td><span class="pill">'+(d.isActive===false?'غیرفعال':'فعال')+'</span></td><td><button class="btn ghost" onclick="editDevice('+d.id+')">ویرایش</button> <button class="btn secondary" onclick="setDeviceStatus('+d.id+','+(!d.isActive)+')">'+(d.isActive?'غیرفعال‌سازی':'فعال‌سازی')+'</button> <button class="btn ghost" onclick="deleteItem(\'/api/devices/'+d.id+'\',\'دستگاه\',loadDevices)">حذف</button></td></tr>').join('')||emptyRow(9)}catch(e){toast(e.message)}}
let editingContractorId=null;

/* وضعیت: گفت‌وگوی سفارشی async آریا جایگزین alert/confirm/prompt مرورگر؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
function aryaDialog(kind,message,options={}){
 return new Promise(resolve=>{
  let dialog=document.getElementById('aryaCustomDialog');
  if(!dialog){
   dialog=document.createElement('dialog');dialog.id='aryaCustomDialog';dialog.className='arya-custom-dialog';
   dialog.innerHTML='<form class="arya-dialog-card"><p class="arya-dialog-message"></p><input class="arya-dialog-input" autocomplete="off"><div class="arya-dialog-actions"><button type="button" class="arya-dialog-cancel">انصراف</button><button type="submit" value="ok" class="arya-dialog-ok">تأیید</button></div></form>';
   document.body.appendChild(dialog);
  }
  const form=dialog.querySelector('form'),input=dialog.querySelector('input'),messageNode=dialog.querySelector('p');
  const cancel=dialog.querySelector('.arya-dialog-cancel'),ok=dialog.querySelector('.arya-dialog-ok');
  messageNode.textContent=String(message??'');input.hidden=kind!=='prompt';input.type=options.password?'password':'text';
  input.value=options.placeholder||'';input.minLength=options.minLength||0;input.placeholder=options.placeholder||'';
  cancel.hidden=kind==='alert';ok.textContent=kind==='alert'?'بستن':kind==='confirm'?'بله':'تأیید';
  let settled=false;
  const finish=value=>{if(settled)return;settled=true;dialog.removeEventListener('cancel',onCancel);resolve(value)};
  const onCancel=e=>{e.preventDefault();dialog.close();finish(kind==='confirm'?false:null)};
  dialog.addEventListener('cancel',onCancel);
  const submit=()=>{if(kind==='prompt'&&input.value.length<(options.minLength||0)){input.setCustomValidity('حداقل '+options.minLength+' نویسه وارد کنید.');input.reportValidity();return}input.setCustomValidity('');dialog.close();finish(kind==='prompt'?input.value:kind==='confirm'?true:undefined)};
  form.onsubmit=e=>{e.preventDefault();submit()};
  ok.onclick=e=>{e.preventDefault();submit()};
  cancel.onclick=()=>{dialog.close();finish(kind==='confirm'?false:null)};
  dialog.onclose=()=>finish(kind==='confirm'?false:null);
  dialog.showModal();
  if(kind==='prompt'){input.focus();input.select()}else ok.focus();
 });
}

function resetContractorForm(){editingContractorId=null;$('contractorForm').reset();$('saveContractorBtn').textContent='ثبت پیمانکار';$('cancelContractorEdit').style.display='none';$('contractorForm').scrollIntoView({behavior:'smooth',block:'center'});refreshDateControls()}
function editContractor(id){const c=contractors.find(x=>x.id===id);if(!c)return;editingContractorId=id;const f=$('contractorForm');for(const key of ['name','phone','nationalId','address','bankName','accountNumber','iban'])f.elements[key].value=c[key]||'';$('contractStartDate').value=c.contractStartDate||'';$('contractEndDate').value=c.contractEndDate||'';refreshDateControls();$('saveContractorBtn').textContent='ذخیره تغییرات';$('cancelContractorEdit').style.display='';f.scrollIntoView({behavior:'smooth',block:'center'})}
async function setContractorStatus(id,isActive){const effectiveFrom=$('contractorStatusDate').value;if(!effectiveFrom){toast('ابتدا تاریخ اثر تغییر وضعیت را انتخاب کنید.');return}try{await api('/api/contractors/'+id+'/status',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({isActive,effectiveFrom})});await loadContractors();await loadDevices();toast(isActive?'پیمانکار از تاریخ انتخاب‌شده فعال شد.':'پیمانکار از تاریخ انتخاب‌شده غیرفعال شد.')}catch(e){toast(e.message)}}
async function loadContractors(){try{contractors=await api('/api/contractors');setDataOptions('deviceContractor','بدون پیمانکار',contractors.filter(c=>c.isActive),c=>c.id,c=>c.name);$('contractorRows').innerHTML=contractors.map(c=>{const period=(c.contractStartDate?dateFmt(c.contractStartDate):'—')+' تا '+(c.contractEndDate?dateFmt(c.contractEndDate):'—');return '<tr><td>'+c.id+'</td><td>'+esc(c.name)+'</td><td>'+esc(c.phone||'—')+'</td><td>'+esc(c.nationalId||'—')+'</td><td>'+esc(period)+'</td><td><span class="pill">'+(c.isActive?'فعال':'غیرفعال')+'</span></td><td><button class="btn ghost" onclick="editContractor('+c.id+')">ویرایش</button> <button class="btn '+(c.isActive?'danger':'')+'" onclick="setContractorStatus('+c.id+','+(!c.isActive)+')">'+(c.isActive?'غیرفعال‌سازی':'فعال‌سازی')+'</button> <button class="btn ghost" onclick="deleteItem(\'/api/contractors/'+c.id+'\',\'پیمانکار\',loadContractors)">حذف</button></td></tr>'}).join('')||emptyRow(7)}catch(e){toast(e.message)}}
let cachedRates=[];
async function loadRates(){try{cachedRates=await api('/api/rates');$('rateRows').innerHTML=cachedRates.map(x=>'<tr><td>'+esc(dateFmt(x.effectiveDate))+'</td><td>'+(x.deviceCode?esc(x.deviceCode):'<span class="pill blue">عمومی</span>')+'</td><td>'+esc(x.rateType)+'</td><td>'+fmtMoney(x.amount)+'</td><td><button class="btn ghost" onclick="editRate('+x.id+')">ویرایش</button> <button class="btn ghost" onclick="deleteItem(\'/api/rates/'+x.id+'\',\'تعرفه\',loadRates)">حذف</button></td></tr>').join('')||emptyRow(5)}catch(e){toast(e.message)}}
async function deleteItem(path,label,refresh){if(!await aryaDialog('confirm','حذف دائمی '+label+' انجام شود؟'))return;try{await api(path,{method:'DELETE'});await refresh();await loadSummary();toast(label+' حذف شد و فهرست به‌روزرسانی شد.')}catch(e){toast('حذف '+label+' انجام نشد: '+e.message)}}
function editDevice(id){const d=devices.find(x=>x.id===id);if(!d)return;editingDeviceId=id;const f=$('deviceForm');for(const k of ['code','name','identityMode','licensePlate','type','workRole','ownerName'])f.elements[k].value=d[k]||'';f.elements.contractorId.value=d.contractorId||'';$('deviceIdentityMode').dispatchEvent(new Event('change'));f.scrollIntoView({behavior:'smooth',block:'center'});f.querySelector('button[type=submit]').textContent='ذخیره تغییرات'}
async function setDeviceStatus(id,isActive){try{await api('/api/devices/'+id+'/status',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({isActive})});await loadDevices();toast(isActive?'دستگاه فعال شد.':'دستگاه غیرفعال شد.')}catch(e){toast(e.message)}}
function editRate(id){const x=cachedRates.find(r=>r.id===id);if(!x)return;editingRateId=id;const f=$('rateForm');f.elements.effectiveDate.value=x.effectiveDate;refreshDateControls();f.elements.deviceCode.value=x.deviceCode;f.elements.rateType.value=x.rateType;f.elements.amount.value=companySettings?.currencyUnit==='toman'?x.amount/10:x.amount;f.querySelector('button[type=submit]').textContent='ذخیره تغییرات';f.scrollIntoView({behavior:'smooth',block:'center'})}
function emptyRow(n){return '<tr><td colspan="'+n+'" class="empty">اطلاعاتی برای نمایش وجود ندارد.</td></tr>'}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
let editingWeightId=null;
function resetWeightForm(){editingWeightId=null;$('weightForm').reset();$('saveWeightBtn').textContent='ثبت و محاسبه عملیات';$('cancelWeightEdit').hidden=true;refreshDateControls()}
$('weightForm').addEventListener('submit',async e=>{e.preventDefault();if(e.target.dataset.loading==='true')return;const f=new FormData(e.target),payload={operationDate:f.get('operationDate'),operationTime:f.get('operationTime')||null,deviceCode:f.get('deviceCode'),baseName:'',baseCategoryName:'',workGroup:f.get('cargoType'),cargoType:f.get('cargoType'),origin:f.get('origin'),pella:f.get('pella'),destination:f.get('destination'),weight:Number(f.get('weight')),services:1};try{const x=await api(editingWeightId?'/api/operations/weight/'+editingWeightId:'/api/operations/weight',{method:editingWeightId?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});toast(editingWeightId?'عملیات وزنی ویرایش شد.':'عملیات ثبت شد؛ مبلغ محاسبه‌شده: '+fmtMoney(x.amount)+' '+moneyUnit());resetWeightForm();await Promise.all([loadSummary(),loadRecords()])}catch(err){toast(err.message)}});
$('fuelForm').addEventListener('submit',async e=>{
 e.preventDefault();if(e.target.dataset.loading==='true')return;const f=new FormData(e.target),payload={operationDate:f.get('operationDate'),deviceCode:f.get('deviceCode'),fuelType:f.get('fuelType'),purchase:0,consumption:Number(f.get('consumption'))};
 if(payload.consumption<=0)return toast('مقدار مصرف باید بیشتر از صفر باشد.');
 try{
  await api(editingFuelId?'/api/operations/fuel/'+editingFuelId:'/api/operations/fuel',{method:editingFuelId?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  toast(editingFuelId?'گردش سوخت ویرایش شد.':'گردش سوخت ثبت شد.');resetFuelForm();await loadFuel();
 }catch(err){toast(err.message)}
});
let editingHourId=null;
function resetHourForm(){editingHourId=null;$('hoursForm').reset();$('saveHourBtn').textContent='ثبت ساعات کارکرد';$('cancelHourEdit').hidden=true;refreshDateControls()}
$('hoursForm').addEventListener('submit',async e=>{e.preventDefault();if(e.target.dataset.loading==='true')return;const f=new FormData(e.target),start=f.get('startTime'),end=f.get('endTime'),breakHours=Number(f.get('breakHours')||0);let total=0;if(start&&end){const [sh,sm]=start.split(':').map(Number),[eh,em]=end.split(':').map(Number);total=(eh*60+em-sh*60-sm)/60;if(total<0)total+=24;if(breakHours>total)return toast('مدت توقف نمی‌تواند از کل بازه بیشتر باشد.');total=Math.max(0,total-breakHours)}const payload={operationDate:f.get('operationDate'),deviceCode:f.get('deviceCode'),regularHours:total,overtimeHours:0,startTime:start||null,endTime:end||null,breakHours,workType:f.get('workType'),isApproved:f.get('isApproved')==='true',notes:f.get('notes')};try{await api(editingHourId?'/api/operations/hours/'+editingHourId:'/api/operations/hours',{method:editingHourId?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});toast(editingHourId?'ساعات کارکرد ویرایش شد.':'ساعات کارکرد با موفقیت ثبت شد.');resetHourForm();await Promise.all([loadSummary(),loadHours()])}catch(err){toast(err.message)}});
$('deviceIdentityMode').addEventListener('change',e=>{
 const byPlate=e.target.value==='plate';
 $('deviceNameField').style.display=byPlate?'none':'';
 $('devicePlateField').style.display=byPlate?'':'none';
 $('deviceName').required=!byPlate;
 $('devicePlate').required=byPlate;
});
let editingDeviceId=null,editingRateId=null;
$('deviceForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target),payload={code:f.get('code'),name:f.get('name'),identityMode:f.get('identityMode'),licensePlate:f.get('licensePlate'),type:f.get('type'),workRole:f.get('workRole'),contractorId:f.get('contractorId')?Number(f.get('contractorId')):null,ownerName:String(f.get('ownerName')||'').trim()||null};try{await api(editingDeviceId?'/api/devices/'+editingDeviceId:'/api/devices',{method:editingDeviceId?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});toast(editingDeviceId?'دستگاه ویرایش شد.':'دستگاه ثبت شد.');editingDeviceId=null;e.target.reset();e.target.querySelector('button[type=submit]').textContent='ثبت دستگاه';$('deviceIdentityMode').dispatchEvent(new Event('change'));await loadDevices()}catch(err){toast(err.message)}});
$('contractorStatusDate').value=localTodayIso();refreshDateControls();
$('contractorForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target);const payload={name:f.get('name'),phone:f.get('phone'),nationalId:f.get('nationalId'),address:f.get('address'),bankName:f.get('bankName'),accountNumber:f.get('accountNumber'),iban:f.get('iban'),contractStartDate:f.get('contractStartDate')||null,contractEndDate:f.get('contractEndDate')||null};const btn=$('saveContractorBtn');btn.disabled=true;try{if(editingContractorId){await api('/api/contractors/'+editingContractorId,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});toast('اطلاعات پیمانکار ویرایش شد.')}else{await post('/api/contractors',payload);toast('پیمانکار ثبت شد.')}resetContractorForm();await loadContractors()}catch(err){toast(err.message)}finally{btn.disabled=false}});
$('rateForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target),payload={effectiveDate:f.get('effectiveDate'),deviceCode:f.get('deviceCode'),rateType:f.get('rateType'),amount:Number(f.get('amount'))};try{await api(editingRateId?'/api/rates/'+editingRateId:'/api/rates',{method:editingRateId?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});toast(editingRateId?'تعرفه ویرایش شد.':'تعرفه ثبت شد.');editingRateId=null;e.target.reset();e.target.querySelector('button[type=submit]').textContent='ثبت تعرفه';await loadRates()}catch(err){toast(err.message)}});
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
 const start=historyPage*historyPageSize,rows=filteredHistoryRows.slice(start,start+historyPageSize);
 $('historyRows').innerHTML=rows.map(row=>{
  const x=historySnapshot(row),date=x.operationDate||'—',device=x.deviceCode||'—';
  const canEdit=row.action!=='delete';
  const changed=row.action==='update'&&row.beforeJson&&row.afterJson;
  return '<tr><td>'+fmt(row.id)+'</td><td>'+esc(dateFmt(row.occurredAtUtc,{dateStyle:'short',timeStyle:'medium'}))+'</td><td>'+esc(historyTypeLabels[row.entityType]||row.entityType)+'</td><td><span class="pill">'+esc(historyActionLabels[row.action]||row.action)+'</span></td><td>'+esc(dateFmt(date))+'</td><td>'+esc(device)+'</td><td>'+historyDetail(row)+'</td><td>'+esc(row.username||'—')+'</td><td>'+(changed?'<button class="btn ghost" onclick="showHistoryDiff('+row.id+')">مشاهده</button>':'—')+(canEdit?'<button class="btn ghost" onclick="editHistoryRecord('+row.id+')">ویرایش</button>':'')+'</td></tr>';
 }).join('')||'<tr><td colspan="9" class="empty">رکوردی با این فیلترها پیدا نشد.</td></tr>';
 $('historyCount').textContent=fmt(filteredHistoryRows.length)+' رویداد از '+fmt(unifiedHistoryRows.length)+' رویداد';
 $('historyPageInfo').textContent='نمایش '+fmt(Math.min(start+1,filteredHistoryRows.length))+' تا '+fmt(Math.min(start+rows.length,filteredHistoryRows.length));
 $('historyPageLabel').textContent='صفحه '+fmt(historyPage+1)+' از '+fmt(Math.max(1,Math.ceil(filteredHistoryRows.length/historyPageSize)));
 $('historyPrev').disabled=historyPage<=0;$('historyNext').disabled=start+historyPageSize>=filteredHistoryRows.length;
}
async function loadUnifiedHistory(showToast=false){
 try{
  const first=await api('/api/operations/history?take=1000&skip=0');
  unifiedHistoryRows=[...(first.rows||[])];let offset=unifiedHistoryRows.length;
  while(offset<Number(first.total||0)){
   const next=await api('/api/operations/history?take=1000&skip='+offset);
   const batch=next.rows||[];if(!batch.length)break;unifiedHistoryRows.push(...batch);offset+=batch.length;
  }
  filterUnifiedHistory();
  if(showToast)toast('سوابق جامع به‌روزرسانی شد.');
  return true;
 }catch(e){toast('دریافت سوابق جامع ناموفق بود: '+e.message);return false}
}
function filterUnifiedHistory(){
 const term=($('historySearch')?.value||'').trim().toLowerCase(),type=$('historyType')?.value||'',action=$('historyAction')?.value||'';
 const from=$('historyFrom')?.value||'',to=$('historyTo')?.value||'';
 filteredHistoryRows=unifiedHistoryRows.filter(row=>{
  if(type&&row.entityType!==type)return false;if(action&&row.action!==action)return false;
  const stamp=String(row.occurredAtUtc||'').slice(0,10);if(from&&stamp<from)return false;if(to&&stamp>to)return false;
  const hay=[row.username,row.entityType,row.action,row.beforeJson,row.afterJson].join(' ').toLowerCase();
  return !term||hay.includes(term);
 });
 filteredHistoryRows.sort((a,b)=>{
  const av=historySortKey==='id'?Number(a.id):historySortKey==='occurredAtUtc'?Date.parse(a.occurredAtUtc):historySortKey==='entityType'?a.entityType:historySortKey==='action'?a.action:historySortKey==='operationDate'?String(historyValue(a,'operationDate')):String(historyValue(a,'deviceCode'));
  const bv=historySortKey==='id'?Number(b.id):historySortKey==='occurredAtUtc'?Date.parse(b.occurredAtUtc):historySortKey==='entityType'?b.entityType:historySortKey==='action'?b.action:historySortKey==='operationDate'?String(historyValue(b,'operationDate')):String(historyValue(b,'deviceCode'));
  const cmp=typeof av==='number'&&typeof bv==='number'?av-bv:String(av).localeCompare(String(bv),'fa');return historySortDesc?-cmp:cmp;
 });
 historyPage=0;renderUnifiedHistory();
}
function sortUnifiedHistory(key){if(historySortKey===key)historySortDesc=!historySortDesc;else{historySortKey=key;historySortDesc=true}filterUnifiedHistory()}
function changeUnifiedHistoryPage(delta){historyPage=Math.max(0,Math.min(Math.ceil(filteredHistoryRows.length/historyPageSize)-1,historyPage+delta));renderUnifiedHistory()}
function resetUnifiedHistoryFilters(){['historySearch','historyType','historyAction','historyFrom','historyTo'].forEach(id=>{const el=$(id);if(el)el.value=''});refreshDateControls();filterUnifiedHistory()}
async function showHistoryDiff(id){
 const row=unifiedHistoryRows.find(x=>Number(x.id)===Number(id));if(!row)return;
 const before=historySnapshot({...row,afterJson:null}),after=historySnapshot(row);
 const keys=[...new Set([...Object.keys(before),...Object.keys(after)])];
 const labels={operationDate:'تاریخ عملیات',deviceCode:'دستگاه',baseName:'مبنا',baseCategoryName:'دسته‌بندی',workGroup:'گروه کاری',weight:'وزن',services:'خدمات',regularHours:'موظفی',overtimeHours:'اضافه‌کاری',purchase:'خرید سوخت',consumption:'مصرف سوخت',amount:'مبلغ'};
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
function filterHourRows(){
 const term=($('hourSearch')?.value||'').trim().toLowerCase(),from=$('hourFrom')?.value||'',to=$('hourTo')?.value||'';
 renderHourRows(sortGridRows(hourRowsData.filter(x=>(!term||String(x.deviceCode||'').toLowerCase().includes(term))&&(!from||x.operationDate>=from)&&(!to||x.operationDate<=to)),'hours'));
}
function renderHourRows(rows){
 $('hourRows').innerHTML=rows.map(x=>'<tr><td>'+esc(dateFmt(x.operationDate))+'</td><td>'+esc(x.deviceCode)+'</td><td>'+esc(x.startTime||'—')+'</td><td>'+esc(x.endTime||'—')+'</td><td>'+fmt(x.breakHours)+'</td><td>'+esc(x.workType||'—')+'</td><td>'+(x.isApproved?'تأیید شده':'در انتظار')+'</td><td>'+esc(x.notes||'—')+'</td><td>'+fmt(Number(x.regularHours||0)+Number(x.overtimeHours||0))+'</td><td><button class="btn ghost" onclick="editHourOperation('+x.id+')">ویرایش</button> <button class="btn ghost" onclick="deleteItem(&quot;/api/operations/hours/'+x.id+'&quot;,&quot;ساعات کارکرد&quot;,loadHours)">حذف</button></td></tr>').join('')||emptyRow(10);
}
async function loadRecords(){try{const q=new URLSearchParams();if($('recordFrom').value)q.set('from',$('recordFrom').value);if($('recordTo').value)q.set('to',$('recordTo').value);q.set('_refresh',String(Date.now()));records=await api('/api/operations/weight?'+q);filterRecords();return true}catch(e){toast('دریافت دوباره سوابق عملیات ناموفق بود: '+e.message);return false}}
function renderRecords(rows){
 const body=$('recordRows');
 if(!body)return;
 body.innerHTML=(rows||[]).map(x=>{
  const id=Number(x.id);
  return '<tr><td>'+esc(dateFmt(x.operationDate))+'</td><td>'+esc(x.operationTime||'—')+'</td><td>'+esc(x.deviceCode||'—')+'</td><td>'+esc(x.cargoType||x.workGroup||'—')+'</td><td>'+fmtWeight(x.weight)+'</td><td>'+esc(x.origin||'—')+'</td><td>'+esc(x.pella||'—')+'</td><td>'+esc(x.destination||'—')+'</td><td>'+fmtMoney(x.amount)+'</td><td><button class="btn ghost" onclick="editWeightOperation('+id+')">ویرایش</button> <button class="btn ghost" onclick="deleteItem(&quot;/api/operations/weight/'+id+'&quot;,&quot;عملیات وزنی&quot;,loadRecords)">حذف</button></td></tr>';
 }).join('')||emptyRow(10);
}
async function refreshRecords(button){const old=button?.textContent;if(button){button.disabled=true;button.textContent='در حال دریافت...'}try{const results=await loadUnifiedHistory();if(results)toast('سوابق از سرور به‌روزرسانی شد.')}finally{if(button){button.disabled=false;button.textContent=old||'به‌روزرسانی'}}}
async function editWeightOperation(id){
 const f=$('weightForm'),controls=[...f.querySelectorAll('input,select,button')];
 f.dataset.loading='true';controls.forEach(el=>el.disabled=true);
 try{
  const x=await api('/api/operations/weight').then(rows=>rows.find(r=>Number(r.id)===Number(id)));if(!x)return;
  editingWeightId=id;go('weight');
  f.elements.operationDate.value=x.operationDate;f.elements.operationTime.value=x.operationTime||'';f.elements.deviceCode.value=x.deviceCode;f.elements.cargoType.value=x.cargoType||x.workGroup||'';f.elements.origin.value=x.origin||'';f.elements.pella.value=x.pella||'';f.elements.destination.value=x.destination||'';
  f.elements.weight.value=Number(companySettings?.weightUnit==='kg'?x.weight*1000:x.weight);
  refreshDateControls();$('saveWeightBtn').textContent='ذخیره تغییرات';$('cancelWeightEdit').hidden=false;
  f.scrollIntoView({behavior:'smooth',block:'center'});
 }catch(err){toast(err.message)}
 finally{f.dataset.loading='false';controls.forEach(el=>el.disabled=false)}
}
let fuelRows=[],editingFuelId=null;
function resetFuelForm(){editingFuelId=null;$('fuelForm').reset();$('saveFuelBtn').textContent='ثبت گردش سوخت';$('cancelFuelEdit').style.display='none';refreshDateControls()}
function filterFuelRows(){const term=$('fuelSearch').value.trim().toLowerCase();renderFuelRows(sortGridRows(fuelRows.filter(x=>((x.deviceCode||'')+' '+(x.fuelType||'')).toLowerCase().includes(term)),'fuel'))}
function renderFuelRows(rows){
 $('fuelRows').innerHTML=rows.map(x=>'<tr><td>'+fmt(x.id)+'</td><td>'+esc(dateFmt(x.operationDate))+'</td><td>'+esc(x.deviceCode)+'</td><td>'+esc(x.fuelType||'—')+'</td><td>'+fmt(x.consumption)+'</td><td><button class="btn ghost" onclick="editFuel('+x.id+')">ویرایش</button> <button class="btn ghost" onclick="deleteItem(&quot;/api/operations/fuel/'+x.id+'&quot;,&quot;مصرف سوخت&quot;,loadFuel)">حذف</button></td></tr>').join('')||emptyRow(6);
}
async function loadFuel(){
 try{
  const q=new URLSearchParams();if($('fuelFrom').value)q.set('from',$('fuelFrom').value);if($('fuelTo').value)q.set('to',$('fuelTo').value);
  fuelRows=await api('/api/operations/fuel'+(q.size?'?'+q:''));
  filterFuelRows();
  const consumption=fuelRows.reduce((s,x)=>s+Number(x.consumption||0),0);$('fuelTotalConsumption').textContent=fmt(consumption);await loadFuelInventory();
 }catch(e){toast('دریافت اطلاعات سوخت ناموفق بود: '+e.message)}
}
async function refreshFuel(button){const old=button?.textContent;if(button){button.disabled=true;button.textContent='در حال دریافت...'}try{await loadFuel();}finally{if(button){button.disabled=false;button.textContent=old||'به‌روزرسانی'}}}
async function editFuel(id){
 const f=$('fuelForm'),controls=[...f.querySelectorAll('input,select,button')];
 f.dataset.loading='true';controls.forEach(el=>el.disabled=true);
 try{
  const x=await api('/api/operations/fuel').then(rows=>rows.find(r=>Number(r.id)===Number(id)));if(!x)return;
  editingFuelId=id;f.elements.operationDate.value=x.operationDate;f.elements.deviceCode.value=x.deviceCode;f.elements.fuelType.value=x.fuelType||'سوخت دولتی از شرکت نفت';f.elements.consumption.value=x.consumption;
  refreshDateControls();$('saveFuelBtn').textContent='ذخیره تغییرات';$('cancelFuelEdit').style.display='';
  f.scrollIntoView({behavior:'smooth',block:'center'});
 }catch(err){toast(err.message)}
 finally{f.dataset.loading='false';controls.forEach(el=>el.disabled=false)}
}


async function loadFuelTypes(){try{const rows=await api('/api/fuel/types');document.querySelectorAll('select[name="fuelType"]').forEach(select=>{const selected=select.value;select.innerHTML=rows.map(x=>'<option value="'+esc(x.name)+'">'+esc(x.name)+'</option>').join('');if(rows.some(x=>x.name===selected))select.value=selected});$('fuelTypeList').textContent=rows.map(x=>x.name).join(' · ')||'هنوز نوع سوختی تعریف نشده است.'}catch(e){toast(e.message)}}
$('fuelTypeForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target);try{await post('/api/fuel/types',{name:f.get('name')});e.target.reset();toast('نوع سوخت اضافه شد.');await loadFuelTypes()}catch(err){toast(err.message)}});
async function loadFuelInventory(){try{const rows=await api('/api/fuel/inventory');$('fuelInventoryRows').innerHTML=rows.map(x=>'<tr><td>'+esc(x.fuelType)+'</td><td>'+fmt(x.purchased)+'</td><td>'+fmt(x.consumed)+'</td><td><b>'+fmt(x.balance)+'</b></td></tr>').join('');const total=rows.find(x=>x.fuelType==='مجموع مخزن');if(total){$('fuelTotalPurchase').textContent=fmt(total.purchased);$('fuelTotalConsumption').textContent=fmt(total.consumed);$('fuelTotalBalance').textContent=fmt(total.balance)}}catch(e){toast(e.message)}}
async function loadFuelPurchases(){try{const rows=await api('/api/fuel/purchases');$('fuelPurchaseRows').innerHTML=rows.map(x=>'<tr><td>'+esc(dateFmt(x.operationDate))+'</td><td>'+esc(x.fuelType)+'</td><td>'+fmt(x.quantity)+'</td><td>'+fmtMoney(x.totalAmount)+'</td><td>'+esc(x.supplier||'—')+'</td><td>'+esc(x.invoiceNumber||'—')+'</td><td><button class="btn ghost" onclick="deleteItem(&quot;/api/fuel/purchases/'+x.id+'&quot;,&quot;ورودی مخزن&quot;,loadFuelPurchases)">حذف</button></td></tr>').join('')||emptyRow(7)}catch(e){toast(e.message)}}
$('fuelPurchaseForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target),payload={operationDate:f.get('operationDate'),fuelType:f.get('fuelType'),quantity:Number(f.get('quantity')),unitPrice:Number(f.get('unitPrice')),supplier:f.get('supplier'),invoiceNumber:f.get('invoiceNumber'),notes:f.get('notes')};try{await post('/api/fuel/purchases',payload);e.target.reset();refreshDateControls();toast('ورود سوخت به مخزن ثبت شد.');await Promise.all([loadFuelInventory(),loadFuelPurchases()])}catch(err){toast(err.message)}});
async function loadFinance(){try{const [rows,summary,contractors,journal,trialBalance]=await Promise.all([api('/api/finance/transactions'),api('/api/finance/summary'),api('/api/reports/contractor-monthly'),api('/api/finance/journal'),api('/api/finance/trial-balance')]);$('financeJournalRows').innerHTML=journal.map(x=>'<tr><td>'+esc(dateFmt(x.date))+'</td><td>'+esc(x.account)+'</td><td>'+fmtMoney(x.debit)+'</td><td>'+fmtMoney(x.credit)+'</td><td>'+esc(x.description||x.reference||'—')+'</td></tr>').join('')||emptyRow(5);$('financeTrialBalanceRows').innerHTML=trialBalance.map(x=>'<tr><td>'+esc(x.account)+'</td><td>'+fmtMoney(x.debit)+'</td><td>'+fmtMoney(x.credit)+'</td><td>'+fmtMoney(x.balance)+'</td></tr>').join('')||emptyRow(4);$('financeIncome').textContent=fmtMoney(summary.income);$('financeExpense').textContent=fmtMoney(summary.expense);$('financeBalance').textContent=fmtMoney(summary.balance);$('financeGross').textContent=fmtMoney(contractors.reduce((s,x)=>s+Number(x.grossAmount||0),0));$('financeRetention').textContent=fmtMoney(contractors.reduce((s,x)=>s+Number(x.retentionAmount||0),0));$('financeNet').textContent=fmtMoney(contractors.reduce((s,x)=>s+Number(x.netAmount||0),0));$('financeContractorRows').innerHTML=contractors.map(x=>'<tr><td>'+esc(x.contractorName||'—')+'</td><td>'+fmtMoney(x.grossAmount)+'</td><td>'+fmtMoney(x.retentionAmount)+'</td><td>'+fmtMoney(x.netAmount)+'</td></tr>').join('')||emptyRow(4);$('financeRows').innerHTML=rows.map(x=>'<tr><td>'+esc(dateFmt(x.transactionDate))+'</td><td><span class="pill">'+(x.direction==='income'?'دریافت':'پرداخت')+'</span></td><td>'+esc(x.category)+'</td><td>'+fmtMoney(x.amount)+'</td><td>'+esc(x.party||'—')+'</td><td>'+esc(x.account||'—')+'</td><td>'+esc(x.description||'—')+'</td><td><button class="btn ghost" onclick="deleteItem(&quot;/api/finance/transactions/'+x.id+'&quot;,&quot;تراکنش مالی&quot;,loadFinance)">حذف</button></td></tr>').join('')||emptyRow(8)}catch(e){toast(e.message)}}
$('financeForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target),payload={transactionDate:f.get('transactionDate'),direction:f.get('direction'),category:f.get('category'),amount:Number(f.get('amount')),party:f.get('party'),account:f.get('account'),reference:f.get('reference'),description:f.get('description')};try{await post('/api/finance/transactions',payload);e.target.reset();refreshDateControls();toast('تراکنش مالی ثبت شد.');await loadFinance()}catch(err){toast(err.message)}});

async function loadHours(){try{const q=new URLSearchParams();if($('hourFrom')?.value)q.set('from',$('hourFrom').value);if($('hourTo')?.value)q.set('to',$('hourTo').value);hourRowsData=await api('/api/operations/hours?'+q+'&_refresh='+Date.now());filterHourRows();return true}catch(e){toast('دریافت دوباره ساعات کارکرد ناموفق بود: '+e.message);return false}}
async function refreshHours(button){const old=button?.textContent;if(button){button.disabled=true;button.textContent='در حال دریافت...'}try{if(await loadHours())toast('سوابق ساعات از سرور به‌روزرسانی شد.')}finally{if(button){button.disabled=false;button.textContent=old||'به‌روزرسانی'}}}
async function editHourOperation(id){
 const f=$('hoursForm'),controls=[...f.querySelectorAll('input,select,button')];
 f.dataset.loading='true';controls.forEach(el=>el.disabled=true);
 try{
  const x=await api('/api/operations/hours').then(rows=>rows.find(r=>Number(r.id)===Number(id)));if(!x)return;
  editingHourId=id;go('hours');
  f.elements.operationDate.value=x.operationDate;f.elements.deviceCode.value=x.deviceCode;f.elements.startTime.value=x.startTime||'';f.elements.endTime.value=x.endTime||'';f.elements.breakHours.value=x.breakHours||0;f.elements.workType.value=x.workType||'';f.elements.isApproved.value=String(!!x.isApproved);f.elements.notes.value=x.notes||'';
  refreshDateControls();$('saveHourBtn').textContent='ذخیره تغییرات';$('cancelHourEdit').hidden=false;
  f.scrollIntoView({behavior:'smooth',block:'center'});
 }catch(err){toast(err.message)}
 finally{f.dataset.loading='false';controls.forEach(el=>el.disabled=false)}
}
function filterRecords(){const term=($('recordSearch')?.value||'').toLowerCase();renderRecords(sortGridRows(records.filter(x=>(x.deviceCode+' '+(x.baseCategoryName||'')+' '+(x.baseName||'')+' '+x.workGroup+' '+(x.cargoType||'')+' '+(x.origin||'')+' '+(x.pella||'')+' '+(x.destination||'')).toLowerCase().includes(term)),'weight'))}
async function exportXlsx(){try{let q=new URLSearchParams();if($('reportFrom').value)q.set('from',$('reportFrom').value);if($('reportTo').value)q.set('to',$('reportTo').value);const b=await api('/api/export/weight-xlsx?'+q);downloadBlob(b,'گزارش-عملیات-وزنی.xlsx');toast('فایل صفحه‌گسترده آماده شد.')}catch(e){toast(e.message)}}

let pellas=[],baseCategories=[],editingPellaId=null,editingBaseCategoryId=null;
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
async function saveBaseMapping(){const cargo=$('mapCargo').value.trim(),pella=$('mapPella').value,base=$('mapBase').value.trim(),categoryId=Number($('mapBaseCategory').value);if(!cargo||!pella||!base||!categoryId)return toast('نوع بار، پله، نام مبنا و دسته‌بندی را کامل کنید.');try{await post('/api/base-mappings',{cargoType:cargo,pella,baseName:base,baseCategoryId:categoryId});$('mapCargo').value='';$('mapPella').value='';$('mapBase').value='';$('mapBaseCategory').value='';await loadBaseMappings();await revalidateScaleRows();toast('نگاشت مبنا و دسته‌بندی ذخیره شد؛ اعتبار ردیف‌های بارگذاری‌شده دوباره بررسی شد.')}catch(e){toast(e.message)}}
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
async function deleteBaseMapping(id){if(!await aryaDialog('confirm','نگاشت انتخاب‌شده حذف شود؟'))return;try{await api('/api/base-mappings/'+id,{method:'DELETE'});await loadBaseMappings()}catch(e){toast(e.message)}}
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
 $('scalePreviewArea').innerHTML='<div class="notice">کل ردیف‌ها: <b>'+fmt(result.total)+'</b> | معتبر: <b id="scaleReadyCount">'+fmt(window.irpScalePreviewRows.filter(x=>x.canImport).length)+'</b> | نمایش: <b id="scaleVisibleCount">'+fmt(result.total)+'</b></div><div class="scale-slicer"><label>فیلتر سریع کد ماشین (اسلایسر)</label><select id="scaleCodeSlicer" multiple size="3" onchange="filterScaleRows()">'+codes.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('')+'</select><small>برای انتخاب چند کد، در رایانه Ctrl و در موبایل لمس چندگانه را استفاده کنید.</small></div><div class="table-wrap scale-table-wrap"><table class="scale-table"><thead><tr><th>نوع بار</th><th>وزن</th><th>ساعت</th><th>تاریخ</th><th>پلاک</th><th>پله</th><th>بارگیری</th><th>سرویس</th><th>کد</th><th>اعتبار</th></tr><tr class="scale-filters">'+['cargoType','weight','operationTime','operationDate','vehiclePlate','pella','loadingDeviceCode','service','carrierDeviceCode'].map(f=>'<th><input id="scaleFilter_'+f+'" placeholder="فیلتر" oninput="filterScaleRows()"></th>').join('')+'<th></th></tr></thead><tbody id="scalePreviewRows"></tbody></table></div><div class="form-actions"><button class="btn" id="rebuildScaleBtn" onclick="finalizeScaleImport()">بازسازی دیتابیس و ثبت خلاصه</button><span class="muted">ردیف‌های فاقد اطلاعات اجباری یا دارای پلاک ناشناخته ثبت نمی‌شوند.</span></div>';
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
