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
