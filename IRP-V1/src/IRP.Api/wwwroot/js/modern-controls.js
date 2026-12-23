/* وضعیت: منطق کنترل‌های مدرن آریا؛ تغییر این بخش نیازمند تأیید است. */
(()=>{
"use strict";
const mark="data-arya-modern";
const dispatch=(el,type)=>el.dispatchEvent(new Event(type,{bubbles:true}));
const textTypes=new Set(["text","number","email","tel","search","date","url","password"]);
const latinDigits=value=>String(value??"").replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)>0x660&&c.charCodeAt(0)<0x66a?c.charCodeAt(0)-0x660:c.charCodeAt(0)-0x6f0));
function validNationalCode(value){
 const code=latinDigits(value).replace(/\D/g,"");
 if(!/^\d{10}$/.test(code)||/^(\d)\1{9}$/.test(code))return false;
 let sum=0;for(let i=0;i<9;i++)sum+=Number(code[i])*(10-i);
 const remainder=sum%11;
 return Number(code[9])===(remainder<2?remainder:11-remainder);
}
function enhanceText(el){
 if(el.hasAttribute(mark)||el.hasAttribute("data-arya-internal")||el.matches(".date-display")||el.type==="time"||el.type==="hidden"||el.type==="file"||el.type==="checkbox"||el.type==="radio"||el.type==="submit"||el.type==="button"||el.type==="range"||el.type==="color")return;
 if(!textTypes.has((el.type||"text").toLowerCase())&&!el.matches("textarea"))return;
 el.setAttribute(mark,"text");
 const inferred=el.type==="number"?(el.step==="1"?"integer":"decimal"):(el.type||"text");const mode=(el.dataset.aryaMode||inferred).toLowerCase();el.dataset.aryaResolvedMode=mode;
 if(mode==="integer"||mode==="nationalcode")el.setAttribute("inputmode","numeric");else if(mode==="decimal"||mode==="money")el.setAttribute("inputmode","decimal");
 const host=document.createElement("span");host.className="arya-modern-field";
 el.parentNode.insertBefore(host,el);host.appendChild(el);
 const clear=document.createElement("button");clear.type="button";clear.className="arya-clear";clear.setAttribute("aria-label","پاک کردن");clear.textContent="×";host.appendChild(clear);
 const refresh=()=>host.classList.toggle("has-value",!!el.value&&!el.readOnly&&!el.disabled);
 const validate=()=>{const v=latinDigits(el.value||"").trim();let e="";if(el.required&&!v)e="این فیلد الزامی است";else if(mode==="time"&&v&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(v))e="ساعت نادرست است";else if((mode==="number"||mode==="integer")&&v&&!/^-?\d+$/.test(v))e="عدد صحیح نادرست است";else if(mode==="decimal"&&v&&!/^-?\d+(?:[.,]\d+)?$/.test(v))e="عدد اعشاری نادرست است";else if(mode==="nationalcode"&&v&&!validNationalCode(v))e="کد ملی نادرست است";else if(mode==="mobile"&&v&&!/^09\d{9}$/.test(v))e="شماره موبایل نادرست است";else if((mode==="email"||el.type==="email")&&v&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v))e="ایمیل نادرست است";host.classList.toggle("arya-invalid",!!e);el.setAttribute("aria-invalid",String(!!e));el.setCustomValidity(e);if(e)el.title=e;else el.removeAttribute("title");return !e;};
 el.addEventListener("blur",validate);
 clear.addEventListener("click",()=>{el.value="";dispatch(el,"input");dispatch(el,"change");el.focus();refresh()});
 el.addEventListener("input",refresh);el.addEventListener("change",refresh);el.addEventListener("focus",refresh);el.addEventListener("blur",refresh);
 refresh();
}
function enhanceSelect(sel){
 if(sel.hasAttribute(mark))return;
 sel.setAttribute(mark,"combo");sel.tabIndex=-1;
 const host=document.createElement("span");host.className="arya-modern-combo";
 sel.parentNode.insertBefore(host,sel);host.appendChild(sel);
 const face=document.createElement("button");face.type="button";face.className="arya-combo-face";face.setAttribute("aria-haspopup","listbox");face.setAttribute("aria-expanded","false");face.setAttribute("role","combobox");face.setAttribute("aria-label",sel.getAttribute("aria-label")||sel.getAttribute("name")||"انتخاب");
 const value=document.createElement("span");value.className="arya-combo-value";
 const arrow=document.createElement("span");arrow.className="arya-combo-arrow";arrow.textContent="⌄";face.append(value,arrow);
 const popup=document.createElement("div");popup.className="arya-combo-popup";popup.setAttribute("role","listbox");
 const search=document.createElement("input");search.type="search";search.className="arya-combo-search";search.placeholder="جستجو...";search.setAttribute("aria-label","جستجو در فهرست");search.setAttribute("data-arya-internal","true");
 popup.appendChild(search);host.append(face,popup);
 const selectedText=()=>sel.multiple?[...sel.selectedOptions].map(o=>o.text).join("، "):((sel.options[sel.selectedIndex]||{}).text||"");
 const draw=()=>{
  value.textContent=selectedText()||"انتخاب کنید";face.disabled=sel.disabled;face.setAttribute("aria-disabled",String(sel.disabled));search.disabled=sel.disabled;popup.querySelectorAll(".arya-combo-option,.arya-combo-empty").forEach(x=>x.remove());
  const q=search.value.trim().toLocaleLowerCase("fa");let count=0;
  [...sel.options].forEach((o,i)=>{
   if(i===0&&(!o.value||o.disabled)&&!q)return;
   if(q&&!o.text.toLocaleLowerCase("fa").includes(q))return;
   const b=document.createElement("button");b.type="button";b.className="arya-combo-option";b.textContent=o.text;b.disabled=o.disabled;b.setAttribute("role","option");b.setAttribute("aria-selected",String(o.value===sel.value));
   b.addEventListener("click",()=>{if(sel.multiple){o.selected=!o.selected;dispatch(sel,"input");dispatch(sel,"change");draw();search.focus()}else{sel.value=o.value;dispatch(sel,"input");dispatch(sel,"change");close();draw();face.focus()}});b.addEventListener("keydown",e=>{if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();const opts=[...popup.querySelectorAll(".arya-combo-option:not(:disabled)")];const i=opts.indexOf(b);opts[Math.max(0,Math.min(opts.length-1,i+(e.key==="ArrowDown"?1:-1)))].focus()}else if(e.key==="Escape"){e.preventDefault();close();face.focus()}});popup.appendChild(b);count++;
  });
  if(!count){const empty=document.createElement("div");empty.className="arya-combo-empty";empty.textContent="موردی یافت نشد";popup.appendChild(empty)}
 };
 const close=()=>{host.classList.remove("open");face.setAttribute("aria-expanded","false");search.value="";};
 const open=()=>{if(sel.disabled)return;draw();host.classList.add("open");face.setAttribute("aria-expanded","true");search.focus()};
 face.addEventListener("click",()=>host.classList.contains("open")?close():open());
 face.addEventListener("keydown",e=>{if(e.key==="ArrowDown"||e.key==="Enter"||e.key===" "){e.preventDefault();open()}else if(e.key==="Escape"){close()}});
 search.addEventListener("input",draw);
 search.addEventListener("keydown",e=>{if(e.key==="Escape"){close();face.focus()}else if(e.key==="ArrowDown"){e.preventDefault();popup.querySelector(".arya-combo-option:not(:disabled)")?.focus()}else if(e.key==="Enter"){const first=popup.querySelector(".arya-combo-option:not(:disabled)");if(first)first.click()}});
 sel.addEventListener("change",draw);
 sel.addEventListener("focus",()=>{face.focus()});
 sel.addEventListener("keydown",e=>{if(e.key==="Escape")close();if(e.key==="ArrowDown"&&!host.classList.contains("open")){e.preventDefault();open()}});
 document.addEventListener("pointerdown",e=>{if(!host.contains(e.target))close()});
 const observer=new MutationObserver(draw);observer.observe(sel,{childList:true,subtree:true,attributes:true,characterData:true});
 draw();
}
/* وضعیت: هسته مرکزی کنترل‌های آریا؛ تمام فرم‌ها فقط از این رجیستری استفاده می‌کنند.
   تغییر پیاده‌سازی هر کنترل باید فقط در ماژول متناظر همین فایل انجام شود. */
