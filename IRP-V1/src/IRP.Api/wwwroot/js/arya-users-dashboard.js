/* وضعیت: فیلترهای داشبورد با تغییر هر فیلد خودکار اعمال می‌شوند و پاسخ‌های قدیمی اجازه بازنویسی داده جدید را ندارند؛ سایر بخش‌های ماژول بدون تغییر. تغییر بعدی نیازمند تأیید مالک پروژه است. */
'use strict';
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
let dashboardFilterRefreshTimer=null;
let dashboardRequestVersion=0;
let dashboardFilterEventsBound=false;
function scheduleDashboardFilterRefresh(){
 clearTimeout(dashboardFilterRefreshTimer);
 dashboardFilterRefreshTimer=setTimeout(()=>loadExecutiveDashboard(false,true),90);
}
function initDashboardFilters(){
 const p=aryaJalaliParts(new Date());
 $('dashYear').innerHTML=[p.year,p.year-1,p.year-2,p.year-3].map(y=>'<option value="'+y+'" '+(y===p.year?'selected':'')+'>'+formatJalaliYear(y)+'</option>').join('');
 $('dashMonth').innerHTML='<option value="">همه ماه‌های سال</option>'+aryaMonthNames.map((m,i)=>'<option value="'+(i+1)+'" '+(i+1===p.month?'selected':'')+'>'+m+'</option>').join('');
 setDataOptions('dashDevice','همه دستگاه‌ها',devices.filter(x=>x.isActive!==false),x=>x.code,x=>x.name||x.code);
 setDataOptions('dashBase','همه دسته‌بندی‌ها',baseCategories.filter(x=>x.isActive!==false),x=>x.name,x=>x.name);
 setDataOptions('dashContractor','همه پیمانکاران',contractors.filter(x=>x.isActive!==false),x=>x.id,x=>x.name);
 $('dashMonth').value=String(p.month);
 $('todayLabel').textContent=new Intl.DateTimeFormat(dateLocale(),{month:'long',year:'numeric'}).format(new Date());
 if(!dashboardFilterEventsBound){
  ['dashYear','dashMonth','dashDevice','dashBase','dashContractor'].forEach(id=>$(id)?.addEventListener('change',scheduleDashboardFilterRefresh));
  dashboardFilterEventsBound=true;
 }
}
function resetDashboardFilters(){
 const p=aryaJalaliParts(new Date());
 $('dashYear').value=p.year;$('dashMonth').value=p.month;$('dashDevice').value='';$('dashBase').value='';$('dashContractor').value='';
 clearTimeout(dashboardFilterRefreshTimer);
 loadExecutiveDashboard(false,true);
}
function aryaEmpty(t){return '<div class="empty">'+t+'</div>'}
/* وضعیت: نمودار ترکیبی روند ماهانه تناژ و خدمات؛ دو سری در یک نمودار با مقیاس نسبی ۰ تا ۱۰۰ و نمایش مقدار واقعی در راهنمای هر نقطه. تغییر بعدی نیازمند تأیید مالک پروژه است. */
function renderAryaTrend(rows){
 const b=$('dashTrend');if(!rows?.length){b.innerHTML=aryaEmpty('داده‌ای برای نمایش در این بازه وجود ندارد.');return}
 const d=rows.slice(-12),labels=d.map(x=>dateFmt(x.date,{month:'short'}));
 const weight=d.map(x=>Number(x.weight)||0),services=d.map(x=>Number(x.services)||0);
 const normalize=values=>{const max=Math.max(0,...values);return values.map(v=>max>0?Number((v/max*100).toFixed(2)):0)};
 const displaySeries=[weight,services];
 const series=[normalize(weight),normalize(services)];
 b.innerHTML='<div class="arya-trend-series"><div id="dashTrendCombined"></div><p class="arya-trend-note">مقایسه روند به‌صورت شاخص نسبی؛ بیشترین مقدار هر سری برابر ۱۰۰ است. مقدار واقعی با لمس یا انتخاب هر نقطه نمایش داده می‌شود.</p></div>';
 window.AryaChartEngine?.render($('dashTrendCombined'),{type:'line',title:'روند ماهانه تناژ و خدمات',xTitle:'بازه زمانی',yTitle:'شاخص نسبی (%)',width:720,height:300,font:11,legend:'bottom',values:false,rtl:true,smooth:true,dot:4,line:3,showGrid:true,persian:true,themeAware:true,gradient:true,min:0,max:100},{names:['تناژ ('+weightUnit()+')','تعداد خدمات'],labels,series,displaySeries,onSelect:i=>{if(d[i])selectDashboardMonth(d[i].date)}});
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
function renderMonthlyKpis(k){const setRing=(id,value,absolute=false)=>{const ring=$(id),label=$(id+'Value'),n=value===null||value===undefined?null:Number(value),arc=n===null?0:Math.max(0,Math.min(100,absolute?Math.abs(n):n));if(ring)ring.style.setProperty('--ring-pct',String(arc));if(label)label.textContent=n===null?'—':fmt(n)+'٪';return n};setRing('planRing',k.planAchievementPercent);const growth=setRing('growthRing',k.tonnageGrowthPercent,true);const growthEl=$('growthRing');if(growthEl)growthEl.style.setProperty('--ring-color',growth===null?'#a0a8b5':growth<0?'#d05a55':'#b58a37');setRing('fleetRing',k.fleetProductivityPercent);$('planRingNote').textContent=k.jalaliMonth===0?'برای تحقق برنامه یک ماه را انتخاب کنید.':k.planSuppressedByFilters?'برای تحقق برنامه، فیلتر دستگاه/پیمانکار/دسته‌بندی را بردارید.':'عملکرد فقط برای انواع بار دارای هدف مثبت محاسبه می‌شود.';$('growthRingNote').textContent=k.jalaliMonth===0?'برای محاسبه رشد یک ماه را انتخاب کنید.':'تناژ جاری '+fmtWeight(k.tonnageCurrentMonth)+' در برابر '+fmtWeight(k.tonnagePreviousMonth)+' ماه قبل';$('fleetRingNote').textContent='دستگاه فعال دارای عملیات: '+fmt(k.fleetActiveDevices)+' از '+fmt(k.fleetDeviceDenominator);$('planBreakdownRows').innerHTML=k.breakdown?.length?k.breakdown.map(x=>'<tr><td>'+esc(x.loadType)+'</td><td>'+fmtWeight(x.targetTons)+'</td><td>'+fmtWeight(x.actualTons)+'</td><td>'+(x.achievementPercent===null?'—':fmt(x.achievementPercent)+'٪')+'</td></tr>').join(''):'<tr><td colspan="4">برای این ماه هدفی ثبت نشده است.</td></tr>';$('planUntargetedTypes').textContent=k.untargetedLoadTypes?.length?'انواع بار بدون هدف مثبت (از تحقق کنار گذاشته شده‌اند): '+k.untargetedLoadTypes.map(x=>x.loadType+' ('+fmtWeight(x.actualTons)+' تن)').join('، '):'نوع بار بدون هدف ثبت‌شده‌ای وجود ندارد.';$('fleetFilterNote').textContent=k.fleetBaseCategoryNote+(k.fleetBaseCategoryFilterIgnored?' فیلتر فعلی دسته‌بندی نادیده گرفته شد.':'');$('fleetActivationNote').textContent=k.fleetActivationNote;$('fleetCancellationNote').textContent=k.fleetCancellationNote;}
async function loadExecutiveDashboard(showToast=false,silent=false){
 const requestVersion=++dashboardRequestVersion;
 const button=document.querySelector('.arya-refresh');
 if(button)button.classList.add('is-loading');
 try{
  const y=Number($('dashYear').value),m=$('dashMonth').value;
  const first=aryaJalaliRange(y,m?Number(m):1),last=m?first:aryaJalaliRange(y,12),q=new URLSearchParams();q.set('jalaliYear',String(y));q.set('jalaliMonth',String(m?Number(m):0));
  if(first)q.set('from',first.from);
  if(last)q.set('to',last.to);
  for(const [id,key] of [['dashDevice','deviceCode'],['dashBase','baseCategoryName'],['dashContractor','contractorId']])if($(id).value)q.set(key,$(id).value);
  const [x,k]=await Promise.all([api('/api/reports/dashboard?'+q),api('/api/reports/monthly-kpis?'+q)]);
  if(requestVersion!==dashboardRequestVersion)return;
  animateDashboardNumber('dkServices',x.services,fmt);
  animateDashboardNumber('dkWeight',x.weight,fmtWeight);
  animateDashboardNumber('dkHours',+x.regularHours + +x.overtimeHours,fmt);
  animateDashboardNumber('dkFuel',x.fuelConsumption,fmt);
  animateDashboardNumber('dkAmount',x.grossAmount,fmtMoney);
  setDashboardChange('dkServicesChange',x.servicesChangePercent);
  setDashboardChange('dkWeightChange',x.weightChangePercent);
  setDashboardChange('dkFuelChange',x.fuelChangePercent);
  setDashboardChange('dkHoursChange',x.hoursChangePercent);
  setDashboardChange('dkAmountChange',x.amountChangePercent);
  const dashMoneyUnit=$('dashMoneyUnit');
  if(dashMoneyUnit)dashMoneyUnit.textContent=moneyUnit()+' · مبلغ ناخالص';
  $('dashWeightLabel').textContent='تناژ حمل‌شده ('+weightUnit()+')';
  $('dashFuelValue').textContent=fmt(x.fuelConsumption);
  $('dashFuelPurchase').textContent=fmt(x.fuelPurchase);
  $('dashFuelConsumption').textContent=fmt(x.fuelConsumption);
  $('dashFuelBalance').textContent=fmt(+x.fuelPurchase- +x.fuelConsumption);
  updateDashboardGauge(x.fuelConsumption,x.fuelPurchase);
  $('dashActiveDevices').textContent=fmt(x.activeDevices);
  $('dashActiveContractors').textContent=fmt(x.activeContractors);
  $('dashOperationRows').textContent=fmt(x.operationRows);
  renderMonthlyKpis(k);renderAryaTrend(x.daily);renderAryaBases(x.bases,x.weight);renderAryaDevices(x.devices);renderAryaDaily(x.daily);renderAryaContractors(x.contractors);
  $('dashLastRefresh').textContent='آخرین بروزرسانی: '+new Date().toLocaleTimeString('fa-IR-u-nu-arabext',{hour:'2-digit',minute:'2-digit'});
  $('dashDataNote').textContent='داده‌ها از پایگاه داده سامانه و بر اساس فیلترهای انتخابی دریافت شدند.';
  if(showToast)toast('داشبورد با فیلترهای انتخابی به‌روزرسانی شد.');
 }catch(e){
  if(requestVersion===dashboardRequestVersion&&!silent)toast('بارگذاری داشبورد انجام نشد: '+e.message);
 }finally{
  if(requestVersion===dashboardRequestVersion&&button)button.classList.remove('is-loading');
 }
}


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
  messageNode.textContent=String(message??'');input.hidden=kind!=='prompt';input.type=options.password?'password':'text';input.dataset.aryaType=options.password?'password':'text';const textBox=window.AryaControls?.textbox?.init(input,{type:input.dataset.aryaType});if(textBox){textBox.host.hidden=input.hidden;if(!input.hidden)textBox.update({type:input.dataset.aryaType});}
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
  /* وضعیت نهایی: تشخیص کنترل مبدأ با کلاس‌های واقعی کنترل‌های آریا و نام‌های سازگاری قدیمی انجام می‌شود؛ انتقال توکن‌ها به dialog متصل به body تثبیت شد. تغییر بعدی نیازمند تأیید صریح مالک است. */
  const active=document.activeElement;
  const requested=options.sourceElement;
  const selectors='.arya-modern-combo,.arya-modern-listbox,.arya-modern-date,.arya-modern-time,.mc-modern-combo,.mc-modern-listbox,.mc-modern-date,.mc-modern-time';
  const candidate=requested?.closest?.(selectors)||requested||active?.closest?.(selectors)||active;
  /* پنجره قبلی ممکن است هنگام بازشدن مجدد activeElement باشد؛ هرگز Theme را از خود dialog نخوان. */
  const source=candidate&&candidate!==dialog&&!dialog.contains(candidate)?candidate:document.documentElement;
  const root=document.documentElement;
  const themeNames=['bg','ink','border','soft','muted','accent','on-accent','error','success'];
  const resolvedTheme={};
  themeNames.forEach(name=>{
   const token='--arya-control-'+name;
   dialog.style.removeProperty(token);
   const sourceValue=getComputedStyle(source).getPropertyValue(token).trim();
   const rootValue=getComputedStyle(root).getPropertyValue(token).trim();
   const value=sourceValue||rootValue;
   resolvedTheme[name]=value;
   if(value)dialog.style.setProperty(token,value);
  });
  /* وضعیت نهایی: علاوه بر انتقال توکن‌ها، رنگ‌های واقعی سطح dialog نیز inline اعمال می‌شوند تا پس‌زمینه در لایه top-layer مرورگر به رنگ پیش‌فرض برنگردد. تغییر بعدی نیازمند تأیید صریح مالک است. */
  dialog.style.backgroundColor=resolvedTheme.bg||'';
  dialog.style.color=resolvedTheme.ink||'';
  dialog.style.borderColor=resolvedTheme.border||'';
  window.AryaControlsCore?.syncControlTheme?.(source,dialog);
  dialog.showModal();
  if(kind==='prompt'){input.focus();input.select()}else ok.focus();
 });
}

