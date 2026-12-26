/* وضعیت: ماژول تخصصی TimePicker؛ قواعد ساعت در همین ماژول نگهداری می‌شود. تغییر بعدی فقط با تأیید مالک پروژه. */
/* وضعیت: ماژول تخصصی TimePicker؛ قواعد ساعت در همین ماژول و قرارداد دکمه در هسته مشترک است. تغییر بعدی فقط با تأیید مالک پروژه. */
/* وضعیت: TimePicker فقط قواعد تخصصی اعتبارسنجی و انتخاب زمان را نگه می‌دارد؛ تمام دکمه‌ها از سازنده مرکزی Core می‌آیند. جهت ورودی ساعت مستقل از جهت صفحه، LTR است. تغییر بعدی نیازمند تأیید صریح مالک پروژه است. */
(function(){"use strict";const modules=window.ModernControlModules=window.ModernControlModules||{};modules.time=function(context){const {mark,dispatch,Core,createClearButton,attachMessage,latinDigits,formatDigits}=context,instances=new WeakSet();
function enhanceTime(el){
 if(instances.has(el))return;
 const inputEnhanced=el.getAttribute(mark)==="input";
 if(el.hasAttribute(mark)&&!inputEnhanced)return;
 const isDateTimeKind=el.dataset.mcInputKind==="datetime";\n const usesTimeBehavior=el.dataset.mcInputKind==="time"||!el.dataset.mcInputKind;
 const actionKind=String(el.dataset.mcActionButtonKind||(el.dataset.mcInputKind?"none":"time-picker")).toLowerCase();
 const showActionButton=el.dataset.mcShowActionButton==null?!el.dataset.mcInputKind:el.dataset.mcShowActionButton==="true";
 const showClearButton=el.dataset.mcShowClearButton!=="false";
 if(!inputEnhanced){
  el=Core.createTextBoxInput({input:el,type:"text",inputMode:usesTimeBehavior?"numeric":null,autocomplete:usesTimeBehavior?"off":null,spellcheck:usesTimeBehavior?false:null,placeholder:el.getAttribute("placeholder")||(usesTimeBehavior?"ساعت:دقیقه:ثانیه":null),className:usesTimeBehavior?"ltr":""});
  el.setAttribute(mark,"time");el.dataset.mcOriginalType=el.type;
  if(usesTimeBehavior){el.type="text";el.setAttribute("dir","ltr");}
 }
 const digitMode=()=>el.dataset.mcDigitMode||"en",showDigits=value=>formatDigits?formatDigits(value,digitMode()):value;
 let host,field,message,clear,trigger;
 if(inputEnhanced){
  host=el.closest(".mc-modern-input")||el.parentElement;field=el.closest(".mc-control-entry")||host?.querySelector(".mc-control-entry");
  if(!host||!field)return;
  message=host.nextElementSibling?.classList.contains("mc-field-message")?host.nextElementSibling:attachMessage(host);
  clear=showClearButton?field.querySelector(".mc-clear"):null;trigger=field.querySelector(".mc-input-action");
  if(actionKind==="time-picker"&&trigger){
   const pickerTrigger=Core.createActionButton({text:"◷",className:"mc-time-trigger",title:"انتخاب ساعت",label:"انتخاب ساعت",role:"popup-trigger"});
   pickerTrigger.setAttribute("aria-expanded","false");trigger.replaceWith(pickerTrigger);trigger=pickerTrigger;
  }
  host.classList.add("mc-modern-time");
 }else{
  host=document.createElement("span");host.className="mc-modern-time";el.parentNode.insertBefore(host,el);host.appendChild(el);message=attachMessage(host);
  field=document.createElement("div");field.className="mc-control-entry mc-modern-field";host.insertBefore(field,el);
  clear=showClearButton?createClearButton("خالی کردن"):null;
  trigger=actionKind==="none"?null:Core.createActionButton({text:actionKind==="time-picker"?"◷":actionKind==="add"?"+":"⋯",className:"mc-time-trigger",title:actionKind==="time-picker"?"انتخاب ساعت":"عملیات",label:actionKind==="time-picker"?"انتخاب ساعت":"عملیات",role:actionKind==="time-picker"?"popup-trigger":actionKind});
  if(trigger)trigger.setAttribute("aria-expanded","false");
  Core.createTextBoxField({field,input:el,action:trigger,clear,kind:"time"});
 }
 if(trigger){trigger.hidden=!showActionButton;trigger.disabled=el.disabled||el.readOnly;}
 const panel=document.createElement("div");panel.className="mc-time-panel mc-popup-surface";panel.dir="ltr";panel.style.direction="ltr";panel.hidden=true;panel.setAttribute("role","dialog");panel.setAttribute("aria-label","انتخاب ساعت");host.appendChild(panel);
 const popupController=Core.registerPopup({host:field,popup:panel,trigger,anchor:el,onClose:()=>trigger?.setAttribute("aria-expanded","false")});
 const two=n=>String(n).padStart(2,"0");
 const parse=value=>{
  const raw=latinDigits(value).trim().replace(/[٫.]/g,":");let m=raw.match(/^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/);
  if(!m){const d=raw.replace(/\D/g,"");if(d.length===1||d.length===2)m=[null,d,"0","0"];else if(d.length===3||d.length===4)m=[null,d.slice(0,-2),d.slice(-2),"0"];else if(d.length===5||d.length===6)m=[null,d.slice(0,-4),d.slice(-4,-2),d.slice(-2)]}
  if(!m)return null;const p=[Number(m[1]),Number(m[2]),Number(m[3]||0)];
  return p[0]>=0&&p[0]<=23&&p[1]>=0&&p[1]<=59&&p[2]>=0&&p[2]<=59?p:null;
 };
 const formatted=p=>p.map(two).join(":");let parts=[0,0,0];
 const refresh=()=>{Core.syncFieldState(field,{disabled:el.disabled,invalid:host.classList.contains("mc-invalid"),readonly:el.readOnly,value:!!el.value});if(clear){clear.hidden=!showClearButton||!el.value||el.disabled;clear.disabled=el.disabled||el.readOnly}if(trigger){trigger.disabled=el.disabled||el.readOnly;trigger.hidden=!showActionButton}};
 const write=(notify=true)=>{const time=showDigits(formatted(parts));if(isDateTimeKind){const date=String(el.value||"").match(/^(\\d{4}\\/\\d{2}\\/\\d{2})/)?.[1]||window.ModernControlsDateParser?.today?.()||"";el.value=date?date+" "+time:time}else el.value=time;if(usesTimeBehavior){el.setCustomValidity("");el.setAttribute("aria-invalid","false");host.classList.remove("mc-invalid")}refresh();if(notify){dispatch(el,"input");dispatch(el,"change")}};
 const read=()=>{const value=isDateTimeKind?(String(el.value||"").match(/(?:^|[ T])(\\d{2}:\\d{2}(?::\\d{2})?)$/)?.[1]||""):el.value;parts=parse(value)||(()=>{const n=new Date();return[n.getHours(),n.getMinutes(),0]})()};
 const close=()=>popupController.close("module");
 const change=(i,d)=>{const max=[24,60,60];parts[i]=(parts[i]+d+max[i])%max[i];draw()};
 const makeButton=(txt,label,fn,cls="")=>{const b=Core.createActionButton({text:txt,className:"mc-time-step "+cls,title:label,label,role:"time-step"});b.addEventListener("click",fn);return b};
 function draw(){
  panel.replaceChildren();
  ["ساعت","دقیقه","ثانیه"].forEach((label,i)=>{const col=document.createElement("div");col.className="mc-time-column";const heading=document.createElement("span");heading.className="mc-time-label";heading.textContent=label;col.appendChild(heading);col.appendChild(makeButton("▲",label+" بیشتر",()=>change(i,1)));const out=document.createElement("output");out.textContent=showDigits(two(parts[i]));out.setAttribute("aria-live","polite");col.appendChild(out);col.appendChild(makeButton("▼",label+" کمتر",()=>change(i,-1)));panel.appendChild(col)});
  panel.appendChild(makeButton("تأیید","تأیید ساعت",()=>{write();close()},"mc-time-accept"));
 }
 const validate=()=>{if(!usesTimeBehavior)return true;const v=el.value.trim(),p=v?parse(v):null,error=el.required&&!v?"این فیلد الزامی است":v&&!p?"ساعت نادرست است":"";el.setCustomValidity(error);el.setAttribute("aria-invalid",String(!!error));host.classList.toggle("mc-invalid",!!error);message.textContent=error;if(v&&p&&document.activeElement!==el)el.value=showDigits(formatted(p));refresh();return !error};
 const preventPickerFocus=e=>e.preventDefault();if(trigger){["pointerdown","mousedown"].forEach(type=>trigger.addEventListener(type,preventPickerFocus,{passive:false}));
  trigger.addEventListener("click",()=>{if(actionKind==="time-picker"){if(panel.hidden){read();draw();popupController.open();trigger.setAttribute("aria-expanded","true")}else close()}else el.dispatchEvent(new CustomEvent("mc:action-button",{bubbles:true,detail:{kind:actionKind,input:el}}))});}
 if(clear)clear.addEventListener("click",()=>{el.value="";el.setCustomValidity("");host.classList.remove("mc-invalid");refresh();dispatch(el,"input");dispatch(el,"change");el.focus()});
 el.addEventListener("input",()=>{if(usesTimeBehavior)el.value=latinDigits(el.value).replace(/[^\d:٫.]/g,"").slice(0,8);refresh();if(usesTimeBehavior&&el.getAttribute("aria-invalid")==="true")validate()});
 el.addEventListener("change",validate);el.addEventListener("blur",()=>{validate();if(usesTimeBehavior)el.value=showDigits(latinDigits(el.value))});el.addEventListener("focus",()=>{if(usesTimeBehavior)el.value=latinDigits(el.value);refresh()});if(usesTimeBehavior)el.addEventListener("invalid",()=>{host.classList.add("mc-invalid");el.focus()});
 el.addEventListener("keydown",event=>{if(event.key==="Escape"){close();return}if(usesTimeBehavior&&(event.key==="ArrowUp"||event.key==="ArrowDown")){const max=[24,60,60],current=parse(el.value)||[0,0,0],i=event.altKey?0:event.shiftKey?2:1;parts=current.slice();parts[i]=(parts[i]+(event.key==="ArrowUp"?1:-1)+max[i])%max[i];write();event.preventDefault()}});
 /* مدیریت کلیک بیرون و Escape توسط ModernControlsCore انجام می‌شود. */
 el.form?.addEventListener("reset",()=>setTimeout(()=>{el.setCustomValidity("");host.classList.remove("mc-invalid");refresh();close()},0));if(usesTimeBehavior)el.value=showDigits(latinDigits(el.value));refresh();instances.add(el);
}

return enhanceTime;
};})();
