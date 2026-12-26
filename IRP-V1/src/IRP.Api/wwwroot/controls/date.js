/* وضعیت: ماژول تقویم شمسی؛ قواعد تاریخ مستقل از نمایش دکمه عملیاتی است. تغییر بعدی فقط با تأیید مالک پروژه. */
/* وضعیت: ماژول تخصصی تقویم شمسی؛ قواعد تاریخ مستقل از نمایش دکمه است. تغییر بعدی فقط با تأیید مالک پروژه. */
/* وضعیت: DatePicker مستقل؛ parser واحد تاریخ شمسی و همگام‌سازی توکن‌های پوسته با Popup تقویم خارج از بدنه میزبان فعال است. تغییر بعدی نیازمند تأیید مالک پروژه است. */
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
   else if(a.length===3){if(a[0].length===4){y=+a[0];m=+a[1];d=+a[2]}else{d=+a[0];m=+a[1];y=a[2].length===2?1400+Number(a[2]):+a[2]}}
   else return null;
  }
  return isoFromJalali(y,m,d);
 }
 window.AryaControlsDateParser=Object.freeze({parse:parseBuiltin});
 const builtinAdapter={parse:parseBuiltin,format(iso){const p=jalaliFromIso(iso);return p?[p.year,p.month,p.day].map(x=>String(x).padStart(2,"0")).join("/"):""},commit(input){const raw=String(input.value||"").trim(),hidden=findHidden(input);if(!raw){input.setCustomValidity("");if(hidden&&hidden.value){hidden.value="";dispatch(hidden,"change")}return true}const iso=parseBuiltin(raw);if(!iso){input.setCustomValidity("تاریخ معتبر نیست؛ نمونه: ۱۴۰۵/۰۱/۰۱");return false}input.setCustomValidity("");input.value=this.format(iso);if(hidden&&hidden.value!==iso){hidden.value=iso;dispatch(hidden,"change")}return true},step(input,delta){const hidden=findHidden(input),iso=parseBuiltin(input.value)||hidden?.value,date=iso&&fromIso(iso);if(!date)return null;date.setUTCDate(date.getUTCDate()+delta);const next=utcIso(date);if(hidden&&hidden.value!==next){hidden.value=next;dispatch(hidden,"change")}return this.format(next)}};
 function adapter(){return context.getDateAdapter?.()||builtinAdapter}
 function findHidden(input){const key=input.dataset.dateKey;if(!key)return null;return [...document.querySelectorAll("[data-date-value]")].find(x=>x.dataset.dateValue===key)||null}
 function monthStart(year,month){return isoFromJalali(year,month,1)}
 function monthMove(anchor,delta){const p=jalaliFromIso(anchor);if(!p)return anchor;let y=p.year,m=p.month+delta;if(m<1){m=12;y--}else if(m>12){m=1;y++}return monthStart(y,m)||anchor}
 function makeButton(text,className,label){const b=document.createElement("button");b.type="button";b.className=className;b.textContent=text;if(label)b.setAttribute("aria-label",label);b.setAttribute("data-arya-internal","true");return b}
 function enhanceDate(input){
  const textEnhanced=input.getAttribute(mark)==="text";
  if(instances.has(input)||(input.hasAttribute(mark)&&!textEnhanced))return;
  const isDateTimeKind=input.dataset.aryaInputKind==="datetime";
  const usesDateBehavior=input.dataset.aryaInputKind==="date"||!input.dataset.aryaInputKind;
  const showActionButton=input.dataset.aryaShowActionButton==null?!input.dataset.aryaInputKind:input.dataset.aryaShowActionButton==="true";
  const showClearButton=input.dataset.aryaShowClearButton!=="false";
  const actionKind=String(input.dataset.aryaActionButtonKind||(input.dataset.aryaInputKind?"none":"date-picker")).toLowerCase();
  if(!textEnhanced)input.setAttribute(mark,"date");if(usesDateBehavior){input.setAttribute("autocomplete","off");input.setAttribute("inputmode","numeric");input.setAttribute("placeholder",input.getAttribute("placeholder")||"۱۴۰۵/۰۱/۰۱");input.maxLength=10;}
  const host=input.parentElement;if(!host)return;
  const existingMessage=textEnhanced&&host.nextElementSibling?.classList.contains("arya-field-message")?host.nextElementSibling:null;
  const message=existingMessage||attachMessage(host);
  const clear=textEnhanced?host.querySelector(".arya-clear"):showClearButton?createClearButton("خالی کردن تاریخ","overlay-left"):null;if(clear&&!clear.parentElement)host.appendChild(clear);
  const externalButton=host.querySelector(".date-open-btn"),textAction=textEnhanced?host.querySelector(".arya-text-action"):null;
  if(!externalButton&&!textEnhanced)host.classList.add("arya-date-host");
  const ownButton=externalButton||textAction?null:actionKind==="none"?null:makeButton(actionKind==="date-picker"?"▦":actionKind==="add"?"+":"⋯","arya-date-trigger","عملیات");
  const dateTrigger=externalButton||textAction||ownButton;if(dateTrigger){dateTrigger.disabled=input.disabled||input.readOnly;dateTrigger.hidden=!showActionButton;if(ownButton)host.appendChild(ownButton);if(actionKind!=="date-picker")dateTrigger.addEventListener("click",()=>input.dispatchEvent(new CustomEvent("arya:action-button",{bubbles:true,detail:{kind:actionKind,value:input.value,control:input}})));}
  let popup=null,anchorIso=null;
  const hidden=()=>findHidden(input);
  const selectedIso=()=>adapter().parse(isDateTimeKind?String(input.value||"").split(/[ T]/)[0]:input.value)||hidden()?.value||null;
  const syncClear=()=>{if(clear){clear.hidden=!showClearButton||!input.value||input.disabled;clear.disabled=input.disabled||input.readOnly}if(dateTrigger){dateTrigger.disabled=input.disabled||input.readOnly;dateTrigger.hidden=!showActionButton}};
  let validationRequested=false;
  const validate=(force=false)=>{
   if(!usesDateBehavior)return true;
   if(force)validationRequested=true;
   if(!validationRequested){input.setCustomValidity("");input.setAttribute("aria-invalid","false");host.classList.remove("arya-invalid");message.textContent="";return true;}
   const value=String(input.value||"").trim(),a=adapter();let valid=!value||!!a.parse(value);
   const error=input.required&&!value?"تاریخ الزامی است":value&&!valid?"تاریخ معتبر نیست؛ نمونه: ۱۴۰۵/۰۱/۰۱":"";
   input.setCustomValidity(error);input.setAttribute("aria-invalid",String(!!error));host.classList.toggle("arya-invalid",!!error);message.textContent=error;return !error;
  };
  const commit=()=>{if(!usesDateBehavior)return true;validationRequested=true;const ok=adapter().commit(input);validate();syncClear();return ok};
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
   window.AryaControlsCore?.syncControlTheme?.(input,popup);
   anchorIso=selectedIso()||localIso();render();popup.hidden=false;position();
  };
  const select=iso=>{
   validationRequested=true;
   const a=adapter(),h=hidden();
   if(h&&h.value!==iso){h.value=iso;dispatch(h,"change")}
   const formatted=showDigits(iso?a.format(iso):"",input);const currentTime=isDateTimeKind?(String(input.value||"").match(/(?:^|[ T])(\d{2}:\d{2})$/)?.[1]||"00:00"):"";input.value=isDateTimeKind?formatted+" "+currentTime:formatted;input.setCustomValidity("");dispatch(input,"input");dispatch(input,"change");validate();syncClear();close();input.value=showDigits(input.value,input);
  };
  const clearValue=()=>{validationRequested=true;const h=hidden();if(h&&h.value){h.value="";dispatch(h,"change")}input.value="";input.setCustomValidity("");dispatch(input,"input");dispatch(input,"change");validate();syncClear();input.focus()};
  if(clear&&!textEnhanced){clear.addEventListener("mousedown",e=>e.preventDefault());clear.addEventListener("click",clearValue);}
  const preventPickerFocus=e=>e.preventDefault();[ownButton,externalButton].filter(Boolean).forEach(button=>["pointerdown","mousedown"].forEach(type=>button.addEventListener(type,preventPickerFocus,{passive:false})));if(dateTrigger&&actionKind==="date-picker")dateTrigger.addEventListener("click",open);
  input.addEventListener("input",()=>{if(usesDateBehavior){validationRequested=true;if(input.getAttribute("aria-invalid")==="true")validate()}syncClear()});
  input.addEventListener("change",()=>{if(usesDateBehavior){commit();input.value=showDigits(input.value,input)}});input.addEventListener("blur",()=>{if(usesDateBehavior){commit();input.value=showDigits(input.value,input)}});input.addEventListener("focus",()=>{if(usesDateBehavior)input.value=latin(input.value)});
  input.addEventListener("keydown",event=>{
   if(event.key==="Escape"){close();return}
   if(usesDateBehavior&&(event.key==="ArrowUp"||event.key==="ArrowDown")){
    const a=adapter(),next=typeof a.step==="function"?a.step(input,event.key==="ArrowUp"?1:-1):null;
    if(next){input.value=next;dispatch(input,"input");dispatch(input,"change");validate();syncClear();event.preventDefault()}
   }else if(event.key==="F4"||event.altKey&&event.key==="ArrowDown"){open();event.preventDefault()}
  });
  document.addEventListener("pointerdown",event=>{if(popup&&!popup.hidden&&!popup.contains(event.target)&&event.target!==ownButton)close()});
  document.addEventListener("keydown",event=>{if(event.key==="Escape")close()});
  window.addEventListener("resize",position);window.addEventListener("scroll",position,true);
  window.visualViewport?.addEventListener("resize",position);window.visualViewport?.addEventListener("scroll",position);
  if(usesDateBehavior){input.addEventListener("invalid",()=>{validationRequested=true;validate()});
  input.form?.addEventListener("submit",()=>{validationRequested=true;validate()},true);}
  input.form?.addEventListener("reset",()=>setTimeout(()=>{close();if(usesDateBehavior){validationRequested=false;input.setCustomValidity("");input.setAttribute("aria-invalid","false");host.classList.remove("arya-invalid");message.textContent=""}syncClear()},0));
  syncClear();if(usesDateBehavior){input.setAttribute("aria-invalid","false");input.value=showDigits(input.value,input);}
  instances.set(input,{open,close,validate,commit});input.dataset.aryaDatePickerAttached="true";
 }
 return enhanceDate;
};
})();