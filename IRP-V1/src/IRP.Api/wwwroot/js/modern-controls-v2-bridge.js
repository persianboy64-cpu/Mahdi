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
  const text=selectedText(),empty=!select.value;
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
  const current=selectedText();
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