const controlModules=new Map();
function registerControl(name,selector,enhance){
 if(!name||typeof selector!=="string"||typeof enhance!=="function")throw new TypeError("تعریف ماژول کنترل نامعتبر است");
 controlModules.set(name,{selector,enhance});
}
function enhanceListBox(sel){
 if(sel.hasAttribute(mark))return;
 sel.setAttribute(mark,"listbox");
 const host=document.createElement("div");host.className="arya-modern-listbox";
 sel.parentNode.insertBefore(host,sel);host.appendChild(sel);
 sel.tabIndex=-1;
 const search=document.createElement("input");search.type="search";search.className="arya-listbox-search";search.placeholder="جستجو در فهرست...";search.setAttribute("aria-label","جستجو در فهرست");search.setAttribute("data-arya-internal","true");
 const list=document.createElement("div");list.className="arya-listbox-options";list.setAttribute("role","listbox");list.setAttribute("aria-multiselectable","true");
 host.append(search,list);
 const draw=()=>{
  const q=search.value.trim().toLocaleLowerCase("fa");
  list.replaceChildren();
  [...sel.options].forEach((o,i)=>{
   if(q&&!o.text.toLocaleLowerCase("fa").includes(q))return;
   const item=document.createElement("button");item.type="button";item.className="arya-listbox-option";
   item.disabled=o.disabled;item.setAttribute("role","option");item.setAttribute("aria-selected",String(o.selected));
   const markBox=document.createElement("span");markBox.className="arya-listbox-check";markBox.setAttribute("aria-hidden","true");
   const label=document.createElement("span");label.className="arya-listbox-label";label.textContent=o.text;
   item.append(markBox,label);
   item.addEventListener("click",()=>{o.selected=!o.selected;dispatch(sel,"input");dispatch(sel,"change");draw()});
   list.append(item);
  });
  if(!list.children.length){const empty=document.createElement("div");empty.className="arya-listbox-empty";empty.textContent="موردی یافت نشد";list.append(empty)}
 };
 search.addEventListener("input",draw);
 sel.addEventListener("change",draw);
 const observer=new MutationObserver(draw);observer.observe(sel,{childList:true,subtree:true,attributes:true,characterData:true});
 draw();
}
registerControl("text",'input:not([data-arya-modern]):not([data-arya-internal]),textarea:not([data-arya-modern]):not([data-arya-internal])',enhanceText);
registerControl("combo",'select:not([multiple]):not([data-arya-modern]):not([data-arya-internal])',enhanceSelect);
registerControl("listbox",'select[multiple]:not([data-arya-modern]):not([data-arya-internal])',enhanceListBox);
/* وضعیت: ماژول‌های زمان و تاریخ در هسته مرکزی کنترل‌ها ثبت شده‌اند.
   تاریخ از موتور تقویم تنظیمات فعلی آریا استفاده می‌کند؛ ساعت از کنترل ساعت مشترک همین ماژول. */
