/* وضعیت: ماژول مستقل ListBox آریا؛ رفتار مرجع حفظ شده و تغییر بعدی نیازمند تأیید مالک پروژه است. */
(function(){"use strict";const modules=window.AryaControlModules=window.AryaControlModules||{};modules.listbox=function(context){const {mark,dispatch,Core,createClearButton,attachMessage,latinDigits,normalizeControlText}=context;
function enhanceListBox(sel){
 if(sel.hasAttribute(mark))return;
 sel.setAttribute(mark,"listbox");
 const multi=sel.multiple;
 const host=document.createElement("div");host.className="arya-modern-listbox";
 sel.parentNode.insertBefore(host,sel);host.appendChild(sel);sel.tabIndex=-1;
 const search=document.createElement("input");search.type="text";search.inputMode="search";search.className="arya-listbox-search";
 search.placeholder="مورد جدید یا جستجو";search.setAttribute("aria-label","جستجو در فهرست");search.setAttribute("data-arya-internal","true");
 const entry=document.createElement("div");entry.className="arya-control-entry";
 const add=document.createElement("button");add.type="button";add.className="arya-control-action arya-control-add";add.textContent="+";add.title="افزودن";add.setAttribute("aria-label","افزودن مورد");add.setAttribute("data-arya-internal","true");
 const clear=createClearButton("خالی کردن جستجو و انتخاب‌ها");
 entry.append(add,search,clear);
 const list=document.createElement("div");list.className="arya-listbox-options";list.setAttribute("role","listbox");list.setAttribute("aria-multiselectable",String(multi));
 host.append(entry,list);const message=attachMessage(host);
 const managerKey=sel.dataset.aryaList||"";let managerRows=[],version=0;
 const managerButton=(label,title,cls,fn)=>{const b=document.createElement("button");b.type="button";b.className="arya-list-action "+cls;b.textContent=label;b.title=title;b.setAttribute("aria-label",title);b.setAttribute("data-arya-internal","true");b.addEventListener("mousedown",e=>e.preventDefault());b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();fn()});return b};
 const validate=()=>{const hasSelection=[...sel.selectedOptions].some(x=>x.value!=="");const error=sel.required&&(multi?!hasSelection:!sel.value)?"حداقل یک مورد انتخاب کنید":"";message.textContent=error;host.classList.toggle("arya-invalid",!!error);entry.classList.toggle("arya-invalid",!!error);search.setAttribute("aria-invalid",String(!!error));return !error};
 const sync=()=>{search.disabled=sel.disabled;add.hidden=!managerKey||!window.AryaModernControls?.listProvider?.canManage?.();add.disabled=sel.disabled||!search.value.trim();clear.hidden=!search.value&&![...sel.selectedOptions].some(x=>x.value!=="");clear.disabled=sel.disabled;search.setAttribute("aria-disabled",String(sel.disabled));list.setAttribute("aria-disabled",String(sel.disabled));list.hidden=sel.disabled;host.classList.toggle("disabled",sel.disabled);entry.classList.toggle("has-value",!!search.value);validate()};
 /* وضعیت: همگام‌سازی ListBox با API؛ انتخاب‌های قبلی با مقدار یا متن گزینه حفظ می‌شوند تا بازخوانی داده‌ها انتخاب چندگانه را پاک نکند. */
 const refreshManager=async()=>{if(!managerKey||!window.AryaModernControls?.listProvider)return;const id=++version;const selected=[...sel.selectedOptions].map(x=>({value:String(x.value),label:normalizeControlText(x.textContent)}));const rows=await window.AryaModernControls.listProvider.load(managerKey);if(id!==version)return;managerRows=rows||[];const placeholder=sel.querySelector("option[value='']")?.textContent||"";sel.innerHTML=placeholder?'<option value="">'+placeholder+'</option>':'';managerRows.forEach(x=>{const o=document.createElement("option");o.value=String(x.value);o.textContent=x.label;o.disabled=x.disabled===true;const label=normalizeControlText(x.label);o.selected=selected.some(s=>s.value===o.value||(s.label&&s.label===label));sel.appendChild(o)});draw()};
 const draw=()=>{
  sync();const query=normalizeControlText(search.value);list.replaceChildren();

  [...sel.options].forEach((option,index)=>{
   if(query&&!normalizeControlText(option.textContent).includes(query))return;
   const row=document.createElement("div");row.className="arya-listbox-row";
   const item=document.createElement("button");item.type="button";item.className="arya-listbox-option";item.disabled=sel.disabled||option.disabled;item.setAttribute("role","option");item.setAttribute("aria-selected",String(option.selected));
   const markBox=document.createElement("span");markBox.className="arya-listbox-check";markBox.setAttribute("aria-hidden","true");
   const label=document.createElement("span");label.className="arya-listbox-label";label.textContent=option.textContent;item.append(markBox,label);
   /* وضعیت: انتخاب تکی در ListBox مانند ModernListBox دسکتاپ قابل برداشتن است؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
   item.addEventListener("click",()=>{if(item.disabled)return;if(multi)option.selected=!option.selected;else{const wasSelected=option.selected;sel.selectedIndex=-1;if(!wasSelected)option.selected=true}dispatch(sel,"input");dispatch(sel,"change");draw();search.focus()});
   item.addEventListener("keydown",event=>{if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();const enabled=[...list.querySelectorAll(".arya-listbox-option:not(:disabled)")];const current=enabled.indexOf(item),next=Math.max(0,Math.min(enabled.length-1,current+(event.key==="ArrowDown"?1:-1)));enabled[next]?.focus()}});
   row.appendChild(item);
   const managed=managerRows.find(x=>String(x.value)===String(option.value));
   if(managerKey&&managed&&window.AryaModernControls?.listProvider?.canManage?.()){
    if(managed.canEdit)row.appendChild(managerButton("✎","ویرایش","arya-list-edit",()=>Promise.resolve(window.AryaModernControls.listProvider.edit(managerKey,managed)).then(refreshManager).catch(window.AryaModernControls.listProvider.error||(()=>{}))));
    if(managed.canDelete)row.appendChild(managerButton("×","حذف","arya-list-delete",()=>Promise.resolve(window.AryaModernControls.listProvider.remove(managerKey,managed)).then(refreshManager).catch(window.AryaModernControls.listProvider.error||(()=>{}))));
    if(managed.canRestore)row.appendChild(managerButton("↶","فعال‌سازی","arya-list-restore",()=>Promise.resolve(window.AryaModernControls.listProvider.restore(managerKey,managed)).then(refreshManager).catch(window.AryaModernControls.listProvider.error||(()=>{}))));
   }
   list.append(row);
  });
  if(!list.querySelector(".arya-listbox-row")){const empty=document.createElement("div");empty.className="arya-listbox-empty";empty.textContent="موردی یافت نشد";list.append(empty)}
 };
 search.addEventListener("focus",()=>{if(managerKey)refreshManager()});
 const addItem=async()=>{const name=search.value.trim();if(!managerKey||!name||!window.AryaModernControls?.listProvider?.canManage?.())return;add.disabled=true;try{await window.AryaModernControls.listProvider.add(managerKey,name);await refreshManager();search.value="";draw()}catch(e){window.AryaModernControls.listProvider.error?.(e)}finally{sync()}};
 add.addEventListener("mousedown",e=>e.preventDefault());add.addEventListener("click",addItem);
 clear.addEventListener("mousedown",e=>e.preventDefault());clear.addEventListener("click",()=>{search.value="";[...sel.options].forEach(option=>option.selected=false);dispatch(sel,"input");dispatch(sel,"change");draw();search.focus()});
 search.addEventListener("input",draw);
 search.addEventListener("keydown",event=>{if(event.key==="ArrowDown"){event.preventDefault();list.querySelector(".arya-listbox-option:not(:disabled)")?.focus()}else if(event.key==="Escape"){search.value="";draw();search.blur()}else if(event.key==="Enter"){event.preventDefault();if(managerKey&&search.value.trim())addItem();else list.querySelector(".arya-listbox-option:not(:disabled)")?.click()}});
 sel.addEventListener("change",draw);sel.addEventListener("change",()=>validate());sel.addEventListener("input",draw);sel.addEventListener("invalid",()=>{validate();search.focus()});
 const observer=new MutationObserver(()=>{if(!managerKey)draw()});observer.observe(sel,{childList:true,subtree:true,attributes:true,characterData:true});
 sel.form?.addEventListener("reset",()=>setTimeout(draw,0));draw();
}
return enhanceListBox;
};})();
