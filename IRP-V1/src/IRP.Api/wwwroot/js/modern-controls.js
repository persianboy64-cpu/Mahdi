/* وضعیت: نسخه اصلاحی کنترل‌های مدرن آریا مطابق مرجع controls.html؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
(()=>{
"use strict";
const mark="data-arya-modern";
const dispatch=(el,type)=>el.dispatchEvent(new Event(type,{bubbles:true}));
const textTypes=new Set(["text","number","email","tel","search","date","url","password"]);
const latinDigits=value=>String(value??"").replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)>=0x660&&c.charCodeAt(0)<=0x669?c.charCodeAt(0)-0x660:c.charCodeAt(0)-0x6f0));
function validNationalCode(value){
 const code=latinDigits(value).replace(/\D/g,"");
 if(!/^\d{10}$/.test(code)||/^(\d)\1{9}$/.test(code))return false;
 let sum=0;for(let i=0;i<9;i++)sum+=Number(code[i])*(10-i);
 const remainder=sum%11;
 return Number(code[9])===(remainder<2?remainder:11-remainder);
}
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
function jalaliDateIsValid(value){
 const m=String(value||"").match(/^(1[34]\d{2})\/(\d{1,2})\/(\d{1,2})$/);
 if(!m)return false;
 const [year,month,day]=m.slice(1).map(Number);
 if(month<1||month>12||day<1||day>(month<=6?31:month<=11?30:30))return false;
 try{
  const formatter=new Intl.DateTimeFormat("en-US-u-ca-persian",{year:"numeric",month:"numeric",day:"numeric"});
  const base=new Date(year+621,2,20,12);
  for(let offset=-3;offset<=3;offset++){
   const candidate=new Date(base);candidate.setDate(candidate.getDate()+offset);
   const parts={};formatter.formatToParts(candidate).forEach(p=>{parts[p.type]=Number(p.value)});
   if(parts.year===year&&parts.month===month&&parts.day===day)return true;
  }
 }catch{}
 return false;
}
function enhanceText(el){
 if(el.hasAttribute(mark)||el.hasAttribute("data-arya-internal")||el.matches(".date-display")||el.type==="time"||el.type==="date"||el.type==="hidden"||el.type==="file"||el.type==="checkbox"||el.type==="radio"||el.type==="submit"||el.type==="button"||el.type==="range"||el.type==="color")return;
 if(!textTypes.has((el.type||"text").toLowerCase())&&!el.matches("textarea"))return;
 el.setAttribute(mark,"text");
 const inferred=el.type==="number"?(el.step==="1"?"integer":"decimal"):(el.type||"text");
 const aliases={int:"integer",dec:"decimal",nat:"nationalcode",nationalcode:"nationalcode",mail:"email"};
 const mode=aliases[(el.dataset.aryaMode||inferred).toLowerCase()]||(el.dataset.aryaMode||inferred).toLowerCase();
 el.dataset.aryaResolvedMode=mode;
 if(mode==="integer"||mode==="nationalcode"||mode==="mobile")el.setAttribute("inputmode","numeric");
 else if(mode==="decimal"||mode==="money")el.setAttribute("inputmode","decimal");
 if(mode!=="text"&&!el.classList.contains("ltr"))el.classList.add("ltr");
 const host=document.createElement("span");host.className="arya-modern-field";
 el.parentNode.insertBefore(host,el);host.appendChild(el);
 const clear=document.createElement("button");clear.type="button";clear.className="arya-clear";clear.setAttribute("aria-label","پاک کردن");clear.textContent="×";clear.setAttribute("data-arya-internal","true");host.appendChild(clear);
 const latin=value=>latinDigits(value);
 const digits=value=>latin(value).replace(/\D/g,"");
 const setValue=value=>{
  const pos=el.selectionStart;
  el.value=value;
  if(typeof pos==="number"&&document.activeElement===el){const next=Math.min(value.length,pos);try{el.setSelectionRange(next,next)}catch{}}
 };
 const formatInput=()=>{
  const raw=latin(el.value);
  if(mode==="nationalcode")setValue(digits(raw).slice(0,10));
  else if(mode==="mobile")setValue(digits(raw).slice(0,11));
  else if(mode==="integer"&&el.type!=="number")setValue(raw.replace(/[^\d-]/g,"").replace(/(?!^)-/g,""));
  else if(mode==="decimal"&&el.type!=="number")setValue(raw.replace(/[٫،,]/g,".").replace(/[^\d.-]/g,"").replace(/(?!^)-/g,"").replace(/(\..*)\./g,"$1"));
  else if(mode==="money")setValue(digits(raw).replace(/\B(?=(\d{3})+(?!\d))/g,","));
  else if(mode==="date")setValue(raw.replace(/[.-]/g,"/").replace(/[^\d/]/g,"").slice(0,10));
  else if(mode==="time")setValue(raw.replace(/[^\d:]/g,"").slice(0,8));
  else if(raw!==el.value)setValue(raw);
 };
 const refresh=()=>{host.classList.toggle("has-value",!!el.value&&!el.readOnly&&!el.disabled);clear.disabled=el.disabled||el.readOnly;};
 const originalTitle=el.getAttribute("title");
 const validate=()=>{
  const v=latin(el.value||"").trim();let error="";
  if(el.required&&!v)error="این فیلد الزامی است";
  else if(mode==="nationalcode"&&v&&!validNationalCode(v))error="کد ملی نادرست است";
  else if(mode==="mobile"&&v&&!/^09\d{9}$/.test(v))error="شماره موبایل نادرست است";
  else if(mode==="integer"&&v&&!/^-?\d+$/.test(v))error="عدد صحیح نادرست است";
  else if(mode==="decimal"&&v&&!/^-?\d+(?:[.,]\d+)?$/.test(v))error="عدد اعشاری نادرست است";
  else if(mode==="money"&&v&&!/^[\d,]+$/.test(v))error="مبلغ نادرست است";
  else if(mode==="date"&&v&&!jalaliDateIsValid(v))error="تاریخ شمسی نادرست است";
  else if(mode==="time"&&v&&!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(v))error="ساعت نادرست است";
  else if((mode==="email"||el.type==="email")&&v&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v))error="ایمیل نادرست است";
  host.classList.toggle("arya-invalid",!!error);el.setAttribute("aria-invalid",String(!!error));el.setCustomValidity(error);
  if(error)el.title=error;else if(originalTitle!==null)el.title=originalTitle;else el.removeAttribute("title");
  return !error;
 };
 el.addEventListener("input",()=>{formatInput();refresh();if(el.getAttribute("aria-invalid")==="true")validate()});
 el.addEventListener("change",()=>{refresh();validate()});
 el.addEventListener("blur",()=>{if(mode==="money"&&el.value)el.value=digits(el.value).replace(/\B(?=(\d{3})+(?!\d))/g,",");validate();refresh()});
 el.addEventListener("focus",refresh);
 clear.addEventListener("click",()=>{el.value="";dispatch(el,"input");dispatch(el,"change");validate();el.focus();refresh()});
 refresh();
}
function enhanceSelect(sel){
 if(sel.hasAttribute(mark))return;
 sel.setAttribute(mark,"combo");sel.tabIndex=-1;
 const host=document.createElement("span");host.className="arya-modern-combo";
 sel.parentNode.insertBefore(host,sel);host.appendChild(sel);
 const input=document.createElement("input");input.type="text";input.className="arya-combo-input";
 input.autocomplete="off";input.spellcheck=false;input.placeholder="برای جستجو حروف یا عدد تایپ کنید…";
 input.setAttribute("role","combobox");input.setAttribute("aria-autocomplete","list");input.setAttribute("aria-expanded","false");
 input.setAttribute("aria-label",sel.getAttribute("aria-label")||sel.getAttribute("name")||"جستجو و انتخاب");
 const popup=document.createElement("div");popup.className="arya-combo-popup";popup.setAttribute("role","listbox");
 host.append(input,popup);
 let shown=[],active=-1;
 const selectedText=()=>((sel.options[sel.selectedIndex]||{}).text||"").trim();
 const sync=()=>{
  if(document.activeElement!==input)input.value=selectedText();
  input.disabled=sel.disabled;
  input.setAttribute("aria-required",String(sel.required));input.setAttribute("aria-disabled",String(sel.disabled));
  if(sel.validity.valid)host.classList.remove("arya-invalid");
 };
 const close=()=>{host.classList.remove("open");input.setAttribute("aria-expanded","false");active=-1;};
 const choose=index=>{
  const item=shown[index];if(!item)return;
  sel.selectedIndex=item.index;dispatch(sel,"input");dispatch(sel,"change");
  input.value=selectedText();close();input.focus();
 };
 const render=()=>{
  const query=input.value;
  const options=Array.from(sel.options).map((o,index)=>({o,index,label:o.textContent.trim()})).filter(x=>!x.o.disabled&&x.label);
  shown=(query?options.map(x=>({...x,rank:scoreControlOption(x.label,query)})).filter(x=>x.rank>=0).sort((a,b)=>a.rank-b.rank||a.index-b.index):options).slice(0,100);
  popup.replaceChildren();active=-1;
  if(!shown.length){const empty=document.createElement("div");empty.className="arya-combo-empty";empty.textContent="موردی پیدا نشد";popup.appendChild(empty);return;}
  shown.forEach((item,index)=>{
   const button=document.createElement("button");button.type="button";button.className="arya-combo-option";
   button.textContent=item.label;button.setAttribute("role","option");button.setAttribute("aria-selected",String(item.o.selected));
   button.addEventListener("mousedown",event=>event.preventDefault());
   button.addEventListener("click",()=>choose(index));
   button.addEventListener("keydown",event=>{
    if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();const next=Math.max(0,Math.min(shown.length-1,index+(event.key==="ArrowDown"?1:-1)));popup.querySelectorAll(".arya-combo-option")[next]?.focus();}
    else if(event.key==="Escape"){event.preventDefault();close();sync();input.focus();}
   });
   popup.appendChild(button);
  });
 };
 const open=()=>{
  if(sel.disabled)return;
  host.classList.add("open");input.setAttribute("aria-expanded","true");
  input.value="";render();
 };
 input.addEventListener("focus",open);
 input.addEventListener("blur",()=>{close();sync();});
 input.addEventListener("click",()=>{if(!host.classList.contains("open"))open();});
 input.addEventListener("input",()=>{if(!host.classList.contains("open"))open();render();});
 input.addEventListener("keydown",event=>{
  if(event.key==="ArrowDown"||event.key==="ArrowUp"){
   event.preventDefault();if(!host.classList.contains("open"))open();
   if(!shown.length)return;
   active=(active+(event.key==="ArrowDown"?1:-1)+shown.length)%shown.length;
   popup.querySelectorAll(".arya-combo-option").forEach((button,index)=>{button.classList.toggle("active",index===active);if(index===active)button.focus();});
  }else if(event.key==="Enter"&&host.classList.contains("open")){
   event.preventDefault();if(active<0&&shown.length===1)active=0;if(active>=0)choose(active);
  }else if(event.key==="Escape"){close();input.value=selectedText();sync();}
  else if(event.key==="Tab")close();
 });
 sel.addEventListener("change",()=>{sync();if(host.classList.contains("open"))render();});
 sel.addEventListener("input",sync);
 sel.addEventListener("focus",()=>input.focus());
 sel.addEventListener("invalid",()=>{input.focus();host.classList.add("arya-invalid");});
 sel.addEventListener("keydown",event=>{if(event.key==="Escape")close();if(event.key==="ArrowDown"&&!host.classList.contains("open")){event.preventDefault();open();}});
 document.addEventListener("pointerdown",event=>{if(!host.contains(event.target)){close();sync();}});
 const observer=new MutationObserver(()=>{sync();if(host.classList.contains("open"))render();});
 observer.observe(sel,{childList:true,subtree:true,attributes:true,characterData:true});
 sel.form?.addEventListener("reset",()=>setTimeout(()=>{sync();if(host.classList.contains("open"))render();},0));
 sync();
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
 sel.parentNode.insertBefore(host,sel);host.appendChild(sel);sel.tabIndex=-1;
 const search=document.createElement("input");search.type="search";search.className="arya-listbox-search";
 search.placeholder="جستجو در فهرست...";search.setAttribute("aria-label","جستجو در فهرست");
 search.setAttribute("data-arya-internal","true");
 const list=document.createElement("div");list.className="arya-listbox-options";
 list.setAttribute("role","listbox");list.setAttribute("aria-multiselectable","true");
 host.append(search,list);
 const sync=()=>{
  search.disabled=sel.disabled;search.setAttribute("aria-disabled",String(sel.disabled));
  list.setAttribute("aria-disabled",String(sel.disabled));host.classList.toggle("disabled",sel.disabled);
  if(sel.validity.valid)host.classList.remove("arya-invalid");
 };
 const draw=()=>{
  sync();const query=normalizeControlText(search.value);list.replaceChildren();
  [...sel.options].forEach((option,index)=>{
   if(query&&!normalizeControlText(option.textContent).includes(query))return;
   const item=document.createElement("button");item.type="button";item.className="arya-listbox-option";
   item.disabled=sel.disabled||option.disabled;item.setAttribute("role","option");
   item.setAttribute("aria-selected",String(option.selected));
   const markBox=document.createElement("span");markBox.className="arya-listbox-check";markBox.setAttribute("aria-hidden","true");
   const label=document.createElement("span");label.className="arya-listbox-label";label.textContent=option.textContent;
   item.append(markBox,label);
   item.addEventListener("click",()=>{
    if(item.disabled)return;
    option.selected=!option.selected;dispatch(sel,"input");dispatch(sel,"change");draw();search.focus();
   });
   item.addEventListener("keydown",event=>{
    if(event.key==="ArrowDown"||event.key==="ArrowUp"){
     event.preventDefault();const enabled=[...list.querySelectorAll(".arya-listbox-option:not(:disabled)")];
     const current=enabled.indexOf(item),next=Math.max(0,Math.min(enabled.length-1,current+(event.key==="ArrowDown"?1:-1)));
     enabled[next]?.focus();
    }
   });
   list.append(item);
  });
  if(!list.children.length){const empty=document.createElement("div");empty.className="arya-listbox-empty";empty.textContent="موردی یافت نشد";list.append(empty);}
 };
 search.addEventListener("input",draw);
 search.addEventListener("keydown",event=>{
  if(event.key==="ArrowDown"){event.preventDefault();list.querySelector(".arya-listbox-option:not(:disabled)")?.focus();}
  else if(event.key==="Escape"){search.value="";draw();search.blur();}
  else if(event.key==="Enter"){event.preventDefault();list.querySelector(".arya-listbox-option:not(:disabled)")?.click();}
 });
 sel.addEventListener("change",draw);sel.addEventListener("input",draw);
 sel.addEventListener("invalid",()=>{host.classList.add("arya-invalid");search.focus();});
 const observer=new MutationObserver(draw);observer.observe(sel,{childList:true,subtree:true,attributes:true,characterData:true});
 sel.form?.addEventListener("reset",()=>setTimeout(draw,0));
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

/* وضعیت: ماژول‌های دکمه، انتخاب‌گرها و بارگذاری فایل به رجیستری مرکزی آریا اضافه شدند؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
function enhanceButton(el){
 if(el.hasAttribute(mark))return;
 el.setAttribute(mark,"button");
 el.classList.add("arya-modern-button");
}
function enhanceChoice(el){
 if(el.hasAttribute(mark))return;
 el.setAttribute(mark,el.type==="radio"?"radio":"checkbox");
 el.classList.add("arya-modern-choice");
 el.setAttribute("aria-checked",String(!!el.checked));
 const sync=()=>el.setAttribute("aria-checked",String(!!el.checked));
 el.addEventListener("change",sync);
 el.addEventListener("input",sync);
}
function enhanceFile(el){
 if(el.hasAttribute(mark))return;
 el.setAttribute(mark,"file");
 const host=document.createElement("span");host.className="arya-modern-file";
 el.parentNode.insertBefore(host,el);host.appendChild(el);
 const button=document.createElement("button");button.type="button";button.className="arya-file-trigger arya-modern-button";button.textContent="انتخاب فایل";
 const name=document.createElement("span");name.className="arya-file-name";name.textContent="فایلی انتخاب نشده است";
 host.append(button,name);
 const sync=()=>{button.disabled=el.disabled;host.classList.toggle("disabled",el.disabled);name.textContent=el.files?.length?[...el.files].map(f=>f.name).join("، "):"فایلی انتخاب نشده است";};
 button.addEventListener("click",()=>{if(!el.disabled)el.click()});
 el.addEventListener("change",sync);
 el.form?.addEventListener("reset",()=>setTimeout(sync,0));
 sync();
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
window.AryaModernControls={refresh:scan,validate:el=>el?el.dispatchEvent(new Event("blur")):scan(),register:registerControl,modules:()=>[...controlModules.keys()],version:"1.7.5"};
})();