function enhanceDate(el){
 if(el.hasAttribute(mark))return;
 el.setAttribute(mark,"date");
 el.setAttribute("autocomplete","off");
}
function enhanceTime(el){
 if(el.hasAttribute(mark))return;
 el.setAttribute(mark,"time");
 const host=document.createElement("span");host.className="arya-modern-time";
 el.parentNode.insertBefore(host,el);host.appendChild(el);
 const trigger=document.createElement("button");trigger.type="button";trigger.className="arya-time-trigger";
 trigger.setAttribute("aria-label","انتخاب ساعت");trigger.textContent="◷";host.appendChild(trigger);
 const panel=document.createElement("div");panel.className="arya-time-panel";panel.hidden=true;panel.setAttribute("role","dialog");panel.setAttribute("aria-label","انتخاب ساعت");host.appendChild(panel);
 const hours=document.createElement("select"),minutes=document.createElement("select");hours.setAttribute("data-arya-internal","true");minutes.setAttribute("data-arya-internal","true");
 hours.setAttribute("aria-label","ساعت");minutes.setAttribute("aria-label","دقیقه");
 for(let i=0;i<24;i++){const o=document.createElement("option");o.value=String(i).padStart(2,"0");o.textContent=o.value;hours.append(o)}
 for(let i=0;i<60;i++){const o=document.createElement("option");o.value=String(i).padStart(2,"0");o.textContent=o.value;minutes.append(o)}
 const sep=document.createElement("span");sep.textContent=":";
 const ok=document.createElement("button");ok.type="button";ok.className="arya-time-accept";ok.textContent="تأیید";
 panel.append(hours,sep,minutes,ok);
 const read=()=>{const p=(el.value||"").split(":");if(p.length>=2){hours.value=p[0];minutes.value=p[1]}else{const n=new Date();hours.value=String(n.getHours()).padStart(2,"0");minutes.value=String(n.getMinutes()).padStart(2,"0")}};
 const write=()=>{el.value=hours.value+":"+minutes.value;dispatch(el,"input");dispatch(el,"change")};
 const close=()=>{panel.hidden=true;trigger.setAttribute("aria-expanded","false")};
 trigger.setAttribute("aria-expanded","false");
 trigger.addEventListener("click",()=>{if(panel.hidden){read();panel.hidden=false;trigger.setAttribute("aria-expanded","true")}else close()});
 ok.addEventListener("click",()=>{write();close();el.focus()});
 [hours,minutes].forEach(x=>x.addEventListener("change",write));
 el.addEventListener("change",read);
 el.addEventListener("keydown",e=>{if(e.key==="Escape")close()});
 document.addEventListener("pointerdown",e=>{if(!host.contains(e.target))close()});
}
registerControl("date",".date-display:not([data-arya-modern]):not([data-arya-internal])",enhanceDate);
registerControl("time","input[type=time]:not([data-arya-modern]):not([data-arya-internal])",enhanceTime);
function scan(root=document){
 for(const module of controlModules.values())root.querySelectorAll(module.selector).forEach(module.enhance);
 if(root.matches?.("input,textarea,select,.date-display")&&!root.hasAttribute(mark)){
  for(const module of controlModules.values())if(root.matches(module.selector)){module.enhance(root);break}
 }
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>scan(),{once:true});else scan();
new MutationObserver(records=>records.forEach(r=>r.addedNodes.forEach(n=>{if(n.nodeType===1){if(n.matches?.("input,textarea,select"))scan(n.parentNode||document);else scan(n)}}))).observe(document.documentElement,{childList:true,subtree:true});
window.AryaModernControls={refresh:scan,validate:el=>el?el.dispatchEvent(new Event("blur")):scan(),register:registerControl,modules:()=>[...controlModules.keys()],version:"1.7.0"};
})();

/* بارگذاری افزونه‌ی کنترل‌ها */
{const s=document.createElement("script");s.src="/js/modern-controls-ext.js";document.head.appendChild(s);}
