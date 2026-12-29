/* وضعیت: هسته مشترک رابط آریا؛ تاریخ‌ها با موتور مستقل سه‌تقویمی مدیریت می‌شوند و به کنترل‌های legacy وابسته نیستند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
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
/* وضعیت: موتور تاریخ آریا سه تقویم شمسی، میلادی و قمری ام‌القری را با مقدار داخلی ISO مدیریت می‌کند؛ قرارداد ورودی‌ها و hidden fieldها حفظ شده است. تغییر بعدی این بخش نیازمند تأیید مالک پروژه است. */
const calendarName=(type=companySettings?.calendarType)=>type==='gregorian'?'gregory':type==='hijri'?'islamic-umalqura':'persian';
const dateFmt=(iso,options={})=>{if(!iso)return '';const dateOnly=String(iso).length===10,date=dateOnly?fromIsoDate(iso):new Date(iso);return date?new Intl.DateTimeFormat('fa-IR-u-nu-arabext',{calendar:calendarName(),...options,...(dateOnly?{timeZone:'UTC'}:{})}).format(date):''};
const dateLocale=()=>'fa-IR-u-nu-arabext';
/*
 * Derived from Kashi's Persian date conversion (Borkowski / jalaali-js).
 * Copyright (c) 2026 Kashi contributors
 *
 * MIT License
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
/* وضعیت: تبدیل شمسی با الگوریتم Borkowski/jalaali-js هم‌روش با Kashi انجام می‌شود؛ کد در لایه آریا نگهداری می‌شود و third_party فقط خواندنی است. */
const JALALI_MONTHS=Object.freeze(['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند']);
const JALALI_BREAKS=[-61,9,38,199,426,686,756,818,1111,1181,1210,1635,2060,2097,2192,2262,2324,2394,2456,3178];
const jalaliDiv=(a,b)=>~~(a/b);
const jalaliMod=(a,b)=>a-~~(a/b)*b;
function jalaliCal(year){
 const gy=year+621;
 let leapJ=-14,jp=JALALI_BREAKS[0],jump=0;
 if(year<jp||year>=JALALI_BREAKS[JALALI_BREAKS.length-1])throw new RangeError('Jalali year is outside the supported range.');
 for(let i=1;i<JALALI_BREAKS.length;i++){
  const jm=JALALI_BREAKS[i];jump=jm-jp;
  if(year<jm)break;
  leapJ+=jalaliDiv(jump,33)*8+jalaliDiv(jalaliMod(jump,33),4);
  jp=jm;
 }
 let n=year-jp;
 leapJ+=jalaliDiv(n,33)*8+jalaliDiv(jalaliMod(n,33)+3,4);
 if(jalaliMod(jump,33)===4&&jump-n===4)leapJ++;
 const leapG=jalaliDiv(gy,4)-jalaliDiv((jalaliDiv(gy,100)+1)*3,4)-150;
 const march=20+leapJ-leapG;
 if(jump-n<6)n=n-jump+jalaliDiv(jump+4,33)*33;
 let leap=jalaliMod(jalaliMod(n+1,33)-1,4);
 if(leap===-1)leap=4;
 return {leap,gy,march};
}
function jalaliG2d(gy,gm,gd){
 let day=jalaliDiv((gy+jalaliDiv(gm-8,6)+100100)*1461,4)+jalaliDiv(153*jalaliMod(gm+9,12)+2,5)+gd-34840408;
 day=day-jalaliDiv(jalaliDiv(gy+100100+jalaliDiv(gm-8,6),100)*3,4)+752;
 return day;
}
function jalaliD2g(jdn){
 let j=4*jdn+139361631;
 j=j+jalaliDiv(jalaliDiv(4*jdn+183187720,146097)*3,4)*4-3908;
 const i=jalaliDiv(jalaliMod(j,1461),4)*5+308;
 const gd=jalaliDiv(jalaliMod(i,153),5)+1;
 const gm=jalaliMod(jalaliDiv(i,153),12)+1;
 const gy=jalaliDiv(j,1461)-100100+jalaliDiv(8-gm,6);
 return {gy,gm,gd};
}
function jalaliJ2d(jy,jm,jd){
 const rule=jalaliCal(jy);
 return jalaliG2d(rule.gy,3,rule.march)+(jm-1)*31-jalaliDiv(jm,7)*(jm-7)+jd-1;
}
function jalaliD2j(jdn){
 const {gy}=jalaliD2g(jdn);
 let jy=gy-621;
 const rule=jalaliCal(jy);
 let k=jdn-jalaliG2d(gy,3,rule.march);
 if(k>=0){
  if(k<=185)return {year:jy,month:1+jalaliDiv(k,31),day:jalaliMod(k,31)+1};
  k-=186;
 }else{
  jy--;
  k+=179;
  if(rule.leap===1)k++;
 }
 return {year:jy,month:7+jalaliDiv(k,30),day:jalaliMod(k,30)+1};
}
function jalaliMonthLength(year,month){
 if(month<=6)return 31;
 if(month<=11)return 30;
 return jalaliCal(year).leap===0?30:29;
}
function isValidJalaliDate(year,month,day){
 if(![year,month,day].every(Number.isInteger)||year< -61||year>=3178||month<1||month>12||day<1)return false;
 try{return day<=jalaliMonthLength(year,month)}catch{return false}
}
const calendarFormatters=new Map();
const calendarFormatter=(calendar=calendarName())=>{if(!calendarFormatters.has(calendar))calendarFormatters.set(calendar,new Intl.DateTimeFormat('en-US-u-ca-'+calendar+'-nu-latn',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'}));return calendarFormatters.get(calendar)};
const getCalendarParts=(date,calendar=calendarName())=>{
 if(calendar==='persian')return jalaliD2j(jalaliG2d(date.getUTCFullYear(),date.getUTCMonth()+1,date.getUTCDate()));
 const parts=calendarFormatter(calendar).formatToParts(date);
 return {year:Number(parts.find(part=>part.type==='year')?.value),month:Number(parts.find(part=>part.type==='month')?.value),day:Number(parts.find(part=>part.type==='day')?.value)};
};
const createUtcDate=(year,month,day)=>{
 const date=new Date(0);
 date.setUTCHours(0,0,0,0);
 date.setUTCFullYear(year,month,day);
 return date;
};
const toIsoDate=date=>date.getUTCFullYear()+'-'+String(date.getUTCMonth()+1).padStart(2,'0')+'-'+String(date.getUTCDate()).padStart(2,'0');
const fromIsoDate=value=>{
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value||''));
 if(!match)return null;
 const date=createUtcDate(Number(match[1]),Number(match[2])-1,Number(match[3]));
 return date.getUTCFullYear()===Number(match[1])&&date.getUTCMonth()===Number(match[2])-1&&date.getUTCDate()===Number(match[3])?date:null;
};
const localTodayIso=()=>{
 const date=new Date();
 return toIsoDate(createUtcDate(date.getFullYear(),date.getMonth(),date.getDate()));
};
function calendarDateToIso(year,month,day,calendar=calendarName()){
 if(![year,month,day].every(Number.isInteger)||year<1||month<1||month>12||day<1||day>31)return null;
 if(calendar==='persian'){
  if(!isValidJalaliDate(year,month,day))return null;
  const {gy,gm,gd}=jalaliD2g(jalaliJ2d(year,month,day));
  return toIsoDate(createUtcDate(gy,gm-1,gd));
 }
 if(calendar==='gregory'){
  const direct=createUtcDate(year,month-1,day);
  return direct.getUTCFullYear()===year&&direct.getUTCMonth()===month-1&&direct.getUTCDate()===day?toIsoDate(direct):null;
 }
 const gregorianYear=calendar==='islamic-umalqura'?Math.floor(year*.970224+621.5774):year+621;
 const guess=createUtcDate(gregorianYear,month-1,Math.min(day,28));
 for(let offset=-370;offset<=370;offset++){
  const date=new Date(guess.getTime()+offset*86400000),parts=getCalendarParts(date,calendar);
  if(parts.year===year&&parts.month===month&&parts.day===day)return toIsoDate(date);
 }
 return null;
}
function monthBounds(anchor,calendar=calendarName()){
 if(!anchor)return {first:null,last:null};
 const target=getCalendarParts(anchor,calendar);
 let first=null,last=null;
 for(let offset=-35;offset<=35;offset++){
  const date=new Date(anchor.getTime()+offset*86400000),parts=getCalendarParts(date,calendar);
  if(parts.year===target.year&&parts.month===target.month){if(!first)first=date;last=date}
 }
 return {first,last};
}
function calendarMonthStart(year,month,calendar=calendarName()){
 const iso=calendarDateToIso(year,month,1,calendar);
 return iso?fromIsoDate(iso):null;
}
function calendarMonthLength(year,month,calendar=calendarName()){
 if(calendar==='persian')return isValidJalaliDate(year,month,1)?jalaliMonthLength(year,month):0;
 const bounds=monthBounds(calendarMonthStart(year,month,calendar),calendar);
 return bounds.first&&bounds.last?Math.round((bounds.last-bounds.first)/86400000)+1:0;
}
function addCalendarMonths(date,delta,calendar=calendarName()){
 const parts=getCalendarParts(date,calendar),index=parts.year*12+parts.month-1+delta;
 const year=Math.floor(index/12),month=((index%12)+12)%12+1;
 const day=Math.min(parts.day,calendarMonthLength(year,month,calendar));
 const iso=calendarDateToIso(year,month,day,calendar);
 return iso?fromIsoDate(iso):calendarMonthStart(year,month,calendar);
}
function formatConfiguredCalendarDate(iso,calendar=calendarName()){
 const date=fromIsoDate(iso);
 if(!date)return '';
 const parts=getCalendarParts(date,calendar);
 return [String(parts.year).padStart(4,'0'),String(parts.month).padStart(2,'0'),String(parts.day).padStart(2,'0')].join('/');
}
/* وضعیت: نام قدیمی برای سازگاری عملیات ویرایش پیمانکار حفظ شده و خروجی آن بر اساس تقویم انتخابی تنظیمات است. */
function jalaliInputValue(iso){return formatConfiguredCalendarDate(iso)}
function parseConfiguredCalendarDate(value,calendar=calendarName()){
 const raw=String(value??'').replace(/[۰-۹٠-٩]/g,char=>{
  const code=char.charCodeAt(0);
  return String(code>=0x660&&code<=0x669?code-0x660:code-0x6f0);
 }).replace(/[\s\u200e\u200f]/g,'');
 if(!raw)return null;
 let year,month,day;
 if(/^\d{8}$/.test(raw)){year=Number(raw.slice(0,4));month=Number(raw.slice(4,6));day=Number(raw.slice(6,8))}
 else{
  const parts=raw.split(/[\\/.-]/);
  if(parts.length<1||parts.length>3||parts.some(part=>!/^\d{1,4}$/.test(part)))return null;
  const current=getCalendarParts(fromIsoDate(localTodayIso()),calendar);
  if(parts.length===1){year=current.year;month=current.month;day=Number(parts[0])}
  else if(parts.length===2){year=current.year;day=Number(parts[0]);month=Number(parts[1])}
  else if(parts[0].length===4){year=Number(parts[0]);month=Number(parts[1]);day=Number(parts[2])}
  else{
   day=Number(parts[0]);month=Number(parts[1]);
   const shortYear=Number(parts[2]);
   year=parts[2].length===2?(calendar==='gregory'?2000:1400)+shortYear:shortYear;
  }
 }
 const iso=calendarDateToIso(year,month,day,calendar);
 if(!iso)return null;
 const actual=getCalendarParts(fromIsoDate(iso),calendar);
 return actual.year===year&&actual.month===month&&actual.day===day?iso:null;
}
function calendarMonthLabel(year,month,calendar=calendarName()){
 if(calendar==='persian')return JALALI_MONTHS[month-1]||String(month);
 const iso=calendarDateToIso(year,month,1,calendar),date=fromIsoDate(iso);
 return date?new Intl.DateTimeFormat(dateLocale(),{calendar,month:'long',timeZone:'UTC'}).format(date):String(month);
}
window.AryaDateAdapter={
 parse:parseConfiguredCalendarDate,
 calendars:Object.freeze({jalali:"persian",gregorian:"gregory",hijri:"islamic-umalqura"}),
 format:formatConfiguredCalendarDate,
 toISO:calendarDateToIso,
 parts(iso,calendar=calendarName()){const date=fromIsoDate(iso);return date?getCalendarParts(date,calendar):null},
 monthLength:calendarMonthLength,
 addMonths(iso,delta,calendar=calendarName()){
  const date=fromIsoDate(iso),next=date?addCalendarMonths(date,delta,calendar):null;
  return next?toIsoDate(next):null;
 },
 currentCalendar:()=>calendarName(),
 today:localTodayIso,
 fromISODate:fromIsoDate,
 toIsoDate,
 monthBounds,
 monthStart:calendarMonthStart,
 monthLabel:calendarMonthLabel,
 commit:input=>input?.closest("arya-calendar-picker")?.commit()??false,
 step:(input,delta)=>input?.closest("arya-calendar-picker")?.step(delta)??null
};
window.refreshDateControls=()=>document.querySelectorAll("arya-calendar-picker").forEach(control=>control.refresh());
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
