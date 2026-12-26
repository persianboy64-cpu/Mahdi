/* وضعیت: باندل انتشار ModernControls؛ با ماژول‌های src همگام نگه داشته شود. تغییر بعدی فقط با تأیید مالک پروژه. */
/* وضعیت: مرحله دوم؛ سازنده مرکزی دکمه‌ها در تمام کنترل‌ها از جمله FilePicker استفاده می‌شود. هر تغییر بعدی نیازمند تأیید صریح مالک پروژه است. */
/* وضعیت: ماژول نهایی کتابخانه مستقل ModernControls.Web؛ هر تغییر بعدی فقط با تأیید صریح مالک مجاز است. */
(function(){ "use strict";
const normalizeDigits=value=>String(value??"").replace(/[۰-۹٠-٩]/g,c=>{const n=c.charCodeAt(0);return String(n>=0x660&&n<=0x669?n-0x660:n-0x6f0)});
const toPersianDigits=value=>normalizeDigits(value).replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
const formatDigits=(value,mode="en")=>mode==="fa"?toPersianDigits(value):normalizeDigits(value);
const controlThemeTokens=["--mc-control-bg","--mc-control-ink","--mc-control-border","--mc-control-soft","--mc-control-muted","--mc-control-accent","--mc-control-on-accent","--mc-control-error","--mc-control-success"];
function syncControlTheme(source,target){if(!target)return target;const origin=source&&source.nodeType===1?source:document.documentElement,computed=getComputedStyle(origin);controlThemeTokens.forEach(name=>{const value=computed.getPropertyValue(name).trim();if(value)target.style.setProperty(name,value)});target.dataset.mcControlThemeSurface="true";target._mcControlThemeSource=origin;return target}
function refreshControlThemeSurfaces(){document.querySelectorAll('[data-mc-control-theme-surface="true"]').forEach(target=>{const source=target._mcControlThemeSource;if(source?.isConnected)syncControlTheme(source,target)})}
/* وضعیت: قرارداد مرکزی ظاهر و رفتار عمومی همه کنترل‌ها؛ تغییر بعدی فقط با تأیید صریح مالک پروژه مجاز است. */
/* وضعیت: سازنده مرکزی ورودی متنی؛ همه کنترل‌های متنی ورودی را از این تابع ایجاد یا بدون تعویض هویت DOM به آن واگذار می‌کنند. تغییر بعدی نیازمند تأیید صریح مالک پروژه است. */
function createTextBoxInput({input=null,type="text",className="",inputMode=null,autocomplete=null,spellcheck=null,placeholder=null,internal=false}={}){const el=input||document.createElement("input");if(!input)el.type=type;if(className)className.split(/\s+/).filter(Boolean).forEach(name=>el.classList.add(name));el.classList.add("mc-textbox-input");if(inputMode!==null)el.inputMode=inputMode;if(autocomplete!==null)el.autocomplete=autocomplete;if(spellcheck!==null)el.spellcheck=!!spellcheck;if(placeholder!==null)el.placeholder=placeholder;if(internal)el.setAttribute("data-mc-internal","true");return el}
function applyFieldContract(field,kind="text"){if(!field)return field;field.classList.add("mc-control-field");field.dataset.mcControlField=kind;return field}function createTextBoxField({field,input,action=null,clear=null,kind="text"}={}){if(!field||!input)return null;applyFieldContract(field,kind);field.classList.add("mc-control-entry");field.replaceChildren(...[action,input,clear].filter(Boolean));if(action)applyActionContract(action,action.dataset.mcControlAction||"action");if(clear)applyActionContract(clear,"clear");return{field,input,action,clear}}
function applyActionContract(button,role="action"){if(!button)return button;button.classList.add("mc-control-action");button.dataset.mcControlAction=role;return button}function createActionButton({text="",label="",title="",className="",role="action",disabled=false,hidden=false}={}){const b=document.createElement("button");b.type="button";if(className)b.className=className;b.textContent=text;if(title)b.title=title;if(label||title)b.setAttribute("aria-label",label||title);b.disabled=!!disabled;b.hidden=!!hidden;b.setAttribute("data-mc-internal","true");applyActionContract(b,role);return b}
function syncFieldState(field,{disabled=false,invalid=false,readonly=false,value=false}={}){if(!field)return;field.classList.toggle("is-disabled",!!disabled);field.classList.toggle("is-invalid",!!invalid);field.classList.toggle("is-readonly",!!readonly);field.classList.toggle("has-value",!!value)}
function createClearButton(label="پاک کردن",placement="inline"){const b=createActionButton({text:"×",label,title:label,className:"mc-clear",role:"clear"});if(placement)b.dataset.mcClearPlacement=placement;return b}
function attachMessage(host){const m=document.createElement("small");m.className="mc-field-message";m.setAttribute("aria-live","polite");host.after(m);return m}
let activePopup=null;const popupControllers=new Set();let popupEventsBound=false;
function positionPopup({anchor,popup,align="end",gap=6,margin=8}={}){
 if(!anchor||!popup||!anchor.isConnected||popup.hidden)return;
 const rect=anchor.getBoundingClientRect(),view=window.visualViewport;
 const viewTop=view?view.offsetTop:0,viewLeft=view?view.offsetLeft:0;
 const viewHeight=view?view.height:window.innerHeight,viewWidth=view?view.width:window.innerWidth;
 const below=Math.max(0,viewTop+viewHeight-rect.bottom-gap-margin);
 const above=Math.max(0,rect.top-viewTop-gap-margin);
 const naturalHeight=Math.max(popup.scrollHeight||0,popup.offsetHeight||0);
 const placeAbove=naturalHeight>below&&above>below;
 const available=Math.max(80,placeAbove?above:below);
 popup.style.position="fixed";popup.style.right="auto";popup.style.bottom="auto";
 popup.style.maxWidth=Math.max(0,viewWidth-margin*2)+"px";
 popup.style.maxHeight=available+"px";popup.style.overflowY="auto";popup.style.overscrollBehavior="contain";
 const width=popup.getBoundingClientRect().width||popup.offsetWidth;
 const desiredLeft=align==="start"?rect.left:rect.right-width;
 const left=viewLeft+Math.max(margin,Math.min(viewWidth-width-margin,desiredLeft-viewLeft));
 const height=popup.getBoundingClientRect().height||popup.offsetHeight;
 const desiredTop=placeAbove?rect.top-height-gap:rect.bottom+gap;
 const top=Math.max(viewTop+margin,Math.min(viewTop+viewHeight-height-margin,desiredTop));
 popup.style.left=left+"px";popup.style.top=top+"px";
}
function repositionActivePopup(){activePopup?.reposition()}
function bindPopupEvents(){
 if(popupEventsBound)return;popupEventsBound=true;
 document.addEventListener("pointerdown",event=>{if(activePopup?.closeOnOutside&&!activePopup.contains(event.target))activePopup.close("outside")},true);
 document.addEventListener("keydown",event=>{if(event.key==="Escape"&&activePopup?.closeOnEscape){event.preventDefault();activePopup.close("escape")}},true);
 window.addEventListener("resize",repositionActivePopup);window.addEventListener("scroll",repositionActivePopup,true);
 window.visualViewport?.addEventListener("resize",repositionActivePopup);window.visualViewport?.addEventListener("scroll",repositionActivePopup);
}
function registerPopup({host,popup,trigger=null,anchor=null,align="end",position=null,onOpen=null,onClose=null,closeOnOutside=true,closeOnEscape=true}={}){
 let opened=false,destroyed=false;const contains=target=>!!(host?.contains(target)||popup?.contains(target)||trigger?.contains?.(target));
 const reposition=()=>{if(!opened)return;if(position)position();else if(anchor)positionPopup({anchor,popup,align})};
 const api={contains,closeOnOutside,closeOnEscape,isOpen:()=>opened,reposition,open(){if(destroyed)return false;if(activePopup&&activePopup!==api)activePopup.close("superseded");opened=true;activePopup=api;host?.classList.add("mc-popup-open");if(popup)popup.hidden=false;onOpen?.();reposition();return true},close(reason="api"){if(!opened)return false;opened=false;if(activePopup===api)activePopup=null;host?.classList.remove("mc-popup-open");if(popup)popup.hidden=true;onClose?.(reason);return true},toggle(){return opened?(api.close("toggle"),false):api.open()},destroy(){api.close("destroy");destroyed=true;popupControllers.delete(api)}};
 popupControllers.add(api);bindPopupEvents();return api;
}
window.ModernControlsCore=Object.freeze({createTextBoxInput,createClearButton,createActionButton,attachMessage,normalizeDigits,toPersianDigits,formatDigits,syncControlTheme,refreshControlThemeSurfaces,applyFieldContract,createTextBoxField,applyActionContract,syncFieldState,positionPopup,registerPopup});
})();

