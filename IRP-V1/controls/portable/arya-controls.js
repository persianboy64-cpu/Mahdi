/* ===== core.js | نسخه منبع feat/arya-controls ===== */
/* وضعیت: هسته مشترک کنترل‌های آریا؛ ابزارهای پاک‌کردن، اعتبارسنجی، نرمال‌سازی و نمایش مستقل ارقام هر کنترل. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(function(){ "use strict";
const normalizeDigits=value=>String(value??"").replace(/[۰-۹٠-٩]/g,c=>{const n=c.charCodeAt(0);return String(n>=0x660&&n<=0x669?n-0x660:n-0x6f0)});
const toPersianDigits=value=>normalizeDigits(value).replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
const formatDigits=(value,mode="en")=>mode==="fa"?toPersianDigits(value):normalizeDigits(value);
function createClearButton(label="پاک کردن",placement="inline"){const b=document.createElement("button");b.type="button";b.className="arya-clear";b.textContent="×";b.title=label;b.setAttribute("aria-label",label);b.setAttribute("data-arya-internal","true");if(placement)b.dataset.aryaClearPlacement=placement;return b}
function attachMessage(host){const m=document.createElement("small");m.className="arya-field-message";m.setAttribute("aria-live","polite");host.after(m);return m}
window.AryaControlsCore=Object.freeze({createClearButton,attachMessage,normalizeDigits,toPersianDigits,formatDigits});
})();

/* ===== text.js | نسخه منبع feat/arya-controls ===== */
/* وضعیت: ماژول مستقل TextBox آریا؛ API عمومی init/get/set/destroy و انتخاب مستقل ارقام فارسی/لاتین برای هر ورودی. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(function(){"use strict";const Core=window.AryaControlsCore;if(!Core)throw new Error("هسته مشترک کنترل‌های آریا بارگذاری نشده است.");const mark="data-arya-modern",textTypes=new Set(["text","number","email","tel","search","date","url","password"]),instances=new WeakMap(),destroyed=new WeakSet();const dispatch=(el,type)=>el.dispatchEvent(new Event(type,{bubbles:true}));function validNationalCode(value){const code=Core.normalizeDigits(value).replace(/\D/g,"");if(!/^\d{10}$/.test(code)||/^(\d)\1{9}$/.test(code))return false;let sum=0;for(let i=0;i<9;i++)sum+=Number(code[i])*(10-i);const r=sum%11;return Number(code[9])===(r<2?r:11-r)}function jalaliDateIsValid(value){const m=String(value||"").match(/^(1[34]\d{2})\/(\d{1,2})\/(\d{1,2})$/);if(!m)return false;const [y,mo,d]=m.slice(1).map(Number);if(mo<1||mo>12||d<1||d>(mo<=6?31:30))return false;try{const fmt=new Intl.DateTimeFormat("en-US-u-ca-persian",{year:"numeric",month:"numeric",day:"numeric"}),base=new Date(y+621,2,20,12);for(let n=-3;n<=3;n++){const date=new Date(base);date.setDate(date.getDate()+n);const p={};fmt.formatToParts(date).forEach(x=>p[x.type]=Number(x.value));if(p.year===y&&p.month===mo&&p.day===d)return true}}catch{}return false}
function init(el, options={}){
 destroyed.delete(el);
 if(instances.has(el))return instances.get(el);
 if(el.hasAttribute(mark)||el.hasAttribute("data-arya-internal")||el.matches(".date-display")||el.type==="time"||el.type==="date"||el.type==="hidden"||el.type==="file"||el.type==="checkbox"||el.type==="radio"||el.type==="submit"||el.type==="button"||el.type==="range"||el.type==="color")return null;
 if(!textTypes.has((el.type||"text").toLowerCase())&&!el.matches("textarea"))return null;
 const originalAttributes=Array.from(el.attributes,x=>[x.name,x.value]);
 const controller=new AbortController();
 const listen=(target,type,handler,opts={})=>target.addEventListener(type,handler,{...opts,signal:controller.signal});
 el.setAttribute(mark,"text");
 const inferred=el.matches("textarea")?"text":el.type==="number"?(el.step==="1"?"integer":"decimal"):(el.type||"text");
 const aliases={int:"integer",dec:"decimal",nat:"nationalcode",nationalcode:"nationalcode",mail:"email"};
 const mode=aliases[(options.mode||el.dataset.aryaMode||inferred).toLowerCase()]||(options.mode||el.dataset.aryaMode||inferred).toLowerCase();
 const nativeType=(el.type||"text").toLowerCase();
 if(["number","search","email","tel","url"].includes(nativeType)){el.dataset.aryaOriginalType=nativeType;el.type="text";}
 el.dataset.aryaResolvedMode=mode;
 if(mode==="integer"||mode==="nationalcode"||mode==="mobile")el.setAttribute("inputmode","numeric");
 else if(mode==="decimal"||mode==="money")el.setAttribute("inputmode","decimal");
 else if(nativeType==="tel"||mode==="tel")el.setAttribute("inputmode","tel");
 else if(nativeType==="search"||mode==="search")el.setAttribute("inputmode","search");
 else if(nativeType==="email"||mode==="email")el.setAttribute("inputmode","email");
 if(mode!=="text"&&!el.classList.contains("ltr"))el.classList.add("ltr");
 const host=document.createElement("span");host.className="arya-modern-field";
 el.parentNode.insertBefore(host,el);host.appendChild(el);const message=Core.attachMessage(host);
 const clear=Core.createClearButton(options.clearLabel||"پاک کردن");host.appendChild(clear);
 const add=el.hasAttribute("data-arya-add")?document.createElement("button"):null;
 if(add){add.type="button";add.className="arya-text-add";add.textContent="+";add.title=options.addLabel||el.dataset.aryaAddLabel||"افزودن";add.setAttribute("aria-label",options.addLabel||el.dataset.aryaAddLabel||"افزودن");add.setAttribute("data-arya-internal","true");host.appendChild(add);listen(add,"mousedown",e=>e.preventDefault());listen(add,"click",()=>{if(!add.disabled)el.dispatchEvent(new CustomEvent("arya:add",{bubbles:true,detail:{value:el.value,control:el}}))})}
 const latin=value=>Core.normalizeDigits(value);const digitMode=()=>el.dataset.aryaDigitMode||options.digitMode||'en';const displayDigits=value=>Core.formatDigits(value,digitMode());
 const digits=value=>latin(value).replace(/\D/g,"");
 const setValue=value=>{
  const pos=el.selectionStart;
  el.value=value;
  if(typeof pos==="number"&&document.activeElement===el){const next=Math.min(value.length,pos);try{el.setSelectionRange(next,next)}catch{}}
 };
 const formatInput=()=>{
  if(mode==="text"||mode==="email")return;
  const raw=latin(el.value);
  if(mode==="nationalcode")setValue(digits(raw).slice(0,10));
  else if(mode==="mobile")setValue(digits(raw).slice(0,11));
  else if(mode==="integer"&&el.type!=="number")setValue(raw.replace(/[^\d-]/g,"").replace(/(?!^)-/g,""));
  else if(mode==="decimal"&&el.type!=="number")setValue(raw.replace(/[٫/]/g,".").replace(/[^\d.-]/g,"").replace(/(?!^)-/g,"").replace(/(\..*)\./g,"$1"));
  else if(mode==="money")setValue(digits(raw).replace(/\B(?=(\d{3})+(?!\d))/g,","));
  else if(mode==="date"){const d=digits(raw).slice(0,8);setValue(d.length>6?d.slice(0,4)+"/"+d.slice(4,6)+"/"+d.slice(6):d.length>4?d.slice(0,4)+"/"+d.slice(4):d)}
  else if(mode==="time"){const d=digits(raw).slice(0,4);setValue(d.length>2?d.slice(0,2)+":"+d.slice(2):d)}
 };
 const refresh=()=>{host.classList.toggle("has-value",!!el.value&&!el.readOnly&&!el.disabled);clear.hidden=!el.value;clear.disabled=el.disabled||el.readOnly;if(add)add.disabled=el.disabled||el.readOnly||!el.value.trim();};
 const originalTitle=el.getAttribute("title");
 const stepMismatch=()=>{if(!["integer","decimal"].includes(mode))return false;const raw=el.getAttribute("step");const step=raw==="any"?0:Number(raw||(el.dataset.aryaOriginalType==="number"?"1":"0"));if(!(step>0))return false;const base=el.hasAttribute("min")?Number(el.getAttribute("min")):0;const value=Number(Core.normalizeDigits(el.value||"").replace(/,/g,""));const ratio=(value-base)/step;return Number.isFinite(ratio)&&Math.abs(ratio-Math.round(ratio))>1e-7};
 const validate=()=>{
  const v=latin(el.value||"").trim();let error="";
  if(el.required&&!v)error="این فیلد الزامی است";
  else if(mode==="nationalcode"&&v&&!validNationalCode(v))error="کد ملی نادرست است";
  else if(mode==="mobile"&&v&&!/^09\d{9}$/.test(v))error="شماره موبایل نادرست است";
  else if(mode==="integer"&&v&&!/^-?\d+$/.test(v))error="عدد صحیح نادرست است";
  else if(mode==="decimal"&&v&&!/^-?\d+(?:[.,]\d+)?$/.test(v))error="عدد اعشاری نادرست است";
  else if(mode==="money"&&v&&!/^[\d,]+$/.test(v))error="مبلغ نادرست است";
  else if(["integer","decimal","money"].includes(mode)&&v&&Number(Core.normalizeDigits(v).replace(/,/g,""))<Number(el.min||"-Infinity"))error="مقدار کمتر از حداقل مجاز است";
  else if(["integer","decimal","money"].includes(mode)&&v&&el.max!==""&&Number(Core.normalizeDigits(v).replace(/,/g,""))>Number(el.max))error="مقدار بیشتر از حداکثر مجاز است";
  else if(v&&stepMismatch())error="مقدار با گام مجاز مطابقت ندارد";
  else if(mode==="date"&&v&&!jalaliDateIsValid(v))error="تاریخ شمسی نادرست است";
  else if(mode==="time"&&v&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(v))error="ساعت نادرست است";
  else if((mode==="email"||el.type==="email")&&v&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v))error="ایمیل نادرست است";
  host.classList.toggle("arya-invalid",!!error);message.textContent=error;el.setAttribute("aria-invalid",String(!!error));el.setCustomValidity(error);
  if(error)el.title=error;else if(originalTitle!==null)el.title=originalTitle;else el.removeAttribute("title");
  return !error;
 };
 listen(el,"input",()=>{formatInput();refresh();if(el.getAttribute("aria-invalid")==="true")validate()});
 listen(el,"change",()=>{refresh();validate()});
 listen(el,"blur",()=>{if(mode==="money"&&el.value)el.value=digits(el.value).replace(/\B(?=(\d{3})+(?!\d))/g,",");validate();el.value=displayDigits(el.value);refresh()});listen(el,"focus",()=>{el.value=latin(el.value);refresh()});
 listen(el,"focus",refresh);
 listen(clear,"click",()=>{el.value="";dispatch(el,"input");dispatch(el,"change");validate();el.focus();refresh()});
 formatInput();
 el.value=displayDigits(el.value);
 refresh();
 const instance={get(){return latin(el.value);},set(value){el.value=latin(String(value??""));formatInput();el.value=displayDigits(el.value);refresh();validate();dispatch(el,"input");dispatch(el,"change");return latin(el.value);},setDigitMode(value){if(value!=="fa"&&value!=="en")throw TypeError("digitMode must be fa or en");el.dataset.aryaDigitMode=value;el.value=displayDigits(latin(el.value));return value;},destroy(){destroyed.add(el);controller.abort();host.replaceWith(el);message.remove();for(const n of [...el.getAttributeNames()])el.removeAttribute(n);for(const [n,v] of originalAttributes)el.setAttribute(n,v);instances.delete(el);}};
 instances.set(el,instance);return instance;
}
function get(el){return instances.get(el)?.get()??(el?el.value:undefined)}function set(el,value){const x=instances.get(el);if(x)return x.set(value);if(el)el.value=String(value??"");return el?.value}function destroy(el){instances.get(el)?.destroy()}window.AryaControls=window.AryaControls||{};window.AryaControls.text=Object.freeze({init,get,set,destroy});const selector='input:not([data-arya-modern]):not([data-arya-internal]),textarea:not([data-arya-modern]):not([data-arya-internal])';function scan(root=document){if(root.matches?.(selector)&&!destroyed.has(root))init(root);root.querySelectorAll?.(selector).forEach(el=>{if(!destroyed.has(el))init(el)})}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>scan(),{once:true});else scan();new MutationObserver(rs=>rs.forEach(r=>r.addedNodes.forEach(n=>{if(n.nodeType===1)scan(n)}))).observe(document.documentElement,{childList:true,subtree:true})})();

/* ===== combo.js | نسخه منبع feat/arya-controls ===== */
/* وضعیت: S2.4 ـ Combo مستقل؛ Refresh داده‌ها گزینه‌های native و مقدار انتخاب‌شده را حفظ می‌کند و رکوردها با شناسه، مقدار یا متن نگاشت می‌شوند. نمایش مستقل ارقام فارسی/لاتین در گزینه‌ها نیز پشتیبانی می‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است. */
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
 const validate=()=>{const error=sel.required&&!sel.value?"انتخاب این مورد الزامی است":"";message.textContent=error;host.classList.toggle("arya-invalid",!!error);entry.classList.toggle("arya-invalid",!!error);input.setAttribute("aria-invalid",String(!!error));return !error};
 /* وضعیت: متن کامل گزینه انتخاب‌شده هنگام سرریز در راهنمای شناور نمایش داده می‌شود؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
 const measureCanvas=document.createElement("canvas"),measureContext=measureCanvas.getContext("2d");
 const syncTitle=()=>{const label=selectedText();if(!label){input.removeAttribute("title");return}if(!measureContext){input.title=label;return}measureContext.font=getComputedStyle(input).font;input.title=measureContext.measureText(label).width>Math.max(0,input.clientWidth-16)?label:""};
 const sync=()=>{if(document.activeElement!==input&&!host.classList.contains("open"))input.value=selectedText();syncTitle();input.disabled=sel.disabled;add.hidden=!managerKey||!listProvider()?.canManage?.();add.disabled=sel.disabled||!input.value.trim();clear.hidden=!input.value&&!sel.value;clear.disabled=sel.disabled;entry.classList.toggle("has-value",!!input.value);input.setAttribute("aria-required",String(sel.required));input.setAttribute("aria-disabled",String(sel.disabled));if(input.getAttribute("aria-invalid")==="true")validate();};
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
 clear.addEventListener("mousedown",e=>e.preventDefault());clear.addEventListener("click",()=>{sel.value="";dispatch(sel,"input");dispatch(sel,"change");input.value="";sync();open(true);input.focus()});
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


/* ===== listbox.js | نسخه منبع feat/arya-controls ===== */
/* وضعیت: S2.4 ـ ListBox مستقل؛ نگاشت گزینه‌های native و کلاس‌های سازگاری ظاهری در خود ماژول مدیریت می‌شوند. نمایش مستقل ارقام فارسی/لاتین در گزینه‌ها نیز پشتیبانی می‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است. */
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
 const managerKey=sel.dataset.aryaList||"";let managerRows=[],version=0;
 const managerButton=(label,title,cls,fn)=>{const b=document.createElement("button");b.type="button";b.className="arya-list-action "+cls;b.textContent=label;b.title=title;b.setAttribute("aria-label",title);b.setAttribute("data-arya-internal","true");b.addEventListener("mousedown",e=>e.preventDefault());b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();fn()});return b};
 const validate=()=>{const hasSelection=[...sel.selectedOptions].some(x=>x.value!=="");const error=sel.required&&(multi?!hasSelection:!sel.value)?"حداقل یک مورد انتخاب کنید":"";message.textContent=error;host.classList.toggle("arya-invalid",!!error);entry.classList.toggle("arya-invalid",!!error);search.setAttribute("aria-invalid",String(!!error));return !error};
 const sync=()=>{search.disabled=sel.disabled;add.hidden=!managerKey||!listProvider()?.canManage?.();add.disabled=sel.disabled||!search.value.trim();clear.hidden=!search.value&&![...sel.selectedOptions].some(x=>x.value!=="");clear.disabled=sel.disabled;search.setAttribute("aria-disabled",String(sel.disabled));list.setAttribute("aria-disabled",String(sel.disabled));list.hidden=sel.disabled;host.classList.toggle("disabled",sel.disabled);entry.classList.toggle("has-value",!!search.value);validate()};
 /* وضعیت: بازخوانی ListBox فقط گزینه‌های ساخته‌شده از منبع داده را جایگزین می‌کند؛ گزینه‌های ثابت HTML و انتخاب‌های قبلی حفظ می‌شوند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
 const refreshManager=async()=>{
  if(!managerKey||!listProvider())return;
  const id=++version,previousRows=managerRows;
  const rows=await listProvider().load(managerKey);
  if(id!==version)return;
  const selected=[...sel.selectedOptions].map(option=>({value:String(option.value),label:normalizeControlText(option.textContent)}));
  managerRows=rows||[];
  sel.querySelectorAll("option[data-arya-managed-option]").forEach(option=>option.remove());
  const nativeOptions=Array.from(sel.options);
  managerRows.forEach(item=>{
   const value=String(item.value),label=normalizeControlText(item.label);
   const identity=item.id!=null?String(item.id):value;
   const previous=previousRows.find(row=>(row.id!=null?String(row.id):String(row.value))===identity);
   const previousLabel=previous?normalizeControlText(previous.label):"";
   const existing=nativeOptions.find(option=>String(option.value)===value)
    ||(previousLabel?nativeOptions.find(option=>normalizeControlText(option.textContent)===previousLabel):null)
    ||nativeOptions.find(option=>normalizeControlText(option.textContent)===label);
   if(existing){
    existing.textContent=String(item.label??"");
    existing.disabled=item.disabled===true;
    return;
   }
   const duplicate=Array.from(sel.options).some(option=>String(option.value)===value||normalizeControlText(option.textContent)===label);
   if(duplicate)return;
   const option=document.createElement("option");
   option.value=value;option.textContent=String(item.label??"");option.disabled=item.disabled===true;
   option.setAttribute("data-arya-managed-option","true");
   sel.appendChild(option);
  });
  Array.from(sel.options).forEach(option=>{
   const value=String(option.value),label=normalizeControlText(option.textContent);
   option.selected=selected.some(item=>item.value===value&&(value!==""||item.label===label));
  });
  draw();
 };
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
 const addItem=async()=>{const name=search.value.trim();if(!managerKey||!name||!listProvider()?.canManage?.())return;add.disabled=true;try{await listProvider().add(managerKey,name);await refreshManager();search.value="";draw()}catch(e){listProvider().error?.(e)}finally{sync()}};
 add.addEventListener("mousedown",e=>e.preventDefault());add.addEventListener("click",addItem);
 clear.addEventListener("mousedown",e=>e.preventDefault());clear.addEventListener("click",()=>{search.value="";[...sel.options].forEach(option=>option.selected=false);dispatch(sel,"input");dispatch(sel,"change");draw();search.focus()});
 search.addEventListener("input",draw);
 search.addEventListener("keydown",event=>{if(event.key==="ArrowDown"){event.preventDefault();list.querySelector(".arya-listbox-option:not(:disabled)")?.focus()}else if(event.key==="Escape"){search.value="";draw();search.blur()}else if(event.key==="Enter"){event.preventDefault();if(managerKey&&search.value.trim())addItem();else list.querySelector(".arya-listbox-option:not(:disabled)")?.click()}});
 sel.addEventListener("change",draw);sel.addEventListener("arya:digit-mode",draw);sel.addEventListener("change",()=>validate());sel.addEventListener("input",draw);sel.addEventListener("invalid",()=>{validate();search.focus()});
 const observer=new MutationObserver(()=>{if(!managerKey)draw()});observer.observe(sel,{childList:true,subtree:true,attributes:true,characterData:true});
 sel.form?.addEventListener("reset",()=>setTimeout(draw,0));draw();
}
return enhanceListBox;
};})();


/* ===== date.js | نسخه منبع feat/arya-controls ===== */
/* وضعیت: DatePicker مستقل؛ جای‌گیری موبایل حفظ شده، نمایش ارقام فارسی/لاتین مستقل و جلوگیری از بازشدن صفحه‌کلید با دکمه Picker اعمال شده است. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(function(){
"use strict";
const modules=window.AryaControlModules=window.AryaControlModules||{};
modules.date=function(context){
 const {mark,dispatch,createClearButton,attachMessage,formatDigits}=context;
 const instances=new WeakMap();
 const showDigits=(value,input)=>formatDigits?formatDigits(value,input?.dataset.aryaDigitMode||"en"):value;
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
   else if(a.length===3){if(a[0].length===4){y=+a[0];m=+a[1];d=+a[2]}else{d=+a[0];m=+a[1];y=+a[2]}}
   else return null;
  }
  return isoFromJalali(y,m,d);
 }
 const builtinAdapter={parse:parseBuiltin,format(iso){const p=jalaliFromIso(iso);return p?[p.year,p.month,p.day].map(x=>String(x).padStart(2,"0")).join("/"):""},commit(input){const raw=String(input.value||"").trim(),hidden=findHidden(input);if(!raw){input.setCustomValidity("");if(hidden&&hidden.value){hidden.value="";dispatch(hidden,"change")}return true}const iso=parseBuiltin(raw);if(!iso){input.setCustomValidity("تاریخ معتبر نیست؛ نمونه: ۱۴۰۵/۰۱/۰۱");return false}input.setCustomValidity("");input.value=this.format(iso);if(hidden&&hidden.value!==iso){hidden.value=iso;dispatch(hidden,"change")}return true},step(input,delta){const hidden=findHidden(input),iso=parseBuiltin(input.value)||hidden?.value,date=iso&&fromIso(iso);if(!date)return null;date.setUTCDate(date.getUTCDate()+delta);const next=utcIso(date);if(hidden&&hidden.value!==next){hidden.value=next;dispatch(hidden,"change")}return this.format(next)}};
 function adapter(){return context.getDateAdapter?.()||builtinAdapter}
 function findHidden(input){const key=input.dataset.dateKey;if(!key)return null;return [...document.querySelectorAll("[data-date-value]")].find(x=>x.dataset.dateValue===key)||null}
 function monthStart(year,month){return isoFromJalali(year,month,1)}
 function monthMove(anchor,delta){const p=jalaliFromIso(anchor);if(!p)return anchor;let y=p.year,m=p.month+delta;if(m<1){m=12;y--}else if(m>12){m=1;y++}return monthStart(y,m)||anchor}
 function makeButton(text,className,label){const b=document.createElement("button");b.type="button";b.className=className;b.textContent=text;if(label)b.setAttribute("aria-label",label);b.setAttribute("data-arya-internal","true");return b}
 function enhanceDate(input){
  if(instances.has(input)||input.hasAttribute(mark))return;
  input.setAttribute(mark,"date");input.setAttribute("autocomplete","off");input.setAttribute("inputmode","numeric");input.setAttribute("placeholder",input.getAttribute("placeholder")||"۱۴۰۵/۰۱/۰۱");input.maxLength=10;
  const host=input.parentElement;if(!host)return;
  const message=attachMessage(host),clear=createClearButton("خالی کردن تاریخ","overlay-left");host.appendChild(clear);
  const externalButton=host.querySelector(".date-open-btn");
  if(!externalButton)host.classList.add("arya-date-host");
  const ownButton=externalButton?null:makeButton("▦","arya-date-trigger","باز کردن تقویم شمسی");
  if(ownButton){ownButton.disabled=input.disabled||input.readOnly;host.appendChild(ownButton);}
  let popup=null,anchorIso=null;
  const hidden=()=>findHidden(input);
  const selectedIso=()=>adapter().parse(input.value)||hidden()?.value||null;
  const syncClear=()=>{clear.hidden=!input.value||input.disabled;clear.disabled=input.disabled||input.readOnly};
  const validate=()=>{
   const value=String(input.value||"").trim(),a=adapter();let valid=!value||!!a.parse(value);
   const error=input.required&&!value?"تاریخ الزامی است":value&&!valid?"تاریخ معتبر نیست؛ نمونه: ۱۴۰۵/۰۱/۰۱":"";
   input.setCustomValidity(error);input.setAttribute("aria-invalid",String(!!error));host.classList.toggle("arya-invalid",!!error);message.textContent=error;return !error;
  };
  const commit=()=>{const ok=adapter().commit(input);validate();syncClear();return ok};
  const close=()=>{if(!popup)return;popup.hidden=true;};
  const render=()=>{
   if(!popup||!anchorIso)return;
   const p=jalaliFromIso(anchorIso);if(!p)return;
   const first=fromIso(monthStart(p.year,p.month));if(!first)return;
   const next=fromIso(monthMove(utcIso(first),1));const count=Math.round((next-first)/86400000),offset=(first.getUTCDay()+1)%7,selected=selectedIso(),today=localIso();
   popup.replaceChildren();
   const head=document.createElement("div");head.className="arya-date-head";
   const previous=makeButton("‹","arya-date-nav","ماه قبل"),title=document.createElement("strong"),following=makeButton("›","arya-date-nav","ماه بعد");
   title.textContent=months[p.month-1]+" "+showDigits(String(p.year),input);previous.addEventListener("click",()=>{anchorIso=monthMove(anchorIso,-1);render()});following.addEventListener("click",()=>{anchorIso=monthMove(anchorIso,1);render()});head.append(previous,title,following);popup.appendChild(head);
   const grid=document.createElement("div");grid.className="arya-date-grid";
   weekdays.forEach(day=>{const w=document.createElement("span");w.className="arya-date-weekday";w.textContent=day;grid.appendChild(w)});
   for(let i=0;i<42;i++){
    const day=i-offset+1,b=makeButton("","arya-date-day");
    if(day<1||day>count){b.disabled=true;b.tabIndex=-1;b.classList.add("empty")}
    else{
     const iso=utcIso(new Date(first.getTime()+(day-1)*86400000));b.textContent=showDigits(String(day),input);b.dataset.dateIso=iso;
     if(iso===selected)b.classList.add("selected");if(iso===today)b.classList.add("today");if((i%7)===6)b.classList.add("friday");
     b.addEventListener("click",()=>select(iso));
    }
    grid.appendChild(b);
   }
   popup.appendChild(grid);
   const foot=document.createElement("div");foot.className="arya-date-foot";
   const todayButton=makeButton("امروز","arya-date-action"),clearButton=makeButton("پاک کردن","arya-date-action");
   todayButton.addEventListener("click",()=>select(today));clearButton.addEventListener("click",()=>select(""));
   foot.append(todayButton,clearButton);popup.appendChild(foot);
  };
  const position=()=>{
   if(!popup||popup.hidden)return;
   const rect=input.getBoundingClientRect(),view=window.visualViewport;
   const viewTop=view?view.offsetTop:0,viewLeft=view?view.offsetLeft:0;
   const viewHeight=view?view.height:window.innerHeight,viewWidth=view?view.width:window.innerWidth;
   const edge=8,gap=6;
   const above=Math.max(0,rect.top-viewTop-gap-edge);
   const below=Math.max(0,viewTop+viewHeight-rect.bottom-gap-edge);
   const naturalHeight=popup.scrollHeight||popup.offsetHeight;
   const placeAbove=naturalHeight>below&&above>below;
   const available=Math.max(96,placeAbove?above:below);
   popup.style.maxHeight=available+"px";
   popup.style.overflowY="auto";
   popup.style.overscrollBehavior="contain";
   const height=popup.offsetHeight,width=popup.offsetWidth;
   const left=viewLeft+Math.max(edge,Math.min(viewWidth-width-edge,rect.right-width));
   const rawTop=placeAbove?rect.top-height-gap:rect.bottom+gap;
   const top=Math.max(viewTop+edge,Math.min(viewTop+viewHeight-height-edge,rawTop));
   popup.style.left=left+"px";popup.style.top=top+"px";
  };
  const open=()=>{
   if(input.disabled||input.readOnly||externalButton)return;
   if(!popup){popup=document.createElement("div");popup.className="arya-date-popup";popup.hidden=true;popup.setAttribute("role","dialog");popup.setAttribute("aria-label","تقویم شمسی");document.body.appendChild(popup)}
   anchorIso=selectedIso()||localIso();render();popup.hidden=false;position();
  };
  const select=iso=>{
   const a=adapter(),h=hidden();
   if(h&&h.value!==iso){h.value=iso;dispatch(h,"change")}
   input.value=showDigits(iso?a.format(iso):"",input);input.setCustomValidity("");dispatch(input,"input");dispatch(input,"change");validate();syncClear();close();input.value=showDigits(input.value,input);
  };
  const clearValue=()=>{const h=hidden();if(h&&h.value){h.value="";dispatch(h,"change")}input.value="";input.setCustomValidity("");dispatch(input,"input");dispatch(input,"change");validate();syncClear();input.focus()};
  clear.addEventListener("mousedown",e=>e.preventDefault());clear.addEventListener("click",clearValue);
  const preventPickerFocus=e=>e.preventDefault();[ownButton,externalButton].filter(Boolean).forEach(button=>["pointerdown","mousedown"].forEach(type=>button.addEventListener(type,preventPickerFocus,{passive:false})));ownButton?.addEventListener("click",open);
  input.addEventListener("input",()=>{syncClear();if(input.getAttribute("aria-invalid")==="true")validate()});
  input.addEventListener("change",()=>{commit();input.value=showDigits(input.value,input)});input.addEventListener("blur",()=>{commit();input.value=showDigits(input.value,input)});input.addEventListener("focus",()=>{input.value=latin(input.value)});
  input.addEventListener("keydown",event=>{
   if(event.key==="Escape"){close();return}
   if(event.key==="ArrowUp"||event.key==="ArrowDown"){
    const a=adapter(),next=typeof a.step==="function"?a.step(input,event.key==="ArrowUp"?1:-1):null;
    if(next){input.value=next;dispatch(input,"input");dispatch(input,"change");validate();syncClear();event.preventDefault()}
   }else if(event.key==="F4"||event.altKey&&event.key==="ArrowDown"){open();event.preventDefault()}
  });
  document.addEventListener("pointerdown",event=>{if(popup&&!popup.hidden&&!popup.contains(event.target)&&event.target!==ownButton)close()});
  document.addEventListener("keydown",event=>{if(event.key==="Escape")close()});
  window.addEventListener("resize",position);window.addEventListener("scroll",position,true);
  window.visualViewport?.addEventListener("resize",position);window.visualViewport?.addEventListener("scroll",position);
  input.form?.addEventListener("reset",()=>setTimeout(()=>{close();input.setCustomValidity("");input.setAttribute("aria-invalid","false");host.classList.remove("arya-invalid");message.textContent="";syncClear()},0));
  syncClear();validate();input.value=showDigits(input.value,input);
  instances.set(input,{open,close,validate,commit});
 }
 return enhanceDate;
};
})();

/* ===== time.js | نسخه منبع feat/arya-controls ===== */
/* وضعیت: ماژول مستقل TimePicker؛ نمایش ارقام فارسی/لاتین مستقل و جلوگیری از فوکوس ورودی هنگام بازکردن/تأیید Picker. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(function(){"use strict";const modules=window.AryaControlModules=window.AryaControlModules||{};modules.time=function(context){const {mark,dispatch,Core,createClearButton,attachMessage,latinDigits,formatDigits}=context;
function enhanceTime(el){
 if(el.hasAttribute(mark))return;
 el.setAttribute(mark,"time");el.dataset.aryaOriginalType="time";el.type="text";el.inputMode="numeric";el.autocomplete="off";el.spellcheck=false;el.placeholder="ساعت:دقیقه:ثانیه";el.classList.add("ltr");const digitMode=()=>el.dataset.aryaDigitMode||"en";const showDigits=value=>formatDigits?formatDigits(value,digitMode()):value;
 const host=document.createElement("span");host.className="arya-modern-time";el.parentNode.insertBefore(host,el);host.appendChild(el);const message=attachMessage(host);
 const field=document.createElement("span");field.className="arya-modern-field";host.insertBefore(field,el);field.appendChild(el);
 const clear=createClearButton("خالی کردن");field.appendChild(clear);
 const trigger=document.createElement("button");trigger.type="button";trigger.className="arya-time-trigger";trigger.textContent="◷";trigger.title="انتخاب ساعت";trigger.setAttribute("aria-label","انتخاب ساعت");trigger.setAttribute("aria-expanded","false");trigger.setAttribute("data-arya-internal","true");field.insertBefore(trigger,el);
 const panel=document.createElement("div");panel.className="arya-time-panel";panel.dir="ltr";panel.style.direction="ltr";panel.hidden=true;panel.setAttribute("role","dialog");panel.setAttribute("aria-label","انتخاب ساعت");host.appendChild(panel);
 const two=n=>String(n).padStart(2,"0");
 const parse=value=>{
  const raw=latinDigits(value).trim().replace(/[٫.]/g,":");let m=raw.match(/^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/);
  if(!m){const d=raw.replace(/\D/g,"");if(d.length===1||d.length===2)m=[null,d,"0","0"];else if(d.length===3||d.length===4)m=[null,d.slice(0,-2),d.slice(-2),"0"];else if(d.length===5||d.length===6)m=[null,d.slice(0,-4),d.slice(-4,-2),d.slice(-2)]}
  if(!m)return null;const p=[Number(m[1]),Number(m[2]),Number(m[3]||0)];
  return p[0]>=0&&p[0]<=23&&p[1]>=0&&p[1]<=59&&p[2]>=0&&p[2]<=59?p:null;
 };
 const formatted=p=>p.map(two).join(":");let parts=[0,0,0];
 const refresh=()=>{field.classList.toggle("has-value",!!el.value&&!el.disabled&&!el.readOnly);clear.hidden=!el.value;clear.disabled=el.disabled||el.readOnly;trigger.disabled=el.disabled};
 const write=(notify=true)=>{el.value=showDigits(formatted(parts));el.setCustomValidity("");el.setAttribute("aria-invalid","false");host.classList.remove("arya-invalid");refresh();if(notify){dispatch(el,"input");dispatch(el,"change")}};
 const read=()=>{parts=parse(el.value)||(()=>{const n=new Date();return[n.getHours(),n.getMinutes(),0]})()};
 const close=()=>{panel.hidden=true;trigger.setAttribute("aria-expanded","false")};
 const change=(i,d)=>{const max=[24,60,60];parts[i]=(parts[i]+d+max[i])%max[i];draw()};
 const makeButton=(txt,label,fn,cls="")=>{const b=document.createElement("button");b.type="button";b.className="arya-time-step "+cls;b.textContent=txt;b.title=label;b.setAttribute("aria-label",label);b.setAttribute("data-arya-internal","true");b.addEventListener("click",fn);return b};
 function draw(){
  panel.replaceChildren();
  ["ساعت","دقیقه","ثانیه"].forEach((label,i)=>{const col=document.createElement("div");col.className="arya-time-column";const heading=document.createElement("span");heading.className="arya-time-label";heading.textContent=label;col.appendChild(heading);col.appendChild(makeButton("▲",label+" بیشتر",()=>change(i,1)));const out=document.createElement("output");out.textContent=showDigits(two(parts[i]));out.setAttribute("aria-live","polite");col.appendChild(out);col.appendChild(makeButton("▼",label+" کمتر",()=>change(i,-1)));panel.appendChild(col)});
  panel.appendChild(makeButton("تأیید","تأیید ساعت",()=>{write();close()},"arya-time-accept"));
 }
 const validate=()=>{const v=el.value.trim(),p=v?parse(v):null,error=el.required&&!v?"این فیلد الزامی است":v&&!p?"ساعت نادرست است":"";el.setCustomValidity(error);el.setAttribute("aria-invalid",String(!!error));host.classList.toggle("arya-invalid",!!error);message.textContent=error;if(v&&p&&document.activeElement!==el)el.value=showDigits(formatted(p));refresh();return !error};
 const preventPickerFocus=e=>e.preventDefault();["pointerdown","mousedown"].forEach(type=>trigger.addEventListener(type,preventPickerFocus,{passive:false}));
 trigger.addEventListener("click",()=>{if(panel.hidden){read();draw();panel.hidden=false;trigger.setAttribute("aria-expanded","true")}else close()});
 clear.addEventListener("click",()=>{el.value="";el.setCustomValidity("");host.classList.remove("arya-invalid");refresh();dispatch(el,"input");dispatch(el,"change");el.focus()});
 el.addEventListener("input",()=>{el.value=latinDigits(el.value).replace(/[^\d:٫.]/g,"").slice(0,8);refresh();if(el.getAttribute("aria-invalid")==="true")validate()});
 el.addEventListener("change",validate);el.addEventListener("blur",()=>{validate();el.value=showDigits(latinDigits(el.value))});el.addEventListener("focus",()=>{el.value=latinDigits(el.value);refresh()});el.addEventListener("invalid",()=>{host.classList.add("arya-invalid");el.focus()});
 el.addEventListener("keydown",event=>{if(event.key==="Escape"){close();return}if(event.key==="ArrowUp"||event.key==="ArrowDown"){const max=[24,60,60],current=parse(el.value)||[0,0,0],i=event.altKey?0:event.shiftKey?2:1;parts=current.slice();parts[i]=(parts[i]+(event.key==="ArrowUp"?1:-1)+max[i])%max[i];write();event.preventDefault()}});
 document.addEventListener("pointerdown",event=>{if(!host.contains(event.target))close()});
 el.form?.addEventListener("reset",()=>setTimeout(()=>{el.setCustomValidity("");host.classList.remove("arya-invalid");refresh();close()},0));el.value=showDigits(latinDigits(el.value));refresh();
}

return enhanceTime;
};})();


/* ===== button.js | نسخه منبع feat/arya-controls ===== */
/* وضعیت: ماژول مستقل Button آریا؛ فقط ثبت نشانگر و کلاس ظاهری فعلی را انجام می‌دهد. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(function(){ "use strict";const modules=window.AryaControlModules=window.AryaControlModules||{};modules.button=function(context){const mark=context.mark;return function enhanceButton(el){if(el.hasAttribute(mark))return;el.setAttribute(mark,"button");el.classList.add("arya-modern-button");};};})();

/* ===== checkbox.js | نسخه منبع feat/arya-controls ===== */
/* وضعیت: ماژول مستقل Checkbox آریا؛ همگام‌سازی aria-checked با وضعیت بومی کنترل حفظ شده است. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(function(){ "use strict";const modules=window.AryaControlModules=window.AryaControlModules||{};modules.checkbox=function(context){const mark=context.mark;return function enhanceCheckbox(el){if(el.hasAttribute(mark))return;el.setAttribute(mark,"checkbox");el.classList.add("arya-modern-choice");el.setAttribute("aria-checked",String(!!el.checked));const sync=()=>el.setAttribute("aria-checked",String(!!el.checked));el.addEventListener("change",sync);el.addEventListener("input",sync);};};})();

/* ===== radio.js | نسخه منبع feat/arya-controls ===== */
/* وضعیت: ماژول مستقل Radio آریا؛ همگام‌سازی aria-checked با وضعیت بومی کنترل حفظ شده است. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(function(){ "use strict";const modules=window.AryaControlModules=window.AryaControlModules||{};modules.radio=function(context){const mark=context.mark;return function enhanceRadio(el){if(el.hasAttribute(mark))return;el.setAttribute(mark,"radio");el.classList.add("arya-modern-choice");el.setAttribute("aria-checked",String(!!el.checked));const sync=()=>el.setAttribute("aria-checked",String(!!el.checked));el.addEventListener("change",sync);el.addEventListener("input",sync);};};})();

/* ===== file.js | نسخه منبع feat/arya-controls ===== */
/* وضعیت: ماژول مستقل FilePicker آریا؛ انتخاب فایل، نمایش نام، وضعیت غیرفعال و بازنشانی فرم حفظ شده است. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(function(){ "use strict";const modules=window.AryaControlModules=window.AryaControlModules||{};modules.file=function(context){const mark=context.mark;return function enhanceFile(el){if(el.hasAttribute(mark))return;el.setAttribute(mark,"file");const host=document.createElement("span");host.className="arya-modern-file";el.parentNode.insertBefore(host,el);host.appendChild(el);const button=document.createElement("button");button.type="button";button.className="arya-file-trigger arya-modern-button";button.textContent="انتخاب فایل";const name=document.createElement("span");name.className="arya-file-name";name.textContent="فایلی انتخاب نشده است";host.append(button,name);const sync=()=>{button.disabled=el.disabled;host.classList.toggle("disabled",el.disabled);name.textContent=el.files?.length?[...el.files].map(file=>file.name).join("، "):"فایلی انتخاب نشده است"};button.addEventListener("click",()=>{if(!el.disabled)el.click()});el.addEventListener("change",sync);el.form?.addEventListener("reset",()=>setTimeout(sync,0));sync();};};})();

/* ===== standalone.js | نسخه منبع feat/arya-controls ===== */
/* وضعیت: S2.4 ـ API مستقل کتابخانه کنترل‌ها؛ انتخاب ارقام فارسی/لاتین برای هر کنترل به‌صورت جداگانه اضافه شد. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(()=>{"use strict";const mark="data-arya-modern",dispatch=(el,type)=>el.dispatchEvent(new Event(type,{bubbles:true})),Core=window.AryaControlsCore,modules=window.AryaControlModules||{};if(!Core)throw Error("Arya controls core is missing.");const normalizeControlText=v=>String(v??"").toLocaleLowerCase("fa").replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[\u064B-\u065F\u0670\u0640]/g,"").replace(/[\u200c\u200f\u200e]/g," ").replace(/\s+/g," ").trim();const scoreControlOption=(label,query)=>{const a=normalizeControlText(label),q=normalizeControlText(query);if(!q)return 0;if(a===q)return 0;if(a.startsWith(q))return 1;if(a.split(" ").some(w=>w.startsWith(q)))return 2;const i=a.indexOf(q);return i>=0?3+i/1000:-1};let dateAdapter=null,listProvider=null;const context={mark,dispatch,Core,createClearButton:Core.createClearButton,attachMessage:Core.attachMessage,latinDigits:Core.normalizeDigits,formatDigits:Core.formatDigits,normalizeControlText,scoreControlOption,getDateAdapter:()=>dateAdapter,getListProvider:()=>listProvider};for(const n of ["combo","listbox","date","time","button","checkbox","radio","file"])if(typeof modules[n]!=="function")throw Error("Control module missing: "+n);const registry=new Map(),register=(n,s,e)=>registry.set(n,{selector:s,enhance:e});register("combo",'select:not([multiple]):not([data-arya-listbox]):not([data-arya-modern]):not([data-arya-internal])',modules.combo(context));register("listbox",'select[multiple]:not([data-arya-modern]):not([data-arya-internal]),select[data-arya-listbox]:not([data-arya-modern]):not([data-arya-internal])',modules.listbox(context));register("date",'.date-display:not([data-arya-modern]):not([data-arya-internal])',modules.date(context));register("time",'input[type=time]:not([data-arya-modern]):not([data-arya-internal])',modules.time(context));register("button",'button:not([data-arya-modern]):not([data-arya-internal])',modules.button(context));register("checkbox",'input[type="checkbox"]:not([data-arya-modern]):not([data-arya-internal])',modules.checkbox(context));register("radio",'input[type="radio"]:not([data-arya-modern]):not([data-arya-internal])',modules.radio(context));register("file",'input[type="file"]:not([data-arya-modern]):not([data-arya-internal])',modules.file(context));function refresh(root=document){for(const x of registry.values()){if(root.matches?.(x.selector))x.enhance(root);root.querySelectorAll?.(x.selector).forEach(x.enhance)}}function formatTextNodes(root,mode){const walk=node=>{for(const child of [...node.childNodes]){if(child.nodeType===3){if(child._aryaDigitOriginal===undefined)child._aryaDigitOriginal=child.nodeValue;child.nodeValue=Core.formatDigits(child._aryaDigitOriginal,mode)}else walk(child)}};walk(root)}function setDigitMode(el,mode="en"){if(!el||!el.nodeType)throw TypeError("یک کنترل معتبر لازم است.");if(mode!=="fa"&&mode!=="en")throw TypeError("حالت ارقام باید fa یا en باشد.");el.dataset.aryaDigitMode=mode;const convert=()=>{const m=el.dataset.aryaDigitMode||"en";if(el.matches("input,textarea")){if(el.dataset.aryaDigitManaged!=="true"){el.dataset.aryaDigitManaged="true";el.addEventListener("focus",()=>{el.value=Core.normalizeDigits(el.value)});el.addEventListener("blur",()=>{el.value=Core.formatDigits(el.value,el.dataset.aryaDigitMode||"en")})}el.value=Core.formatDigits(el.value,m)}el.querySelectorAll?.("option,[data-arya-digit-text]").forEach(n=>{if(!n.dataset.aryaDigitOriginal)n.dataset.aryaDigitOriginal=n.textContent;n.textContent=Core.formatDigits(n.dataset.aryaDigitOriginal,m)});if(el.matches("button,output,label"))formatTextNodes(el,m);if(el.matches("select"))el.dispatchEvent(new CustomEvent("arya:digit-mode"))};convert();return el;}function applyDigitModes(root=document){const nodes=[];if(root.matches?.("[data-arya-digit-mode]"))nodes.push(root);root.querySelectorAll?.("[data-arya-digit-mode]").forEach(n=>nodes.push(n));nodes.forEach(n=>setDigitMode(n,n.dataset.aryaDigitMode));}function validate(el){if(!el){refresh();return true}el.dispatchEvent(new Event("blur"));return el.checkValidity()}const api=window.AryaControls=window.AryaControls||{};Object.assign(api,{refresh,validate,register,setDigitMode,applyDigitModes,modules:()=>[...registry.keys()],configureDate(x){if(x!==null&&(!x||typeof x.parse!=="function"||typeof x.commit!=="function"||typeof x.format!=="function"))throw TypeError("Date adapter requires parse, format and commit.");dateAdapter=x;return x},get dateAdapter(){return dateAdapter},configureLists(x){if(x!==null&&(!x||typeof x.load!=="function"))throw TypeError("List provider requires load.");listProvider=x;return x},get listProvider(){return listProvider},version:"1.1.0"});if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>refresh(),{once:true});else refresh();applyDigitModes();new MutationObserver(rs=>rs.forEach(r=>r.addedNodes.forEach(n=>{if(n.nodeType===1)refresh(n)}))).observe(document.documentElement,{childList:true,subtree:true});window.AryaStandaloneControls=api})();