/* وضعیت مرحله D: پنل بازیابی ویندوز، نسخه‌های پایه PITR و زمان هدف را از API امن دریافت می‌کند؛ بازیابی فقط پس از تأیید صریح مدیر آغاز می‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است. */
'use strict';
function showShell(user,role){currentUser=user||'کاربر';currentUserRole=role||currentUserRole||'';const isAdmin=currentUserRole==='Admin',canManage=isAdmin||currentUserRole==='Manager',isViewer=currentUserRole==='Viewer';document.body.dataset.role=currentUserRole;$('settingsUsersPanel').hidden=!isAdmin;$('usersNav').hidden=!isAdmin;$('usersNav').closest('.nav-entry').hidden=!isAdmin;$('deletedNav').hidden=!canManage;$('deletedNav').closest('.nav-entry').hidden=!canManage;$('companySettingsPanel').hidden=false;const settingsReadOnlyHint=$('companySettingsReadOnlyHint');if(settingsReadOnlyHint)settingsReadOnlyHint.hidden=isAdmin;document.querySelectorAll('#settingsForm input,#settingsForm select').forEach(el=>el.disabled=!isAdmin);$('baseMappingPanel').hidden=!canManage;const monthlyTargetsPanel=$('monthlyLoadTargetsPanel');if(monthlyTargetsPanel)monthlyTargetsPanel.hidden=!canManage;$('scaleImportPanel').hidden=!canManage;['deviceForm','contractorForm','rateForm','pellaForm','baseCategoryForm'].forEach(id=>{const form=$(id);if(form){const panel=form.closest('.panel');if(panel)panel.hidden=!canManage}});if(isViewer)['weightForm','hoursForm','fuelForm'].forEach(id=>{const form=$(id);if(form){const panel=form.closest('.panel');if(panel)panel.hidden=true}});$('loginScreen').classList.add('hidden');$('shell').classList.remove('hidden');$('sideUser').textContent=currentUser;const avatar=$('avatar');if(avatar)avatar.textContent=currentUser.slice(0,1);$('todayLabel').textContent=dateFmt(new Date().toISOString(),{dateStyle:'full'});}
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
function go(page){if(page==='users'){openSettingsDetail('security');loadUsers();return;}const activePage=document.querySelector('.page.active')?.id?.replace('page-','');if(page==='settings'&&activePage&&activePage!=='settings')settingsReturnPage=activePage;if(page==='settings')backToSettingsMenu();document.querySelectorAll('.page').forEach(x=>x.classList.remove('active'));const next=$('page-'+page);next.classList.add('active');if(uiPreferences.animation!=='none'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){next.classList.remove('page-enter');void next.offsetWidth;next.classList.add('page-enter');next.addEventListener('animationend',()=>next.classList.remove('page-enter'),{once:true})}document.querySelectorAll('.nav button[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page===page));const labels={dashboard:'داشبورد مدیریتی',finance:'حسابداری و امور مالی',weight:'ثبت عملیات وزنی',hours:'ثبت ساعات کارکرد',fuel:'مدیریت سوخت',records:'سوابق عملیات',devices:'مدیریت دستگاه‌ها',pellas:'مدیریت پله‌ها',basecategories:'دسته‌بندی مبناها',contractors:'پیمانکاران',rates:'تعرفه‌ها',reports:'گزارش و دریافت فایل',users:'کاربران و سطح دسترسی',settings:'تنظیمات',diagnostics:'عیب‌یابی و بنچمارک',deleted:'حذف‌شده‌ها و بازیابی'};$('pageCrumb').textContent=labels[page];closeMenu();if(page==='dashboard')loadExecutiveDashboard();if(page==='records'){loadUnifiedHistory();}if(page==='weight')loadRecords();if(page==='hours')loadHours();if(page==='fuel'){loadFuel();loadFuelInventory();loadFuelPurchases();loadFuelTypes()}if(page==='finance')loadFinance();if(page==='devices')loadDevices();if(page==='pellas')loadPellas();if(page==='basecategories')loadBaseCategories();if(page==='contractors')loadContractors();if(page==='rates')loadRates();if(page==='reports'){loadSummary();loadBaseCategoryReport();loadContractorMonthlyReport()}if(page==='settings')loadSettings();if(page==='users')loadUsers();if(page==='diagnostics')renderDiagnostics();if(page==='deleted')loadDeletedRecords()}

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
function handleDesktopSettingsMessage(message){
 if(!message)return;
 if(message.type==='arya-application-info')renderAboutInfo(message);
 if(message.type==='arya-backup-preferences'){
  const primary=$('backupPrimaryDirectory'),secondary=$('backupSecondaryDirectory');
  if(primary)primary.textContent=message.primaryDirectory||'نامشخص';
  if(secondary&&document.activeElement!==secondary)secondary.value=message.secondaryDirectory||'';
  const status=$('backupSettingsStatus');if(status)status.textContent='تنظیمات مسیر از میزبان ویندوز دریافت شد.';
 }
 if(message.type==='arya-backup-folder-selected'){
  const secondary=$('backupSecondaryDirectory');if(secondary){secondary.value=message.path||'';secondary.focus();}
 }
 if(message.type==='arya-backup-settings-result'){
  const status=$('backupSettingsStatus');if(status)status.textContent=message.message||'';
  if(message.success)toast(message.message||'مسیر پشتیبان‌گیری ذخیره شد.');
  else if(message.message)toast(message.message);
 }
}
window.addEventListener('message',event=>handleDesktopSettingsMessage(event.data));
if(window.chrome?.webview)window.chrome.webview.addEventListener('message',event=>handleDesktopSettingsMessage(event.data));
/* وضعیت: بخش «درباره برنامه» اطلاعات نسخه واقعی میزبان و پوسته نصب‌شده را نمایش می‌دهد؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
const settingsDetailMeta={general:['عمومی و محاسبات','مشخصات شرکت، زبان، تقویم و واحدهای محاسباتی'],security:['حساب و امنیت','مدیریت رمز عبور و سطح دسترسی حساب'],appearance:['ظاهر و تجربه کاربری','پوسته، فونت، اندازه نوشته‌ها و حرکت صفحات'],updates:['به‌روزرسانی','بررسی نسخه جدید و مدیریت دریافت خودکار'],backup:['پشتیبان‌گیری','انتخاب مسیر نسخه ثانویه و شبکه‌ای'],about:['درباره برنامه','معرفی سامانه، قابلیت‌ها و مشخصات نسخه نصب‌شده']};
function openSettingsDetail(key){
 const meta=settingsDetailMeta[key];if(!meta)return;
 $('settingsHomeView').hidden=true;$('settingsDetailView').hidden=false;
 document.querySelectorAll('.settings-detail-panel').forEach(x=>x.hidden=true);
 const panel=$('settingsDetail'+key.charAt(0).toUpperCase()+key.slice(1));if(panel)panel.hidden=false;
 $('settingsDetailTitle').textContent=meta[0];$('settingsDetailDescription').textContent=meta[1];
 const view=$('settingsDetailView');view.classList.remove('settings-view-enter');void view.offsetWidth;
 if(uiPreferences.animation!=='none'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)view.classList.add('settings-view-enter');
 view.scrollIntoView({behavior:uiPreferences.animation==='none'?'auto':'smooth',block:'start'});
 if(key==='general'){loadSettings();if(currentUserRole==='Manager'||currentUserRole==='Admin')loadPlanningSettings();}
 if(key==='security'&&currentUserRole==='Admin')loadUsers();
 if(key==='about')loadAboutInfo();
 if(key==='backup'&&window.chrome?.webview)window.chrome.webview.postMessage({type:'arya-get-backup-preferences'});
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
 if(key==='backup'&&desktopBackupHost)loadBackupList();
 if(key==='general')setTimeout(()=>$('settingCompanyName')?.focus(),120);
 if(key==='security')setTimeout(()=>$('selfCurrentPassword')?.focus(),120);
}
function scrollToSettingsGroup(id){const target=$(id);if(!target)return;target.scrollIntoView({behavior:uiPreferences.animation==='none'?'auto':'smooth',block:'start'});target.classList.remove('settings-group-focus');void target.offsetWidth;target.classList.add('settings-group-focus');setTimeout(()=>target.classList.remove('settings-group-focus'),900)}
const desktopBackupHost=!!window.chrome?.webview;
const backupCard=$('backupSettingsCard');
if(backupCard)backupCard.hidden=!desktopBackupHost;
const desktopBackupPanel=$('desktopBackupSettings'),webBackupPanel=$('webBackupInfo');
if(desktopBackupPanel)desktopBackupPanel.hidden=!desktopBackupHost;
if(webBackupPanel)webBackupPanel.hidden=desktopBackupHost;
$('openBackupSettings')?.addEventListener('click',()=>{openSettingsDetail('backup');if(desktopBackupHost){loadBackupList();loadPitrBackupList()}});
$('openBackupSettingsQuick')?.addEventListener('click',()=>{openSettingsDetail('backup');if(desktopBackupHost){loadBackupList();loadPitrBackupList()}});
$('browseBackupDirectory')?.addEventListener('click',()=>window.chrome?.webview?.postMessage({type:'arya-browse-backup-folder'}));
$('saveBackupSettings')?.addEventListener('click',()=>{
 const path=$('backupSecondaryDirectory')?.value?.trim()||'';
 const status=$('backupSettingsStatus');if(status)status.textContent='در حال بررسی دسترسی و ذخیره مسیر…';
 window.chrome?.webview?.postMessage({type:'arya-save-backup-settings',secondaryDirectory:path});
});

const desktopBackupRestorePanel=$('desktopBackupRestore');
if(desktopBackupRestorePanel)desktopBackupRestorePanel.hidden=!desktopBackupHost;
const desktopPitrRestorePanel=$('desktopPitrRestore');
if(desktopPitrRestorePanel)desktopPitrRestorePanel.hidden=!desktopBackupHost;
let selectedBackupFileName='';
let selectedPitrBaseBackupDirectoryName='';
async function loadBackupList(){
 const options=$('backupRestoreOptions'),status=$('backupRestoreStatus');if(!options)return;
 if(status)status.textContent='در حال دریافت فهرست نسخه‌های پشتیبان…';
 try{
  const backups=await api('/api/backup/list');options.replaceChildren();selectedBackupFileName='';
  if(!Array.isArray(backups)||backups.length===0){
   const empty=document.createElement('span');empty.className='muted';empty.textContent='نسخه پشتیبان موجود نیست';options.append(empty);
   if(status)status.textContent='نسخه پشتیبان کامل و قابل بازیابی پیدا نشد.';return;
  }
  for(const backup of backups){
   const button=document.createElement('button');button.type='button';button.className='btn secondary';
   button.setAttribute('aria-pressed','false');
   const size=(Number(backup.sizeBytes||0)/1024/1024).toFixed(1)+' MB';
   button.textContent=backup.fileName+' — '+size;
   button.addEventListener('click',()=>{
    selectedBackupFileName=backup.fileName;
    options.querySelectorAll('button').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
    if(status)status.textContent='نسخه انتخاب‌شده: '+backup.fileName;
   });
   options.append(button);
  }
  if(status)status.textContent=backups.length+' نسخه پشتیبان کامل پیدا شد؛ یکی را انتخاب کنید.';
 }catch(error){if(status)status.textContent=error.message||'خطا در دریافت فهرست نسخه‌ها.'}
}
async function loadPitrBackupList(){
 const options=$('pitrBaseBackupOptions'),status=$('pitrRestoreStatus');if(!options)return;
 if(status)status.textContent='در حال دریافت نسخه‌های پایه PITR…';
 try{
  const backups=await api('/api/backup/pitr/list');options.replaceChildren();selectedPitrBaseBackupDirectoryName='';
  if(!Array.isArray(backups)||backups.length===0){
   const empty=document.createElement('span');empty.className='muted';empty.textContent='نسخه فیزیکی پایه موجود نیست';options.append(empty);
   if(status)status.textContent='برای PITR هنوز نسخه فیزیکی پایه ثبت نشده است.';return;
  }
  for(const backup of backups){
   const button=document.createElement('button');button.type='button';button.className='btn secondary';button.setAttribute('aria-pressed','false');
   const created=backup.lastWriteTimeUtc?new Date(backup.lastWriteTimeUtc).toLocaleString():'زمان نامشخص';
   button.textContent=backup.directoryName+' — '+created;
   button.addEventListener('click',()=>{selectedPitrBaseBackupDirectoryName=backup.directoryName;options.querySelectorAll('button').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));if(status)status.textContent='نسخه پایه انتخاب‌شده: '+backup.directoryName});
   options.append(button);
  }
  if(status)status.textContent=backups.length+' نسخه پایه PITR پیدا شد؛ یکی را انتخاب کنید.';
 }catch(error){if(status)status.textContent=error.message||'خطا در دریافت نسخه‌های پایه PITR.'}
}
async function restoreSelectedPitrBackup(){
 const button=$('restorePitrBackup'),status=$('pitrRestoreStatus'),datePicker=$('pitrTargetDatePicker'),timePicker=$('pitrTargetTime');
 const baseBackupDirectoryName=selectedPitrBaseBackupDirectoryName;
 if(!baseBackupDirectoryName){if(status)status.textContent='ابتدا یک نسخه فیزیکی پایه انتخاب کنید.';return;}
 const dateValue=String(datePicker?.value||'').trim(),timeValue=String(timePicker?.value||'00:00').trim();
 if(!/^\d{4}-\d{2}-\d{2}$/.test(dateValue)){if(status)status.textContent='تاریخ هدف را با تقویم انتخاب کنید.';return;}
 if(!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(timeValue)){if(status)status.textContent='ساعت هدف معتبر نیست.';return;}
 const targetDate=new Date(dateValue+'T'+timeValue.slice(0,5)+':00');
 if(Number.isNaN(targetDate.getTime())||targetDate.getTime()>Date.now()-5000){if(status)status.textContent='زمان هدف باید معتبر و حداقل پنج ثانیه در گذشته باشد.';return;}
 if(!confirm('تمام داده‌های فعلی پایگاه‌داده تا زمان انتخاب‌شده بازگردانی می‌شوند. پیش از عملیات نسخه ایمنی خودکار ساخته خواهد شد. ادامه می‌دهید؟'))return;
 if(button)button.disabled=true;if(status)status.textContent='در حال ساخت نسخه ایمنی و بازیابی WAL؛ لطفاً برنامه را نبندید…';
 try{
  const response=await fetch('/api/backup/pitr/restore',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({baseBackupDirectoryName,targetTimeUtc:targetDate.toISOString()})});
  const body=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(body.title||body.message||'بازیابی نقطه‌ای ناموفق بود (HTTP '+response.status+').');
  if(status)status.textContent='بازیابی نقطه‌ای انجام شد. نسخه ایمنی: '+(body.safetyBackup||'ثبت شد');
  toast('بازیابی نقطه‌ای پایگاه‌داده با موفقیت انجام شد.');
  setTimeout(()=>window.location.reload(),1500);
 }catch(error){if(status)status.textContent=error.message||'بازیابی نقطه‌ای ناموفق بود.';toast(error.message||'بازیابی نقطه‌ای ناموفق بود.')}
 finally{if(button)button.disabled=false}
}
$('refreshPitrBackupList')?.addEventListener('click',loadPitrBackupList);
$('restorePitrBackup')?.addEventListener('click',restoreSelectedPitrBackup);
async function restoreSelectedBackup(){
 const button=$('restoreBackup'),status=$('backupRestoreStatus'),fileName=selectedBackupFileName;
 if(!fileName){if(status)status.textContent='ابتدا یک نسخه پشتیبان انتخاب کنید.';return;}
 if(!confirm('بازیابی نسخه انتخاب‌شده، اطلاعات فعلی پایگاه‌داده را با اطلاعات نسخه پشتیبان جایگزین می‌کند. قبل از آن نسخه ایمنی خودکار ساخته می‌شود. ادامه می‌دهید؟'))return;
 if(button)button.disabled=true;if(status)status.textContent='در حال تهیه نسخه ایمنی و بازیابی پایگاه‌داده؛ لطفاً برنامه را نبندید…';
 try{
  const response=await fetch('/api/backup/restore',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({fileName})});
  const body=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(body.title||body.message||'بازیابی ناموفق بود (HTTP '+response.status+').');
  if(status)status.textContent='بازیابی با موفقیت انجام شد. نسخه ایمنی: '+(body.safetyBackup||'ثبت شد');
  toast('بازیابی نسخه پشتیبان با موفقیت انجام شد.');
  await loadBackupList();
  setTimeout(()=>window.location.reload(),1200);
 }catch(error){if(status)status.textContent=error.message||'بازیابی ناموفق بود.';toast(error.message||'بازیابی ناموفق بود.')}
 finally{if(button)button.disabled=false}
}
$('refreshBackupList')?.addEventListener('click',loadBackupList);
$('restoreBackup')?.addEventListener('click',restoreSelectedBackup);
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
async function boot(){try{await ensureServerReady();await loadSettings();await Promise.all([loadSummary(),loadDevices(),loadContractors(),loadRates(),loadBaseMappings(),loadPellas(),loadBaseCategories(),loadCanonicalLoadTypes()]);initDashboardFilters();await loadExecutiveDashboard();}catch(e){toast(e.message)}}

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
