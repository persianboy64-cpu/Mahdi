/* وضعیت: پورت وب کنترل‌های ModernCombo، ModernTextBox و ModernListBox بر اساس ModernControls.cs؛ نسخه ۲.۰.۳ شامل اصلاح اعتبارسنجی اولیه و بازنشانی تاریخ است؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
(()=>{
"use strict";
const mark="data-arya-modern";
const dispatch=(el,type)=>el.dispatchEvent(new Event(type,{bubbles:true}));
function createClearButton(label="پاک کردن",placement="inline"){
 const button=document.createElement("button");
 button.type="button";button.className="arya-clear";button.textContent="×";
 button.title=label;button.setAttribute("aria-label",label);button.setAttribute("data-arya-internal","true");
 if(placement)button.dataset.aryaClearPlacement=placement;
 return button;
}
const attachMessage=host=>{const message=document.createElement("small");message.className="arya-field-message";message.setAttribute("aria-live","polite");host.after(message);return message};
const textTypes=new Set(["text","number","email","tel","search","date","url","password"]);
const latinDigits=value=>String(value??"").replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)>=0x660&&c.charCodeAt(0)<=0x669?c.charCodeAt(0)-0x660:c.charCodeAt(0)-0x6f0));
const persianDigits=value=>String(value??"").replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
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
 el.parentNode.insertBefore(host,el);host.appendChild(el);const message=attachMessage(host);
 const clear=createClearButton("پاک کردن");host.appendChild(clear);
 const add=el.hasAttribute("data-arya-add")?document.createElement("button"):null;
 if(add){add.type="button";add.className="arya-text-add";add.textContent="+";add.title=el.dataset.aryaAddLabel||"افزودن";add.setAttribute("aria-label",el.dataset.aryaAddLabel||"افزودن");add.setAttribute("data-arya-internal","true");host.appendChild(add);add.addEventListener("mousedown",e=>e.preventDefault());add.addEventListener("click",()=>{if(!add.disabled)el.dispatchEvent(new CustomEvent("arya:add",{bubbles:true,detail:{value:el.value,control:el}}))})}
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
 const refresh=()=>{host.classList.toggle("has-value",!!el.value&&!el.readOnly&&!el.disabled);clear.hidden=!el.value;clear.disabled=el.disabled||el.readOnly;if(add)add.disabled=el.disabled||el.readOnly||!el.value.trim();};
 const originalTitle=el.getAttribute("title");
 const stepMismatch=()=>{if(!["integer","decimal"].includes(mode))return false;const raw=el.getAttribute("step");const step=raw==="any"?0:Number(raw||(el.dataset.aryaOriginalType==="number"?"1":"0"));if(!(step>0))return false;const base=el.hasAttribute("min")?Number(el.getAttribute("min")):0;const value=Number(latinDigits(el.value||"").replace(/,/g,""));const ratio=(value-base)/step;return Number.isFinite(ratio)&&Math.abs(ratio-Math.round(ratio))>1e-7};
 const validate=()=>{
  const v=latin(el.value||"").trim();let error="";
  if(el.required&&!v)error="این فیلد الزامی است";
  else if(mode==="nationalcode"&&v&&!validNationalCode(v))error="کد ملی نادرست است";
  else if(mode==="mobile"&&v&&!/^09\d{9}$/.test(v))error="شماره موبایل نادرست است";
  else if(mode==="integer"&&v&&!/^-?\d+$/.test(v))error="عدد صحیح نادرست است";
  else if(mode==="decimal"&&v&&!/^-?\d+(?:[.,]\d+)?$/.test(v))error="عدد اعشاری نادرست است";
  else if(mode==="money"&&v&&!/^[\d,]+$/.test(v))error="مبلغ نادرست است";
  else if(["integer","decimal","money"].includes(mode)&&v&&Number(latinDigits(v).replace(/,/g,""))<Number(el.min||"-Infinity"))error="مقدار کمتر از حداقل مجاز است";
  else if(["integer","decimal","money"].includes(mode)&&v&&el.max!==""&&Number(latinDigits(v).replace(/,/g,""))>Number(el.max))error="مقدار بیشتر از حداکثر مجاز است";
  else if(v&&stepMismatch())error="مقدار با گام مجاز مطابقت ندارد";
  else if(mode==="date"&&v&&!jalaliDateIsValid(v))error="تاریخ شمسی نادرست است";
  else if(mode==="time"&&v&&!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(v))error="ساعت نادرست است";
  else if((mode==="email"||el.type==="email")&&v&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v))error="ایمیل نادرست است";
  host.classList.toggle("arya-invalid",!!error);message.textContent=error;el.setAttribute("aria-invalid",String(!!error));el.setCustomValidity(error);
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
 const entry=document.createElement("div");entry.className="arya-control-entry";
 const add=document.createElement("button");add.type="button";add.className="arya-control-action arya-control-add";add.textContent="+";add.title="افزودن";add.setAttribute("aria-label","افزودن مورد");add.setAttribute("data-arya-internal","true");
 const clear=createClearButton("خالی کردن");
 entry.append(add,input,clear);
 const popup=document.createElement("div");popup.className="arya-combo-popup";popup.setAttribute("role","listbox");
 host.append(entry,popup);const message=attachMessage(host);
 const managerKey=sel.dataset.aryaList||"";let managerRows=[],shown=[],active=-1,request=0;
 const managerButton=(label,title,cls,fn)=>{const b=document.createElement("button");b.type="button";b.className="arya-list-action "+cls;b.textContent=label;b.title=title;b.setAttribute("aria-label",title);b.setAttribute("data-arya-internal","true");b.addEventListener("mousedown",e=>e.preventDefault());b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();fn()});return b};
 const selectedText=()=>((sel.options[sel.selectedIndex]||{}).text||"").trim();
 const validate=()=>{const error=sel.required&&!sel.value?"انتخاب این مورد الزامی است":"";message.textContent=error;host.classList.toggle("arya-invalid",!!error);entry.classList.toggle("arya-invalid",!!error);input.setAttribute("aria-invalid",String(!!error));return !error};
 /* وضعیت: متن کامل گزینه انتخاب‌شده هنگام سرریز در راهنمای شناور نمایش داده می‌شود؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
 const measureCanvas=document.createElement("canvas"),measureContext=measureCanvas.getContext("2d");
 const syncTitle=()=>{const label=selectedText();if(!label){input.removeAttribute("title");return}if(!measureContext){input.title=label;return}measureContext.font=getComputedStyle(input).font;input.title=measureContext.measureText(label).width>Math.max(0,input.clientWidth-16)?label:""};
 const sync=()=>{if(document.activeElement!==input&&!host.classList.contains("open"))input.value=selectedText();syncTitle();input.disabled=sel.disabled;add.hidden=!managerKey||!window.AryaModernControls?.listProvider?.canManage?.();add.disabled=sel.disabled||!input.value.trim();clear.hidden=!input.value&&!sel.value;clear.disabled=sel.disabled;entry.classList.toggle("has-value",!!input.value);input.setAttribute("aria-required",String(sel.required));input.setAttribute("aria-disabled",String(sel.disabled));if(input.getAttribute("aria-invalid")==="true")validate();};
 const close=()=>{host.classList.remove("open");input.setAttribute("aria-expanded","false");active=-1;};
 const choose=index=>{const item=shown[index];if(!item)return;sel.selectedIndex=item.index;dispatch(sel,"input");dispatch(sel,"change");input.value=selectedText();close();input.focus();};
 const render=()=>{
  const query=input.value,options=Array.from(sel.options).map((o,index)=>({o,index,label:o.textContent.trim(),managed:managerRows.find(x=>String(x.value)===String(o.value))})).filter(x=>(managerKey||!x.o.disabled)&&x.label);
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
   if(managerKey&&itemData&&window.AryaModernControls?.listProvider?.canManage?.()){
    if(itemData.canEdit)row.appendChild(managerButton("✎","ویرایش","arya-list-edit",()=>Promise.resolve(window.AryaModernControls.listProvider.edit(managerKey,itemData)).then(refreshManager).catch(window.AryaModernControls.listProvider.error||(()=>{}))));
    if(itemData.canDelete)row.appendChild(managerButton("×","حذف","arya-list-delete",()=>Promise.resolve(window.AryaModernControls.listProvider.remove(managerKey,itemData)).then(refreshManager).catch(window.AryaModernControls.listProvider.error||(()=>{}))));
    if(itemData.canRestore)row.appendChild(managerButton("↶","فعال‌سازی","arya-list-restore",()=>Promise.resolve(window.AryaModernControls.listProvider.restore(managerKey,itemData)).then(refreshManager).catch(window.AryaModernControls.listProvider.error||(()=>{}))));
   }
   popup.appendChild(row);
  });
 };
 const refreshManager=async()=>{
  if(!managerKey||!window.AryaModernControls?.listProvider)return;
  const version=++request;
  const rows=await window.AryaModernControls.listProvider.load(managerKey);
  if(version!==request)return;
  managerRows=rows||[];
  const current=sel.value,placeholder=sel.querySelector("option[value='']")?.textContent||"انتخاب کنید";
  sel.innerHTML='<option value="">'+placeholder.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))+'</option>';
  managerRows.forEach(x=>{const o=document.createElement("option");o.value=String(x.value);o.textContent=x.label;o.disabled=x.disabled===true;sel.appendChild(o)});
  if([...sel.options].some(o=>o.value===current))sel.value=current;
  render();sync();
 };
 const open=async(preserveQuery=false)=>{if(sel.disabled)return;host.classList.add("open");input.setAttribute("aria-expanded","true");if(!preserveQuery)input.value="";if(managerKey&&window.AryaModernControls?.listProvider)await refreshManager();else render();sync();};
 /* وضعیت: افزودن در ModernCombo پس از ثبت، فهرست را باز نگه می‌دارد و جستجوی هم‌زمان کاربر را حفظ می‌کند؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
 const addItem=async()=>{
  const name=input.value.trim();if(!managerKey||!name||!window.AryaModernControls?.listProvider?.canManage?.())return;
  add.disabled=true;
  try{
   await window.AryaModernControls.listProvider.add(managerKey,name);
   await refreshManager();
   const found=managerRows.find(x=>normalizeControlText(x.label)===normalizeControlText(name));
   if(found){
    sel.value=String(found.value);dispatch(sel,"input");dispatch(sel,"change");
    if(normalizeControlText(input.value)===normalizeControlText(name))input.value=selectedText();
   }else if(normalizeControlText(input.value)===normalizeControlText(name))input.value="";
   host.classList.add("open");input.setAttribute("aria-expanded","true");render();input.focus();
  }catch(e){window.AryaModernControls.listProvider.error?.(e)}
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
 sel.addEventListener("change",()=>{sync();if(host.classList.contains("open"))render()});sel.addEventListener("change",()=>validate());sel.addEventListener("input",sync);
 sel.addEventListener("focus",()=>input.focus());sel.addEventListener("invalid",()=>{validate();input.focus()});
 sel.addEventListener("keydown",event=>{if(event.key==="Escape")close();if(event.key==="ArrowDown"&&!host.classList.contains("open")){event.preventDefault();open()}});
 document.addEventListener("pointerdown",event=>{if(!host.contains(event.target)){close();sync()}});
 const observer=new MutationObserver(()=>{sync();if(host.classList.contains("open")&&!managerKey)render()});observer.observe(sel,{childList:true,subtree:true,attributes:true,characterData:true});
 sel.form?.addEventListener("reset",()=>setTimeout(()=>{sync();if(host.classList.contains("open"))render()},0));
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
   const label=document.createElement("span");label.className="arya-listbox-label";label.textContent=sel.dataset.aryaDigitMode==="en"?latinDigits(option.textContent):persianDigits(option.textContent);item.append(markBox,label);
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
registerControl("text",'input:not([data-arya-modern]):not([data-arya-internal]),textarea:not([data-arya-modern]):not([data-arya-internal])',enhanceText);
registerControl("combo",'select:not([multiple]):not([data-arya-listbox]):not([data-arya-modern]):not([data-arya-internal])',enhanceSelect);
registerControl("listbox",'select[multiple]:not([data-arya-modern]):not([data-arya-internal]),select[data-arya-listbox]:not([data-arya-modern]):not([data-arya-internal])',enhanceListBox);
/* وضعیت: ماژول‌های زمان و تاریخ در هسته مرکزی کنترل‌ها ثبت شده‌اند.
   تاریخ از موتور تقویم تنظیمات فعلی آریا استفاده می‌کند؛ ساعت از کنترل ساعت مشترک همین ماژول. */