/* وضعیت: ماژول نهایی کتابخانه مستقل ModernControls.Web؛ هر تغییر بعدی فقط با تأیید صریح مالک مجاز است. */
(function(){"use strict";const modules=window.ModernControlModules=window.ModernControlModules||{};modules.combo=function(context){const {mark,dispatch,Core,createClearButton,attachMessage,latinDigits,normalizeControlText,scoreControlOption}=context;const listProvider=()=>context.getListProvider?.()||null;
function enhanceSelect(sel){
 if(sel.hasAttribute(mark))return;
 sel.setAttribute(mark,"combo");sel.tabIndex=-1;
 const host=document.createElement("span");host.className="mc-modern-combo mc-v2-combo";host.dataset.mcV2Combo="1";
 sel.parentNode.insertBefore(host,sel);host.appendChild(sel);
 const input=Core.createTextBoxInput({type:"text",className:"mc-combo-input mc-v2-combo-input",autocomplete:"off",spellcheck:false,placeholder:"برای جستجو حروف یا عدد تایپ کنید…",internal:true});
 input.setAttribute("role","combobox");input.setAttribute("aria-autocomplete","list");input.setAttribute("aria-expanded","false");
 input.setAttribute("aria-label",sel.getAttribute("aria-label")||sel.getAttribute("name")||"جستجو و انتخاب");
 const entry=document.createElement("div");entry.className="mc-control-entry mc-v2-combo-field";
 const add=Core.createActionButton({text:"+",className:"mc-control-add mc-v2-combo-action",title:"افزودن",label:"افزودن مورد",role:"add"});
 const clear=createClearButton("خالی کردن");
 Core.createTextBoxField({field:entry,input,action:add,clear,kind:"combo"});
 const popup=document.createElement("div");popup.className="mc-combo-popup";popup.setAttribute("role","listbox");popup.setAttribute("popover","manual");
 host.append(entry,popup);const message=attachMessage(host);
 const managerKey=sel.dataset.mcList||"";let managerRows=[],shown=[],active=-1,request=0;
 const managerButton=(label,title,cls,fn)=>{const b=Core.createActionButton({text:label,className:"mc-list-action "+cls,title,label:title,role:"manager-action"});b.addEventListener("mousedown",e=>e.preventDefault());b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();fn()});return b};
 const selectedText=()=>((sel.options[sel.selectedIndex]||{}).text||"").trim();
  const canClear=()=>Array.from(sel.options).some(option=>option.value==="");
 const validate=()=>{const error=sel.required&&!sel.value?"انتخاب این مورد الزامی است":"";message.textContent=error;host.classList.toggle("mc-invalid",!!error);entry.classList.toggle("mc-invalid",!!error);input.setAttribute("aria-invalid",String(!!error));return !error};
 /* وضعیت: متن کامل گزینه انتخاب‌شده هنگام سرریز در راهنمای شناور نمایش داده می‌شود؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
 const measureCanvas=document.createElement("canvas"),measureContext=measureCanvas.getContext("2d");
 const syncTitle=()=>{const label=selectedText();if(!label){input.removeAttribute("title");return}if(!measureContext){input.title=label;return}measureContext.font=getComputedStyle(input).font;input.title=measureContext.measureText(label).width>Math.max(0,input.clientWidth-16)?label:""};
 const sync=()=>{if(document.activeElement!==input&&!host.classList.contains("open"))input.value=selectedText();syncTitle();input.disabled=sel.disabled;add.hidden=!managerKey||!listProvider()?.canManage?.();add.disabled=sel.disabled||!input.value.trim();clear.hidden=sel.disabled||!canClear()||!sel.value;clear.disabled=sel.disabled;Core.syncFieldState(entry,{disabled:sel.disabled,invalid:host.classList.contains("mc-invalid"),readonly:input.readOnly,value:!!input.value});input.setAttribute("aria-required",String(sel.required));input.setAttribute("aria-disabled",String(sel.disabled));if(input.getAttribute("aria-invalid")==="true")validate();};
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
  const popupController=Core.registerPopup({host,popup,trigger:input,onOpen:showPopup,onClose:()=>{host.classList.remove("open");input.setAttribute("aria-expanded","false");active=-1;hidePopup();sync();}});
  const close=()=>{if(popupController.isOpen())popupController.close("module");else{host.classList.remove("open");input.setAttribute("aria-expanded","false");active=-1;hidePopup();}};
 const choose=index=>{const item=shown[index];if(!item)return;sel.selectedIndex=item.index;dispatch(sel,"input");dispatch(sel,"change");input.value=selectedText();close();input.focus();};
 const render=()=>{
  const query=input.value,options=Array.from(sel.options).map((o,index)=>({o,index,label:o.textContent.trim(),managed:managerRows.find(x=>String(x.id??x.value)===String(o.dataset.mcManagedId||"")||String(x.value)===String(o.value)||normalizeControlText(x.label)===normalizeControlText(o.textContent))})).filter(x=>(managerKey||!x.o.disabled)&&x.label);
  shown=(query?options.map(x=>({...x,rank:scoreControlOption(x.label,query)})).filter(x=>x.rank>=0).sort((a,b)=>a.rank-b.rank||a.index-b.index):options).slice(0,100);
  popup.replaceChildren();active=-1;
  if(!shown.length){const empty=document.createElement("div");empty.className="mc-combo-empty";empty.textContent="موردی پیدا نشد";popup.appendChild(empty);return;}
  shown.forEach((item,index)=>{
   const row=document.createElement("div");row.className="mc-combo-row";
   const button=document.createElement("button");button.type="button";button.className="mc-combo-option";button.textContent=item.label;button.setAttribute("role","option");button.setAttribute("aria-selected",String(item.o.selected));
   button.addEventListener("mousedown",event=>event.preventDefault());button.addEventListener("click",()=>choose(index));
   button.addEventListener("keydown",event=>{if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();const next=Math.max(0,Math.min(shown.length-1,index+(event.key==="ArrowDown"?1:-1)));popup.querySelectorAll(".mc-combo-option")[next]?.focus()}else if(event.key==="Escape"){event.preventDefault();close();sync();input.focus()}});
   row.appendChild(button);
   const itemData=item.managed;
   if(managerKey&&itemData&&listProvider()?.canManage?.()){
    if(itemData.canEdit)row.appendChild(managerButton("✎","ویرایش","mc-list-edit",()=>Promise.resolve(listProvider().edit(managerKey,itemData,host)).then(refreshManager).catch(listProvider().error||(()=>{}))));
    if(itemData.canDelete)row.appendChild(managerButton("×","حذف","mc-list-delete",()=>Promise.resolve(listProvider().remove(managerKey,itemData,host)).then(refreshManager).catch(listProvider().error||(()=>{}))));
    if(itemData.canRestore)row.appendChild(managerButton("↶","فعال‌سازی","mc-list-restore",()=>Promise.resolve(listProvider().restore(managerKey,itemData,host)).then(refreshManager).catch(listProvider().error||(()=>{}))));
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
   sel.querySelectorAll("option[data-mc-managed-id]").forEach(option=>option.removeAttribute("data-mc-managed-id"));const nativeOptions=Array.from(sel.options),used=new Set();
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
    option.setAttribute("data-mc-managed-option","true");option.dataset.mcManagedId=identity;
    sel.appendChild(option);used.add(option);
   });
   sel.querySelectorAll("option[data-mc-managed-option]").forEach(option=>{
    if(used.has(option))return;
    if(option.selected){option.removeAttribute("data-mc-managed-option");return;}
    option.remove();
   });
   selected.forEach(item=>{
    const option=Array.from(sel.options).find(candidate=>String(candidate.value)===item.value);
    if(option)option.selected=true;
   });
   render();sync();
  };
 const open=async(preserveQuery=false)=>{if(sel.disabled)return;host.classList.add("open");input.setAttribute("aria-expanded","true");if(!preserveQuery)input.value="";if(!popupController.isOpen())popupController.open();else positionPopup();if(managerKey&&listProvider())await refreshManager();else render();sync();positionPopup();};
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
  if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();if(!host.classList.contains("open"))open();if(!shown.length)return;active=(active+(event.key==="ArrowDown"?1:-1)+shown.length)%shown.length;popup.querySelectorAll(".mc-combo-option").forEach((b,i)=>{b.classList.toggle("active",i===active);if(i===active)b.focus()})}
  else if(event.key==="Enter"&&host.classList.contains("open")){event.preventDefault();if(active<0&&shown.length===1)active=0;if(active>=0)choose(active)}
  else if(event.key==="Escape"){close();input.value=selectedText();sync()}
  else if(event.key==="Tab")close();
 });
 sel.addEventListener("change",()=>{sync();if(host.classList.contains("open"))render()});sel.addEventListener("mc:digit-mode",()=>render());sel.addEventListener("change",()=>validate());sel.addEventListener("input",sync);
 sel.addEventListener("focus",()=>input.focus());sel.addEventListener("invalid",()=>{validate();input.focus()});
 sel.addEventListener("keydown",event=>{if(event.key==="Escape")close();if(event.key==="ArrowDown"&&!host.classList.contains("open")){event.preventDefault();open()}});
 /* مدیریت کلیک بیرون و Escape توسط ModernControlsCore انجام می‌شود. */
 const observer=new MutationObserver(()=>{sync();if(host.classList.contains("open")&&!managerKey)render()});observer.observe(sel,{childList:true,subtree:true,attributes:true,characterData:true});
 sel.form?.addEventListener("reset",()=>setTimeout(()=>{sync();if(host.classList.contains("open"))render()},0));
 sync();
}
return enhanceSelect;
};})();


