/* وضعیت: هماهنگ‌کننده رجیستری کنترل‌های آریا؛ ComboBox، ListBox، DatePicker و TimePicker از ماژول‌های مستقل controls/* بارگذاری می‌شوند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(()=>{
"use strict";
const mark="data-arya-modern";
const dispatch=(el,type)=>el.dispatchEvent(new Event(type,{bubbles:true}));
const Core=window.AryaControlsCore;if(!Core)throw new Error("هسته مشترک کنترل‌های آریا بارگذاری نشده است.");
const createClearButton=Core.createClearButton,attachMessage=Core.attachMessage,latinDigits=Core.normalizeDigits;
function normalizeControlText(value){
 return String(value??"").toLocaleLowerCase("fa")
  .replace(/[يى]/g,"ی").replace(/ك/g,"ک")
  .replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d))
  .replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d))
  .replace(/[\u064B-\u065F\u0670\u0640]/g,"")
  .replace(/[\u200c\u200f\u200e]/g," ").replace(/\s+/g," ").trim();
}
function scoreControlOption(label,query){
 const a=normalizeControlText(label),q=normalizeControlText(query);
 if(!q)return 0;
 if(a===q)return 0;
 if(a.startsWith(q))return 1;
 if(a.split(" ").some(w=>w.startsWith(q)))return 2;
 const at=a.indexOf(q);
 return at>=0?3+at/1000:-1;
}

/* وضعیت: هسته مرکزی کنترل‌های آریا؛ تمام فرم‌ها فقط از این رجیستری استفاده می‌کنند.
   تغییر پیاده‌سازی هر کنترل باید فقط در ماژول متناظر همین فایل انجام شود. */
const controlModules=new Map();
function registerControl(name,selector,enhance){
 if(!name||typeof selector!=="string"||typeof enhance!=="function")throw new TypeError("تعریف ماژول کنترل نامعتبر است");
 controlModules.set(name,{selector,enhance});
}


const controlContext={mark,dispatch,Core,createClearButton,attachMessage,latinDigits,normalizeControlText,scoreControlOption};
const modules=window.AryaControlModules||{};
for(const name of ["combo","listbox","date","time"])if(typeof modules[name]!=="function")throw new Error("ماژول مستقل کنترل "+name+" بارگذاری نشده است.");
registerControl("combo",'select:not([multiple]):not([data-arya-listbox]):not([data-arya-modern]):not([data-arya-internal])',modules.combo(controlContext));
registerControl("listbox",'select[multiple]:not([data-arya-modern]):not([data-arya-internal]),select[data-arya-listbox]:not([data-arya-modern]):not([data-arya-internal])',modules.listbox(controlContext));
/* وضعیت: کنترل زمان مرکزی؛ ستون‌های ساعت/دقیقه/ثانیه از چپ به راست، با برچسب فارسی و حفظ ثانیه‌ها. تغییر بعدی نیازمند تأیید مالک پروژه است.
   تاریخ از موتور تقویم تنظیمات فعلی آریا استفاده می‌کند؛ ساعت از کنترل ساعت مشترک همین ماژول. */
registerControl("date",".date-display:not([data-arya-modern]):not([data-arya-internal])",modules.date(controlContext));
registerControl("time","input[type=time]:not([data-arya-modern]):not([data-arya-internal])",modules.time(controlContext));

