/* قاعده معماری لازم‌الاجرا: تمام ورودی‌های متنی باید از Base TextBox مشترک ارث‌بری/قرارداد واحد بگیرند؛ نوع و رفتار با Property تعیین شود؛ ظاهر، قاب و جایگاه دکمه‌ها فقط متعلق به پایه باشد. در RTL، Action اختصاصی داخل قاب سمت چپ و Clear داخل همان قاب سمت راست است. Picker باید زیرساخت مشترک با محتوای قابل‌تعویض (تقویم، ساعت، فهرست و...) باشد. جزئیات: DESIGN-RULES.md. این یادداشت به‌تنهایی مجوز تغییر رفتار فعلی نیست؛ تغییر ماژول نهایی فقط با تأیید صریح مالک پروژه. */
/* وضعیت: ماژول مستقل TimePicker؛ نمایش ارقام فارسی/لاتین مستقل و جلوگیری از فوکوس ورودی هنگام بازکردن/تأیید Picker. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(function(){"use strict";const modules=window.AryaControlModules=window.AryaControlModules||{};modules.time=function(context){const {mark,dispatch,Core,createClearButton,attachMessage,latinDigits,formatDigits}=context;
function enhanceTime(el){
 if(el.hasAttribute(mark))return;
 el.setAttribute(mark,"time");el.dataset.aryaOriginalType="time";el.type="text";el.inputMode="numeric";el.autocomplete="off";el.spellcheck=false;el.placeholder="ساعت:دقیقه:ثانیه";el.classList.add("ltr");const digitMode=()=>el.dataset.aryaDigitMode||"en";const showDigits=value=>formatDigits?formatDigits(value,digitMode()):value;
 const host=document.createElement("span");host.className="arya-modern-time";el.parentNode.insertBefore(host,el);host.appendChild(el);const message=attachMessage(host);
 const field=document.createElement("span");field.className="arya-modern-field";host.insertBefore(field,el);field.appendChild(el);
 const clear=createClearButton("خالی کردن");field.appendChild(clear);
 const trigger=document.createElement("button");trigger.type="button";trigger.className="arya-time-trigger";trigger.textContent="◷";trigger.title="انتخاب ساعت";trigger.setAttribute("aria-label","انتخاب ساعت");trigger.setAttribute("aria-expanded","false");trigger.setAttribute("data-arya-internal","true");field.insertBefore(trigger,el);
 const panel=document.createElement("div");panel.className="arya-time-panel";panel.dir="ltr";panel.style.direction="ltr";panel.hidden=true;panel.setAttribute("role","dialog");panel.setAttribute("aria-label","انتخاب ساعت");host.appendChild(panel);
 const two=n=>String(n).padStart(2,"0");
 const parse=value=>{
  const raw=latinDigits(value).trim().replace(/[٫.]/g,":");let m=raw.match(/^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/);
  if(!m){const d=raw.replace(/\D/g,"");if(d.length===1||d.length===2)m=[null,d,"0","0"];else if(d.length===3||d.length===4)m=[null,d.slice(0,-2),d.slice(-2),"0"];else if(d.length===5||d.length===6)m=[null,d.slice(0,-4),d.slice(-4,-2),d.slice(-2)]}
  if(!m)return null;const p=[Number(m[1]),Number(m[2]),Number(m[3]||0)];
  return p[0]>=0&&p[0]<=23&&p[1]>=0&&p[1]<=59&&p[2]>=0&&p[2]<=59?p:null;
 };
 const formatted=p=>p.map(two).join(":");let parts=[0,0,0];
 const refresh=()=>{field.classList.toggle("has-value",!!el.value&&!el.disabled&&!el.readOnly);clear.hidden=!el.value;clear.disabled=el.disabled||el.readOnly;trigger.disabled=el.disabled};
 const write=(notify=true)=>{el.value=showDigits(formatted(parts));el.setCustomValidity("");el.setAttribute("aria-invalid","false");host.classList.remove("arya-invalid");refresh();if(notify){dispatch(el,"input");dispatch(el,"change")}};
 const read=()=>{parts=parse(el.value)||(()=>{const n=new Date();return[n.getHours(),n.getMinutes(),0]})()};
 const close=()=>{panel.hidden=true;trigger.setAttribute("aria-expanded","false")};
 const change=(i,d)=>{const max=[24,60,60];parts[i]=(parts[i]+d+max[i])%max[i];draw()};
 const makeButton=(txt,label,fn,cls="")=>{const b=document.createElement("button");b.type="button";b.className="arya-time-step "+cls;b.textContent=txt;b.title=label;b.setAttribute("aria-label",label);b.setAttribute("data-arya-internal","true");b.addEventListener("click",fn);return b};
 function draw(){
  panel.replaceChildren();
  ["ساعت","دقیقه","ثانیه"].forEach((label,i)=>{const col=document.createElement("div");col.className="arya-time-column";const heading=document.createElement("span");heading.className="arya-time-label";heading.textContent=label;col.appendChild(heading);col.appendChild(makeButton("▲",label+" بیشتر",()=>change(i,1)));const out=document.createElement("output");out.textContent=showDigits(two(parts[i]));out.setAttribute("aria-live","polite");col.appendChild(out);col.appendChild(makeButton("▼",label+" کمتر",()=>change(i,-1)));panel.appendChild(col)});
  panel.appendChild(makeButton("تأیید","تأیید ساعت",()=>{write();close()},"arya-time-accept"));
 }
 const validate=()=>{const v=el.value.trim(),p=v?parse(v):null,error=el.required&&!v?"این فیلد الزامی است":v&&!p?"ساعت نادرست است":"";el.setCustomValidity(error);el.setAttribute("aria-invalid",String(!!error));host.classList.toggle("arya-invalid",!!error);message.textContent=error;if(v&&p&&document.activeElement!==el)el.value=showDigits(formatted(p));refresh();return !error};
 const preventPickerFocus=e=>e.preventDefault();["pointerdown","mousedown"].forEach(type=>trigger.addEventListener(type,preventPickerFocus,{passive:false}));
 trigger.addEventListener("click",()=>{if(panel.hidden){read();draw();panel.hidden=false;trigger.setAttribute("aria-expanded","true")}else close()});
 clear.addEventListener("click",()=>{el.value="";el.setCustomValidity("");host.classList.remove("arya-invalid");refresh();dispatch(el,"input");dispatch(el,"change");el.focus()});
 el.addEventListener("input",()=>{el.value=latinDigits(el.value).replace(/[^\d:٫.]/g,"").slice(0,8);refresh();if(el.getAttribute("aria-invalid")==="true")validate()});
 el.addEventListener("change",validate);el.addEventListener("blur",()=>{validate();el.value=showDigits(latinDigits(el.value))});el.addEventListener("focus",()=>{el.value=latinDigits(el.value);refresh()});el.addEventListener("invalid",()=>{host.classList.add("arya-invalid");el.focus()});
 el.addEventListener("keydown",event=>{if(event.key==="Escape"){close();return}if(event.key==="ArrowUp"||event.key==="ArrowDown"){const max=[24,60,60],current=parse(el.value)||[0,0,0],i=event.altKey?0:event.shiftKey?2:1;parts=current.slice();parts[i]=(parts[i]+(event.key==="ArrowUp"?1:-1)+max[i])%max[i];write();event.preventDefault()}});
 document.addEventListener("pointerdown",event=>{if(!host.contains(event.target))close()});
 el.form?.addEventListener("reset",()=>setTimeout(()=>{el.setCustomValidity("");host.classList.remove("arya-invalid");refresh();close()},0));el.value=showDigits(latinDigits(el.value));refresh();
}

return enhanceTime;
};})();