function enhanceDate(el){
 if(el.hasAttribute(mark))return;
 el.setAttribute(mark,"date");el.setAttribute("autocomplete","off");
 const wrap=el.parentElement;if(!wrap)return;const message=attachMessage(wrap);
 const validate=()=>{const valid=typeof parseManualDate==="function"?!!parseManualDate(el.value):/^\d{4}[\/-]\d{1,2}[\/-]\d{1,2}$/.test(latinDigits(el.value));const error=el.required&&!el.value?"تاریخ الزامی است":el.value&&!valid?"تاریخ شمسی نادرست است":"";el.setCustomValidity(error);el.setAttribute("aria-invalid",String(!!error));wrap.classList.toggle("arya-invalid",!!error);message.textContent=error;return !error};
 let clear=wrap.querySelector(".arya-clear");
 if(!clear){clear=createClearButton("خالی کردن تاریخ","overlay-left");wrap.appendChild(clear)}
 const hidden=()=>[...document.querySelectorAll("[data-date-value]")].find(x=>x.dataset.dateValue===el.dataset.dateKey);
 el.maxLength=10;
 const sync=()=>{clear.hidden=!el.value||el.disabled;clear.disabled=el.disabled};
 clear.addEventListener("mousedown",e=>e.preventDefault());
 clear.addEventListener("click",()=>{const value=hidden();if(value){value.value="";dispatch(value,"change")}el.value="";el.setCustomValidity("");el.setAttribute("aria-invalid","false");dispatch(el,"input");dispatch(el,"change");sync();el.focus()});
 el.addEventListener("input",sync);
 const commit=()=>{if(typeof commitManualDateInput==="function")commitManualDateInput(el);sync();validate()};
 el.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key==="Tab")commit()});
 el.addEventListener("keydown",event=>{if(event.key!=="ArrowUp"&&event.key!=="ArrowDown")return;const field=hidden(),iso=field?.value||parseManualDate?.(el.value);if(!iso)return;const date=new Date(iso+"T12:00:00Z");if(Number.isNaN(date.getTime()))return;date.setUTCDate(date.getUTCDate()+(event.key==="ArrowUp"?1:-1));const next=date.toISOString().slice(0,10);if(field){field.value=next;dispatch(field,"change")}if(typeof jalaliInputValue==="function")el.value=jalaliInputValue(next);dispatch(el,"input");dispatch(el,"change");event.preventDefault()});
 el.addEventListener("change",commit);el.addEventListener("blur",commit);
 el.form?.addEventListener("reset",()=>setTimeout(()=>{sync();el.setCustomValidity("");el.setAttribute("aria-invalid","false");el.parentElement.classList.remove("arya-invalid");message.textContent=""},0));sync();
}
function enhanceTime(el){
 if(el.hasAttribute(mark))return;
 el.setAttribute(mark,"time");el.dataset.aryaOriginalType="time";el.type="text";el.inputMode="numeric";el.autocomplete="off";el.spellcheck=false;el.placeholder=el.placeholder||"ساعت:دقیقه";el.classList.add("ltr");
 const host=document.createElement("span");host.className="arya-modern-time";el.parentNode.insertBefore(host,el);host.appendChild(el);const message=attachMessage(host);
 const field=document.createElement("span");field.className="arya-modern-field";host.insertBefore(field,el);field.appendChild(el);
 const clear=createClearButton("خالی کردن");field.appendChild(clear);
 const trigger=document.createElement("button");trigger.type="button";trigger.className="arya-time-trigger";trigger.textContent="◷";trigger.title="انتخاب ساعت";trigger.setAttribute("aria-label","انتخاب ساعت");trigger.setAttribute("aria-expanded","false");trigger.setAttribute("data-arya-internal","true");field.insertBefore(trigger,el);
 const panel=document.createElement("div");panel.className="arya-time-panel";panel.hidden=true;panel.setAttribute("role","dialog");panel.setAttribute("aria-label","انتخاب ساعت");host.appendChild(panel);
 const two=n=>String(n).padStart(2,"0");
 const parse=value=>{
  const raw=latinDigits(value).trim().replace(/[٫.]/g,":");let m=raw.match(/^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/);
  if(!m){const d=raw.replace(/\D/g,"");if(d.length===1||d.length===2)m=[null,d,"0","0"];else if(d.length===3||d.length===4)m=[null,d.slice(0,-2),d.slice(-2),"0"];else if(d.length===5||d.length===6)m=[null,d.slice(0,-4),d.slice(-4,-2),d.slice(-2)]}
  if(!m)return null;const p=[Number(m[1]),Number(m[2]),Number(m[3]||0)];
  return p[0]>=0&&p[0]<=23&&p[1]>=0&&p[1]<=59&&p[2]>=0&&p[2]<=59?p:null;
 };
 const formatted=p=>p.map(two).join(":");let parts=[0,0,0];
 const refresh=()=>{field.classList.toggle("has-value",!!el.value&&!el.disabled&&!el.readOnly);clear.hidden=!el.value;clear.disabled=el.disabled||el.readOnly;trigger.disabled=el.disabled};
 const write=(notify=true)=>{el.value=formatted(parts);el.setCustomValidity("");el.setAttribute("aria-invalid","false");host.classList.remove("arya-invalid");refresh();if(notify){dispatch(el,"input");dispatch(el,"change")}};
 const read=()=>{parts=parse(el.value)||(()=>{const n=new Date();return[n.getHours(),n.getMinutes(),0]})()};
 const close=()=>{panel.hidden=true;trigger.setAttribute("aria-expanded","false")};
 const change=(i,d)=>{const max=[24,60,60];parts[i]=(parts[i]+d+max[i])%max[i];draw()};
 const makeButton=(txt,label,fn,cls="")=>{const b=document.createElement("button");b.type="button";b.className="arya-time-step "+cls;b.textContent=txt;b.title=label;b.setAttribute("aria-label",label);b.setAttribute("data-arya-internal","true");b.addEventListener("click",fn);return b};
 function draw(){
  panel.replaceChildren();
  ["ساعت","دقیقه","ثانیه"].forEach((label,i)=>{const col=document.createElement("div");col.className="arya-time-column";col.appendChild(makeButton("▲",label+" بیشتر",()=>change(i,1)));const out=document.createElement("output");out.textContent=two(parts[i]);out.setAttribute("aria-live","polite");col.appendChild(out);col.appendChild(makeButton("▼",label+" کمتر",()=>change(i,-1)));panel.appendChild(col)});
  panel.appendChild(makeButton("تأیید","تأیید ساعت",()=>{write();close();el.focus()},"arya-time-accept"));
 }
 const validate=()=>{const v=el.value.trim(),p=v?parse(v):null,error=el.required&&!v?"این فیلد الزامی است":v&&!p?"ساعت نادرست است":"";el.setCustomValidity(error);el.setAttribute("aria-invalid",String(!!error));host.classList.toggle("arya-invalid",!!error);message.textContent=error;if(v&&p&&document.activeElement!==el)el.value=formatted(p);refresh();return !error};
 trigger.addEventListener("click",()=>{if(panel.hidden){read();draw();panel.hidden=false;trigger.setAttribute("aria-expanded","true")}else close()});
 clear.addEventListener("click",()=>{el.value="";el.setCustomValidity("");host.classList.remove("arya-invalid");refresh();dispatch(el,"input");dispatch(el,"change");el.focus()});
 el.addEventListener("input",()=>{el.value=latinDigits(el.value).replace(/[^\d:٫.]/g,"").slice(0,8);refresh();if(el.getAttribute("aria-invalid")==="true")validate()});
 el.addEventListener("change",validate);el.addEventListener("blur",validate);el.addEventListener("focus",refresh);el.addEventListener("invalid",()=>{host.classList.add("arya-invalid");el.focus()});
 el.addEventListener("keydown",event=>{if(event.key==="Escape"){close();return}if(event.key==="ArrowUp"||event.key==="ArrowDown"){const max=[24,60,60],current=parse(el.value)||[0,0,0],i=event.altKey?0:event.shiftKey?2:1;parts=current.slice();parts[i]=(parts[i]+(event.key==="ArrowUp"?1:-1)+max[i])%max[i];write();event.preventDefault()}});
 document.addEventListener("pointerdown",event=>{if(!host.contains(event.target))close()});
 el.form?.addEventListener("reset",()=>setTimeout(()=>{el.setCustomValidity("");host.classList.remove("arya-invalid");refresh();close()},0));refresh();
}
registerControl("date",".date-display:not([data-arya-modern]):not([data-arya-internal])",enhanceDate);
registerControl("time","input[type=time]:not([data-arya-modern]):not([data-arya-internal])",enhanceTime);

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
window.AryaModernControls={refresh:scan,validate:el=>el?el.dispatchEvent(new Event("blur")):scan(),register:registerControl,modules:()=>[...controlModules.keys()],listProvider:null,configureLists(provider){this.listProvider=provider;return this.listProvider},version:"2.3.0"};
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
window.AryaModernControlsV2={refresh:apply,version:"2.0.7"};
})();;