/* وضعیت: ماژول نهایی کتابخانه مستقل ModernControls.Web؛ هر تغییر بعدی فقط با تأیید صریح مالک مجاز است. */
(function(){"use strict";const modules=window.ModernControlModules=window.ModernControlModules||{};modules.listbox=function(context){const {mark,dispatch,Core,createClearButton,attachMessage,latinDigits,normalizeControlText}=context;const listProvider=()=>context.getListProvider?.()||null;
function enhanceListBox(sel){
 if(sel.hasAttribute(mark))return;
 sel.setAttribute(mark,"listbox");
 const multi=sel.multiple;
 const host=document.createElement("div");host.className="mc-modern-listbox";host.dataset.mcV2List="1";
 sel.parentNode.insertBefore(host,sel);host.appendChild(sel);sel.tabIndex=-1;
 const search=Core.createTextBoxInput({type:"text",inputMode:"search",className:"mc-listbox-search mc-v2-combo-input",placeholder:"مورد جدید یا جستجو",internal:true});search.setAttribute("aria-label","جستجو در فهرست");
 const entry=document.createElement("div");entry.className="mc-control-entry mc-v2-combo-field";
 const add=Core.createActionButton({text:"+",className:"mc-control-add",title:"افزودن",label:"افزودن مورد",role:"add"});
 const clear=createClearButton("خالی کردن جستجو و انتخاب‌ها");
 Core.createTextBoxField({field:entry,input:search,action:add,clear,kind:"listbox"});
 const list=document.createElement("div");list.className="mc-listbox-options";list.setAttribute("role","listbox");list.setAttribute("aria-multiselectable",String(multi));
 host.append(entry,list);const message=attachMessage(host);
 const managerKey=sel.dataset.mcList||"";let managerRows=[],version=0,managerLoading=!!managerKey,managerRequesting=false,managerError=null;
 const managerButton=(label,title,cls,fn)=>{const b=Core.createActionButton({text:label,className:"mc-list-action "+cls,title,label:title,role:"manager-action"});b.addEventListener("mousedown",e=>e.preventDefault());b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();fn()});return b};
 const validate=()=>{const hasSelection=[...sel.selectedOptions].some(x=>x.value!=="");const error=sel.required&&(multi?!hasSelection:!sel.value)?"حداقل یک مورد انتخاب کنید":"";message.textContent=error;host.classList.toggle("mc-invalid",!!error);entry.classList.toggle("mc-invalid",!!error);search.setAttribute("aria-invalid",String(!!error));return !error};
 const sync=()=>{search.disabled=sel.disabled;add.hidden=!managerKey||!listProvider()?.canManage?.();add.disabled=sel.disabled||!search.value.trim();clear.hidden=!search.value&&![...sel.selectedOptions].some(x=>x.value!=="");clear.disabled=sel.disabled;search.setAttribute("aria-disabled",String(sel.disabled));list.setAttribute("aria-disabled",String(sel.disabled));list.hidden=sel.disabled;host.classList.toggle("disabled",sel.disabled);Core.syncFieldState(entry,{disabled:sel.disabled,invalid:host.classList.contains("mc-invalid"),readonly:search.readOnly,value:!!search.value});validate()};
 /* وضعیت: بازخوانی ListBox فقط گزینه‌های ساخته‌شده از منبع داده را جایگزین می‌کند؛ گزینه‌های ثابت HTML و انتخاب‌های قبلی حفظ می‌شوند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
 const refreshManager=async()=>{
  if(!managerKey||!listProvider()||managerRequesting)return;
  const id=++version,previousRows=managerRows;managerRequesting=true;managerLoading=true;managerError=null;draw();
  try{
   const rows=await listProvider().load(managerKey);if(id!==version)return;
   const selected=[...sel.selectedOptions].map(option=>({value:String(option.value),label:normalizeControlText(option.textContent)}));
   managerRows=rows||[];sel.querySelectorAll("option[data-mc-managed-option]").forEach(option=>option.remove());sel.querySelectorAll("option[data-mc-managed-id]").forEach(option=>option.removeAttribute("data-mc-managed-id"));
   const nativeOptions=Array.from(sel.options);
   managerRows.forEach(item=>{
    const value=String(item.value),label=normalizeControlText(item.label),identity=item.id!=null?String(item.id):value;
    const previous=previousRows.find(row=>(row.id!=null?String(row.id):String(row.value))===identity),previousLabel=previous?normalizeControlText(previous.label):"";
    const existing=nativeOptions.find(option=>String(option.value)===value)||(previousLabel?nativeOptions.find(option=>normalizeControlText(option.textContent)===previousLabel):null)||nativeOptions.find(option=>normalizeControlText(option.textContent)===label);
    if(existing){existing.textContent=String(item.label??"");existing.disabled=item.disabled===true;existing.dataset.mcManagedId=identity;return}
    const duplicate=Array.from(sel.options).some(option=>String(option.value)===value||normalizeControlText(option.textContent)===label);if(duplicate)return;
    const option=document.createElement("option");option.value=value;option.textContent=String(item.label??"");option.disabled=item.disabled===true;option.setAttribute("data-mc-managed-option","true");option.dataset.mcManagedId=identity;sel.appendChild(option);
   });
   Array.from(sel.options).forEach(option=>{const value=String(option.value),label=normalizeControlText(option.textContent);option.selected=selected.some(item=>item.value===value&&(value!==""||item.label===label))});
  }catch(error){if(id===version){managerError=error;listProvider()?.error?.(error)}}
  finally{if(id===version){managerRequesting=false;managerLoading=false;draw()}}
 };
 const draw=()=>{
  sync();const query=normalizeControlText(search.value);list.replaceChildren();
  if(managerLoading){const status=document.createElement("div");status.className="mc-listbox-loading";status.setAttribute("role","status");status.textContent="در حال بارگذاری...";list.append(status);return}
  if(managerError){const status=document.createElement("div");status.className="mc-listbox-error";status.setAttribute("role","status");status.textContent="بارگذاری فهرست ناموفق بود";list.append(status);return}

  [...sel.options].forEach((option,index)=>{
   if(query&&!normalizeControlText(option.textContent).includes(query))return;
   const row=document.createElement("div");row.className="mc-listbox-row";
   const item=document.createElement("button");item.type="button";item.className="mc-listbox-option";item.disabled=sel.disabled||option.disabled;item.setAttribute("role","option");item.setAttribute("aria-selected",String(option.selected));
   const markBox=document.createElement("span");markBox.className="mc-listbox-check";markBox.setAttribute("aria-hidden","true");
   const label=document.createElement("span");label.className="mc-listbox-label";label.textContent=option.textContent;item.append(markBox,label);
   /* وضعیت: انتخاب تکی در ListBox مانند ModernListBox دسکتاپ قابل برداشتن است؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
   item.addEventListener("click",()=>{if(item.disabled)return;if(multi)option.selected=!option.selected;else{const wasSelected=option.selected;sel.selectedIndex=-1;if(!wasSelected)option.selected=true}dispatch(sel,"input");dispatch(sel,"change");draw();search.focus()});
   item.addEventListener("keydown",event=>{if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();const enabled=[...list.querySelectorAll(".mc-listbox-option:not(:disabled)")];const current=enabled.indexOf(item),next=Math.max(0,Math.min(enabled.length-1,current+(event.key==="ArrowDown"?1:-1)));enabled[next]?.focus()}});
   row.appendChild(item);
   const optionLabel=normalizeControlText(option.textContent);
   const managed=managerRows.find(x=>String(x.id??x.value)===String(option.dataset.mcManagedId||"")||String(x.value)===String(option.value)||normalizeControlText(x.label)===optionLabel);
   if(managerKey&&managed&&listProvider()?.canManage?.()){
    if(managed.canEdit)row.appendChild(managerButton("✎","ویرایش","mc-list-edit",()=>Promise.resolve(listProvider().edit(managerKey,managed,host)).then(refreshManager).catch(listProvider().error||(()=>{}))));
    if(managed.canDelete)row.appendChild(managerButton("×","حذف","mc-list-delete",()=>Promise.resolve(listProvider().remove(managerKey,managed,host)).then(refreshManager).catch(listProvider().error||(()=>{}))));
    if(managed.canRestore)row.appendChild(managerButton("↶","فعال‌سازی","mc-list-restore",()=>Promise.resolve(listProvider().restore(managerKey,managed,host)).then(refreshManager).catch(listProvider().error||(()=>{}))));
   }
   list.append(row);
  });
  if(!list.querySelector(".mc-listbox-row")){const empty=document.createElement("div");empty.className="mc-listbox-empty";empty.textContent="موردی یافت نشد";list.append(empty)}
 };
 search.addEventListener("focus",()=>{if(managerKey)refreshManager()});
 sel.addEventListener("mc:list-provider-ready",()=>{if(managerKey)refreshManager()});
 const addItem=async()=>{const name=search.value.trim();if(!managerKey||!name||!listProvider()?.canManage?.())return;add.disabled=true;try{await listProvider().add(managerKey,name);await refreshManager();search.value="";draw()}catch(e){listProvider().error?.(e)}finally{sync()}};
 add.addEventListener("mousedown",e=>e.preventDefault());add.addEventListener("click",addItem);
 clear.addEventListener("mousedown",e=>e.preventDefault());clear.addEventListener("click",()=>{search.value="";[...sel.options].forEach(option=>option.selected=false);dispatch(sel,"input");dispatch(sel,"change");draw();search.focus()});
 search.addEventListener("input",draw);
 search.addEventListener("keydown",event=>{if(event.key==="ArrowDown"){event.preventDefault();list.querySelector(".mc-listbox-option:not(:disabled)")?.focus()}else if(event.key==="Escape"){search.value="";draw();search.blur()}else if(event.key==="Enter"){event.preventDefault();if(managerKey&&search.value.trim())addItem();else list.querySelector(".mc-listbox-option:not(:disabled)")?.click()}});
 sel.addEventListener("change",draw);sel.addEventListener("mc:digit-mode",draw);sel.addEventListener("change",()=>validate());sel.addEventListener("input",draw);sel.addEventListener("invalid",()=>{validate();search.focus()});
 const observer=new MutationObserver(()=>{if(!managerKey)draw()});observer.observe(sel,{childList:true,subtree:true,attributes:true,characterData:true});
 sel.form?.addEventListener("reset",()=>setTimeout(draw,0));draw();if(managerKey&&listProvider())refreshManager();
}
return enhanceListBox;
};})();


/* وضعیت: ماژول نهایی کتابخانه مستقل ModernControls.Web؛ هر تغییر بعدی فقط با تأیید صریح مالک مجاز است. */
/* وضعیت: DatePicker فقط قواعد تخصصی تقویم شمسی را نگه می‌دارد؛ قاب، دکمه‌ها، فعال‌سازی ماشه و چرخه پنجره از قراردادهای مرکزی ModernControlsCore پیروی می‌کنند. تغییر بعدی نیازمند تأیید صریح مالک پروژه است. */
/* وضعیت: DatePicker فقط قواعد تخصصی تقویم شمسی را نگه می‌دارد؛ قاب، دکمه‌ها، فعال‌سازی ماشه و چرخه پنجره از قراردادهای مرکزی ModernControlsCore پیروی می‌کنند. تغییر بعدی نیازمند تأیید صریح مالک پروژه است. */
/* وضعیت: ماژول تخصصی DatePicker؛ قواعد تقویم در همین ماژول نگهداری می‌شود. تغییر بعدی فقط با تأیید مالک پروژه. */
/* وضعیت: ماژول تخصصی DatePicker؛ قواعد تقویم در همین ماژول و قرارداد دکمه در هسته مشترک است. تغییر بعدی فقط با تأیید مالک پروژه. */
/* وضعیت: DatePicker فقط قواعد تخصصی تقویم شمسی را نگه می‌دارد؛ قاب، دکمه‌ها، فعال‌سازی ماشه و چرخه پنجره از قراردادهای مرکزی ModernControlsCore پیروی می‌کنند. تغییر بعدی نیازمند تأیید صریح مالک پروژه است. */
/* وضعیت: ماژول تخصصی DatePicker؛ قواعد تقویم در همین ماژول نگهداری می‌شود. تغییر بعدی فقط با تأیید مالک پروژه. */
/* وضعیت: ماژول تخصصی DatePicker؛ قواعد تقویم در همین ماژول و قرارداد دکمه در هسته مشترک است. تغییر بعدی فقط با تأیید مالک پروژه. */
/* وضعیت: DatePicker فقط قواعد تخصصی تقویم شمسی را نگه می‌دارد؛ قاب، دکمه‌ها، فعال‌سازی ماشه و چرخه پنجره از قراردادهای مرکزی ModernControlsCore پیروی می‌کنند. تغییر بعدی نیازمند تأیید صریح مالک پروژه است. */
(function(){
"use strict";
const modules=window.ModernControlModules=window.ModernControlModules||{};
modules.date=function(context){
 const {mark,dispatch,Core,createClearButton,attachMessage,formatDigits}=context;
 const instances=new WeakMap();
 const showDigits=(value,input)=>formatDigits?formatDigits(value,input?.dataset.mcDigitMode||"en"):value;
 const months=["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"];
 const weekdays=["ش","ی","د","س","چ","پ","ج"];
 const jalaliBreaks=[-61,9,38,199,426,686,756,818,1111,1181,1210,1635,2060,2097,2192,2262,2324,2394,2456,3178];
 const div=(a,b)=>Math.trunc(a/b),mod=(a,b)=>a-div(a,b)*b;
 function jalaliCalendar(year){
  if(year<jalaliBreaks[0]||year>=jalaliBreaks[jalaliBreaks.length-1])return null;
  const gy=year+621;let leapJ=-14,jp=jalaliBreaks[0],jm=0,jump=0;
  for(let i=1;i<jalaliBreaks.length;i++){jm=jalaliBreaks[i];jump=jm-jp;if(year<jm)break;leapJ+=div(jump,33)*8+div(mod(jump,33),4);jp=jm}
  let n=year-jp;leapJ+=div(n,33)*8+div(mod(n,33)+3,4);
  if(mod(jump,33)===4&&jump-n===4)leapJ++;
  const leapG=div(gy,4)-div((div(gy,100)+1)*3,4)-150,march=20+leapJ-leapG;
  if(jump-n<6)n=n-jump+div(jump+4,33)*33;
  let leap=mod(mod(n+1,33)-1,4);if(leap===-1)leap=4;
  return{gy,march,leap};
 }
 function gregorianDayNumber(gy,gm,gd){
  let d=div((gy+div(gm-8,6)+100100)*1461,4)+div(153*mod(gm+9,12)+2,5)+gd-34840408;
  d-=div(div(gy+100100+div(gm-8,6),100)*3,4)-752;
  return d;
 }
 function jalaliDayNumber(jy,jm,jd){
  const cal=jalaliCalendar(jy);if(!cal)return null;
  return gregorianDayNumber(cal.gy,3,cal.march)+(jm-1)*31-div(jm,7)*(jm-7)+jd-1;
 }
 function gregorianFromDayNumber(jdn){
  let j=4*jdn+139361631;
  j+=div(div(4*jdn+183187720,146097)*3,4)*4-3908;
  const i=div(mod(j,1461),4)*5+308,gd=div(mod(i,153),5)+1,gm=mod(div(i,153),12)+1;
  const gy=div(j,1461)-100100+div(8-gm,6);
  return{year:gy,month:gm,day:gd};
 }
 function jalaliFromDayNumber(jdn){
  const g=gregorianFromDayNumber(jdn);let jy=g.year-621;const cal=jalaliCalendar(jy);
  if(!cal)return null;
  const first=gregorianDayNumber(g.year,3,cal.march);let k=jdn-first,jm,jd;
  if(k>=0){if(k<=185){jm=1+div(k,31);jd=mod(k,31)+1;return{year:jy,month:jm,day:jd}}k-=186}
  else{jy--;k+=179;if(cal.leap===1)k++}
  jm=7+div(k,30);jd=mod(k,30)+1;return{year:jy,month:jm,day:jd};
 }
 const latin=value=>String(value??"").replace(/[۰-۹٠-٩]/g,c=>{const n=c.charCodeAt(0);return String(n>=0x660&&n<=0x669?n-0x660:n-0x6f0)});
 const utcIso=date=>String(date.getUTCFullYear()).padStart(4,"0")+"-"+String(date.getUTCMonth()+1).padStart(2,"0")+"-"+String(date.getUTCDate()).padStart(2,"0");
 const localIso=()=>{const d=new Date();return utcIso(new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())))};
 const fromIso=iso=>{const m=String(iso||"").match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!m)return null;const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()+1===+m[2]&&d.getUTCDate()===+m[3]?d:null};
 const parts=date=>{const p=jalaliFromDayNumber(gregorianDayNumber(date.getUTCFullYear(),date.getUTCMonth()+1,date.getUTCDate()));return p?{year:p.year,month:p.month,day:p.day}:{};};
 const jalaliFromIso=iso=>{const date=fromIso(iso);return date?parts(date):null};
 function isoFromJalali(year,month,day){
  if(!Number.isInteger(year)||year<1||year>3177||!Number.isInteger(month)||month<1||month>12||!Number.isInteger(day)||day<1)return null;
  const cal=jalaliCalendar(year);if(!cal)return null;
  const maxDay=month<=6?31:month<=11?30:cal.leap===0?30:29;
  if(day>maxDay)return null;
  const g=gregorianFromDayNumber(jalaliDayNumber(year,month,day));
  return utcIso(new Date(Date.UTC(g.year,g.month-1,g.day)));
 }
 function parseBuiltin(value){
  const raw=latin(value).replace(/[\s\u200e\u200f]/g,"");
  if(!raw)return null;
  let y,m,d;
  if(/^\d{8}$/.test(raw)){y=+raw.slice(0,4);m=+raw.slice(4,6);d=+raw.slice(6,8)}
  else{
   const a=raw.split(/[\\/.-]/);
   if(a.some(x=>!/^\d{1,4}$/.test(x)))return null;
   const today=jalaliFromIso(localIso());
   if(a.length===1){y=today.year;m=today.month;d=+a[0]}
   else if(a.length===2){y=today.year;d=+a[0];m=+a[1]}
   else if(a.length===3){if(a[0].length===4){y=+a[0];m=+a[1];d=+a[2]}else{d=+a[0];m=+a[1];y=a[2].length===2?1400+Number(a[2]):+a[2]}}
   else return null;
  }
  return isoFromJalali(y,m,d);
 }
 window.ModernControlsDateParser=Object.freeze({parse:parseBuiltin,format(iso){const p=jalaliFromIso(iso);return p?[p.year,p.month,p.day].map(x=>String(x).padStart(2,"0")).join("/"):""},today(){return builtinAdapter.format(localIso())}});
 const builtinAdapter={parse:parseBuiltin,format(iso){const p=jalaliFromIso(iso);return p?[p.year,p.month,p.day].map(x=>String(x).padStart(2,"0")).join("/"):""},commit(input){const raw=String(input.value||"").trim(),hidden=findHidden(input);if(!raw){input.setCustomValidity("");if(hidden&&hidden.value){hidden.value="";dispatch(hidden,"change")}return true}const iso=parseBuiltin(raw);if(!iso){input.setCustomValidity("تاریخ معتبر نیست؛ نمونه: ۱۴۰۵/۰۱/۰۱");return false}input.setCustomValidity("");input.value=this.format(iso);if(hidden&&hidden.value!==iso){hidden.value=iso;dispatch(hidden,"change")}return true},step(input,delta){const hidden=findHidden(input),iso=parseBuiltin(input.value)||hidden?.value,date=iso&&fromIso(iso);if(!date)return null;date.setUTCDate(date.getUTCDate()+delta);const next=utcIso(date);if(hidden&&hidden.value!==next){hidden.value=next;dispatch(hidden,"change")}return this.format(next)}};
 function adapter(){return context.getDateAdapter?.()||builtinAdapter}
 function findHidden(input){const key=input.dataset.dateKey;if(!key)return null;return [...document.querySelectorAll("[data-date-value]")].find(x=>x.dataset.dateValue===key)||null}
 function monthStart(year,month){return isoFromJalali(year,month,1)}
 function monthMove(anchor,delta){const p=jalaliFromIso(anchor);if(!p)return anchor;let y=p.year,m=p.month+delta;if(m<1){m=12;y--}else if(m>12){m=1;y++}return monthStart(y,m)||anchor}
 function makeButton(text,className,label){return Core.createActionButton({text,className,label,role:"date-popup"})}
 function enhanceDate(input){
  const inputEnhanced=input.getAttribute(mark)==="input";
  if(instances.has(input)||(input.hasAttribute(mark)&&!inputEnhanced))return;
  const isDateTimeKind=input.dataset.mcInputKind==="datetime";
  const usesDateBehavior=input.dataset.mcInputKind==="date"||!input.dataset.mcInputKind;
  const actionKind=String(input.dataset.mcActionButtonKind||(input.dataset.mcInputKind?"none":"date-picker")).toLowerCase();
  const showActionButton=input.dataset.mcShowActionButton==null?!input.dataset.mcInputKind:input.dataset.mcShowActionButton==="true";
  const showClearButton=input.dataset.mcShowClearButton!=="false";
  let host,field,message,clear,externalButton,ownButton,dateTrigger;
  if(inputEnhanced){
   host=input.closest(".mc-modern-input")||input.parentElement;
   field=input.closest(".mc-control-entry")||host?.querySelector(".mc-control-entry");
   if(!host||!field)return;
   message=host.nextElementSibling?.classList.contains("mc-field-message")?host.nextElementSibling:attachMessage(host);
   clear=showClearButton?field.querySelector(".mc-clear"):null;
   externalButton=field.querySelector(".date-open-btn");
   ownButton=field.querySelector(".mc-input-action");
   dateTrigger=externalButton||ownButton;
   host.classList.add("mc-modern-date");
  }else{
   input=Core.createTextBoxInput({input,type:"text",inputMode:usesDateBehavior?"numeric":null,autocomplete:usesDateBehavior?"off":null,placeholder:input.getAttribute("placeholder")||(usesDateBehavior?"۱۴۰۵/۰۱/۰۱":null)});
   input.setAttribute(mark,"date");if(usesDateBehavior)input.maxLength=10;
   const originalParent=input.parentElement,existingExternalButton=originalParent?.querySelector(".date-open-btn");
   host=input.closest(".date-control");
   if(!host){host=document.createElement("span");host.className="date-control";input.parentNode.insertBefore(host,input);host.appendChild(input);if(existingExternalButton)host.appendChild(existingExternalButton)}
   host.classList.add("mc-modern-date");
   message=attachMessage(host);
   clear=showClearButton?createClearButton("خالی کردن تاریخ","inline"):null;
   field=document.createElement("div");field.className="mc-control-entry mc-modern-field";
   externalButton=host.querySelector(".date-open-btn");
   if(externalButton)Core.applyActionContract(externalButton,"popup-trigger");
   ownButton=externalButton?null:actionKind==="date-picker"?makeButton("▦","mc-date-trigger","باز کردن تقویم شمسی"):
    actionKind==="add"?Core.createActionButton({text:"+",className:"mc-date-trigger",title:"افزودن",label:"افزودن",role:"add"}):
    actionKind!=="none"?Core.createActionButton({text:"⋯",className:"mc-date-trigger",title:"عملیات",label:"عملیات",role:actionKind}):null;
   if(ownButton)Core.applyActionContract(ownButton,actionKind==="date-picker"?"popup-trigger":actionKind);
   dateTrigger=externalButton||ownButton;
   Core.createTextBoxField({field,input,action:dateTrigger,clear,kind:"date"});host.appendChild(field);
  }
  if(dateTrigger){dateTrigger.disabled=input.disabled||input.readOnly;dateTrigger.hidden=!showActionButton;}
  const syncAction=()=>{if(dateTrigger){dateTrigger.disabled=input.disabled||input.readOnly;dateTrigger.hidden=!showActionButton}};
  let popup=null,anchorIso=null,popupController=null;
  const hidden=()=>findHidden(input);
  const selectedIso=()=>adapter().parse(isDateTimeKind?String(input.value||"").split(/[ T]/)[0]:input.value)||hidden()?.value||null;
  const syncClear=()=>{Core.syncFieldState(field,{disabled:input.disabled,invalid:host.classList.contains("mc-invalid"),readonly:input.readOnly,value:!!input.value});if(clear){clear.hidden=!showClearButton||!input.value||input.disabled;clear.disabled=input.disabled||input.readOnly}syncAction()};
  let validationRequested=false;
  const validate=(force=false)=>{
   if(!usesDateBehavior)return true;
   if(force)validationRequested=true;
   if(!validationRequested){input.setCustomValidity("");input.setAttribute("aria-invalid","false");host.classList.remove("mc-invalid");message.textContent="";return true;}
   const value=String(input.value||"").trim(),a=adapter();let valid=!value||!!a.parse(value);
   const error=input.required&&!value?"تاریخ الزامی است":value&&!valid?"تاریخ معتبر نیست؛ نمونه: ۱۴۰۵/۰۱/۰۱":"";
   input.setCustomValidity(error);input.setAttribute("aria-invalid",String(!!error));host.classList.toggle("mc-invalid",!!error);message.textContent=error;return !error;
  };
  const commit=()=>{if(!usesDateBehavior)return true;validationRequested=true;const ok=adapter().commit(input);validate();syncClear();return ok};
  const close=()=>{if(popupController)popupController.close("module");else if(popup)popup.hidden=true;};
  const render=()=>{
   if(!popup||!anchorIso)return;
   const p=jalaliFromIso(anchorIso);if(!p)return;
   const first=fromIso(monthStart(p.year,p.month));if(!first)return;
   const next=fromIso(monthMove(utcIso(first),1));const count=Math.round((next-first)/86400000),offset=(first.getUTCDay()+1)%7,selected=selectedIso(),today=localIso();
   popup.replaceChildren();
   const head=document.createElement("div");head.className="mc-date-head";
   const previous=makeButton("‹","mc-date-nav","ماه قبل"),title=document.createElement("strong"),following=makeButton("›","mc-date-nav","ماه بعد");
   title.textContent=months[p.month-1]+" "+showDigits(String(p.year),input);previous.addEventListener("click",()=>{anchorIso=monthMove(anchorIso,-1);render()});following.addEventListener("click",()=>{anchorIso=monthMove(anchorIso,1);render()});head.append(previous,title,following);popup.appendChild(head);
   const grid=document.createElement("div");grid.className="mc-date-grid";
   weekdays.forEach(day=>{const w=document.createElement("span");w.className="mc-date-weekday";w.textContent=day;grid.appendChild(w)});
   for(let i=0;i<42;i++){
    const day=i-offset+1,b=makeButton("","mc-date-day");
    if(day<1||day>count){b.disabled=true;b.tabIndex=-1;b.classList.add("empty")}
    else{
     const iso=utcIso(new Date(first.getTime()+(day-1)*86400000));b.textContent=showDigits(String(day),input);b.dataset.dateIso=iso;
     if(iso===selected)b.classList.add("selected");if(iso===today)b.classList.add("today");if((i%7)===6)b.classList.add("friday");
     b.addEventListener("click",()=>select(iso));
    }
    grid.appendChild(b);
   }
   popup.appendChild(grid);
   const foot=document.createElement("div");foot.className="mc-date-foot";
   const todayButton=makeButton("امروز","mc-date-action"),clearButton=makeButton("پاک کردن","mc-date-action");
   todayButton.addEventListener("click",()=>select(today));clearButton.addEventListener("click",()=>select(""));
   foot.append(todayButton,clearButton);popup.appendChild(foot);
  };
  const open=()=>{
   if(input.disabled||input.readOnly)return;
   if(!popup){popup=document.createElement("div");popup.className="mc-date-popup mc-popup-surface";popup.hidden=true;popup.setAttribute("role","dialog");popup.setAttribute("aria-label","تقویم شمسی");document.body.appendChild(popup)}
   window.ModernControlsCore?.syncControlTheme?.(input,popup);
   anchorIso=selectedIso()||localIso();render();if(!popupController)popupController=Core.registerPopup({host:field,popup,trigger:externalButton||ownButton||input,anchor:input,onClose:()=>{popup.hidden=true}});popupController.open();
  };
  const select=iso=>{
   validationRequested=true;
   const a=adapter(),h=hidden();
   if(h&&h.value!==iso){h.value=iso;dispatch(h,"change")}
   const formatted=showDigits(iso?a.format(iso):"",input);
   if(isDateTimeKind){const currentTime=String(input.value||"").match(/(?:^|[ T])(\d{2}:\d{2})$/)?.[1]||"00:00";input.value=formatted+" "+currentTime;}else input.value=formatted;
   input.setCustomValidity("");dispatch(input,"input");dispatch(input,"change");validate();syncClear();close();input.value=showDigits(input.value,input);
  };
  const clearValue=()=>{validationRequested=true;const h=hidden();if(h&&h.value){h.value="";dispatch(h,"change")}input.value="";input.setCustomValidity("");dispatch(input,"input");dispatch(input,"change");validate();syncClear();input.focus()};
  if(clear&&!inputEnhanced){clear.addEventListener("mousedown",e=>e.preventDefault());clear.addEventListener("click",clearValue);}
  const preventPickerFocus=e=>e.preventDefault();[ownButton,externalButton].filter(Boolean).forEach(button=>["pointerdown","mousedown"].forEach(type=>button.addEventListener(type,preventPickerFocus,{passive:false})));[ownButton,externalButton].filter(Boolean).forEach(button=>button.addEventListener("click",()=>{if(actionKind==="date-picker")open();else input.dispatchEvent(new CustomEvent("mc:action-button",{bubbles:true,detail:{kind:actionKind,input}}))}));
  input.addEventListener("input",()=>{if(usesDateBehavior){validationRequested=true;if(input.getAttribute("aria-invalid")==="true")validate()}syncClear()});
  input.addEventListener("change",()=>{if(usesDateBehavior){commit();input.value=showDigits(input.value,input)}});input.addEventListener("blur",()=>{if(usesDateBehavior){commit();input.value=showDigits(input.value,input)}});input.addEventListener("focus",()=>{if(usesDateBehavior)input.value=latin(input.value)});
  input.addEventListener("keydown",event=>{
   if(event.key==="Escape"){close();return}
   if(usesDateBehavior&&(event.key==="ArrowUp"||event.key==="ArrowDown")){
    const a=adapter(),next=typeof a.step==="function"?a.step(input,event.key==="ArrowUp"?1:-1):null;
    if(next){input.value=next;dispatch(input,"input");dispatch(input,"change");validate();syncClear();event.preventDefault()}
   }else if(event.key==="F4"||event.altKey&&event.key==="ArrowDown"){open();event.preventDefault()}
  });
  /* مدیریت کلیک بیرون و Escape توسط ModernControlsCore انجام می‌شود. */
  if(usesDateBehavior){input.addEventListener("invalid",()=>{validationRequested=true;validate()});
  input.form?.addEventListener("submit",()=>{validationRequested=true;validate()},true);}
  input.form?.addEventListener("reset",()=>setTimeout(()=>{close();validationRequested=false;input.setCustomValidity("");input.setAttribute("aria-invalid","false");host.classList.remove("mc-invalid");message.textContent="";syncClear()},0));
  syncClear();input.setAttribute("aria-invalid","false");input.value=showDigits(input.value,input);
  instances.set(input,{open,close,validate,commit});
 }
 return enhanceDate;
};
})();

