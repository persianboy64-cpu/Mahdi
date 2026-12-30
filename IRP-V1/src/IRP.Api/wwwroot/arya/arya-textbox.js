/* وضعیت مرحله A: Base TextBox قاب مشترک کنترل‌ها را با Action در راست و Clear در چپ می‌چیند؛ خطای required فقط پس از تعامل یا ارسال فرم فعال می‌شود. تغییر این ماژول فقط با تأیید مالک پروژه مجاز است. */
/* قاعده معماری لازم‌الاجرا: تمام ورودی‌های متنی باید از Base TextBox مشترک ارث‌بری/قرارداد واحد بگیرند؛ نوع و رفتار با Property تعیین شود؛ ظاهر، قاب و جایگاه دکمه‌ها فقط متعلق به پایه باشد. در RTL، Action اختصاصی داخل قاب سمت راست و Clear داخل همان قاب سمت چپ است. Picker باید زیرساخت مشترک با محتوای قابل‌تعویض (تقویم، ساعت، فهرست و...) باشد. جزئیات: DESIGN-RULES.md. این یادداشت به‌تنهایی مجوز تغییر رفتار فعلی نیست؛ تغییر ماژول نهایی فقط با تأیید صریح مالک پروژه. */
/* وضعیت: T1 و T2 نهایی؛ T3 شامل ورودی‌های ساده و ورودی‌های مرکب تاریخ/ساعت است. Calendar Picker و Time Picker نیز از همین Base TextBox برای قاب، Action و Clear استفاده می‌کنند. تغییر بعدی فقط با تأیید صریح مالک پروژه مجاز است. */
(function(){
"use strict";
function createClearButton(label="پاک کردن"){const b=document.createElement("button");b.type="button";b.className="arya-clear";b.textContent="×";b.title=label;b.setAttribute("aria-label",label);b.setAttribute("data-arya-internal","true");return b}
function attachMessage(host){const m=document.createElement("small");m.className="arya-field-message";m.setAttribute("aria-live","polite");host.after(m);return m}

const mark="data-arya-modern",instances=new WeakMap(),destroyed=new WeakSet();
let activePicker=null,pickerSequence=0;
function closePickerSession(session,restoreFocus=false,reason="programmatic"){
 const active=activePicker;
 if(!active||(session&&active.session!==session))return false;
 activePicker=null;
 document.removeEventListener("pointerdown",active.onPointerDown,true);
 document.removeEventListener("keydown",active.onKeyDown,true);
 active.input?.setAttribute("aria-expanded","false");
 try{active.onClose?.({reason,restoreFocus})}
 finally{if(restoreFocus)active.input?.focus({preventScroll:true})}
 return true;
}
function createPickerSession(config={}){
 const popup=config.popup,anchor=config.anchor,input=config.input;
 if(!popup||!anchor||!input)throw new TypeError("Picker requires popup, anchor and input elements.");
 closePickerSession(null,false,"superseded");
 if(!popup.id)popup.id="arya-picker-popup-"+(++pickerSequence);
 if(!popup.hasAttribute("role"))popup.setAttribute("role","dialog");
 input.setAttribute("aria-haspopup","dialog");
 input.setAttribute("aria-expanded","true");
 input.setAttribute("aria-controls",popup.id);
 const session={
  get active(){return activePicker?.session===session},
  close(restoreFocus=false){return closePickerSession(session,restoreFocus)}
 };
 const inside=event=>{
  const path=typeof event.composedPath==="function"?event.composedPath():[];
  return path.includes(anchor)||path.includes(popup)||anchor.contains(event.target)||popup.contains(event.target);
 };
 const onPointerDown=event=>{if(!inside(event))closePickerSession(session,false,"outside")};
 const onKeyDown=event=>{
  if(event.key!=="Escape")return;
  event.preventDefault();
  closePickerSession(session,true,"escape");
 };
 activePicker={session,input,popup,onClose:config.onClose,onPointerDown,onKeyDown};
 document.addEventListener("pointerdown",onPointerDown,true);
 document.addEventListener("keydown",onKeyDown,true);
 config.onPosition?.();
 return session;
}
const latin=value=>String(value??"").replace(/[۰-۹٠-٩]/g,c=>{const n=c.charCodeAt(0);return String(n>=0x660&&n<=0x669?n-0x660:n-0x6f0)});
const fa=value=>latin(value).replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
const digits=value=>latin(value).replace(/\D/g,"");
const dispatch=(el,type)=>el.dispatchEvent(new Event(type,{bubbles:true}));
const nationalCodeValid=value=>{const v=digits(value);if(!/^\d{10}$/.test(v)||/^(\d)\1{9}$/.test(v))return false;let s=0;for(let i=0;i<9;i++)s+=Number(v[i])*(10-i);const r=s%11;return Number(v[9])===(r<2?r:11-r)};
const mobileValid=v=>/^09\d{9}$/.test(digits(v));
const postalValid=v=>/^\d{10}$/.test(digits(v));
const jalaliBreaks=[-61,9,38,199,426,686,756,818,1111,1181,1210,1635,2060,2097,2192,2262,2324,2394,2456,3178];
const jalaliLeap=year=>{const div=(a,b)=>Math.trunc(a/b),mod=(a,b)=>a-div(a,b)*b;if(year<jalaliBreaks[0]||year>=jalaliBreaks[jalaliBreaks.length-1])return false;let leapJ=-14,jp=jalaliBreaks[0],jm=0,jump=0;for(let i=1;i<jalaliBreaks.length;i++){jm=jalaliBreaks[i];jump=jm-jp;if(year<jm)break;leapJ+=div(jump,33)*8+div(mod(jump,33),4);jp=jm}let n=year-jp;leapJ+=div(n,33)*8+div(mod(n,33)+3,4);if(mod(jump,33)===4&&jump-n===4)leapJ++;const leapG=div(year+621,4)-div((div(year+621,100)+1)*3,4)-150;if(jump-n<6)n=n-jump+div(jump+4,33)*33;let leap=mod(mod(n+1,33)-1,4);if(leap===-1)leap=4;return leap===0};
const dateValid=v=>{const m=latin(v).match(/^(1[34]\d{2})\/(0?[1-9]|1[0-2])\/(0?[1-9]|[12]\d|3[01])$/);if(!m)return false;const y=+m[1],mo=+m[2],d=+m[3],max=mo<=6?31:mo<=11?30:jalaliLeap(y)?30:29;return d<=max};
const timeValid=v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(latin(v));
const emailValid=v=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const urlValid=v=>{try{const u=new URL(v);return ["http:","https:"].includes(u.protocol)&&u.hostname.includes(".")}catch{return false}};
const textSanitize=v=>String(v??"");
const integerSanitize=v=>latin(v).replace(/[^\d-]/g,"").replace(/(?!^)-/g,"");
const decimalSanitize=v=>latin(v).replace(/[٫٬]/g,".").replace(/[^\d.-]/g,"").replace(/(?!^)-/g,"").replace(/(\..*)\./g,"$1");
const moneySanitize=v=>{let s=latin(v).replace(/[^\d.-]/g,"").replace(/(?!^)-/g,"");const p=s.split(".");return p.length>1?p.shift()+"."+p.join(""):s};
const phoneSanitize=v=>latin(v).replace(/[^\d+()\- ]/g,"");
const noSpace=v=>String(v??"").replace(/\s/g,"");
const dateSanitize=v=>String(v??"").replace(/[^\d۰-۹٠-٩/.-]/g,"").slice(0,10);
const timeSanitize=v=>{const d=digits(v).slice(0,4);return d.length>2?d.slice(0,2)+":"+d.slice(2):d};
const identity=v=>v,valid=(test,message)=>v=>!v||test(v)?"":message;
const make=(inputMode="text",dir="auto",sanitize=textSanitize,format=identity,parse=identity,validate=()=>"",maxLength=null,align="start",digitMode="preserve",clearable=true,adornments={start:false,end:false})=>Object.freeze({inputMode,dir,sanitize,format,parse,validate,maxLength,align,digits:digitMode,clearable,adornments:Object.freeze(adornments)});
const TYPES=Object.freeze({
 text:make(),multiline:make("text","auto",textSanitize,identity,identity,()=>"",null,"start","preserve"),
 integer:make("numeric","ltr",integerSanitize,identity,v=>v===""?null:Number(v),valid(v=>/^-?\d+$/.test(v),"عدد صحیح نادرست است"),null,"right","en"),
 decimal:make("decimal","ltr",decimalSanitize,identity,v=>v===""?null:Number(v),valid(v=>/^-?\d+(?:\.\d+)?$/.test(v),"عدد اعشاری نادرست است"),null,"right","en"),
 money:make("decimal","ltr",moneySanitize,v=>{if(!v)return"";const p=v.split(".");p[0]=p[0].replace(/\B(?=(\d{3})+(?!\d))/g,",");return p.join(".")},v=>v===""?null:Number(v.replace(/,/g,"")),valid(v=>/^-?\d+(?:\.\d+)?$/.test(v.replace(/,/g,"")),"مبلغ نادرست است"),null,"right","en"),
 mobile:make("tel","ltr",v=>digits(v).slice(0,11),identity,identity,valid(mobileValid,"شماره موبایل نادرست است"),11,"left","en"),
 tel:make("tel","ltr",phoneSanitize,identity,identity,valid(v=>/^[+]?[\d ()-]{5,20}$/.test(v),"شماره تلفن نادرست است"),40,"left","en"),
 nationalcode:make("numeric","ltr",v=>digits(v).slice(0,10),identity,identity,valid(nationalCodeValid,"کد ملی نادرست است"),10,"left","en"),
 postalcode:make("numeric","ltr",v=>digits(v).slice(0,10),identity,identity,valid(postalValid,"کد پستی باید ۱۰ رقم باشد"),10,"left","en"),
 email:make("email","ltr",noSpace,identity,identity,valid(emailValid,"ایمیل نادرست است"),254,"left","preserve"),
 url:make("url","ltr",v=>String(v??"").trim(),identity,identity,valid(urlValid,"نشانی وب نادرست است"),2048,"left","preserve"),
 password:make("text","ltr",textSanitize,identity,identity,()=>"",null,"left","preserve"),
 search:make("search","auto",textSanitize,identity,identity,()=>"",null,"start","preserve"),
 date:make("numeric","ltr",dateSanitize,identity,identity,valid(dateValid,"تاریخ شمسی نادرست است"),10,"right","preserve"),
 time:make("numeric","ltr",timeSanitize,identity,identity,valid(timeValid,"ساعت نادرست است"),5,"left","en"),
 combo:make("text","auto",textSanitize,identity,identity,()=>"",null,"start","preserve"),
 listsearch:make("search","auto",textSanitize,identity,identity,()=>"",null,"start","preserve"),
 gridcell:make("text","auto",textSanitize,identity,identity,()=>"",null,"start","preserve")
});
const aliases=Object.freeze({int:"integer",number:"decimal",dec:"decimal",currency:"money",nationalCode:"nationalcode",national_code:"nationalcode",postalCode:"postalcode",postal_code:"postalcode",mail:"email",textarea:"multiline"});
function resolveType(value){const raw=String(value||"text"),key=aliases[raw]||raw.toLowerCase();if(!TYPES[key])throw new TypeError("نوع ورودی پشتیبانی نمی‌شود: "+raw);return key}
function node(tag,className){const n=document.createElement(tag);n.className=className;return n}
function init(el,options={}){
 if(!el||!el.matches?.("input,textarea"))throw new TypeError("TextBox فقط روی input یا textarea نصب می‌شود.");
 if(instances.has(el))return instances.get(el);
 if(el.hidden||el.type==="time"||el.type==="date"||el.hasAttribute("data-arya-internal")||el.hasAttribute(mark)||el.type==="hidden"||el.type==="file"||el.type==="checkbox"||el.type==="radio"||el.type==="submit"||el.type==="button"||el.type==="range"||el.type==="color")return null;
 const attrs=[...el.attributes].map(a=>[a.name,a.value]),parent=el.parentNode,next=el.nextSibling,originalType=el.type,originalMaxLength=el.maxLength;
 const host=node("span","arya-modern-field");host.dataset.aryaTextbox="1";
 const start=node("span","arya-textbox-adornment arya-textbox-adornment-start");start.dataset.aryaSlot="start";start.hidden=true;
 const end=node("span","arya-textbox-adornment arya-textbox-adornment-end");end.dataset.aryaSlot="end";end.hidden=true;
 const clear=createClearButton(options.clearLabel||"پاک کردن");
 clear.classList.add("arya-clear");clear.dataset.aryaTextboxClear="1";
 const add=el.hasAttribute("data-arya-add")?node("button","arya-text-add"):null;if(add){add.type="button";add.textContent="+";add.title=options.addLabel||el.dataset.aryaAddLabel||"افزودن";add.setAttribute("aria-label",options.addLabel||el.dataset.aryaAddLabel||"افزودن");add.setAttribute("data-arya-internal","true");}
 const popup=node("div","arya-textbox-popup-host");popup.dataset.aryaPopupHost="1";popup.hidden=true;popup.setAttribute("aria-live","off");
 parent.insertBefore(host,el);host.append(start,el,end,clear);if(add)host.append(add);host.append(popup);
 const message=attachMessage(host);
 el.setAttribute(mark,"text");
 const native=(originalType||"text").toLowerCase(),inferred=el.tagName==="TEXTAREA"?"multiline":native==="number"?(el.step==="1"?"integer":"decimal"):["search","email","tel","password"].includes(native)?native:"text";
 let type=resolveType(options.type||options.mode||el.dataset.aryaType||el.dataset.aryaMode||inferred);
 if(type!=="password"&&el.tagName==="INPUT")el.type="text";
 const spec=()=>TYPES[type],digitMode=()=>el.dataset.aryaDigitMode||spec().digits;let maxLengthOverride=null;const applyMaxLength=()=>{const limit=maxLengthOverride??(spec().maxLength??originalMaxLength);if(limit==null||limit<0)el.removeAttribute("maxlength");else el.maxLength=limit};
 const display=v=>digitMode()==="fa"?fa(v):digitMode()==="preserve"?String(v??""):latin(v);
 const applyDirection=()=>{const s=spec();el.inputMode=s.inputMode;el.dir=el.dataset.aryaDir||s.dir;el.style.textAlign=s.align==="start"?"":s.align;el.classList.toggle("ltr",el.dir==="ltr");host.classList.toggle("arya-textbox-rtl",el.dir==="rtl");host.classList.toggle("arya-textbox-ltr",el.dir==="ltr")};
 const adorn=(slot,value)=>{slot.replaceChildren();if(value==null||value===false){slot.hidden=true;return}slot.hidden=false;if(value instanceof Node)slot.append(value);else slot.textContent=String(value)};
 const refresh=()=>{host.classList.toggle("has-value",!!el.value&&!el.disabled&&!el.readOnly);clear.hidden=!(el.__aryaTextboxClearable??spec().clearable)||!el.value;clear.disabled=el.disabled||el.readOnly;clear.tabIndex=clear.hidden?-1:0;if(add)add.disabled=el.disabled||el.readOnly||!el.value.trim()};
 const sanitize=()=>{const s=spec(),raw=s.sanitize(el.value,el),limit=maxLengthOverride??s.maxLength??originalMaxLength,limited=limit==null||limit<0?raw:String(raw).slice(0,limit);el.value=display(s.format(limited,el))};
 const validate=(show=true)=>{const v=latin(el.value).trim();let error="";if(el.required&&(!el.__aryaRequiredAfterInteraction||el.__aryaUserInteracted||el.__aryaSubmitAttempted)&&!v)error=type==="date"?"تاریخ الزامی است":"این فیلد الزامی است";else error=spec().validate(v,el)||"";if(!error&&v&&["integer","decimal","money"].includes(type)){const n=Number(v.replace(/,/g,"")),min=el.getAttribute("min"),max=el.getAttribute("max"),step=el.getAttribute("step");if(min!==null&&min!==""&&n<Number(min))error="مقدار کمتر از حداقل مجاز است";else if(max!==null&&max!==""&&n>Number(max))error="مقدار بیشتر از حداکثر مجاز است";else if(step&&step!=="any"&&Number(step)>0){const base=min!==null&&min!==""?Number(min):Number(el.getAttribute("value")||0),q=(n-base)/Number(step);if(Math.abs(q-Math.round(q))>1e-8*Math.max(1,Math.abs(q)))error="مقدار با گام مجاز سازگار نیست"}}if(show){host.classList.toggle("arya-invalid",!!error);message.textContent=error;el.setAttribute("aria-invalid",String(!!error));el.setCustomValidity(error)}return !error};
 const setType=value=>{type=resolveType(value);el.dataset.aryaType=type;el.dataset.aryaResolvedType=type;el.dataset.aryaResolvedMode=type;applyDirection();if(type==="password")el.type="password";else if(el.tagName==="INPUT")el.type="text";applyMaxLength();sanitize();refresh();return type};
 el.dataset.aryaType=type;el.dataset.aryaResolvedType=type;el.dataset.aryaResolvedMode=type;applyDirection();
 applyMaxLength();
 if(options.requiredAfterInteraction!==undefined)el.__aryaRequiredAfterInteraction=!!options.requiredAfterInteraction;
 if(options.startAdornment!==undefined)adorn(start,options.startAdornment);if(options.endAdornment!==undefined)adorn(end,options.endAdornment);
 const onInput=()=>{el.__aryaUserInteracted=true;sanitize();refresh();if(el.getAttribute("aria-invalid")==="true")validate()};
 const onChange=()=>{refresh();validate()};
 const onBlur=()=>{el.__aryaUserInteracted=true;sanitize();refresh();validate()};
 const onInvalid=()=>{el.__aryaSubmitAttempted=true;validate(true)};
 const onFocus=()=>{if(digitMode()!=="preserve")el.value=latin(el.value);refresh()};
 const onClear=()=>{if(clear.disabled)return;el.value="";validate();refresh();dispatch(el,"input");dispatch(el,"change");el.focus()};const onAdd=()=>{if(add&&!add.disabled)el.dispatchEvent(new CustomEvent("arya:add",{bubbles:true,detail:{value:el.value,control:el}}))};
 el.addEventListener("input",onInput);el.addEventListener("change",onChange);el.addEventListener("blur",onBlur);el.addEventListener("focus",onFocus);el.addEventListener("invalid",onInvalid);clear.addEventListener("click",onClear);if(add){add.addEventListener("mousedown",e=>e.preventDefault());add.addEventListener("click",onAdd)}
 sanitize();refresh();
 let pickerSession=null;
 const hooks={onOpen:null,onClose:null,onCommit:null,onKey:null};
 const callHook=(name,event)=>{const fn=hooks[name];if(typeof fn==="function")fn.call(api,event,api)};
 const onKey=event=>callHook("onKey",event);
 const onChangeWithHook=event=>{onChange();callHook("onCommit",event)};
 el.removeEventListener("change",onChange);el.addEventListener("change",onChangeWithHook);
 el.addEventListener("keydown",onKey);
 const api={
  get(){return digitMode()==="preserve"?el.value:latin(el.value)},
  parse(){return spec().parse(digitMode()==="preserve"?el.value:latin(el.value),el)},
  set(value){el.value=String(value??"");sanitize();refresh();validate();dispatch(el,"input");dispatch(el,"change");return latin(el.value)},
  get raw(){return el.value},
  get value(){return digitMode()==="preserve"?el.value:latin(el.value)},
  set value(v){api.set(v)},
  get type(){return type},
  set type(v){api.update({type:v})},
  get required(){return el.required},set required(v){el.required=!!v},
  get disabled(){return el.disabled},set disabled(v){el.disabled=!!v;refresh()},
  get readOnly(){return el.readOnly},set readOnly(v){el.readOnly=!!v;refresh()},
  get clearable(){return spec().clearable},
  get element(){return el},get host(){return host},get popupHost(){return popup},
  openPicker(config={}){pickerSession=createPickerSession({...config,anchor:config.anchor||host,input:config.input||el});return pickerSession},
  closePicker(restoreFocus=false){return pickerSession?.close(restoreFocus)??false},
  get adornments(){return{start,end}},
  get hooks(){return Object.freeze({...hooks})},
  setAdornment(side,value){adorn(side==="start"?start:end,value);return api},
  setDigitMode(mode){if(!["fa","en","preserve"].includes(mode))throw new TypeError("digit mode must be fa, en or preserve");el.dataset.aryaDigitMode=mode;el.value=mode==="preserve"?String(el.value??""):display(latin(el.value));return mode},
  update(props={}){
   if(!props||typeof props!=="object")throw new TypeError("update expects a properties object.");
   const previousType=type,previousValue=digitMode()==="preserve"?String(el.value):latin(el.value);
   if(props.type!==undefined||props.mode!==undefined)setType(props.type??props.mode);
   if(props.required!==undefined)el.required=!!props.required;
   if(props.requiredAfterInteraction!==undefined)el.__aryaRequiredAfterInteraction=!!props.requiredAfterInteraction;
   if(props.disabled!==undefined)el.disabled=!!props.disabled;
   if(props.readOnly!==undefined)el.readOnly=!!props.readOnly;
   if(props.maxLength!==undefined){maxLengthOverride=props.maxLength==null?null:Number(props.maxLength);applyMaxLength()}
   if(props.placeholder!==undefined)el.placeholder=String(props.placeholder??"");
   if(props.dir!==undefined){el.dataset.aryaDir=String(props.dir);applyDirection()}
   if(props.digits!==undefined)this.setDigitMode(props.digits);
   if(props.clearable!==undefined)el.__aryaTextboxClearable=!!props.clearable;
   if(props.startAdornment!==undefined)adorn(start,props.startAdornment);
   if(props.endAdornment!==undefined)adorn(end,props.endAdornment);
   if(props.hooks!==undefined){for(const key of ["onOpen","onClose","onCommit","onKey"])hooks[key]=typeof props.hooks?.[key]==="function"?props.hooks[key]:null}
   if(props.value!==undefined)el.value=String(props.value??"");else if(previousType!==type)el.value=previousValue;
   sanitize();refresh();
   if(previousType!==type){if(!validate(false)){el.value="";message.textContent="";host.classList.remove("arya-invalid");el.setAttribute("aria-invalid","false");el.setCustomValidity("");refresh();dispatch(el,"input");dispatch(el,"change")}else{message.textContent="";host.classList.remove("arya-invalid");el.setAttribute("aria-invalid","false");el.setCustomValidity("")}}
   else if(props.value!==undefined)validate();
   return api;
  },
  focus(){el.focus();return api},
  validate(){return validate(true)},
  on(event,handler){if(typeof handler!=="function")throw new TypeError("event handler must be a function");el.addEventListener(event,handler);return api},
  off(event,handler){el.removeEventListener(event,handler);return api},
  runHook(name,event){if(!["onOpen","onClose","onCommit","onKey"].includes(name))throw new TypeError("Unknown TextBox hook: "+name);callHook(name,event);return api},
  destroy(){
   pickerSession?.close(false);
   el.removeEventListener("input",onInput);el.removeEventListener("change",onChangeWithHook);el.removeEventListener("blur",blurWithHook);el.removeEventListener("focus",focusWithHook);el.removeEventListener("invalid",onInvalid);el.removeEventListener("keydown",onKey);clear.removeEventListener("click",onClear);if(add){add.removeEventListener("click",onAdd)}delete el.__aryaTextboxClearable;
   if(host.parentNode)host.parentNode.replaceChild(el,host);message.remove();
   for(const n of [...el.getAttributeNames()])el.removeAttribute(n);
   for(const [n,v] of attrs)el.setAttribute(n,v);
   if(parent&&el.parentNode!==parent)parent.insertBefore(el,next?.parentNode===parent?next:null);
   instances.delete(el);destroyed.add(el)
  }
 };
 el.removeEventListener("change",onChange);el.addEventListener("change",onChangeWithHook);
 const focusWithHook=()=>{onFocus();callHook("onOpen")};
 const blurWithHook=event=>{onBlur();callHook("onClose",event)};
 el.removeEventListener("focus",onFocus);el.addEventListener("focus",focusWithHook);
 el.removeEventListener("blur",onBlur);el.addEventListener("blur",blurWithHook);
 instances.set(el,api);return api;
}
function scan(root=document){
 const selector='input:not([data-arya-internal]):not([data-arya-modern]):not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]):not([type=submit]):not([type=button]):not([type=range]):not([type=color]):not([type=time]):not([type=date]):not(.date-display),textarea:not([hidden]):not([data-arya-internal]):not([data-arya-modern])';
 const outsideKashi=element=>!element.closest?.(".arya-kashi-scope");
 if(root.matches?.(selector)&&!destroyed.has(root)&&outsideKashi(root))init(root,{type:root.dataset.aryaType||root.dataset.aryaMode});
 root.querySelectorAll?.(selector).forEach(element=>{if(!destroyed.has(element)&&outsideKashi(element))init(element,{type:element.dataset.aryaType||element.dataset.aryaMode})});
}
const textboxApi=Object.freeze({init,get(el){return instances.get(el)?.get()??el?.value},set(el,value){const x=instances.get(el);if(x)return x.set(value);if(el)el.value=String(value??"");return el?.value},destroy(el){instances.get(el)?.destroy()},types:TYPES,scan});

class AryaTextBoxElement extends HTMLElement {
  static get observedAttributes(){return ["value","type","placeholder","required","disabled","readonly","maxlength","dir","digits","clearable","name","autocomplete","inputmode","aria-label","min","max","step"];}
  constructor(){super();this._input=null;this._api=null;this._pending={};}
  connectedCallback(){
    if(this._input)return;
    const type=this.getAttribute("type")||"text";
    const multiline=type==="multiline";
    const input=document.createElement(multiline?"textarea":"input");
    if(type==="password")input.type="password";
    for(const name of this.constructor.observedAttributes){
      if(name==="value"||name==="type"||name==="digits"||name==="clearable")continue;
      if(this.hasAttribute(name))input.setAttribute(name,this.getAttribute(name)??"");
    }
    input.dataset.aryaType=type;
    if(this.hasAttribute("digits"))input.dataset.aryaDigitMode=this.getAttribute("digits");
    if(this.hasAttribute("dir"))input.dataset.aryaDir=this.getAttribute("dir");
    if(this.hasAttribute("clearable"))input.__aryaTextboxClearable=this.getAttribute("clearable")!=="false";
    this._input=input;
    this.append(input);
    this._api=init(input,{type,clearable:this.getAttribute("clearable")!=="false"});
    for(const [name,value] of Object.entries(this._pending))this.setControlProperty(name,value);
    if(this.hasAttribute("value"))this.value=this.getAttribute("value");
    queueMicrotask(()=>this.dispatchEvent(new CustomEvent("arya-ready",{bubbles:true,detail:{tag:this.localName}})));
  }
  attributeChangedCallback(name,oldValue,newValue){
    if(oldValue===newValue||!this._input)return;
    if(name==="value"){if(newValue!==null)this.value=newValue;return;}
    if(name==="type"){this._api?.update({type:newValue||"text"});return;}
    if(name==="digits"){if(newValue)this._api?.setDigitMode(newValue);return;}
    if(name==="dir"){if(newValue)this._api?.update({dir:newValue});return;}
    if(name==="clearable"){this._api?.update({clearable:newValue!=="false"});return;}
    if(newValue===null)this._input.removeAttribute(name);else this._input.setAttribute(name,newValue);
    if(name==="required"||name==="disabled"||name==="readonly")this._api?.update({required:this._input.required,disabled:this._input.disabled,readOnly:this._input.readOnly});
  }
  get value(){return this._api?.value??this.getAttribute("value")??"";}
  set value(value){if(this._api)this._api.set(value);else{this._pending.value=value;if(value===null||value===undefined)this.removeAttribute("value");else this.setAttribute("value",String(value));}}
  get type(){return this._api?.type??this.getAttribute("type")??"text";}
  set type(value){this.setControlProperty("type",value);}
  get inputElement(){return this._input;}
  focus(){this._input?.focus();}
  validate(){return this._api?.validate()??false;}
  parse(){return this._api?.parse()??null;}
  update(properties){this._api?.update(properties);return this;}
  setControlProperty(name,value){
    if(!this._input){this._pending[name]=value;return;}
    if(name==="value"){this.value=value;return;}
    if(name==="type"){this.setAttribute("type",String(value));return;}
    if(name==="digits"){this.setAttribute("digits",String(value));return;}
    if(name==="clearable"){this.setAttribute("clearable",String(!!value));return;}
    if(name==="required"||name==="disabled"||name==="readOnly"){this._api?.update({[name]:!!value});return;}
    if(name==="placeholder"){this._input.placeholder=String(value??"");return;}
    if(name==="dir"){this._api?.update({dir:String(value)});return;}
    if(name==="maxLength"){this._api?.update({maxLength:value});return;}
    throw new TypeError("خاصیت TextBox پشتیبانی نمی‌شود: "+name);
  }
}
if(!customElements.get("arya-textbox"))customElements.define("arya-textbox",AryaTextBoxElement);

window.AryaTextBox=Object.freeze({textbox:textboxApi,text:textboxApi,version:"1.0.0"});
const api=window.AryaControls=window.AryaControls||{};
if(!Object.isFrozen(api)){api.textbox=textboxApi;api.text=textboxApi;}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>scan(),{once:true});else scan();
new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(n=>{if(n.nodeType===1)scan(n)}))).observe(document.documentElement,{childList:true,subtree:true});
})();