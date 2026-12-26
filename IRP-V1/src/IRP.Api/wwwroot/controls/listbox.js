/* قاعده معماری لازم‌الاجرا: تمام ورودی‌های متنی باید از Base TextBox مشترک ارث‌بری/قرارداد واحد بگیرند؛ نوع و رفتار با Property تعیین شود؛ ظاهر، قاب و جایگاه دکمه‌ها فقط متعلق به پایه باشد. در RTL، Action اختصاصی داخل قاب سمت چپ و Clear داخل همان قاب سمت راست است. Picker باید زیرساخت مشترک با محتوای قابل‌تعویض (تقویم، ساعت، فهرست و...) باشد. جزئیات: DESIGN-RULES.md. این یادداشت به‌تنهایی مجوز تغییر رفتار فعلی نیست؛ تغییر ماژول نهایی فقط با تأیید صریح مالک پروژه. */
/* وضعیت: ListBox مستقل؛ Provider از زمان ساخت کنترل بارگذاری می‌شود، وضعیت انتظار نمایش داده می‌شود و انتخاب native هنگام بازخوانی حفظ می‌گردد. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(function(){"use strict";const modules=window.AryaControlModules=window.AryaControlModules||{};modules.listbox=function(context){const {mark,dispatch,Core,createClearButton,attachMessage,latinDigits,normalizeControlText}=context;const listProvider=()=>context.getListProvider?.()||null;
function enhanceListBox(sel){
 if(sel.hasAttribute(mark))return;
 sel.setAttribute(mark,"listbox");
 const multi=sel.multiple;
 const host=document.createElement("div");host.className="arya-modern-listbox";host.dataset.aryaV2List="1";
 sel.parentNode.insertBefore(host,sel);host.appendChild(sel);sel.tabIndex=-1;
 const search=document.createElement("input");search.type="text";search.inputMode="search";search.className="arya-listbox-search arya-v2-combo-input";
 search.placeholder="مورد جدید یا جستجو";search.setAttribute("aria-label","جستجو در فهرست");search.setAttribute("data-arya-internal","true");
 const entry=document.createElement("div");entry.className="arya-control-entry arya-v2-combo-field";
 const add=document.createElement("button");add.type="button";add.className="arya-control-action arya-control-add";add.textContent="+";add.title="افزودن";add.setAttribute("aria-label","افزودن مورد");add.setAttribute("data-arya-internal","true");
 const clear=createClearButton("خالی کردن جستجو و انتخاب‌ها");
 entry.append(add,search,clear);
 const list=document.createElement("div");list.className="arya-listbox-options";list.setAttribute("role","listbox");list.setAttribute("aria-multiselectable",String(multi));
 host.append(entry,list);const message=attachMessage(host);
 const managerKey=sel.dataset.aryaList||"";let managerRows=[],version=0,managerLoading=!!managerKey,managerRequesting=false,managerError=null;
 const managerButton=(label,title,cls,fn)=>{const b=document.createElement("button");b.type="button";b.className="arya-list-action "+cls;b.textContent=label;b.title=title;b.setAttribute("aria-label",title);b.setAttribute("data-arya-internal","true");b.addEventListener("mousedown",e=>e.preventDefault());b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();fn()});return b};
 const validate=()=>{const hasSelection=[...sel.selectedOptions].some(x=>x.value!=="");const error=sel.required&&(multi?!hasSelection:!sel.value)?"حداقل یک مورد انتخاب کنید":"";message.textContent=error;host.classList.toggle("arya-invalid",!!error);entry.classList.toggle("arya-invalid",!!error);search.setAttribute("aria-invalid",String(!!error));return !error};
 const sync=()=>{search.disabled=sel.disabled;add.hidden=!managerKey||!listProvider()?.canManage?.();add.disabled=sel.disabled||!search.value.trim();clear.hidden=!search.value&&![...sel.selectedOptions].some(x=>x.value!=="");clear.disabled=sel.disabled;search.setAttribute("aria-disabled",String(sel.disabled));list.setAttribute("aria-disabled",String(sel.disabled));list.hidden=sel.disabled;host.classList.toggle("disabled",sel.disabled);entry.classList.toggle("has-value",!!search.value);validate()};
 /* وضعیت: بازخوانی ListBox فقط گزینه‌های ساخته‌شده از منبع داده را جایگزین می‌کند؛ گزینه‌های ثابت HTML و انتخاب‌های قبلی حفظ می‌شوند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
 const refreshManager=async()=>{
  if(!managerKey||!listProvider()||managerRequesting)return;
  const id=++version,previousRows=managerRows;managerRequesting=true;managerLoading=true;managerError=null;draw();
  try{
   const rows=await listProvider().load(managerKey);if(id!==version)return;
   const selected=[...sel.selectedOptions].map(option=>({value:String(option.value),label:normalizeControlText(option.textContent)}));
   managerRows=rows||[];sel.querySelectorAll("option[data-arya-managed-option]").forEach(option=>option.remove());
   const nativeOptions=Array.from(sel.options);
   managerRows.forEach(item=>{
    const value=String(item.value),label=normalizeControlText(item.label),identity=item.id!=null?String(item.id):value;
    const previous=previousRows.find(row=>(row.id!=null?String(row.id):String(row.value))===identity),previousLabel=previous?normalizeControlText(previous.label):"";
    const existing=nativeOptions.find(option=>String(option.value)===value)||(previousLabel?nativeOptions.find(option=>normalizeControlText(option.textContent)===previousLabel):null)||nativeOptions.find(option=>normalizeControlText(option.textContent)===label);
    if(existing){existing.textContent=String(item.label??"");existing.disabled=item.disabled===true;return}
    const duplicate=Array.from(sel.options).some(option=>String(option.value)===value||normalizeControlText(option.textContent)===label);if(duplicate)return;
    const option=document.createElement("option");option.value=value;option.textContent=String(item.label??"");option.disabled=item.disabled===true;option.setAttribute("data-arya-managed-option","true");sel.appendChild(option);
   });
   Array.from(sel.options).forEach(option=>{const value=String(option.value),label=normalizeControlText(option.textContent);option.selected=selected.some(item=>item.value===value&&(value!==""||item.label===label))});
  }catch(error){if(id===version){managerError=error;listProvider()?.error?.(error)}}
  finally{if(id===version){managerRequesting=false;managerLoading=false;draw()}}
 };
 const draw=()=>{
  sync();const query=normalizeControlText(search.value);list.replaceChildren();
  if(managerLoading){const status=document.createElement("div");status.className="arya-listbox-loading";status.setAttribute("role","status");status.textContent="در حال بارگذاری...";list.append(status);return}
  if(managerError){const status=document.createElement("div");status.className="arya-listbox-error";status.setAttribute("role","status");status.textContent="بارگذاری فهرست ناموفق بود";list.append(status);return}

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
   const optionLabel=normalizeControlText(option.textContent);
   const managed=managerRows.find(x=>String(x.value)===String(option.value)||normalizeControlText(x.label)===optionLabel);
   if(managerKey&&managed&&listProvider()?.canManage?.()){
    if(managed.canEdit)row.appendChild(managerButton("✎","ویرایش","arya-list-edit",()=>Promise.resolve(listProvider().edit(managerKey,managed)).then(refreshManager).catch(listProvider().error||(()=>{}))));
    if(managed.canDelete)row.appendChild(managerButton("×","حذف","arya-list-delete",()=>Promise.resolve(listProvider().remove(managerKey,managed)).then(refreshManager).catch(listProvider().error||(()=>{}))));
    if(managed.canRestore)row.appendChild(managerButton("↶","فعال‌سازی","arya-list-restore",()=>Promise.resolve(listProvider().restore(managerKey,managed)).then(refreshManager).catch(listProvider().error||(()=>{}))));
   }
   list.append(row);
  });
  if(!list.querySelector(".arya-listbox-row")){const empty=document.createElement("div");empty.className="arya-listbox-empty";empty.textContent="موردی یافت نشد";list.append(empty)}
 };
 search.addEventListener("focus",()=>{if(managerKey)refreshManager()});
 sel.addEventListener("arya:list-provider-ready",()=>{if(managerKey)refreshManager()});
 const addItem=async()=>{const name=search.value.trim();if(!managerKey||!name||!listProvider()?.canManage?.())return;add.disabled=true;try{await listProvider().add(managerKey,name);await refreshManager();search.value="";draw()}catch(e){listProvider().error?.(e)}finally{sync()}};
 add.addEventListener("mousedown",e=>e.preventDefault());add.addEventListener("click",addItem);
 clear.addEventListener("mousedown",e=>e.preventDefault());clear.addEventListener("click",()=>{search.value="";[...sel.options].forEach(option=>option.selected=false);dispatch(sel,"input");dispatch(sel,"change");draw();search.focus()});
 search.addEventListener("input",draw);
 search.addEventListener("keydown",event=>{if(event.key==="ArrowDown"){event.preventDefault();list.querySelector(".arya-listbox-option:not(:disabled)")?.focus()}else if(event.key==="Escape"){search.value="";draw();search.blur()}else if(event.key==="Enter"){event.preventDefault();if(managerKey&&search.value.trim())addItem();else list.querySelector(".arya-listbox-option:not(:disabled)")?.click()}});
 sel.addEventListener("change",draw);sel.addEventListener("arya:digit-mode",draw);sel.addEventListener("change",()=>validate());sel.addEventListener("input",draw);sel.addEventListener("invalid",()=>{validate();search.focus()});
 const observer=new MutationObserver(()=>{if(!managerKey)draw()});observer.observe(sel,{childList:true,subtree:true,attributes:true,characterData:true});
 sel.form?.addEventListener("reset",()=>setTimeout(draw,0));draw();if(managerKey&&listProvider())refreshManager();
}
return enhanceListBox;
};})();
