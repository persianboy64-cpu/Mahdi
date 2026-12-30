/* وضعیت: منطق صفحه arya-desktop-dialog؛ انتقال از HTML بدون تغییر رفتار. تغییر بعدی نیازمند تأیید مالک پروژه است. */
'use strict';

(()=>{"use strict";
const q=new URLSearchParams(location.search),mode=q.get("mode")||"message";
const message=q.get("message")||"",icon=q.get("icon")||"info";
const defaults={OK:"تأیید",Cancel:"انصراف",Yes:"بله",No:"خیر",Retry:"تلاش مجدد",Abort:"توقف",Ignore:"نادیده گرفتن"};
const glyph={info:"ⓘ",warning:"⚠",error:"✕",question:"؟"};
const root=document.getElementById("actions"),prompt=document.getElementById("prompt"),input=document.getElementById("promptInput");
document.getElementById("message").textContent=message;
document.getElementById("icon").textContent=glyph[icon]||glyph.info;
document.getElementById("icon").classList.toggle("warning",icon==="warning");
document.getElementById("icon").classList.toggle("error",icon==="error");
if(mode==="prompt"){prompt.hidden=false;input.value=q.get("value")||""}
const values=(q.get("buttons")||"OK").split(",").filter(Boolean);
const primary=q.get("default")||values[0];
function finish(result){const web=window.chrome&&window.chrome.webview;if(web)web.postMessage({type:"arya-dialog-result",result,value:input.value});}
for(const value of values){const b=document.createElement("button");b.type="button";b.textContent=value==="Yes"?(q.get("yesText")||defaults[value]):value==="No"?(q.get("noText")||defaults[value]):(defaults[value]||"تأیید");if(value===primary)b.className="primary";b.addEventListener("click",()=>finish(value));root.append(b)}
document.addEventListener("keydown",e=>{
 if(e.key==="Escape"){e.preventDefault();finish(values.includes("Cancel")?"Cancel":values.includes("No")?"No":values[0]||"OK")}
 else if(e.key==="Enter"&&mode==="prompt"){e.preventDefault();finish(values.includes("OK")?"OK":values[0]||"OK")}
});
if(mode==="prompt"){input.focus();input.select()}else root.querySelector("button.primary")?.focus();
})();