/* وضعیت: ماژول تخصصی TimePicker؛ قواعد ساعت در همین ماژول نگهداری می‌شود. تغییر بعدی فقط با تأیید مالک پروژه. */
/* وضعیت: ماژول تخصصی TimePicker؛ قواعد ساعت در همین ماژول و قرارداد دکمه در هسته مشترک است. تغییر بعدی فقط با تأیید مالک پروژه. */
/* وضعیت: TimePicker فقط قواعد تخصصی اعتبارسنجی و انتخاب زمان را نگه می‌دارد؛ تمام دکمه‌ها از سازنده مرکزی Core می‌آیند. جهت ورودی ساعت مستقل از جهت صفحه، LTR است. تغییر بعدی نیازمند تأیید صریح مالک پروژه است. */
/* وضعیت: ماژول تخصصی TimePicker؛ قواعد ساعت در همین ماژول نگهداری می‌شود. تغییر بعدی فقط با تأیید مالک پروژه. */
/* وضعیت: ماژول تخصصی TimePicker؛ قواعد ساعت در همین ماژول و قرارداد دکمه در هسته مشترک است. تغییر بعدی فقط با تأیید مالک پروژه. */
/* وضعیت: TimePicker فقط قواعد تخصصی اعتبارسنجی و انتخاب زمان را نگه می‌دارد؛ تمام دکمه‌ها از سازنده مرکزی Core می‌آیند. جهت ورودی ساعت مستقل از جهت صفحه، LTR است. تغییر بعدی نیازمند تأیید صریح مالک پروژه است. */
(function(){"use strict";const modules=window.ModernControlModules=window.ModernControlModules||{};modules.time=function(context){const {mark,dispatch,Core,createClearButton,attachMessage,latinDigits,formatDigits}=context,instances=new WeakSet();
function enhanceTime(el){
 if(instances.has(el))return;
 const inputEnhanced=el.getAttribute(mark)==="input";
 if(el.hasAttribute(mark)&&!inputEnhanced)return;
 const isDateTimeKind=el.dataset.mcInputKind==="datetime";
 const usesTimeBehavior=el.dataset.mcInputKind==="time"||!el.dataset.mcInputKind;
 const actionKind=String(el.dataset.mcActionButtonKind||(el.dataset.mcInputKind?"none":"time-picker")).toLowerCase();
 const showActionButton=el.dataset.mcShowActionButton==null?!el.dataset.mcInputKind:el.dataset.mcShowActionButton==="true";
 const showClearButton=el.dataset.mcShowClearButton!=="false";
 if(!inputEnhanced){
  el=Core.createTextBoxInput({input:el,type:"text",inputMode:usesTimeBehavior?"numeric":null,autocomplete:usesTimeBehavior?"off":null,spellcheck:usesTimeBehavior?false:null,placeholder:el.getAttribute("placeholder")||(usesTimeBehavior?"ساعت:دقیقه:ثانیه":null),className:usesTimeBehavior?"ltr":""});
  el.setAttribute(mark,"time");el.dataset.mcOriginalType=el.type;
  if(usesTimeBehavior){el.type="text";el.setAttribute("dir","ltr");}
 }
 const digitMode=()=>el.dataset.mcDigitMode||"en",showDigits=value=>formatDigits?formatDigits(value,digitMode()):value;
 let host,field,message,clear,trigger;
 if(inputEnhanced){
  host=el.closest(".mc-modern-input")||el.parentElement;field=el.closest(".mc-control-entry")||host?.querySelector(".mc-control-entry");
  if(!host||!field)return;
  message=host.nextElementSibling?.classList.contains("mc-field-message")?host.nextElementSibling:attachMessage(host);
  clear=showClearButton?field.querySelector(".mc-clear"):null;trigger=field.querySelector(".mc-input-action");
  if(actionKind==="time-picker"&&trigger){
   const pickerTrigger=Core.createActionButton({text:"◷",className:"mc-time-trigger",title:"انتخاب ساعت",label:"انتخاب ساعت",role:"popup-trigger"});
   pickerTrigger.setAttribute("aria-expanded","false");trigger.replaceWith(pickerTrigger);trigger=pickerTrigger;
  }
  host.classList.add("mc-modern-time");
 }else{
  host=document.createElement("span");host.className="mc-modern-time";el.parentNode.insertBefore(host,el);host.appendChild(el);message=attachMessage(host);
  field=document.createElement("div");field.className="mc-control-entry mc-modern-field";host.insertBefore(field,el);
  clear=showClearButton?createClearButton("خالی کردن"):null;
  trigger=actionKind==="none"?null:Core.createActionButton({text:actionKind==="time-picker"?"◷":actionKind==="add"?"+":"⋯",className:"mc-time-trigger",title:actionKind==="time-picker"?"انتخاب ساعت":"عملیات",label:actionKind==="time-picker"?"انتخاب ساعت":"عملیات",role:actionKind==="time-picker"?"popup-trigger":actionKind});
  if(trigger)trigger.setAttribute("aria-expanded","false");
  Core.createTextBoxField({field,input:el,action:trigger,clear,kind:"time"});
 }
 if(trigger){trigger.hidden=!showActionButton;trigger.disabled=el.disabled||el.readOnly;}
 const panel=document.createElement("div");panel.className="mc-time-panel mc-popup-surface";panel.dir="ltr";panel.style.direction="ltr";panel.hidden=true;panel.setAttribute("role","dialog");panel.setAttribute("aria-label","انتخاب ساعت");host.appendChild(panel);
 const popupController=Core.registerPopup({host:field,popup:panel,trigger,anchor:el,onClose:()=>trigger?.setAttribute("aria-expanded","false")});
 const two=n=>String(n).padStart(2,"0");
 const parse=value=>{
  const raw=latinDigits(value).trim().replace(/[٫.]/g,":");let m=raw.match(/^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/);
  if(!m){const d=raw.replace(/\D/g,"");if(d.length===1||d.length===2)m=[null,d,"0","0"];else if(d.length===3||d.length===4)m=[null,d.slice(0,-2),d.slice(-2),"0"];else if(d.length===5||d.length===6)m=[null,d.slice(0,-4),d.slice(-4,-2),d.slice(-2)]}
  if(!m)return null;const p=[Number(m[1]),Number(m[2]),Number(m[3]||0)];
  return p[0]>=0&&p[0]<=23&&p[1]>=0&&p[1]<=59&&p[2]>=0&&p[2]<=59?p:null;
 };
 const formatted=p=>p.map(two).join(":");let parts=[0,0,0];
 const refresh=()=>{Core.syncFieldState(field,{disabled:el.disabled,invalid:host.classList.contains("mc-invalid"),readonly:el.readOnly,value:!!el.value});if(clear){clear.hidden=!showClearButton||!el.value||el.disabled;clear.disabled=el.disabled||el.readOnly}if(trigger){trigger.disabled=el.disabled||el.readOnly;trigger.hidden=!showActionButton}};
 const write=(notify=true)=>{const time=showDigits(formatted(parts));if(isDateTimeKind){const date=String(el.value||"").match(/^(\d{4}\/\d{2}\/\d{2})/)?.[1]||window.ModernControlsDateParser?.today?.()||"";el.value=date?date+" "+time:time}else el.value=time;if(usesTimeBehavior){el.setCustomValidity("");el.setAttribute("aria-invalid","false");host.classList.remove("mc-invalid")}refresh();if(notify){dispatch(el,"input");dispatch(el,"change")}};
 const read=()=>{const value=isDateTimeKind?(String(el.value||"").match(/(?:^|[ T])(\d{2}:\d{2}(?::\d{2})?)$/)?.[1]||""):el.value;parts=parse(value)||(()=>{const n=new Date();return[n.getHours(),n.getMinutes(),0]})()};
 const close=()=>popupController.close("module");
 const change=(i,d)=>{const max=[24,60,60];parts[i]=(parts[i]+d+max[i])%max[i];draw()};
 const makeButton=(txt,label,fn,cls="")=>{const b=Core.createActionButton({text:txt,className:"mc-time-step "+cls,title:label,label,role:"time-step"});b.addEventListener("click",fn);return b};
 function draw(){
  panel.replaceChildren();
  ["ساعت","دقیقه","ثانیه"].forEach((label,i)=>{const col=document.createElement("div");col.className="mc-time-column";const heading=document.createElement("span");heading.className="mc-time-label";heading.textContent=label;col.appendChild(heading);col.appendChild(makeButton("▲",label+" بیشتر",()=>change(i,1)));const out=document.createElement("output");out.textContent=showDigits(two(parts[i]));out.setAttribute("aria-live","polite");col.appendChild(out);col.appendChild(makeButton("▼",label+" کمتر",()=>change(i,-1)));panel.appendChild(col)});
  panel.appendChild(makeButton("تأیید","تأیید ساعت",()=>{write();close()},"mc-time-accept"));
 }
 const validate=()=>{if(!usesTimeBehavior)return true;const v=el.value.trim(),p=v?parse(v):null,error=el.required&&!v?"این فیلد الزامی است":v&&!p?"ساعت نادرست است":"";el.setCustomValidity(error);el.setAttribute("aria-invalid",String(!!error));host.classList.toggle("mc-invalid",!!error);message.textContent=error;if(v&&p&&document.activeElement!==el)el.value=showDigits(formatted(p));refresh();return !error};
 const preventPickerFocus=e=>e.preventDefault();if(trigger){["pointerdown","mousedown"].forEach(type=>trigger.addEventListener(type,preventPickerFocus,{passive:false}));
  trigger.addEventListener("click",()=>{if(actionKind==="time-picker"){if(panel.hidden){read();draw();popupController.open();trigger.setAttribute("aria-expanded","true")}else close()}else el.dispatchEvent(new CustomEvent("mc:action-button",{bubbles:true,detail:{kind:actionKind,input:el}}))});}
 if(clear)clear.addEventListener("click",()=>{el.value="";el.setCustomValidity("");host.classList.remove("mc-invalid");refresh();dispatch(el,"input");dispatch(el,"change");el.focus()});
 el.addEventListener("input",()=>{if(usesTimeBehavior)el.value=latinDigits(el.value).replace(/[^\d:٫.]/g,"").slice(0,8);refresh();if(usesTimeBehavior&&el.getAttribute("aria-invalid")==="true")validate()});
 el.addEventListener("change",validate);el.addEventListener("blur",()=>{validate();if(usesTimeBehavior)el.value=showDigits(latinDigits(el.value))});el.addEventListener("focus",()=>{if(usesTimeBehavior)el.value=latinDigits(el.value);refresh()});if(usesTimeBehavior)el.addEventListener("invalid",()=>{host.classList.add("mc-invalid");el.focus()});
 el.addEventListener("keydown",event=>{if(event.key==="Escape"){close();return}if(usesTimeBehavior&&(event.key==="ArrowUp"||event.key==="ArrowDown")){const max=[24,60,60],current=parse(el.value)||[0,0,0],i=event.altKey?0:event.shiftKey?2:1;parts=current.slice();parts[i]=(parts[i]+(event.key==="ArrowUp"?1:-1)+max[i])%max[i];write();event.preventDefault()}});
 /* مدیریت کلیک بیرون و Escape توسط ModernControlsCore انجام می‌شود. */
 el.form?.addEventListener("reset",()=>setTimeout(()=>{el.setCustomValidity("");host.classList.remove("mc-invalid");refresh();close()},0));if(usesTimeBehavior)el.value=showDigits(latinDigits(el.value));refresh();instances.add(el);
}

return enhanceTime;
};})();


