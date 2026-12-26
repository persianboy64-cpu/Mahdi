/* وضعیت: قرارداد InputKind شامل Currency، Percentage، DateTime و دکمه عملیاتی TextBox نهایی؛ تغییر بعدی فقط با تأیید مالک پروژه. تاریخ: ۱۴۰۵/۱۰/۰۵ */
/* وضعیت: ماژول مستقل TextBox آریا؛ API عمومی init/get/set/destroy و انتخاب مستقل ارقام فارسی/لاتین برای هر ورودی. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(function(){"use strict";const Core=window.AryaControlsCore;if(!Core)throw new Error("هسته مشترک کنترل‌های آریا بارگذاری نشده است.");const mark="data-arya-modern",textTypes=new Set(["text","number","email","tel","search","date","url","password"]),instances=new WeakMap(),destroyed=new WeakSet();const dispatch=(el,type)=>el.dispatchEvent(new Event(type,{bubbles:true}));function validNationalCode(value){const code=Core.normalizeDigits(value).replace(/\D/g,"");if(!/^\d{10}$/.test(code)||/^(\d)\1{9}$/.test(code))return false;let sum=0;for(let i=0;i<9;i++)sum+=Number(code[i])*(10-i);const r=sum%11;return Number(code[9])===(r<2?r:11-r)}function jalaliDateIsValid(value){const m=String(value||"").match(/^(1[34]\d{2})\/(\d{1,2})\/(\d{1,2})$/);if(!m)return false;const [y,mo,d]=m.slice(1).map(Number);if(mo<1||mo>12||d<1||d>(mo<=6?31:30))return false;try{const fmt=new Intl.DateTimeFormat("en-US-u-ca-persian",{year:"numeric",month:"numeric",day:"numeric"}),base=new Date(y+621,2,20,12);for(let n=-3;n<=3;n++){const date=new Date(base);date.setDate(date.getDate()+n);const p={};fmt.formatToParts(date).forEach(x=>p[x.type]=Number(x.value));if(p.year===y&&p.month===mo&&p.day===d)return true}}catch{}return false}
function formatJalaliDateTime(value){
 const d=Core.normalizeDigits(value).replace(/\D/g,"").slice(0,12);
 let out=d.slice(0,4);
 if(d.length>4)out+="/"+d.slice(4,6);
 if(d.length>6)out+="/"+d.slice(6,8);
 if(d.length>8)out+=" "+d.slice(8,10);
 if(d.length>10)out+=":"+d.slice(10,12);
 return out;
}
function init(el, options={}){
 destroyed.delete(el);
 if(instances.has(el))return instances.get(el);
 if(el.hasAttribute(mark)||el.hasAttribute("data-arya-internal")||el.matches(".date-display")||el.type==="time"||el.type==="date"||["date","time"].includes(String(el.dataset.aryaInputKind||"").toLowerCase())||el.type==="hidden"||el.type==="file"||el.type==="checkbox"||el.type==="radio"||el.type==="submit"||el.type==="button"||el.type==="range"||el.type==="color")return null;
 if(!textTypes.has((el.type||"text").toLowerCase())&&!el.matches("textarea"))return null;
 const originalAttributes=Array.from(el.attributes,x=>[x.name,x.value]);
 const controller=new AbortController();
 const listen=(target,type,handler,opts={})=>target.addEventListener(type,handler,{...opts,signal:controller.signal});
 el.setAttribute(mark,"text");
 const inferred=el.matches("textarea")?"text":el.type==="number"?(el.step==="1"?"integer":"decimal"):(el.type||"text");
 const aliases={int:"integer",number:"decimal",dec:"decimal",nat:"nationalcode",nationalcode:"nationalcode",mail:"email",currency:"money",percentage:"decimal",tel:"phone"};
 const requestedKind=String(options.inputKind||el.dataset.aryaInputKind||options.mode||el.dataset.aryaMode||inferred).toLowerCase();
 const mode=aliases[requestedKind]||requestedKind;el.dataset.aryaInputKind=requestedKind;
 const nativeType=(el.type||"text").toLowerCase();
 if(["number","search","email","tel","url"].includes(nativeType)){el.dataset.aryaOriginalType=nativeType;el.type="text";}if(mode==="password")el.type="password";
 el.dataset.aryaResolvedMode=mode;
 if(mode==="integer"||mode==="nationalcode"||mode==="mobile")el.setAttribute("inputmode","numeric");
 else if(mode==="decimal"||mode==="money")el.setAttribute("inputmode","decimal");
 else if(mode==="datetime")el.setAttribute("inputmode","numeric");
 else if(nativeType==="tel"||mode==="tel"||mode==="phone"||mode==="mobile")el.setAttribute("inputmode","tel");
 else if(nativeType==="search"||mode==="search")el.setAttribute("inputmode","search");
 else if(nativeType==="email"||mode==="email")el.setAttribute("inputmode","email");
 if(mode!=="text"&&!el.classList.contains("ltr"))el.classList.add("ltr");
 const host=document.createElement("span");host.className="arya-modern-field";
 el.parentNode.insertBefore(host,el);host.appendChild(el);const message=Core.attachMessage(host);
 const showClearButton=options.showClearButton!==undefined?!!options.showClearButton:el.dataset.aryaShowClearButton!=="false";
 const clear=showClearButton?Core.createClearButton(options.clearLabel||"پاک کردن"):null;if(clear)host.appendChild(clear);
 const actionKind=String(options.actionButtonKind||el.dataset.aryaActionButtonKind||"none").toLowerCase();
 const showActionButton=options.showActionButton!==undefined?!!options.showActionButton:el.dataset.aryaShowActionButton==="true";
 el.dataset.aryaActionButtonKind=actionKind;el.dataset.aryaShowActionButton=String(showActionButton);el.dataset.aryaShowClearButton=String(showClearButton);
 const action=showActionButton&&actionKind!=="none"?document.createElement("button"):null;
 if(action){action.type="button";action.className="arya-text-action";action.textContent=actionKind==="add"?"+":actionKind==="date-picker"?"▦":actionKind==="time-picker"?"◷":"⋯";action.title=options.actionLabel||"عملیات";action.setAttribute("aria-label",action.title);action.setAttribute("data-arya-internal","true");host.insertBefore(action,el)}
 const add=el.hasAttribute("data-arya-add")?document.createElement("button"):null;
 if(add){add.type="button";add.className="arya-text-add";add.textContent="+";add.title=options.addLabel||el.dataset.aryaAddLabel||"افزودن";add.setAttribute("aria-label",options.addLabel||el.dataset.aryaAddLabel||"افزودن");add.setAttribute("data-arya-internal","true");host.appendChild(add);listen(add,"mousedown",e=>e.preventDefault());listen(add,"click",()=>{if(!add.disabled)el.dispatchEvent(new CustomEvent("arya:add",{bubbles:true,detail:{value:el.value,control:el}}))})}
 const latin=value=>Core.normalizeDigits(value);const digitMode=()=>el.dataset.aryaDigitMode||options.digitMode||(mode==="text"?"preserve":"en");const displayDigits=value=>digitMode()==="preserve"?String(value??""):Core.formatDigits(value,digitMode());
 const digits=value=>latin(value).replace(/\D/g,"");
 const setValue=value=>{
  const pos=el.selectionStart;
  el.value=value;
  if(typeof pos==="number"&&document.activeElement===el){const next=Math.min(value.length,pos);try{el.setSelectionRange(next,next)}catch{}}
 };
 const formatInput=()=>{
  if(["text","email","password","url"].includes(mode))return;
  const raw=latin(el.value);
  if(mode==="nationalcode")setValue(digits(raw).slice(0,10));
  else if(mode==="mobile")setValue(digits(raw).slice(0,11));
  else if(mode==="integer"&&el.type!=="number")setValue(raw.replace(/[^\d-]/g,"").replace(/(?!^)-/g,""));
  else if(["decimal","phone"].includes(mode)&&el.type!=="number")setValue(mode==="phone"?digits(raw).slice(0,11):raw.replace(/[٫/]/g,".").replace(/[^\d.-]/g,"").replace(/(?!^)-/g,"").replace(/(\..*)\./g,"$1"));
  else if(mode==="money"){const normalized=Core.normalizeDigits(raw).replace(/[^\d.-]/g,"").replace(/(?!^)-/g,"");const parts=normalized.split(".");const integer=parts[0].replace(/\B(?=(\d{3})+(?!\d))/g,",");setValue(integer+(parts.length>1?"."+parts[1].slice(0,2):""));}
  else if(mode==="datetime"){const at=el.selectionStart,digitAt=digits(raw.slice(0,at||0)).length,next=formatJalaliDateTime(raw);setValue(next);if(typeof at==="number"&&document.activeElement===el){const caret=digitAt+(digitAt>4?1:0)+(digitAt>6?1:0)+(digitAt>8?1:0)+(digitAt>10?1:0);try{el.setSelectionRange(Math.min(caret,next.length),Math.min(caret,next.length))}catch{}}}
  else if(mode==="date"){const d=digits(raw).slice(0,8);setValue(d.length>6?d.slice(0,4)+"/"+d.slice(4,6)+"/"+d.slice(6):d.length>4?d.slice(0,4)+"/"+d.slice(4):d)}
  else if(mode==="time"){const d=digits(raw).slice(0,4);setValue(d.length>2?d.slice(0,2)+":"+d.slice(2):d)}
 };
 const refresh=()=>{host.classList.toggle("has-value",!!el.value&&!el.readOnly&&!el.disabled);if(clear){clear.hidden=!el.value||el.disabled;clear.disabled=el.disabled||el.readOnly}if(add)add.disabled=el.disabled||el.readOnly||!el.value.trim();if(action)action.disabled=el.disabled||el.readOnly;};
 const originalTitle=el.getAttribute("title");
 const stepMismatch=()=>{if(!["integer","decimal"].includes(mode))return false;const raw=el.getAttribute("step");const step=raw==="any"?0:Number(raw||(el.dataset.aryaOriginalType==="number"?"1":"0"));if(!(step>0))return false;const base=el.hasAttribute("min")?Number(el.getAttribute("min")):0;const value=Number(Core.normalizeDigits(el.value||"").replace(/,/g,""));const ratio=(value-base)/step;return Number.isFinite(ratio)&&Math.abs(ratio-Math.round(ratio))>1e-7};
 const validate=()=>{
  const v=latin(el.value||"").trim();let error="";
  if(el.required&&!v)error="این فیلد الزامی است";
  else if(mode==="nationalcode"&&v&&!validNationalCode(v))error="کد ملی نادرست است";
  else if(mode==="mobile"&&v&&!/^09\d{9}$/.test(v))error="شماره موبایل نادرست است";
  else if(mode==="phone"&&v&&!/^0\d{9,10}$/.test(v))error="شماره تلفن نادرست است";
  else if(mode==="integer"&&v&&!/^-?\d+$/.test(v))error="عدد صحیح نادرست است";
  else if(mode==="decimal"&&v&&!/^-?\d+(?:[.,]\d+)?$/.test(v))error="عدد اعشاری نادرست است";
  else if(mode==="money"&&v&&!/^-?\d+(?:[.,]\d+)?$/.test(v.replace(/,/g,"")))error="مبلغ نادرست است";
  else if(["integer","decimal","money"].includes(mode)&&v&&Number(Core.normalizeDigits(v).replace(/,/g,""))<Number(el.min||"-Infinity"))error="مقدار کمتر از حداقل مجاز است";
  else if(["integer","decimal","money"].includes(mode)&&v&&el.max!==""&&Number(Core.normalizeDigits(v).replace(/,/g,""))>Number(el.max))error="مقدار بیشتر از حداکثر مجاز است";
  else if(v&&stepMismatch())error="مقدار با گام مجاز مطابقت ندارد";
  else if(mode==="date"&&v&&!jalaliDateIsValid(v))error="تاریخ شمسی نادرست است";
  else if(mode==="time"&&v&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(v))error="ساعت نادرست است";
  else if(mode==="datetime"&&v){const m=v.match(/^(\d{4}\/\d{2}\/\d{2})\s+(\d{2}):(\d{2})$/);if(!m||!jalaliDateIsValid(m[1])||Number(m[2])>23||Number(m[3])>59)error="تاریخ و ساعت نادرست است";}
  else if((mode==="email"||el.type==="email")&&v&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v))error="ایمیل نادرست است";
  else if(mode==="url"&&v&&!/^(https?:\/\/)?[\w.-]+\.[A-Za-z]{2,}([/?#].*)?$/.test(v))error="نشانی اینترنتی نادرست است";
  host.classList.toggle("arya-invalid",!!error);message.textContent=error;el.setAttribute("aria-invalid",String(!!error));el.setCustomValidity(error);
  if(error)el.title=error;else if(originalTitle!==null)el.title=originalTitle;else el.removeAttribute("title");
  return !error;
 };
 listen(el,"input",()=>{formatInput();refresh();if(el.getAttribute("aria-invalid")==="true")validate()});
 listen(el,"change",()=>{refresh();validate()});
 listen(el,"blur",()=>{if(mode==="money"&&el.value)el.value=digits(el.value).replace(/\B(?=(\d{3})+(?!\d))/g,",");validate();el.value=displayDigits(el.value);refresh()});listen(el,"focus",()=>{el.value=latin(el.value);refresh()});
 listen(el,"focus",refresh);
 if(clear)listen(clear,"click",()=>{el.value="";dispatch(el,"input");dispatch(el,"change");validate();el.focus();refresh()});
 if(action)listen(action,"click",()=>{const detail={kind:actionKind,value:el.value,control:el};el.dispatchEvent(new CustomEvent("arya:action-button",{bubbles:true,detail}));if(actionKind==="add")el.dispatchEvent(new CustomEvent("arya:add",{bubbles:true,detail}))});
 formatInput();
 el.value=displayDigits(el.value);
 refresh();
 const instance={get inputKind(){return requestedKind;},get actionButtonKind(){return actionKind;},get showActionButton(){return showActionButton;},get showClearButton(){return showClearButton;},get(){return mode==="text"?el.value:latin(el.value);},set(value){el.value=mode==="text"?String(value??""):latin(String(value??""));formatInput();el.value=displayDigits(el.value);refresh();validate();dispatch(el,"input");dispatch(el,"change");return latin(el.value);},setDigitMode(value){if(value!=="fa"&&value!=="en")throw TypeError("digitMode must be fa or en");el.dataset.aryaDigitMode=value;el.value=displayDigits(latin(el.value));return value;},destroy(){destroyed.add(el);controller.abort();host.replaceWith(el);message.remove();for(const n of [...el.getAttributeNames()])el.removeAttribute(n);for(const [n,v] of originalAttributes)el.setAttribute(n,v);instances.delete(el);}};
 instances.set(el,instance);return instance;
}
function get(el){return instances.get(el)?.get()??(el?el.value:undefined)}function set(el,value){const x=instances.get(el);if(x)return x.set(value);if(el)el.value=String(value??"");return el?.value}function destroy(el){instances.get(el)?.destroy()}window.AryaControls=window.AryaControls||{};window.AryaControls.text=Object.freeze({init,get,set,destroy});const selector='input:not([data-arya-modern]):not([data-arya-internal]),textarea:not([data-arya-modern]):not([data-arya-internal])';function scan(root=document){if(root.matches?.(selector)&&!destroyed.has(root))init(root);root.querySelectorAll?.(selector).forEach(el=>{if(!destroyed.has(el))init(el)})}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>scan(),{once:true});else scan();new MutationObserver(rs=>rs.forEach(r=>r.addedNodes.forEach(n=>{if(n.nodeType===1)scan(n)}))).observe(document.documentElement,{childList:true,subtree:true})})();