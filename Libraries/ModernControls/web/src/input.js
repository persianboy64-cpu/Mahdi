/* وضعیت: ماژول نهایی رفتار ورودی متنی؛ نوع ورودی از دکمه عملیاتی مستقل است. تغییر بعدی فقط با تأیید صریح مالک پروژه مجاز است. */
(function(){
"use strict";
const modules=window.ModernControlModules=window.ModernControlModules||{};
modules.input=function(context){
 const {mark,Core,dispatch,attachMessage}=context;
 const digits=value=>Core.normalizeDigits(value);
 const kinds=new Set(["text","integer","number","decimal","money","currency","percentage","email","phone","mobile","national-code","password","url"]);
 const inputTypes={email:"email",phone:"tel",mobile:"tel",password:"password",url:"url"};
 const inputModes={integer:"numeric",number:"decimal",decimal:"decimal",money:"decimal",currency:"decimal",percentage:"decimal",phone:"tel",mobile:"tel","national-code":"numeric"};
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
  if(["integer","number"].includes(kind))return result.replace(/(?!^)-|[^\d-]/g,"");
  if(["decimal","money","currency","percentage"].includes(kind)){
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
   else if(kind==="url"&&!/^(https?:\/\/)?[\w.-]+\.[A-Za-z]{2,}([/?#].*)?$/.test(value))error="نشانی اینترنتی نادرست است";
   else if(kind==="mobile"&&!/^09\d{9}$/.test(value))error="شماره موبایل نادرست است";
   else if(kind==="phone"&&!/^0\d{9,10}$/.test(value))error="شماره تلفن نادرست است";
   else if(kind==="national-code"&&!nationalCodeValid(value))error="کد ملی نادرست است";
   else if(["integer","number"].includes(kind)&&! /^-?\d+$/.test(value))error="عدد صحیح نادرست است";
   else if(["decimal","money","currency","percentage"].includes(kind)&&! /^-?\d+(\.\d+)?$/.test(value))error="عدد نادرست است";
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
   const label=actionKind==="add"?"افزودن":actionKind==="custom"?"عملیات":"عملیات";
   action=Core.createActionButton({text:actionKind==="add"?"+":"⋯",label,title:label,className:"mc-input-action",role:actionKind});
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
   const next=clean(input.value,kind);if(next!==input.value){const at=input.selectionStart;input.value=next;input.setSelectionRange(Math.min(at,next.length),Math.min(at,next.length))}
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