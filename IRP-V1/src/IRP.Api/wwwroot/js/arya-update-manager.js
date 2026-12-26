/* وضعیت: منطق صفحه arya-update-manager؛ انتقال از HTML بدون تغییر رفتار. تغییر بعدی نیازمند تأیید مالک پروژه است. */
'use strict';

(()=>{"use strict";
const web=window.chrome&&window.chrome.webview;
const post=action=>web&&web.postMessage({type:"arya-updater-action",action});
const el=id=>document.getElementById(id);
for(const [id,action] of [["check","check"],["download","download"],["install","install"],["browse","browse"],["close","close"]])el(id).addEventListener("click",()=>post(action));
if(web)web.addEventListener("message",event=>{
 const s=event.data;if(!s||s.type!=="arya-updater-state")return;
 el("installPath").value=s.installPath||"";
 el("current").textContent=s.current||"";
 el("latest").textContent=s.latest||"";
 el("status").textContent=s.status||"";
 el("details").textContent=s.details||"";
 el("check").disabled=!s.checkEnabled;
 el("download").disabled=!s.downloadEnabled;
 el("install").disabled=!s.installEnabled;
 el("browse").disabled=!s.browseEnabled;
 el("close").disabled=!!s.closeDisabled;
 el("progressTrack").hidden=!s.progressVisible;
 const value=Math.max(0,Math.min(1000,Number(s.progress)||0));
 el("progressBar").style.width=(value/10)+"%";
 el("progressTrack").setAttribute("aria-valuenow",String(Math.round(value/10)));
});
post("ready");
})();