(function(){ "use strict";const modules=window.ModernControlModules=window.ModernControlModules||{};modules.button=function(context){const mark=context.mark;return function enhanceButton(el){if(el.hasAttribute(mark))return;if(el.classList.length>0){el.setAttribute(mark,"button-preserved");return;}el.setAttribute(mark,"button");el.classList.add("mc-modern-button");context.Core.applyActionContract(el,"button");};};})();

/* وضعیت: ماژول نهایی کتابخانه مستقل ModernControls.Web؛ هر تغییر بعدی فقط با تأیید صریح مالک مجاز است. */
(function(){ "use strict";const modules=window.ModernControlModules=window.ModernControlModules||{};modules.checkbox=function(context){const mark=context.mark;return function enhanceCheckbox(el){if(el.hasAttribute(mark))return;el.setAttribute(mark,"checkbox");el.classList.add("mc-modern-choice");context.Core.applyActionContract(el,"choice");el.setAttribute("aria-checked",String(!!el.checked));const sync=()=>el.setAttribute("aria-checked",String(!!el.checked));el.addEventListener("change",sync);el.addEventListener("input",sync);};};})();

/* وضعیت: ماژول نهایی کتابخانه مستقل ModernControls.Web؛ هر تغییر بعدی فقط با تأیید صریح مالک مجاز است. */
(function(){ "use strict";const modules=window.ModernControlModules=window.ModernControlModules||{};modules.radio=function(context){const mark=context.mark;return function enhanceRadio(el){if(el.hasAttribute(mark))return;el.setAttribute(mark,"radio");el.classList.add("mc-modern-choice");context.Core.applyActionContract(el,"choice");el.setAttribute("aria-checked",String(!!el.checked));const sync=()=>el.setAttribute("aria-checked",String(!!el.checked));el.addEventListener("change",sync);el.addEventListener("input",sync);};};})();