/* وضعیت: ماژول‌های دکمه، انتخاب‌گرها و بارگذاری فایل در رجیستری مرکزی آریا؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
function enhanceButton(el){
 if(el.hasAttribute(mark))return;
 el.setAttribute(mark,"button");el.classList.add("arya-modern-button");
}
function enhanceChoice(el){
 if(el.hasAttribute(mark))return;
 el.setAttribute(mark,el.type==="radio"?"radio":"checkbox");el.classList.add("arya-modern-choice");
 el.setAttribute("aria-checked",String(!!el.checked));
 const sync=()=>el.setAttribute("aria-checked",String(!!el.checked));
 el.addEventListener("change",sync);el.addEventListener("input",sync);
}
function enhanceFile(el){
 if(el.hasAttribute(mark))return;
 el.setAttribute(mark,"file");
 const host=document.createElement("span");host.className="arya-modern-file";
 el.parentNode.insertBefore(host,el);host.appendChild(el);
 const button=document.createElement("button");button.type="button";button.className="arya-file-trigger arya-modern-button";button.textContent="انتخاب فایل";
 const name=document.createElement("span");name.className="arya-file-name";name.textContent="فایلی انتخاب نشده است";
 host.append(button,name);
 const sync=()=>{button.disabled=el.disabled;host.classList.toggle("disabled",el.disabled);name.textContent=el.files?.length?[...el.files].map(f=>f.name).join("، "):"فایلی انتخاب نشده است"};
 button.addEventListener("click",()=>{if(!el.disabled)el.click()});el.addEventListener("change",sync);el.form?.addEventListener("reset",()=>setTimeout(sync,0));sync();
}
registerControl("button",'button:not([data-arya-modern]):not([data-arya-internal])',enhanceButton);
registerControl("checkbox",'input[type="checkbox"]:not([data-arya-modern]):not([data-arya-internal])',enhanceChoice);
registerControl("radio",'input[type="radio"]:not([data-arya-modern]):not([data-arya-internal])',enhanceChoice);
registerControl("file",'input[type="file"]:not([data-arya-modern]):not([data-arya-internal])',enhanceFile);

function scan(root=document){
 for(const module of controlModules.values())root.querySelectorAll(module.selector).forEach(module.enhance);
 if(root.matches?.("input,textarea,select,button,.date-display")&&!root.hasAttribute(mark)){
  for(const module of controlModules.values())if(root.matches(module.selector)){module.enhance(root);break}
 }
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>scan(),{once:true});else scan();
new MutationObserver(records=>records.forEach(r=>r.addedNodes.forEach(n=>{if(n.nodeType===1){if(n.matches?.("input,textarea,select,button,.date-display"))scan(n.parentNode||document);else scan(n)}}))).observe(document.documentElement,{childList:true,subtree:true});
window.AryaModernControls={refresh:scan,validate:el=>el?el.dispatchEvent(new Event("blur")):scan(),register:registerControl,modules:()=>[...controlModules.keys()],listProvider:null,configureLists(provider){this.listProvider=provider;return this.listProvider},version:"2.3.1"};
})();

/* وضعیت: لایه‌ی یکپارچه‌سازی Modern Controls 2 نسخه ۲.۰.۲؛ هماهنگ با ساختار واقعی enhanceSelect و enhanceListBox و اصلاح همگام‌سازی متن انتخاب‌شده. منطق مرجع ModernControls.cs و هسته کنترل‌ها تغییر نکرده‌اند. تغییر بعدی این بخش نیازمند تأیید مالک پروژه است. */
(()=>{
"use strict";
const internal="data-arya-internal";
const dispatch=(el,type)=>el.dispatchEvent(new Event(type,{bubbles:true}));
const selectedText=select=>select.selectedIndex>=0?(select.options[select.selectedIndex]?.text||""):"";

function enhanceCombo(host){
 if(host.dataset.aryaV2Combo==="1")return;
 const select=host.querySelector('select[data-arya-modern="combo"]');
 const field=host.querySelector(".arya-control-entry");
 const popup=host.querySelector(".arya-combo-popup");
 const input=field?.querySelector("input.arya-combo-input");
 const add=field?.querySelector(".arya-control-add");
 const clear=field?.querySelector(".arya-clear");
 if(!select||!field||!popup||!input||!add||!clear)return;

 host.dataset.aryaV2Combo="1";
 host.classList.add("arya-v2-combo");
 field.classList.add("arya-v2-combo-field");
 input.classList.add("arya-v2-combo-input");
 add.classList.add("arya-v2-combo-action");
 input.setAttribute(internal,"true");

 const sync=()=>{
  const text=selectedText(select),empty=!select.value;
  if(document.activeElement!==input&&!host.classList.contains("open"))input.value=text;
  input.placeholder=empty?(text||"انتخاب کنید"):"";
  input.disabled=select.disabled;
  add.disabled=select.disabled||!input.value.trim();
  clear.disabled=select.disabled;
  clear.hidden=empty;
 };
 popup.setAttribute("popover","manual");
 const positionPopup=()=>{
  if(!host.classList.contains("open"))return;
  const rect=field.getBoundingClientRect(),gap=4,pad=8;
  const below=Math.max(0,window.innerHeight-rect.bottom-pad),above=Math.max(0,rect.top-pad);
  const placeAbove=below<150&&above>below;
  const maxHeight=Math.max(96,Math.min(280,placeAbove?above:below));
  const width=Math.min(rect.width,window.innerWidth-pad*2);
  const left=Math.max(pad,Math.min(rect.left,window.innerWidth-width-pad));
  const top=placeAbove?Math.max(pad,rect.top-maxHeight-gap):Math.min(window.innerHeight-maxHeight-pad,rect.bottom+gap);
  popup.style.setProperty("position","fixed","important");popup.style.setProperty("inset","auto","important");popup.style.setProperty("margin","0","important");
  popup.style.setProperty("left",left+"px","important");popup.style.setProperty("top",top+"px","important");popup.style.setProperty("width",width+"px","important");
  popup.style.setProperty("max-height",maxHeight+"px","important");popup.style.setProperty("z-index","2147483647","important");
 };
 const showPopup=()=>{
  positionPopup();
  if(typeof popup.showPopover==="function"&&!popup.matches(":popover-open")){try{popup.showPopover()}catch{}}
  window.addEventListener("resize",positionPopup,{passive:true});
  document.addEventListener("scroll",positionPopup,true);
 };
 const close=()=>{
  host.classList.remove("open");
  input.setAttribute("aria-expanded","false");
  if(input.value)input.value="";
  if(typeof popup.hidePopover==="function"&&popup.matches(":popover-open")){try{popup.hidePopover()}catch{}}
  window.removeEventListener("resize",positionPopup);
  document.removeEventListener("scroll",positionPopup,true);
  sync();
 };
 const open=()=>{
  if(select.disabled)return;
  host.classList.add("open");
  input.setAttribute("aria-expanded","true");
  showPopup();
  input.focus();
 };
 const clearValue=()=>{
  clear.click();
  input.focus();
 };
 input.addEventListener("pointerdown",()=>{if(!host.classList.contains("open"))open();else showPopup()});
 input.addEventListener("focus",()=>{if(!host.classList.contains("open"))open();else showPopup()});
 input.addEventListener("click",open);
 input.addEventListener("input",()=>{
  host.classList.add("open");
  input.setAttribute("aria-expanded","true");
 });
 input.addEventListener("keydown",e=>{
  if(e.key==="Escape"){e.preventDefault();close();input.blur()}
  else if(e.key==="ArrowDown"){
   e.preventDefault();
   host.classList.add("open");
   popup.querySelector(".arya-combo-option:not(:disabled)")?.focus();
  }else if(e.key==="Enter"){
   const first=popup.querySelector(".arya-combo-option:not(:disabled)");
   if(first){e.preventDefault();first.click()}
  }
 });
 add.addEventListener("click",()=>{if(!select.disabled)open()});
 clear.addEventListener("click",()=>{queueMicrotask(sync)});
 select.addEventListener("change",()=>{sync();if(!select.multiple)close()});
 new MutationObserver(sync).observe(select,{childList:true,subtree:true,attributes:true,characterData:true});
 document.addEventListener("pointerdown",e=>{if(!host.contains(e.target))close()});
 input.addEventListener("blur",()=>{queueMicrotask(()=>{if(!host.contains(document.activeElement))close()})});
 sync();
}
function enhanceListBox(host){
 if(host.dataset.aryaV2List==="1")return;
 const select=host.querySelector('select[data-arya-modern="listbox"]');
 const search=host.querySelector(".arya-listbox-search");
 const field=host.querySelector(".arya-control-entry");
 if(!select||!search||!field)return;
 host.dataset.aryaV2List="1";
 field.classList.add("arya-v2-combo-field");
 search.classList.add("arya-v2-combo-input");

}
function formatMoney(input){
 if(input.dataset.aryaV2Money==="1")return;
 input.dataset.aryaV2Money="1";
 const normalize=s=>String(s||"").replace(/[۰-۹٠-٩]/g,c=>c.charCodeAt(0)>=0x660&&c.charCodeAt(0)<=0x669?c.charCodeAt(0)-0x660:c.charCodeAt(0)-0x6f0);
 input.addEventListener("input",()=>{
  const raw=normalize(input.value).replace(/[^0-9]/g,"");
  const formatted=raw.replace(/\B(?=(\d{3})+(?!\d))/g,",");
  if(input.value!==formatted){const pos=input.selectionStart??formatted.length;input.value=formatted;input.setSelectionRange(Math.min(pos,formatted.length),Math.min(pos,formatted.length))}
 });
}
function apply(root=document){
 const combos=[...(root.matches?.(".arya-modern-combo")?[root]:[]),...root.querySelectorAll(".arya-modern-combo")];
 const lists=[...(root.matches?.(".arya-modern-listbox")?[root]:[]),...root.querySelectorAll(".arya-modern-listbox")];
 combos.forEach(enhanceCombo);
 lists.forEach(enhanceListBox);
 root.querySelectorAll('[data-arya-mode="money"]:not([data-arya-internal])').forEach(formatMoney);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>apply(),{once:true});
else apply();
new MutationObserver(records=>{
 for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1)apply(node);
}).observe(document.documentElement,{childList:true,subtree:true});
window.AryaModernControlsV2={refresh:apply,version:"2.0.9"};
})();;

/* وضعیت: آزمون مرورگری نسخه جاری برای کنترل‌های ComboBox و صفحه‌بندی؛ این یادداشت تغییری در رفتار اجرایی ایجاد نمی‌کند. */

/* وضعیت: آزمون مرورگری با قرارداد جدید API صفحه‌بندی‌شده؛ کد اجرایی کنترل‌ها بدون تغییر باقی مانده است. */

/* وضعیت: آزمون E2E اکنون بازشدن واقعی popup و انتخاب گزینه را بررسی می‌کند؛ منطق اجرایی تغییری نکرده است. */

/* وضعیت: آزمون E2E از API صفحه‌بندی‌شده با دریافت همه صفحات داده‌های DEMO استفاده می‌کند؛ کد اجرایی کنترل‌ها تغییر نکرده است. */

/* وضعیت: آزمون E2E داده‌های DEMO را بر اساس شناسه مرجع یکتا می‌کند تا اجرای تکراری داده تکراری نسازد؛ رفتار کنترل‌ها تغییر نکرده است. */

/* وضعیت: آزمون مرورگری عملیات و ComboBox از خطای قدیمی چیدمان Finance مستقل اجرا می‌شود؛ ماژول Finance تغییر نکرده است. */