/* وضعیت: آزمون مرورگری نسخه جاری برای کنترل‌های ComboBox و صفحه‌بندی؛ این یادداشت تغییری در رفتار اجرایی ایجاد نمی‌کند. */

/* وضعیت: آزمون مرورگری با قرارداد جدید API صفحه‌بندی‌شده؛ کد اجرایی کنترل‌ها بدون تغییر باقی مانده است. */

/* وضعیت: آزمون E2E اکنون بازشدن واقعی popup و انتخاب گزینه را بررسی می‌کند؛ منطق اجرایی تغییری نکرده است. */

/* وضعیت: آزمون E2E از API صفحه‌بندی‌شده با دریافت همه صفحات داده‌های DEMO استفاده می‌کند؛ کد اجرایی کنترل‌ها تغییر نکرده است. */

/* وضعیت: آزمون E2E داده‌های DEMO را بر اساس شناسه مرجع یکتا می‌کند تا اجرای تکراری داده تکراری نسازد؛ رفتار کنترل‌ها تغییر نکرده است. */

/* وضعیت: آزمون مرورگری عملیات و ComboBox از خطای قدیمی چیدمان Finance مستقل اجرا می‌شود؛ ماژول Finance تغییر نکرده است. */

/* وضعیت: نمایش ارقام فارسی/لاتین به‌صورت مستقل برای تمام کنترل‌ها؛ فقط لایه نمایش تغییر می‌کند و مقدار داده/منطق کنترل حفظ می‌شود. تغییر این بخش نیازمند تأیید مالک پروژه است. */
(()=>{"use strict";
const latin=value=>String(value??"").replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)>=0x660&&c.charCodeAt(0)<=0x669?c.charCodeAt(0)-0x660:c.charCodeAt(0)-0x6f0));
const persian=value=>String(value??"").replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
const format=(value,mode)=>mode==="en"?latin(value):persian(value);
const roots=new WeakMap();const inputHandlers=new WeakSet();
function controlRoot(el){
 const kind=el.getAttribute("data-arya-modern")||"";
 if(kind==="combo"||kind==="listbox")return el.parentElement;
 if(kind==="time")return el.closest(".arya-modern-time")||el.parentElement;
 if(kind==="date")return el.parentElement;
 if(kind==="file")return el.closest(".arya-modern-file")||el.parentElement;
 if(kind==="checkbox"||kind==="radio")return el.labels?.length?null:el.parentElement;
 return el;
}
function textNodes(root,mode){
 if(!root)return;
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement&&!n.parentElement.closest("script,style,textarea,select")?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT});
 let n;while(n=walker.nextNode())n.nodeValue=format(n.nodeValue,mode);
}
function formatInput(input,mode){
 if(!input||!("value" in input))return;
 if(input.matches('input[type="checkbox"],input[type="radio"],input[type="file"],input[type="hidden"]'))return;
 if(input===document.activeElement)return;
 input.value=format(input.value,mode);
}
function apply(el,mode){
 const root=controlRoot(el);
 if(el.getAttribute("data-arya-modern")==="listbox"){
  el.dataset.aryaDigitMode=mode;
  el.dispatchEvent(new Event("change",{bubbles:true}));
 }
 if(root){
  textNodes(root,mode);
  if(root.matches?.('input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="hidden"]),textarea'))formatInput(root,mode);
  root.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="hidden"]),textarea').forEach(x=>formatInput(x,mode));
 }
 if(el.labels)for(const label of el.labels)textNodes(label,mode);
 if(el.tagName==="BUTTON")textNodes(el,mode);
}
function bindInput(input,el){
 if(inputHandlers.has(input))return;
 inputHandlers.add(input);
 input.addEventListener("focus",()=>{input.value=latin(input.value)});
 input.addEventListener("blur",()=>apply(el,el.dataset.aryaDigitMode||"fa"));
}
function setDigitMode(el,mode){
 if(typeof el==="string")el=document.querySelector(el);
 if(!el||!["fa","en"].includes(mode))return false;
 el.dataset.aryaDigitMode=mode;
 const root=controlRoot(el);
 if(el.matches?.("input,textarea"))bindInput(el,el);
 root?.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="hidden"]),textarea').forEach(input=>bindInput(input,el));
 apply(el,mode);return true;
}
function applyDefaults(root=document){
 root.querySelectorAll("[data-arya-modern]").forEach(el=>{if(!el.dataset.aryaDigitMode)setDigitMode(el,"fa");else apply(el,el.dataset.aryaDigitMode)});
}
const previous=window.AryaModernControls||{};
previous.setDigitMode=setDigitMode;
previous.applyDigitModes=applyDefaults;
window.AryaModernControls=previous;
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>applyDefaults(),{once:true});else applyDefaults();
new MutationObserver(records=>records.forEach(r=>r.addedNodes.forEach(n=>{if(n.nodeType===1){const owner=n.closest?.("[data-arya-modern]");if(owner)apply(owner,owner.dataset.aryaDigitMode||"fa");if(n.matches?.("[data-arya-modern]"))setDigitMode(n,n.dataset.aryaDigitMode||"fa");applyDefaults(n)}}))).observe(document.documentElement,{childList:true,subtree:true});
})();