/* وضعیت: ماژول نهایی کتابخانه مستقل ModernControls.Web؛ هر تغییر بعدی فقط با تأیید صریح مالک مجاز است. */
(function(){ "use strict";const modules=window.ModernControlModules=window.ModernControlModules||{};modules.file=function(context){const mark=context.mark;return function enhanceFile(el){if(el.hasAttribute(mark))return;el.setAttribute(mark,"file");const host=document.createElement("span");host.className="mc-modern-file mc-control-shell";el.parentNode.insertBefore(host,el);host.appendChild(el);const button=context.Core.createActionButton({text:"انتخاب فایل",label:"انتخاب فایل",className:"mc-file-trigger mc-modern-button",role:"file-trigger"});const name=document.createElement("span");name.className="mc-file-name";name.textContent="فایلی انتخاب نشده است";host.append(button,name);const sync=()=>{button.disabled=el.disabled;host.classList.toggle("disabled",el.disabled);context.Core.syncFieldState(host,{disabled:el.disabled,invalid:false,readonly:false,value:!!el.files?.length});name.textContent=el.files?.length?[...el.files].map(file=>file.name).join("، "):"فایلی انتخاب نشده است"};button.addEventListener("click",()=>{if(!el.disabled)el.click()});el.addEventListener("change",sync);el.form?.addEventListener("reset",()=>setTimeout(sync,0));sync();};};})();

/* وضعیت: رجیستری نهایی کتابخانه مستقل ModernControls.Web؛ هر تغییر بعدی فقط با تأیید صریح مالک مجاز است. */
(()=>{
"use strict";
const mark="data-mc-modern";
const dispatch=(el,type)=>el.dispatchEvent(new Event(type,{bubbles:true}));
const Core=window.ModernControlsCore;if(!Core)throw new Error("هسته مشترک کنترل‌های مدرن بارگذاری نشده است.");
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

/* وضعیت: هسته مرکزی کنترل‌های مدرن؛ تمام فرم‌ها فقط از این رجیستری استفاده می‌کنند.
   تغییر پیاده‌سازی هر کنترل باید فقط در ماژول متناظر همین فایل انجام شود. */
const controlModules=new Map();
function registerControl(name,selector,enhance){
 if(!name||typeof selector!=="string"||typeof enhance!=="function")throw new TypeError("تعریف ماژول کنترل نامعتبر است");
 controlModules.set(name,{selector,enhance});
}


let configuredListProvider=null,configuredDateAdapter=window.ModernDateAdapter||null;
const controlContext={mark,dispatch,Core,createClearButton,attachMessage,latinDigits,normalizeControlText,scoreControlOption,getListProvider:()=>configuredListProvider,getDateAdapter:()=>configuredDateAdapter};
const modules=window.ModernControlModules||{};
for(const name of ["combo","listbox","date","time"])if(typeof modules[name]!=="function")throw new Error("ماژول مستقل کنترل "+name+" بارگذاری نشده است.");
registerControl("combo",'select:not([multiple]):not([data-mc-listbox]):not([data-mc-modern]):not([data-mc-internal])',modules.combo(controlContext));
registerControl("listbox",'select[multiple]:not([data-mc-modern]):not([data-mc-internal]),select[data-mc-listbox]:not([data-mc-modern]):not([data-mc-internal])',modules.listbox(controlContext));
/* وضعیت: کنترل زمان مرکزی؛ ستون‌های ساعت/دقیقه/ثانیه از چپ به راست، با برچسب فارسی و حفظ ثانیه‌ها. تغییر بعدی نیازمند تأیید مالک پروژه است.
   تاریخ از موتور تقویم تنظیمات فعلی مدرن استفاده می‌کند؛ ساعت از کنترل ساعت مشترک همین ماژول. */
registerControl("date",".date-display:not([data-mc-modern]):not([data-mc-internal])",modules.date(controlContext));
registerControl("time","input[type=time]:not([data-mc-modern]):not([data-mc-internal])",modules.time(controlContext));

/* وضعیت: ثبت کنترل‌های Button، Checkbox، Radio و File از ماژول‌های مستقل؛ رفتار موجود بدون تغییر حفظ شده است. */
for(const name of ["button","checkbox","radio","file"])if(typeof modules[name]!=="function")throw new Error("ماژول مستقل کنترل "+name+" بارگذاری نشده است.");
registerControl("button",'button:not([data-mc-modern]):not([data-mc-internal])',modules.button(controlContext));
registerControl("checkbox",'input[type="checkbox"]:not([data-mc-modern]):not([data-mc-internal])',modules.checkbox(controlContext));
registerControl("radio",'input[type="radio"]:not([data-mc-modern]):not([data-mc-internal])',modules.radio(controlContext));
registerControl("file",'input[type="file"]:not([data-mc-modern]):not([data-mc-internal])',modules.file(controlContext));

function orderedModules(){return [...controlModules.entries()].sort(([a],[b])=>{const p=n=>n==="typed-input"?0:(n==="date-input"||n==="time-input"||n==="date"||n==="time")?2:1;return p(a)-p(b)}).map(([,module])=>module)}
function scan(root=document){
 for(const module of orderedModules())root.querySelectorAll(module.selector).forEach(module.enhance);
 if(root.matches?.("input,textarea,select,button,.date-display")&&!root.hasAttribute(mark)){
  for(const module of orderedModules())if(root.matches(module.selector)){module.enhance(root);break}
 }
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>scan(),{once:true});else scan();
new MutationObserver(records=>records.forEach(r=>r.addedNodes.forEach(n=>{if(n.nodeType===1){if(n.matches?.("input,textarea,select,button,.date-display"))scan(n.parentNode||document);else scan(n)}}))).observe(document.documentElement,{childList:true,subtree:true});
window.ModernControls={refresh:scan,validate:el=>el?el.dispatchEvent(new Event("blur")):scan(),register:registerControl,modules:()=>[...controlModules.keys()],get listProvider(){return configuredListProvider},configureLists(provider){configuredListProvider=provider;document.querySelectorAll('select[data-mc-modern="listbox"]').forEach(el=>dispatch(el,"mc:list-provider-ready"));return configuredListProvider},configureDate(adapter){if(adapter!==null&&(!adapter||typeof adapter.parse!=="function"||typeof adapter.commit!=="function"||typeof adapter.format!=="function"))throw new TypeError("Date adapter requires parse, format and commit methods.");configuredDateAdapter=adapter;return configuredDateAdapter},get dateAdapter(){return configuredDateAdapter},version:"2.4.2"};
})();
/* وضعیت: پل سازگاری API قدیمی فقط به اسکنر مرکزی ارجاع می‌دهد؛ enhancer موازی وجود ندارد و کلاس mc-v2-combo-field در ماژول‌های مستقل اعمال می‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است. */
window.ModernControlsV2 = Object.freeze({
 refresh: root => window.ModernControls?.refresh?.(root),
 version: "2.0.14"
});


