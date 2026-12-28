/* قاعده معماری لازم‌الاجرا: تمام ورودی‌های متنی باید از Base TextBox مشترک ارث‌بری/قرارداد واحد بگیرند؛ نوع و رفتار با Property تعیین شود؛ ظاهر، قاب و جایگاه دکمه‌ها فقط متعلق به پایه باشد. در RTL، Action اختصاصی داخل قاب سمت چپ و Clear داخل همان قاب سمت راست است. Picker باید زیرساخت مشترک با محتوای قابل‌تعویض (تقویم، ساعت، فهرست و...) باشد. جزئیات: DESIGN-RULES.md. این یادداشت به‌تنهایی مجوز تغییر رفتار فعلی نیست؛ تغییر ماژول نهایی فقط با تأیید صریح مالک پروژه. */
/* وضعیت: Combo مستقل؛ پاک‌کن فقط برای Select دارای گزینه مقدارخالی نمایش داده می‌شود و Refresh انتخاب موجود را حفظ می‌کند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(function(){"use strict";const modules=window.AryaControlModules=window.AryaControlModules||{};modules.combo=function(context){const {mark,dispatch,Core,createClearButton,attachMessage,latinDigits,normalizeControlText,scoreControlOption}=context;const listProvider=()=>context.getListProvider?.()||null;
function enhanceSelect(sel){
 if(sel.hasAttribute(mark))return;
 sel.setAttribute(mark,"combo");sel.tabIndex=-1;
 const host=document.createElement("span");host.className="arya-modern-combo arya-v2-combo";host.dataset.aryaV2Combo="1";
 sel.parentNode.insertBefore(host,sel);host.appendChild(sel);
 const input=document.createElement("input");input.type="text";input.className="arya-combo-input arya-v2-combo-input";input.setAttribute("data-arya-internal","true");
 input.autocomplete="off";input.spellcheck=false;input.placeholder="برای جستجو حروف یا عدد تایپ کنید…";
 input.setAttribute("role","combobox");input.setAttribute("aria-autocomplete","list");input.setAttribute("aria-expanded","false");
 input.setAttribute("aria-label",sel.getAttribute("aria-label")||sel.getAttribute("name")||"جستجو و انتخاب");
 const entry=document.createElement("div");entry.className="arya-control-entry arya-v2-combo-field";
 const add=document.createElement("button");add.type="button";add.className="arya-control-action arya-control-add arya-v2-combo-action";add.textContent="+";add.title="افزودن";add.setAttribute("aria-label","افزودن مورد");add.setAttribute("data-arya-internal","true");
 const clear=createClearButton("خالی کردن");
 entry.append(add,input,clear);
 const popup=document.createElement("div");popup.className="arya-combo-popup";popup.setAttribute("role","listbox");popup.setAttribute("popover","manual");
 host.append(entry,popup);const message=attachMessage(host);
 const managerKey=sel.dataset.aryaList||"";let managerRows=[],shown=[],active=-1,request=0;
 const managerButton=(label,title,cls,fn)=>{const b=document.createElement("button");b.type="button";b.className="arya-list-action "+cls;b.textContent=label;b.title=title;b.setAttribute("aria-label",title);b.setAttribute("data-arya-internal","true");b.addEventListener("mousedown",e=>e.preventDefault());b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();fn()});return b};
 const selectedText=()=>((sel.options[sel.selectedIndex]||{}).text||"").trim();
  const canClear=()=>Array.from(sel.options).some(option=>option.value==="");
 const validate=()=>{const error=sel.required&&!sel.value?"انتخاب این مورد الزامی است":"";message.textContent=error;host.classList.toggle("arya-invalid",!!error);entry.classList.toggle("arya-invalid",!!error);input.setAttribute("aria-invalid",String(!!error));return !error};
 /* وضعیت: متن کامل گزینه انتخاب‌شده هنگام سرریز در راهنمای شناور نمایش داده می‌شود؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
 const measureCanvas=document.createElement("canvas"),measureContext=measureCanvas.getContext("2d");
 const syncTitle=()=>{const label=selectedText();if(!label){input.removeAttribute("title");return}if(!measureContext){input.title=label;return}measureContext.font=getComputedStyle(input).font;input.title=measureContext.measureText(label).width>Math.max(0,input.clientWidth-16)?label:""};
 const sync=()=>{if(document.activeElement!==input&&!host.classList.contains("open"))input.value=selectedText();syncTitle();input.disabled=sel.disabled;add.hidden=!managerKey||!listProvider()?.canManage?.();add.disabled=sel.disabled||!input.value.trim();clear.hidden=sel.disabled||!canClear()||!sel.value;clear.disabled=sel.disabled;entry.classList.toggle("has-value",!!input.value);input.setAttribute("aria-required",String(sel.required));input.setAttribute("aria-disabled",String(sel.disabled));if(input.getAttribute("aria-invalid")==="true")validate();};
  const positionPopup=()=>{
   if(!host.classList.contains("open"))return;
   const rect=entry.getBoundingClientRect(),gap=4,pad=8;
   const below=Math.max(0,window.innerHeight-rect.bottom-pad),above=Math.max(0,rect.top-pad);
   const placeAbove=below<150&&above>below;
   const maxHeight=Math.max(96,Math.min(280,placeAbove?above:below));
   const width=Math.min(rect.width,window.innerWidth-pad*2);
   const left=Math.max(pad,Math.min(rect.left,window.innerWidth-width-pad));
   const top=placeAbove?Math.max(pad,rect.top-maxHeight-gap):Math.min(window.innerHeight-maxHeight-pad,rect.bottom+gap);
   popup.style.setProperty("position","fixed","important");
   popup.style.setProperty("inset","auto","important");
   popup.style.setProperty("margin","0","important");
   popup.style.setProperty("left",left+"px","important");
   popup.style.setProperty("top",top+"px","important");
   popup.style.setProperty("width",width+"px","important");
   popup.style.setProperty("max-height",maxHeight+"px","important");
   popup.style.setProperty("z-index","2147483647","important");
  };
  const popupScrollHandler=event=>{
   if(popup.contains(event.target)||host.contains(event.target))return;
   positionPopup();
  };
  let popupPositioning=false;
  const showPopup=()=>{
   positionPopup();
   if(typeof popup.showPopover==="function"&&!popup.matches(":popover-open")){try{popup.showPopover()}catch{}}
   positionPopup();
   if(!popupPositioning){
    window.addEventListener("resize",positionPopup,{passive:true});
    document.addEventListener("scroll",popupScrollHandler,true);
    popupPositioning=true;
   }
  };
  const hidePopup=()=>{
   if(typeof popup.hidePopover==="function"&&popup.matches(":popover-open")){try{popup.hidePopover()}catch{}}
   if(popupPositioning){
    window.removeEventListener("resize",positionPopup);
    document.removeEventListener("scroll",popupScrollHandler,true);
    popupPositioning=false;
   }
  };
  const close=()=>{host.classList.remove("open");input.setAttribute("aria-expanded","false");active=-1;hidePopup();};
 const choose=index=>{const item=shown[index];if(!item)return;sel.selectedIndex=item.index;dispatch(sel,"input");dispatch(sel,"change");input.value=selectedText();close();input.focus();};
 const render=()=>{
  const query=input.value,options=Array.from(sel.options).map((o,index)=>({o,index,label:o.textContent.trim(),managed:managerRows.find(x=>String(x.value)===String(o.value)||normalizeControlText(x.label)===normalizeControlText(o.textContent))})).filter(x=>(managerKey||!x.o.disabled)&&x.label);
  shown=(query?options.map(x=>({...x,rank:scoreControlOption(x.label,query)})).filter(x=>x.rank>=0).sort((a,b)=>a.rank-b.rank||a.index-b.index):options).slice(0,100);
  popup.replaceChildren();active=-1;
  if(!shown.length){const empty=document.createElement("div");empty.className="arya-combo-empty";empty.textContent="موردی پیدا نشد";popup.appendChild(empty);return;}
  shown.forEach((item,index)=>{
   const row=document.createElement("div");row.className="arya-combo-row";
   const button=document.createElement("button");button.type="button";button.className="arya-combo-option";button.textContent=item.label;button.setAttribute("role","option");button.setAttribute("aria-selected",String(item.o.selected));
   button.addEventListener("mousedown",event=>event.preventDefault());button.addEventListener("click",()=>choose(index));
   button.addEventListener("keydown",event=>{if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();const next=Math.max(0,Math.min(shown.length-1,index+(event.key==="ArrowDown"?1:-1)));popup.querySelectorAll(".arya-combo-option")[next]?.focus()}else if(event.key==="Escape"){event.preventDefault();close();sync();input.focus()}});
   row.appendChild(button);
   const itemData=item.managed;
   if(managerKey&&itemData&&listProvider()?.canManage?.()){
    if(itemData.canEdit)row.appendChild(managerButton("✎","ویرایش","arya-list-edit",()=>Promise.resolve(listProvider().edit(managerKey,itemData)).then(refreshManager).catch(listProvider().error||(()=>{}))));
    if(itemData.canDelete)row.appendChild(managerButton("×","حذف","arya-list-delete",()=>Promise.resolve(listProvider().remove(managerKey,itemData)).then(refreshManager).catch(listProvider().error||(()=>{}))));
    if(itemData.canRestore)row.appendChild(managerButton("↶","فعال‌سازی","arya-list-restore",()=>Promise.resolve(listProvider().restore(managerKey,itemData)).then(refreshManager).catch(listProvider().error||(()=>{}))));
   }
   popup.appendChild(row);
  });
 };
 const refreshManager=async()=>{
   if(!managerKey||!listProvider())return;
   const version=++request,previousRows=managerRows;
   const selected=[...sel.selectedOptions].map(option=>({value:String(option.value),label:normalizeControlText(option.textContent)}));
   const rows=await listProvider().load(managerKey);
   if(version!==request)return;
   managerRows=rows||[];
   const nativeOptions=Array.from(sel.options),used=new Set();
   managerRows.forEach(item=>{
    const value=String(item.value),identity=item.id!=null?String(item.id):value;
    const previous=previousRows.find(row=>(row.id!=null?String(row.id):String(row.value))===identity);
    const previousLabel=previous?normalizeControlText(previous.label):"";
    const label=normalizeControlText(item.label);
    const existing=nativeOptions.find(option=>!used.has(option)&&String(option.value)===value)
     ||(previousLabel?nativeOptions.find(option=>!used.has(option)&&normalizeControlText(option.textContent)===previousLabel):null)
     ||nativeOptions.find(option=>!used.has(option)&&normalizeControlText(option.textContent)===label);
    if(existing){
     existing.textContent=String(item.label??"");
     existing.disabled=item.disabled===true;
     used.add(existing);
     return;
    }
    const duplicate=Array.from(sel.options).some(option=>String(option.value)===value&&normalizeControlText(option.textContent)===label);
    if(duplicate)return;
    const option=document.createElement("option");
    option.value=value;option.textContent=String(item.label??"");option.disabled=item.disabled===true;
    option.setAttribute("data-arya-managed-option","true");
    sel.appendChild(option);used.add(option);
   });
   sel.querySelectorAll("option[data-arya-managed-option]").forEach(option=>{
    if(used.has(option))return;
    if(option.selected){option.removeAttribute("data-arya-managed-option");return;}
    option.remove();
   });
   selected.forEach(item=>{
    const option=Array.from(sel.options).find(candidate=>String(candidate.value)===item.value);
    if(option)option.selected=true;
   });
   render();sync();
  };
 const open=async(preserveQuery=false)=>{if(sel.disabled)return;host.classList.add("open");input.setAttribute("aria-expanded","true");if(!preserveQuery)input.value="";showPopup();if(managerKey&&listProvider())await refreshManager();else render();sync();positionPopup();};
 /* وضعیت: افزودن در ModernCombo پس از ثبت، فهرست را باز نگه می‌دارد و جستجوی هم‌زمان کاربر را حفظ می‌کند؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
 const addItem=async()=>{
  const name=input.value.trim();if(!managerKey||!name||!listProvider()?.canManage?.())return;
  add.disabled=true;
  try{
   await listProvider().add(managerKey,name);
   await refreshManager();
   const found=managerRows.find(x=>normalizeControlText(x.label)===normalizeControlText(name));
   if(found){
     const option=Array.from(sel.options).find(candidate=>String(candidate.value)===String(found.value)||normalizeControlText(candidate.textContent)===normalizeControlText(found.label));
     if(option){sel.value=String(option.value);dispatch(sel,"input");dispatch(sel,"change");}
     if(normalizeControlText(input.value)===normalizeControlText(name))input.value=selectedText();
    }else if(normalizeControlText(input.value)===normalizeControlText(name))input.value="";
   host.classList.add("open");input.setAttribute("aria-expanded","true");showPopup();render();input.focus();positionPopup();
  }catch(e){listProvider().error?.(e)}
  finally{sync()}
 };
 add.addEventListener("mousedown",e=>e.preventDefault());add.addEventListener("click",addItem);
 clear.addEventListener("mousedown",e=>e.preventDefault());clear.addEventListener("click",()=>{if(!canClear())return;sel.value="";dispatch(sel,"input");dispatch(sel,"change");input.value="";sync();open(true);input.focus()});
 input.addEventListener("focus",()=>open());
 input.addEventListener("blur",()=>{setTimeout(()=>{if(!host.contains(document.activeElement)){close();sync()}},0)});
 input.addEventListener("click",()=>{if(!host.classList.contains("open"))open()});
 input.addEventListener("input",()=>{sync();if(!host.classList.contains("open")){open(true);return}render()});
 input.addEventListener("keydown",event=>{
  if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();if(!host.classList.contains("open"))open();if(!shown.length)return;active=(active+(event.key==="ArrowDown"?1:-1)+shown.length)%shown.length;popup.querySelectorAll(".arya-combo-option").forEach((b,i)=>{b.classList.toggle("active",i===active);if(i===active)b.focus()})}
  else if(event.key==="Enter"&&host.classList.contains("open")){event.preventDefault();if(active<0&&shown.length===1)active=0;if(active>=0)choose(active)}
  else if(event.key==="Escape"){close();input.value=selectedText();sync()}
  else if(event.key==="Tab")close();
 });
 sel.addEventListener("change",()=>{sync();if(host.classList.contains("open"))render()});sel.addEventListener("arya:digit-mode",()=>render());sel.addEventListener("change",()=>validate());sel.addEventListener("input",sync);
 sel.addEventListener("focus",()=>input.focus());sel.addEventListener("invalid",()=>{validate();input.focus()});
 sel.addEventListener("keydown",event=>{if(event.key==="Escape")close();if(event.key==="ArrowDown"&&!host.classList.contains("open")){event.preventDefault();open()}});
 document.addEventListener("pointerdown",event=>{if(!host.contains(event.target)){close();sync()}});
 const observer=new MutationObserver(()=>{sync();if(host.classList.contains("open")&&!managerKey)render()});observer.observe(sel,{childList:true,subtree:true,attributes:true,characterData:true});
 sel.form?.addEventListener("reset",()=>setTimeout(()=>{sync();if(host.classList.contains("open"))render()},0));
 sync();
}
return enhanceSelect;
};})();
