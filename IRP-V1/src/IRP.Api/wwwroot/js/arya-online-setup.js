/* وضعیت: منطق صفحه arya-online-setup؛ انتقال از HTML بدون تغییر رفتار. تغییر بعدی نیازمند تأیید مالک پروژه است. */
'use strict';

(()=>{"use strict";
const web=window.chrome&&window.chrome.webview,el=id=>document.getElementById(id);
const post=action=>web&&web.postMessage({type:"arya-online-setup-action",action});
el("action").addEventListener("click",()=>post(el("action").dataset.finished==="1"?"close":"cancel"));
if(web)web.addEventListener("message",event=>{
 const s=event.data;if(!s||s.type!=="arya-online-setup-state")return;
 el("status").textContent=s.status||"";
 el("action").textContent=s.buttonText||"لغو";
 el("action").dataset.finished=s.finished?"1":"0";
 el("progressTrack").hidden=!s.progressVisible;
 const value=Math.max(0,Math.min(1000,Number(s.progress)||0));
 el("progressFill").style.width=(value/10)+"%";
 el("progressTrack").setAttribute("aria-valuenow",String(Math.round(value/10)));
});
post("ready");
})();