/* وضعیت: ماژول DataGrid در هسته ModernControls.Web یکپارچه شده است؛ هر تغییر بعدی فقط با تأیید صریح مالک مجاز است. */
/* کنترل DataGrid — ModernControls.datagrid.init(el,{columns,rows,provider}) */
(()=>{"use strict";
const lib=window.ModernControls=window.ModernControls||{};
const latin=v=>String(v??"").replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/ي/g,"ی").replace(/ك/g,"ک").trim();
const h=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const btn=(cls,text,title,fn)=>{const b=h("button",cls,text);b.type="button";b.title=title;b.setAttribute("aria-label",title);b.addEventListener("click",fn);return b};
const MONTHS=["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"],SEASONS=["بهار","تابستان","پاییز","زمستان"];
const persian=new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:"UTC"});
const pad=n=>String(n).padStart(2,"0");
const keyOf=v=>{const m=latin(v).match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/);return m?m[1]+"/"+pad(m[2])+"/"+pad(m[3]):""};
function presets(){
 const now=new Date(),base=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()),day=86400000;
 const at=n=>{const p=Object.fromEntries(persian.formatToParts(new Date(base+n*day)).map(x=>[x.type,x.value]));return p.year+"/"+p.month+"/"+p.day};
 const today=at(0),year=+today.slice(0,4),month=+today.slice(5,7),sat=-((new Date(base).getUTCDay()+1)%7);
 const span=(a,b)=>k=>k>=at(a)&&k<=at(b),monthAt=o=>{const i=year*12+month-1+o,prefix=Math.floor(i/12)+"/"+pad(i%12+1);return k=>k.startsWith(prefix)};
 const season=q=>k=>+k.slice(0,4)===year&&Math.ceil(+k.slice(5,7)/3)===q;
 return[["روز",[["روز قبل",span(-1,-1)],["امروز",span(0,0)],["روز بعد",span(1,1)]]],
  ["هفته",[["هفته قبل",span(sat-7,sat-1)],["هفته جاری",span(sat,sat+6)],["هفته بعد",span(sat+7,sat+13)]]],
  ["ماه",[["ماه قبل",monthAt(-1)],["ماه جاری",monthAt(0)],["ماه بعد",monthAt(1)]]],
  ["فصل",SEASONS.map((n,i)=>[n+" "+year.toLocaleString("fa-IR",{useGrouping:false}),season(i+1)])],
  ["بازه",[["۷ روز اخیر",span(-6,0)],["۳۰ روز اخیر",span(-29,0)],["۹۰ روز اخیر",span(-89,0)]]],
  ["سال",[["سال قبل",k=>+k.slice(0,4)===year-1],["از اول سال تا امروز",k=>+k.slice(0,4)===year&&k<=today],["سال جاری",k=>+k.slice(0,4)===year]]]];
}
function init(el,{columns,rows=[],provider={}}){
 let data=rows.map(r=>({...r})),sorts=[],editing=null,draft=null,menu=null,home=null;const filters={};
 const root=h("div","arya-grid"),bar=h("div","arya-grid-bar"),wrap=h("div","arya-grid-wrap"),foot=h("div","arya-grid-foot"),msg=h("span","arya-grid-msg");
 const full=btn("arya-grid-btn","⛶","تمام‌صفحه",()=>toggle());
 bar.append(btn("arya-grid-btn primary","+ مورد جدید","مورد جدید",()=>start(null)),btn("arya-grid-btn","حذف فیلترها","حذف فیلترها",()=>{for(const k in filters)delete filters[k];sorts=[];render()}),msg,full);
 root.append(bar,wrap,foot);el.append(root);
 const shown=v=>v==null?"":typeof v==="number"?v.toLocaleString("fa-IR"):String(v);
 const test=(f,v)=>f instanceof Set?f.has(String(v??"")):f.test(keyOf(v));
 function view(except){
  let out=data.filter(r=>columns.every(c=>c.key===except||!filters[c.key]||test(filters[c.key],r[c.key])));
  if(sorts.length)out.sort((a,b)=>{for(const{key,dir}of sorts){const x=a[key]??"",y=b[key]??"",d=typeof x==="number"&&typeof y==="number"?x-y:String(x).localeCompare(String(y),"fa",{numeric:true});if(d)return d*dir}return 0});
  return out}
 function closeMenu(){menu?.remove();menu=null}
 function openMenu(col,anchor){
  closeMenu();menu=h("div","arya-grid-menu");
  const values=[...new Set(view(col.key).map(r=>String(r[col.key]??"")))].sort((a,b)=>a.localeCompare(b,"fa",{numeric:true}));
  const current=filters[col.key],picked=new Set(current instanceof Set?current:current?values.filter(v=>test(current,v)):values),search=h("input"),list=h("div","arya-grid-values"),all=h("input");
  search.type="search";search.placeholder="جستجو";all.type="checkbox";
  const match=()=>values.filter(v=>{const q=latin(search.value),m=col.type==="date"&&latin(v).match(/^\d{4}\/(\d\d)/);return latin(v).includes(q)||!!(m&&["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"][m[1]-1]?.includes(q))});
  const opened=new Set(),fa=n=>Number(n).toLocaleString("fa-IR",{useGrouping:false});
  const check=(set,text)=>{const l=h("label"),c=h("input");c.type="checkbox";c.checked=set.every(v=>picked.has(v));c.indeterminate=!c.checked&&set.some(v=>picked.has(v));c.addEventListener("change",()=>{set.forEach(v=>c.checked?picked.add(v):picked.delete(v));draw()});l.append(c,h("span",null,text));return l};
  const label=v=>v===""?"(خالی)":col.type==="number"?shown(Number(v)):v;
  const node=(id,set,text,level,children)=>{const row=h("div","arya-grid-node level"+level),open=opened.has(id)||!!search.value;
   row.append(btn("arya-grid-more",open?"−":"+",(open?"بستن ":"باز کردن ")+text,e=>{e.stopPropagation();opened.has(id)?opened.delete(id):opened.add(id);draw()}),check(set,text));list.append(row);if(open)children()};
  const group=(set,by)=>{const m=new Map();for(const v of set){const k=by(keyOf(v));(m.get(k)||m.set(k,[]).get(k)).push(v)}return[...m].sort((a,b)=>a[0].localeCompare(b[0]))};
  const draw=()=>{list.textContent="";
   if(col.type==="date"){const found=match(),dated=found.filter(keyOf),none=found.filter(v=>!keyOf(v));
    for(const[y,inYear]of group(dated,k=>k.slice(0,4)))node(y,inYear,fa(y),0,()=>{
     for(const[m,inMonth]of group(inYear,k=>k.slice(5,7)))node(y+"/"+m,inMonth,MONTHS[m-1],1,()=>{
      for(const v of inMonth){const d=check([v],fa(+keyOf(v).slice(8)));d.className="arya-grid-node level2";list.append(d)}})});
    if(none.length)list.append(check(none,"(بدون تاریخ)"))}
   else for(const v of match())list.append(check([v],label(v)));
   mark();lib.refresh?.()};
  function ready(){
   const box=h("div","arya-grid-ready");
   const use=(name,fn)=>{filters[col.key]={test:fn,label:name};closeMenu();render()};
   for(const[title,items]of presets()){const g=h("div","arya-grid-chips");g.append(h("b",null,title));for(const[name,fn]of items)g.append(btn("arya-grid-btn"+(filters[col.key]?.label===name?" primary":""),name,name,()=>use(name,fn)));box.append(g)}
   const range=h("div","arya-grid-range"),from=dateField("از تاریخ",""),to=dateField("تا تاریخ","");
   range.append(h("b",null,"بازه دلخواه"),from.box,to.box,btn("arya-grid-btn primary","اعمال بازه","اعمال بازه",()=>{const a=keyOf(from.input.value),z=keyOf(to.input.value);if(!a&&!z){msg.textContent="تاریخ بازه را وارد کنید";return}use("بازه دلخواه",k=>!!k&&(!a||k>=a)&&(!z||k<=z))}));
   box.append(range);return box}
  const mark=()=>{all.checked=match().every(v=>picked.has(v))};
  all.addEventListener("change",()=>{match().forEach(v=>all.checked?picked.add(v):picked.delete(v));draw()});
  search.addEventListener("input",draw);
  const order=(dir)=>{const old=sorts.find(x=>x.key===col.key);if(old)old.dir=dir;else sorts.push({key:col.key,dir});closeMenu();render()};
  const rank=sorts.findIndex(x=>x.key===col.key);
  const allRow=h("label");allRow.append(all,h("span",null,"انتخاب همه"));
  const actions=h("div","arya-grid-actions");
  actions.append(btn("arya-grid-btn primary","تأیید","اعمال فیلتر",()=>{const chosen=search.value?match().filter(v=>picked.has(v)):[...picked];if(!search.value&&chosen.length===values.length)delete filters[col.key];else filters[col.key]=new Set(chosen);closeMenu();render()}),btn("arya-grid-btn","انصراف","انصراف",closeMenu),btn("arya-grid-btn","پاک کردن","پاک کردن فیلتر ستون",()=>{delete filters[col.key];closeMenu();render()}));
  menu.append(btn("arya-grid-item"+(sorts[rank]?.dir===1?" on":""),"↑ مرتب‌سازی صعودی","صعودی",()=>order(1)),btn("arya-grid-item"+(sorts[rank]?.dir===-1?" on":""),"↓ مرتب‌سازی نزولی","نزولی",()=>order(-1)));
  if(rank>=0)menu.append(btn("arya-grid-item","✕ حذف مرتب‌سازی این ستون","حذف مرتب‌سازی",()=>{sorts.splice(rank,1);closeMenu();render()}));
  if(col.type==="date"){const box=ready();box.hidden=true;const t=btn("arya-grid-item","فیلترهای آماده ◂","فیلترهای آماده",e=>{e.stopPropagation();box.hidden=!box.hidden;t.textContent="فیلترهای آماده "+(box.hidden?"◂":"▾")});menu.append(t,box)}
  menu.append(search,allRow,list,actions);
  root.append(menu);draw();lib.refresh?.();
  const a=anchor.getBoundingClientRect(),r=root.getBoundingClientRect(),w=menu.offsetWidth;
  menu.style.left=Math.max(4,Math.min(a.left-r.left,r.width-w-4))+"px";menu.style.top=(a.bottom-r.top+2)+"px";
 }
 let serial=0;
 function dateField(title,value){const id="ag"+Math.random().toString(36).slice(2)+(serial++),box=h("span","date-control"),input=h("input","date-display"),hidden=h("input");input.id=id;input.dataset.dateKey=id;input.value=value;input.placeholder=title;input.setAttribute("aria-label",title);hidden.type="hidden";hidden.dataset.dateValue=id;box.append(input,hidden);return{box,input}}
 function start(row){editing=row||"new";draft=row?{...row}:{};render();wrap.querySelector("tr.editing input,tr.editing select")?.focus();if(!row)wrap.scrollTop=0}
 function cancel(){editing=draft=null;msg.textContent="";render()}
 async function save(){
  for(const c of columns){let v=latin(draft[c.key]);if(c.required&&!v){msg.textContent=c.title+" الزامی است";return}
   if(c.type==="number"&&v){v=Number(v.replace(/[,٬]/g,""));if(!Number.isFinite(v)){msg.textContent=c.title+" باید عدد باشد";return}}draft[c.key]=v}
  try{
   if(editing==="new"){const saved=await provider.add?.({...draft});data.unshift({...draft,...saved})}
   else{const saved=await provider.update?.({...draft},editing);Object.assign(editing,draft,saved)}
   cancel()}catch(e){msg.textContent="ذخیره نشد: "+e.message}
 }
 async function remove(row,button){
  if(!button.dataset.sure){button.dataset.sure="1";button.textContent="حذف شود؟";setTimeout(()=>{delete button.dataset.sure;button.textContent="🗑"},3000);return}
  try{await provider.remove?.(row);data=data.filter(r=>r!==row);render()}catch(e){msg.textContent="حذف نشد: "+e.message}
 }
 function editor(c){
  if(c.type==="date"){const d=dateField(c.title,draft[c.key]??"");for(const t of["input","change","blur"])d.input.addEventListener(t,()=>{if(draft)draft[c.key]=d.input.value});d.input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();d.input.blur();if(draft){draft[c.key]=d.input.value;save()}}});return d.box}
  let f;if(c.options){f=h("select");for(const o of ["",...c.options]){const x=h("option",null,o||"انتخاب کنید");x.value=o;f.append(x)}}else{f=h("input");f.type="text";if(c.type==="number")f.inputMode="decimal"}
  f.value=draft[c.key]??"";f.setAttribute("aria-label",c.title);f.addEventListener("input",()=>{if(draft)draft[c.key]=f.value});f.addEventListener("change",()=>{if(draft)draft[c.key]=f.value});
  f.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();save()}if(e.key==="Escape"){e.stopPropagation();cancel()}});return f}
 function line(row,no){
  const tr=h("tr"),edit=row===editing||(row===null&&editing==="new");if(edit)tr.className="editing";
  tr.append(h("th",null,row?no.toLocaleString("fa-IR"):"*"));
  for(const c of columns){const td=h("td",c.type==="number"?"num":"");if(edit)td.append(editor(c));else{td.textContent=shown(row[c.key]);td.addEventListener("dblclick",()=>{start(row)})}tr.append(td)}
  const td=h("td","act");
  if(edit)td.append(btn("arya-grid-btn primary","✓","ذخیره",save),btn("arya-grid-btn","✕","انصراف",cancel));
  else{const d=btn("arya-grid-btn danger","🗑","حذف",()=>remove(row,d));td.append(btn("arya-grid-btn","✎","ویرایش",()=>start(row)),d)}
  tr.append(td);return tr}
 function render(){
  closeMenu();const table=h("table"),head=table.createTHead().insertRow(),body=table.createTBody(),list=view();
  head.append(h("th",null,"#"));
  for(const c of columns){const th=h("th"),i=sorts.findIndex(x=>x.key===c.key),on=filters[c.key]||i>=0,b=btn("arya-grid-head"+(on?" on":""),"","فیلتر و مرتب‌سازی "+c.title,()=>openMenu(c,th));
   const mark=(i>=0?(sorts[i].dir>0?"↑":"↓")+(sorts.length>1?(i+1).toLocaleString("fa-IR"):""):"")+(filters[c.key]?"⧩":"");b.append(h("span",null,c.title),h("i",null,mark||"▾"));th.append(b);head.append(th)}
  head.append(h("th",null,"عملیات"));
  if(editing==="new")body.append(line(null));
  list.forEach((r,i)=>body.append(line(r,i+1)));
  wrap.textContent="";wrap.append(table);lib.refresh?.();
  const sums=columns.filter(c=>c.sum).map(c=>"جمع "+c.title+": "+list.reduce((s,r)=>s+(Number(r[c.key])||0),0).toLocaleString("fa-IR"));
  foot.textContent=["نمایش "+list.length.toLocaleString("fa-IR")+" از "+data.length.toLocaleString("fa-IR"),...sums].join("  |  ")}
 function toggle(){
  closeMenu();
  if(!home){home=document.createComment("arya-grid");root.before(home);document.body.append(root);document.documentElement.style.overflow="hidden"}
  else{home.replaceWith(root);home=null;document.documentElement.style.overflow=""}
  root.classList.toggle("full",!!home);full.textContent=home?"🗗":"⛶";full.title=home?"بازگشت":"تمام‌صفحه"}
 const outside=e=>{if(menu&&!menu.contains(e.target)&&!e.target.closest(".arya-grid-head,.arya-grid-menu,[class*=popup],[class*=panel]"))closeMenu()};
 const keys=e=>{if(e.key!=="Escape")return;if(menu)closeMenu();else if(home)toggle()};
 document.addEventListener("pointerdown",outside);document.addEventListener("keydown",keys);
 render();
 return{getData:()=>data.map(r=>({...r})),setData(next){data=next.map(r=>({...r}));editing=draft=null;render()},toggleFullscreen:toggle,
  destroy(){if(home)toggle();document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",keys);root.remove()}};
}
lib.datagrid={init};
})();
/* وضعیت: ماژول نهایی رفتار ورودی متنی؛ نوع ورودی از دکمه عملیاتی مستقل است. تغییر بعدی فقط با تأیید صریح مالک پروژه مجاز است. */
/* وضعیت: ماژول نهایی رفتار ورودی متنی؛ نوع ورودی از دکمه عملیاتی مستقل است. تغییر بعدی فقط با تأیید صریح مالک پروژه مجاز است. */
(function(){
"use strict";
const modules=window.ModernControlModules=window.ModernControlModules||{};
modules.input=function(context){
 const {mark,Core,dispatch,attachMessage}=context;
 const digits=value=>Core.normalizeDigits(value);
 const kinds=new Set(["text","integer","number","decimal","money","currency","percentage","email","phone","mobile","national-code","password","url","datetime"]);
 const inputTypes={email:"email",phone:"tel",mobile:"tel",password:"password",url:"url"};
 const inputModes={integer:"numeric",number:"decimal",decimal:"decimal",money:"decimal",currency:"decimal",percentage:"decimal",datetime:"numeric",phone:"tel",mobile:"tel","national-code":"numeric"};
 function normalizeKind(value){const kind=String(value||"text").trim().toLowerCase();return kinds.has(kind)?kind:"text"}
 function applyKind(input){
  const kind=normalizeKind(input.dataset.mcInputKind);
  input.dataset.mcInputKind=kind;
  const type=inputTypes[kind]||"text";
  if(input.type!==type)input.type=type;
  input.inputMode=inputModes[kind]||"text";
  input.autocomplete=kind==="password"?"current-password":kind==="email"?"email":kind==="phone"||kind==="mobile"?"tel":"off";
  input.spellcheck=kind==="text";
  input.dir=kind==="text"||kind==="password"?"auto":"ltr";
  return kind;
 }
 function nationalCodeValid(value){
  if(!/^\d{10}$/.test(value)||/^([0-9])\1{9}$/.test(value))return false;
  let sum=0;for(let i=0;i<9;i++)sum+=(value.charCodeAt(i)-48)*(10-i);
  const r=sum%11;return value.charCodeAt(9)-48===(r<2?r:11-r);
 }
 function clean(value,kind){
  if(["text","email","password","url"].includes(kind))return value;
  let result=digits(value);
  if(kind==="integer")return result.replace(/(?!^)-|[^\d-]/g,"");
  if(kind==="datetime"){
   const d=digits(value).replace(/\D/g,"").slice(0,12);
   let out=d.slice(0,4);
   if(d.length>4)out+="/"+d.slice(4,6);
   if(d.length>6)out+="/"+d.slice(6,8);
   if(d.length>8)out+=" "+d.slice(8,10);
   if(d.length>10)out+=":"+d.slice(10,12);
   return out;
  }
  if(["number","decimal","money","currency","percentage"].includes(kind)){
   result=result.replace(/[^\d.-]/g,"");const negative=result.startsWith("-")?"-":"";result=result.replace(/-/g,"");
   const parts=result.split(".");return negative+parts.shift()+(parts.length?"."+parts.join(""):"");
  }
  return result.replace(/\D/g,"");
 }
 function validate(input,kind){
  const value=digits(input.value).trim();let error="";
  if(input.required&&!value)error="این فیلد الزامی است";
  else if(value){
   if(kind==="email"&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value))error="ایمیل نادرست است";
   else if(kind==="datetime"){
    const match=value.match(/^(\d{4}\/\d{2}\/\d{2})\s+(\d{2}):(\d{2})$/);
    const validDate=match&&window.ModernControlsDateParser?.parse?.(match[1]);
    if(!match||!validDate||Number(match[2])>23||Number(match[3])>59)error="تاریخ و ساعت نادرست است";
   }
   else if(kind==="url"&&!/^(https?:\/\/)?[\w.-]+\.[A-Za-z]{2,}([/?#].*)?$/.test(value))error="نشانی اینترنتی نادرست است";
   else if(kind==="mobile"&&!/^09\d{9}$/.test(value))error="شماره موبایل نادرست است";
   else if(kind==="phone"&&!/^0\d{9,10}$/.test(value))error="شماره تلفن نادرست است";
   else if(kind==="national-code"&&!nationalCodeValid(value))error="کد ملی نادرست است";
   else if(kind==="integer"&&! /^-?\d+$/.test(value))error="عدد صحیح نادرست است";
   else if(["number","decimal","money","currency","percentage"].includes(kind)&&! /^-?\d+(\.\d+)?$/.test(value))error="عدد نادرست است";
  }
  input.setCustomValidity(error);input.setAttribute("aria-invalid",String(!!error));
  return error;
 }
 function enhance(input){
  if(input.hasAttribute(mark))return;
  input=Core.createTextBoxInput({input,type:"text",autocomplete:"off",spellcheck:false});
  input.setAttribute(mark,"input");
  const kind=applyKind(input);
  const host=document.createElement("span");host.className="mc-modern-input mc-modern-"+kind;
  input.parentNode.insertBefore(host,input);host.appendChild(input);
  const field=document.createElement("div");field.className="mc-control-entry mc-modern-field";
  const showClear=input.dataset.mcShowClearButton!=="false";
  const clear=showClear?Core.createClearButton("خالی کردن"):null;
  const showAction=input.dataset.mcShowActionButton==="true";
  const actionKind=String(input.dataset.mcActionButtonKind||"none").toLowerCase();
  let action=null;
  if(showAction&&actionKind!=="none"){
   const label=actionKind==="date-picker"?"باز کردن تقویم شمسی":actionKind==="time-picker"?"انتخاب ساعت":actionKind==="add"?"افزودن":"عملیات";
   const text=actionKind==="date-picker"?"▦":actionKind==="time-picker"?"◷":actionKind==="add"?"+":"⋯";
   action=Core.createActionButton({text,label,title:label,className:"mc-input-action",role:actionKind});
  }
  Core.createTextBoxField({field,input,action,clear,kind});
  host.appendChild(field);const message=attachMessage(host);
  const sync=()=>{
   const error=input.validationMessage&&input.getAttribute("aria-invalid")==="true";
   Core.syncFieldState(field,{disabled:input.disabled,invalid:!!error,readonly:input.readOnly,value:!!input.value});
   if(clear){clear.hidden=!input.value||input.disabled;clear.disabled=input.disabled||input.readOnly}
   if(action)action.disabled=input.disabled||input.readOnly;
  };
  const check=()=>{
   const error=validate(input,kind);message.textContent=error;host.classList.toggle("mc-invalid",!!error);sync();return !error;
  };
  input.addEventListener("input",()=>{
   const raw=input.value,at=input.selectionStart;
   const digitAt=kind==="datetime"?digits(raw.slice(0,at)).replace(/\D/g,"").length:at;
   const next=clean(raw,kind);
   if(next!==raw){
    input.value=next;
    const caret=kind==="datetime"?digitAt+(digitAt>4?1:0)+(digitAt>6?1:0)+(digitAt>8?1:0)+(digitAt>10?1:0):at;
    input.setSelectionRange(Math.min(caret,next.length),Math.min(caret,next.length));
   }
   if(input.getAttribute("aria-invalid")==="true")check();else sync();
  });
  input.addEventListener("change",check);input.addEventListener("blur",check);
  input.addEventListener("invalid",()=>{check();host.classList.add("mc-invalid")});
  if(clear)clear.addEventListener("click",()=>{input.value="";input.setCustomValidity("");input.setAttribute("aria-invalid","false");message.textContent="";host.classList.remove("mc-invalid");sync();dispatch(input,"input");dispatch(input,"change");input.focus()});
  if(action)action.addEventListener("click",()=>input.dispatchEvent(new CustomEvent("mc:action-button",{bubbles:true,detail:{kind:actionKind,input}})));
  input.addEventListener("mc:reconfigure",()=>{const next=applyKind(input);host.className="mc-modern-input mc-modern-"+next;});
  sync();
 }
 return enhance;
};
})();
/* وضعیت: قرارداد عمومی InputKind و ActionButtonKind؛ رفتار ورودی و عمل دکمه از هم مستقل‌اند. تغییر بعدی فقط با تأیید مالک پروژه مجاز است. */
(function(){
"use strict";
const Core=window.ModernControlsCore,modules=window.ModernControlModules;
const mark="data-mc-modern";
const dispatch=(el,type)=>el.dispatchEvent(new Event(type,{bubbles:true}));
const context={mark,dispatch,Core,createClearButton:Core.createClearButton,attachMessage:Core.attachMessage,latinDigits:Core.normalizeDigits,formatDigits:Core.formatDigits,getDateAdapter:()=>window.ModernControls?.dateAdapter||null};
const dateBase=modules.date(context);
const dateEnhance=input=>{
 dateBase(input);
 const show=input.dataset.mcShowActionButton==="true"&&input.dataset.mcActionButtonKind!=="none";
 const host=input.closest(".mc-modern-date");
 let trigger=host?.querySelector(".mc-date-trigger,.date-open-btn,.mc-input-action");
 const actionKind=String(input.dataset.mcActionButtonKind||"none").toLowerCase();
 if(show&&actionKind!=="date-picker"&&trigger){
  const button=Core.createActionButton({text:actionKind==="add"?"+":"⋯",className:"mc-date-trigger",title:"عملیات",label:"عملیات",role:actionKind});
  trigger.replaceWith(button);trigger=button;
  button.addEventListener("click",()=>input.dispatchEvent(new CustomEvent("mc:action-button",{bubbles:true,detail:{kind:actionKind,input}})));
 }
 if(trigger)trigger.hidden=!show;
 const clear=host?.querySelector(".mc-clear");
 if(clear)clear.hidden=input.dataset.mcShowClearButton==="false"||!input.value||input.disabled;
};
const timeBase=modules.time(context);
const timeEnhance=input=>{
 timeBase(input);
 const show=input.dataset.mcShowActionButton==="true"&&input.dataset.mcActionButtonKind!=="none";
 const host=input.closest(".mc-modern-time");
 let trigger=host?.querySelector(".mc-time-trigger,.mc-input-action");
 const actionKind=String(input.dataset.mcActionButtonKind||"none").toLowerCase();
 if(show&&actionKind!=="time-picker"&&trigger){
  const button=Core.createActionButton({text:actionKind==="add"?"+":"⋯",className:"mc-time-trigger",title:"عملیات",label:"عملیات",role:actionKind});
  trigger.replaceWith(button);trigger=button;
  button.addEventListener("click",()=>input.dispatchEvent(new CustomEvent("mc:action-button",{bubbles:true,detail:{kind:actionKind,input}})));
 }
 if(trigger)trigger.hidden=!show;
 const clear=host?.querySelector(".mc-clear");
 if(clear)clear.hidden=input.dataset.mcShowClearButton==="false"||!input.value||input.disabled;
};
window.ModernControls.register("typed-input",'input[data-mc-input-kind]:not([data-mc-input-kind="date"]):not([data-mc-input-kind="time"]):not([data-mc-modern]):not([data-mc-internal])',modules.input(context));
window.ModernControls.register("date-input",'input[data-mc-input-kind="date"]:not([data-mc-modern]):not([data-mc-internal]),input[data-mc-action-button-kind="date-picker"]:not([data-mc-internal])',modules.date(context));
window.ModernControls.register("time-input",'input[data-mc-input-kind="time"]:not([data-mc-modern]):not([data-mc-internal]),input[data-mc-action-button-kind="time-picker"]:not([data-mc-internal])',modules.time(context));
function configureInput(element,options={}){
 if(!element||!element.matches?.("input"))throw new TypeError("configureInput expects an input or textarea element.");
 if(element.hasAttribute(mark))throw new Error("نوع ورودی باید پیش از فعال‌سازی کنترل تنظیم شود.");
 const kind=String(options.inputKind||"text").trim().toLowerCase();
 const allowed=["text","integer","number","decimal","money","currency","percentage","email","phone","mobile","national-code","password","url","date","time","datetime"]
 if(!allowed.includes(kind))throw new TypeError("InputKind نامعتبر است: "+kind);
 const action=String(options.actionButtonKind||"none").trim().toLowerCase();
 const actions=["none","add","date-picker","time-picker","custom"];
 if(!actions.includes(action))throw new TypeError("ActionButtonKind نامعتبر است: "+action);
 element.dataset.mcInputKind=kind;
 element.dataset.mcShowActionButton=String(options.showActionButton===true);
 element.dataset.mcActionButtonKind=action;
 element.dataset.mcShowClearButton=String(options.showClearButton!==false);
 if(kind==="date"||kind==="time")element.type="text";
 window.ModernControls.refresh(element);
 return element;
}
Object.assign(window.ModernControls,{
 configureInput,
 InputKind:Object.freeze({Text:"text",Integer:"integer",Number:"number",Decimal:"decimal",Money:"money",Currency:"currency",Percentage:"percentage",Email:"email",Phone:"phone",Mobile:"mobile",NationalCode:"national-code",Password:"password",Url:"url",Date:"date",Time:"time",DateTime:"datetime"}),
 ActionButtonKind:Object.freeze({None:"none",Add:"add",DatePicker:"date-picker",TimePicker:"time-picker",Custom:"custom"}),
 version:"2.4.1"
});
window.ModernControls.refresh();
})();
