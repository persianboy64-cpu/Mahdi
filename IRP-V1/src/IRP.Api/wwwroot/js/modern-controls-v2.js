/* وضعیت: نسخه یکپارچه و مرجع Modern Controls 2 برای همه رابط‌های وب، PWA و WebView2 آریا؛ تغییر این ماژول نیازمند تأیید است. */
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
window.AryaModernControls={refresh:scan,validate:el=>el?el.dispatchEvent(new Event("blur")):scan(),register:registerControl,modules:()=>[...controlModules.keys()],version:"2.0.0"};
})();


/* وضعیت: افزونه‌های تاریخ، ساعت و مدیریت فهرست‌ها؛ بخشی از نسخه یکپارچه Modern Controls 2. */
/* افزونه‌ی کنترل‌های آریا: ورود سریع تاریخ و ساعت، انتخاب ماه/سال، ویرایش فهرست‌ها */
(()=>{
"use strict";
const css=document.createElement("style");
css.textContent=`
.date-picker-head select,.date-picker-head .arya-modern-combo{display:none!important}
.arya-pick{flex:1;border:1px solid var(--arya-control-border);border-radius:6px;background:none;color:inherit;font:inherit;min-height:32px;cursor:pointer}
.arya-pick-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;max-height:220px;overflow:auto;padding:4px 0}
.arya-pick-grid .arya-pick[aria-selected=true]{background:var(--arya-control-accent);color:#fff}
.arya-modern-time>.arya-time-trigger{order:-1;background:none;color:var(--arya-control-ink)}
.arya-modern-time>input.arya-time-text{flex:1;min-width:0;min-height:38px;padding:7px 10px;border:1px solid var(--arya-control-border);border-radius:8px;background:var(--arya-control-bg);color:var(--arya-control-ink);font:inherit;direction:ltr}
@media(pointer:coarse){.arya-time-panel select,.arya-time-panel .arya-time-accept{min-height:52px;font-size:20px}}
.arya-item-btn{float:left;margin-right:6px;padding:0 6px;border:1px solid transparent;border-radius:6px}
.arya-item-btn:hover{border-color:var(--arya-control-border)}
.arya-item-add{width:100%;margin-bottom:5px;border:1px solid var(--arya-control-border);border-radius:6px;background:none;color:inherit;font:inherit;cursor:pointer}
.arya-item-edit{width:100%;padding:7px 10px;border:1px solid var(--arya-control-accent);border-radius:6px;font:inherit}`;
document.head.appendChild(css);
const svg=d=>`<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
const calendarIcon=svg('<rect x="2" y="3.5" width="14" height="12.5" rx="3"/><path d="M2 7.5h14M6 2v3M12 2v3"/>');
const clockIcon=svg('<circle cx="9" cy="9" r="7"/><path d="M9 5v4l2.5 2"/>');
const latin=s=>String(s).replace(/[۰-۹]/g,c=>c.charCodeAt(0)-1776).replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).trim();
const two=n=>String(n).padStart(2,"0");

// «1» = یکم ماه جاری ، «1/1» = ماه/روز در سال جاری
function expandDate(value){
  const v=latin(value);let m;
  if(!/^\d{1,2}([\/.-]\d{1,2})?$/.test(v))return value;
  const now=getCalendarParts(new Date());
  m=v.split(/[\/.-]/).map(Number);
  const [month,day]=m.length===2?m:[now.month,m[0]];
  return `${now.year}/${two(month)}/${two(day)}`;
}
// «1» = 01:00:00 ، «1.1» = 01:01:00 ، «1.1.1» = 01:01:01
function expandTime(value){
  const v=latin(value).replace(/٫/g,".");
  const m=v.match(/^(\d{1,2})(?:[.:](\d{1,2})(?:[.:](\d{1,2}))?)?$/)||v.match(/^(\d\d)(\d\d)(\d\d)?$/);
  if(!m)return null;
  const p=[m[1],m[2]||0,m[3]||0].map(Number);
  return p[0]>23||p[1]>59||p[2]>59?null:p.map(two).join(":");
}
document.addEventListener("change",e=>{
  const el=e.target;
  if(el.matches?.(".date-display")){el.setCustomValidity("");el.value=expandDate(el.value)}
  if(el.matches?.(".arya-time-text")){
    const t=expandTime(el.value);
    el.setCustomValidity(!el.value||t?"":"ساعت نادرست است");
    if(t)el.value=t;
  }
},true);

// انتخاب ماه و سال به‌صورت شبکه، بدون لیست کشویی
function monthYear(head){
  if(head.dataset.aryaPick)return;
  const selects=[head.querySelector("select.date-picker-month"),head.querySelector("select.date-picker-year")];
  if(selects.some(s=>!s))return;
  head.dataset.aryaPick="1";
  const next=head.lastElementChild;
  selects.forEach(select=>{
    const button=document.createElement("button");button.type="button";button.className="arya-pick";
    button.textContent=select.options[select.selectedIndex]?.text||"";
    button.addEventListener("click",e=>{
      e.stopPropagation();
      head.parentNode.querySelector(".arya-pick-grid")?.remove();
      const grid=document.createElement("div");grid.className="arya-pick-grid";
      [...select.options].forEach(o=>{
        const item=document.createElement("button");item.type="button";item.className="arya-pick";item.textContent=o.text;
        item.setAttribute("aria-selected",String(o.value===select.value));
        item.addEventListener("click",ev=>{ev.stopPropagation();select.value=o.value;select.dispatchEvent(new Event("change"))});
        grid.appendChild(item);
      });
      head.after(grid);
    });
    head.insertBefore(button,next);
  });
}

// فهرست‌هایی که در دیتابیس ذخیره می‌شوند (حذف = غیرفعال‌سازی)
const pella={path:"/api/pellas",list:()=>pellas,reload:()=>loadPellas(),key:"name"};
const category={path:"/api/base-categories",list:()=>baseCategories,reload:()=>loadBaseCategories()};
const sources={weightPella:pella,mapPella:pella,mapBaseCategory:{...category,key:"id"},weightCategory:{...category,key:"name"}};
const send=(path,method,body)=>api(path,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
const notify=message=>typeof toast==="function"?toast(message):alert(message);

async function change(select,source,action,oldName,newName){
  const selected=select.value;
  try{
    await action();
    await source.reload();
    if(source.key==="name"&&selected===oldName&&newName){select.value=newName;select.dispatchEvent(new Event("change",{bubbles:true}))}
  }catch(error){notify(error.message)}
}
function itemButton(label,title,run){
  const b=document.createElement("span");b.className="arya-item-btn";b.textContent=label;b.title=title;
  b.setAttribute("role","button");b.tabIndex=0;
  b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();run()});
  b.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();e.stopPropagation();run()}});
  return b;
}
function crud(select){
  const source=sources[select.id],host=select.closest(".arya-modern-combo");
  if(!source||!host)return;
  const popup=host.querySelector(".arya-combo-popup"),search=popup.querySelector(".arya-combo-search");
  let add=popup.querySelector(".arya-item-add");
  if(!add){
    add=document.createElement("button");add.type="button";add.className="arya-item-add";add.hidden=true;
    search.after(add);
    search.addEventListener("input",()=>{const n=search.value.trim();add.hidden=!n||source.list().some(x=>x.name===n);add.textContent="+ افزودن «"+n+"»"});
    add.addEventListener("click",()=>{const name=search.value.trim();if(!name)return;add.hidden=true;search.value="";
      change(select,source,()=>send(source.path,"POST",{name}),null,null)});
  }
  popup.querySelectorAll(".arya-combo-option:not([data-arya-crud])").forEach(option=>{
    option.dataset.aryaCrud="1";
    const item=source.list().find(x=>x.name===option.textContent);
    if(!item)return;
    option.append(
      itemButton("×","حذف (غیرفعال‌سازی)",()=>{if(confirm("«"+item.name+"» غیرفعال شود؟"))change(select,source,()=>send(source.path+"/"+item.id+"/status","PUT",{isActive:false}),item.name,null)}),
      itemButton("✎","ویرایش",()=>{
        const input=document.createElement("input");input.className="arya-item-edit";input.value=item.name;input.setAttribute("data-arya-internal","true");
        option.hidden=true;option.after(input);input.focus();input.select();
        input.addEventListener("keydown",e=>{
          if(e.key!=="Enter"&&e.key!=="Escape")return;
          e.preventDefault();e.stopPropagation();
          const name=input.value.trim();input.remove();option.hidden=false;
          if(e.key==="Enter"&&name&&name!==item.name)change(select,source,()=>send(source.path+"/"+item.id,"PUT",{name}),item.name,name);
        });
      }));
  });
}

function apply(){
  document.querySelectorAll(".date-open-btn:not([data-arya-icon])").forEach(b=>{b.dataset.aryaIcon="1";b.innerHTML=calendarIcon});
  document.querySelectorAll(".date-picker-head").forEach(monthYear);
  document.querySelectorAll(".arya-modern-time>input[type=time][name]").forEach(el=>{
    const value=el.value;el.type="text";el.value=value;el.className="arya-time-text";el.inputMode="decimal";el.placeholder="00:00:00";
  });
  document.querySelectorAll(".arya-time-trigger:not([data-arya-icon])").forEach(b=>{b.dataset.aryaIcon="1";b.innerHTML=clockIcon});
  Object.keys(sources).forEach(id=>{const s=document.getElementById(id);if(s)crud(s)});
}
let queued=false;
new MutationObserver(()=>{if(queued)return;queued=true;setTimeout(()=>{queued=false;apply()})}).observe(document.documentElement,{childList:true,subtree:true});
apply();
})();


/* وضعیت: لایه‌ی یکپارچه‌سازی کنترل‌های مدرن نسخه ۲؛ منطق مرجع ModernControls.cs و controls.html بدون تغییر نگه داشته شده است. هر تغییر بعدی نیازمند تأیید است. */
(()=>{
"use strict";
const internal="data-arya-internal";
const dispatch=(el,type)=>el.dispatchEvent(new Event(type,{bubbles:true}));
const editableStores=new Set(["weightPella","mapPella","mapBaseCategory","weightCategory"]);
const selectedText=select=>select.selectedIndex>=0?(select.options[select.selectedIndex]?.text||""):"";

function enhanceCombo(host){
 if(host.dataset.aryaV2Combo==="1")return;
 const select=host.querySelector('select[data-arya-modern="combo"]');
 const face=host.querySelector(".arya-combo-face");
 const popup=host.querySelector(".arya-combo-popup");
 const search=host.querySelector(".arya-combo-search");
 if(!select||!face||!popup||!search)return;
 host.dataset.aryaV2Combo="1";
 host.classList.add("arya-v2-combo");
 const field=document.createElement("div");field.className="arya-v2-combo-field";
 const add=document.createElement("button");add.type="button";add.className="arya-v2-combo-action";add.textContent="+";add.title="افزودن یا جستجو";add.setAttribute("aria-label","افزودن یا جستجو");add.hidden=!editableStores.has(select.id);
 const input=document.createElement("input");input.type="text";input.className="arya-v2-combo-input";input.autocomplete="off";input.setAttribute(internal,"true");input.setAttribute("aria-label",select.getAttribute("aria-label")||select.name||"انتخاب");
 const clear=document.createElement("button");clear.type="button";clear.className="arya-v2-combo-action";clear.textContent="×";clear.title="خالی کردن";clear.setAttribute("aria-label","خالی کردن");
 field.append(add,input,clear);host.insertBefore(field,face);
 const sync=()=>{
  const text=selectedText(select),empty=!select.value;
  if(document.activeElement!==input)input.value=empty?"":text;
  input.placeholder=empty?(text||"انتخاب کنید"):"";
  input.disabled=select.disabled;add.disabled=select.disabled;clear.disabled=select.disabled;
  clear.hidden=empty;
 };
 const close=()=>{
  host.classList.remove("open");face.setAttribute("aria-expanded","false");
  search.value="";dispatch(search,"input");sync();
 };
 const open=()=>{
  if(select.disabled)return;
  host.classList.add("open");face.setAttribute("aria-expanded","true");
  search.value="";dispatch(search,"input");
  input.focus();
 };
 const clearValue=()=>{
  if(select.multiple){[...select.options].forEach(o=>o.selected=false)}
  else{
   const empty=[...select.options].find(o=>o.value==="");
   if(empty)select.value="";
   else select.selectedIndex=-1;
  }
  dispatch(select,"input");dispatch(select,"change");sync();input.focus();
 };
 input.addEventListener("focus",()=>{if(!host.classList.contains("open"))open()});
 input.addEventListener("click",open);
 input.addEventListener("input",()=>{
  const current=selectedText(select);
  if(select.value&&input.value!==current){
   if(select.multiple){[...select.options].forEach(o=>o.selected=false)}
   else select.selectedIndex=-1;
   dispatch(select,"input");dispatch(select,"change");
  }
  search.value=input.value;dispatch(search,"input");
  host.classList.add("open");face.setAttribute("aria-expanded","true");
 });
 input.addEventListener("keydown",e=>{
  if(e.key==="Escape"){e.preventDefault();close();input.blur()}
  else if(e.key==="ArrowDown"){e.preventDefault();host.classList.add("open");popup.querySelector(".arya-combo-option:not(:disabled)")?.focus()}
  else if(e.key==="Enter"){const first=popup.querySelector(".arya-combo-option:not(:disabled)");if(first){e.preventDefault();first.click()}}
 });
 add.addEventListener("click",()=>{open();input.focus()});
 clear.addEventListener("click",clearValue);
 select.addEventListener("change",()=>{sync();if(!select.multiple)close()});
 new MutationObserver(sync).observe(select,{childList:true,subtree:true,attributes:true,characterData:true});
 document.addEventListener("pointerdown",e=>{if(!host.contains(e.target))close()});
 input.addEventListener("blur",()=>{queueMicrotask(()=>{if(!host.contains(document.activeElement))close()})});
 sync();
}
function enhanceListBox(host){
 if(host.dataset.aryaV2List==="1")return;
 const select=host.querySelector('select[data-arya-modern="listbox"]');
 if(!select)return;
 host.dataset.aryaV2List="1";
 const search=host.querySelector(".arya-listbox-search");
 if(!search)return;
 const clear=document.createElement("button");clear.type="button";clear.className="arya-v2-list-clear";clear.textContent="پاک کردن انتخاب‌ها";
 clear.addEventListener("click",()=>{
  [...select.options].forEach(o=>o.selected=false);
  dispatch(select,"input");dispatch(select,"change");
 });
 search.insertAdjacentElement("afterend",clear);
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
 for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1)apply(node.matches?.(".arya-modern-combo,.arya-modern-listbox")?node:node);
}).observe(document.documentElement,{childList:true,subtree:true});
window.AryaModernControlsV2={refresh:apply,version:"2.0.0"};
})();