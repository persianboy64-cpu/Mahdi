/* وضعیت مرحله E: پیش‌نویس محلی فرم‌ها بدون ذخیره داده‌های حساس، کلید Idempotency-Key با fallback و پاک‌سازی فقط برای فرم مرتبط؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
'use strict';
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
const formDraftPrefix='arya:form-draft:v1:';
const formDraftTtlMs=7*24*60*60*1000;
const formDraftKey=form=>form?.dataset?.draftKey||form?.id||'';
const isSensitiveDraftField=el=>{
 const name=(el?.name||el?.id||'').toLowerCase();
 return !name||el.type==='password'||el.type==='hidden'||el.type==='file'
  ||el.type==='submit'||el.type==='button'||el.type==='reset'
  ||el.dataset?.sensitive==='true'
  ||/password|secret|token|key|connection|credential|nationalid|phone|mobile|iban|account|email|license|plate/.test(name);
};
const saveFormDraft=form=>{
 const key=formDraftKey(form);
 if(!key||form.dataset.irpDraftRestoring==='1')return;
 const elements=Array.from(form.elements||[]);
 const values={};
 for(const el of elements){
  const name=el.name||el.id;
  if(isSensitiveDraftField(el)||!name||!('value' in el))continue;
  if(el.type==='radio'){if(el.checked)values[name]=el.value;continue;}
  if(el.type==='checkbox'){
   const group=elements.filter(x=>x.type==='checkbox'&&x.name===name);
   values[name]=group.length>1?group.filter(x=>x.checked).map(x=>x.value):el.checked;
   continue;
  }
  if(el instanceof HTMLSelectElement&&el.multiple)values[name]=Array.from(el.selectedOptions).map(x=>x.value);
  else values[name]=el.value;
 }
 try{
  if(Object.keys(values).length)localStorage.setItem(formDraftPrefix+key,JSON.stringify({savedAt:Date.now(),values}));
 }catch{}
};
const restoreFormDraft=form=>{
 const key=formDraftKey(form);
 if(!key||form.dataset.irpDraftRestored==='1')return;
 form.dataset.irpDraftRestored='1';
 try{
  const raw=localStorage.getItem(formDraftPrefix+key);
  if(!raw)return;
  const draft=JSON.parse(raw);
  if(!draft?.savedAt||Date.now()-Number(draft.savedAt)>formDraftTtlMs){localStorage.removeItem(formDraftPrefix+key);return;}
  form.dataset.irpDraftRestoring='1';
  const values=draft.values||{};
  const elements=Array.from(form.elements||[]);
  for(const el of elements){
   const name=el.name||el.id;
   if(isSensitiveDraftField(el)||!name||!(name in values))continue;
   const value=values[name];
   if(el.type==='radio')el.checked=String(value)===el.value;
   else if(el.type==='checkbox')el.checked=Array.isArray(value)?value.includes(el.value):!!value;
   else if(el instanceof HTMLSelectElement&&el.multiple){
    const selected=Array.isArray(value)?value:[];
    Array.from(el.options).forEach(option=>option.selected=selected.includes(option.value));
   }else if('value' in el)el.value=value??'';
  }
  delete form.dataset.irpDraftRestoring;
 }catch{delete form.dataset.irpDraftRestoring;}
};
const clearFormDraft=form=>{
 const key=formDraftKey(form);
 if(!key)return;
 try{localStorage.removeItem(formDraftPrefix+key)}catch{}
};
document.addEventListener('focusin',event=>{const form=event.target?.closest?.('form');if(form)restoreFormDraft(form);},true);
document.addEventListener('input',event=>{const form=event.target?.closest?.('form');if(form)saveFormDraft(form);},true);
document.addEventListener('change',event=>{const form=event.target?.closest?.('form');if(form)saveFormDraft(form);},true);
const pendingApiWrites=new Map();
const releaseApiForm=form=>{
 if(form?.dataset.irpBusy==='1'){
  delete form.dataset.irpBusy;
  delete form.dataset.irpSubmitPending;
  form.querySelectorAll('button[type="submit"],input[type="submit"]').forEach(b=>b.disabled=false);
 }
};
const createIdempotencyKey=()=>{
 if(typeof crypto!=='undefined'&&typeof crypto.randomUUID==='function')return crypto.randomUUID();
 if(typeof crypto!=='undefined'&&typeof crypto.getRandomValues==='function'){
  const bytes=new Uint8Array(16);crypto.getRandomValues(bytes);
  return Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
 }
 return 'arya-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2);
};
const api=async(path,opts={})=>{
 if(aryaPreparingForUpdate)throw new Error('آریا در حال آماده‌سازی برای به‌روزرسانی است؛ عملیات جدید پذیرفته نمی‌شود.');
 const method=(opts.method||'GET').toUpperCase();
 const isWrite=method==='POST'||method==='PUT'||method==='PATCH'||method==='DELETE';
 const submitForm=method==='GET'?null:(document.activeElement?.form||document.querySelector('form[data-irp-submit-pending="1"]'));
 const idempotencyKey=isWrite?(opts.headers?.['Idempotency-Key']||createIdempotencyKey()):null;
 const headers={...(opts.headers||{}),Authorization:'Bearer '+token};
 if(idempotencyKey)headers['Idempotency-Key']=idempotencyKey;
 const idempotentRoute=['/api/contractors','/api/devices','/api/rates','/api/operations','/api/fuel','/api/finance','/api/soft-delete','/api/pellas','/api/base-categories','/api/base-mappings','/api/load-types','/api/fuel-types','/api/reports'].some(prefix=>path.startsWith(prefix));
 const retryWrite=isWrite&&idempotentRoute&&(!opts.body||(typeof opts.body==='string'&&(opts.headers?.['Content-Type']||'').includes('application/json')));
 const requestKey=retryWrite?method+'|'+path+'|'+(opts.body||''):null;
 if(requestKey&&pendingApiWrites.has(requestKey)){
  try{return await pendingApiWrites.get(requestKey)}
  finally{releaseApiForm(submitForm)}
 }
 const execute=async()=>{
  const attempts=method==='GET'?3:(retryWrite?2:1);
  let lastError;
  try{
   for(let attempt=0;attempt<attempts;attempt++){
    let r;const started=performance.now();
    try{r=await fetchWithTimeout(path,{...opts,headers},method==='GET'?30000:45000)}
    catch(e){
     recordClientMetric(path,method,0,performance.now()-started,e.message);lastError=e;
     if(attempt===attempts-1)throw e;
     await wait(350*(attempt+1));continue;
    }
    recordClientMetric(path,method,r.status,performance.now()-started,r.ok?null:'HTTP '+r.status);
    if([408,429,502,503,504].includes(r.status)&&attempt<attempts-1){await wait(350*(attempt+1));continue}
    if(r.status===401){logout();throw new Error('نشست شما پایان یافته است؛ دوباره وارد شوید.')}
    if(!r.ok){let msg=await r.text();try{const j=JSON.parse(msg);msg=(j.message||j.title||msg)+(j.requestId?' (شناسه پیگیری: '+j.requestId+')':'')}catch{}throw new Error(msg||'خطا در ارتباط با سرور')}
    if(r.status===204){
     if(submitForm?.dataset.irpBusy==='1')clearFormDraft(submitForm);
     if(method!=='GET'){scheduleDashboardRefresh();scheduleUnifiedHistoryRefresh();}
     return null;
    }
    const result=r.headers.get('content-type')?.includes('json')?await r.json():await r.blob();
    if(submitForm?.dataset.irpBusy==='1'&&!path.includes('preview'))clearFormDraft(submitForm);
    if(method!=='GET'){scheduleDashboardRefresh();scheduleUnifiedHistoryRefresh();}
    return result;
   }
   throw lastError||new Error('خطا در دریافت اطلاعات از سرور');
  }finally{releaseApiForm(submitForm)}
 };
 if(!requestKey)return execute();
 const pending=execute();
 pendingApiWrites.set(requestKey,pending);
 try{return await pending}
 finally{if(pendingApiWrites.get(requestKey)===pending)pendingApiWrites.delete(requestKey)}
};
document.addEventListener('submit',e=>{
 const form=e.target;
 if(!(form instanceof HTMLFormElement))return;
 if(form.dataset.irpBusy==='1'){e.preventDefault();e.stopImmediatePropagation();return;}
 form.dataset.irpBusy='1';
 form.dataset.irpSubmitPending='1';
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
