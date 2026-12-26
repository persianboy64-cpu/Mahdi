/* وضعیت: رجیستری و قرارداد عمومی کنترل‌ها؛ تغییر بعدی فقط با تأیید مالک پروژه. */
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
for(const name of ["combo","listbox","date","time","input"])if(typeof modules[name]!=="function")throw new Error("ماژول مستقل کنترل "+name+" بارگذاری نشده است.");
registerControl("combo",'select:not([multiple]):not([data-mc-listbox]):not([data-mc-modern]):not([data-mc-internal])',modules.combo(controlContext));
registerControl("listbox",'select[multiple]:not([data-mc-modern]):not([data-mc-internal]),select[data-mc-listbox]:not([data-mc-modern]):not([data-mc-internal])',modules.listbox(controlContext));
/* وضعیت: کنترل زمان مرکزی؛ ستون‌های ساعت/دقیقه/ثانیه از چپ به راست، با برچسب فارسی و حفظ ثانیه‌ها. تغییر بعدی نیازمند تأیید مالک پروژه است.
   تاریخ از موتور تقویم تنظیمات فعلی مدرن استفاده می‌کند؛ ساعت از کنترل ساعت مشترک همین ماژول. */
registerControl("date",'.date-display:not([data-mc-modern]):not([data-mc-internal])',modules.date(controlContext));
registerControl("time",'input[type=time]:not([data-mc-modern]):not([data-mc-internal])',modules.time(controlContext));

/* وضعیت: ثبت کنترل‌های Button، Checkbox، Radio و File از ماژول‌های مستقل؛ رفتار موجود بدون تغییر حفظ شده است. */
for(const name of ["button","checkbox","radio","file"])if(typeof modules[name]!=="function")throw new Error("ماژول مستقل کنترل "+name+" بارگذاری نشده است.");
registerControl("button",'button:not([data-mc-modern]):not([data-mc-internal])',modules.button(controlContext));
registerControl("checkbox",'input[type="checkbox"]:not([data-mc-modern]):not([data-mc-internal])',modules.checkbox(controlContext));
registerControl("radio",'input[type="radio"]:not([data-mc-modern]):not([data-mc-internal])',modules.radio(controlContext));
registerControl("file",'input[type="file"]:not([data-mc-modern]):not([data-mc-internal])',modules.file(controlContext));
/* وضعیت: نوع ورودی پیش از ماژول‌های Picker فعال می‌شود تا DatePicker و TimePicker هسته ورودی را جایگزین نکنند. */
registerControl("typed-input",'input[data-mc-input-kind]:not([data-mc-input-kind="date"]):not([data-mc-input-kind="time"]):not([data-mc-modern]):not([data-mc-internal])',modules.input(controlContext));
registerControl("date-input",'input[data-mc-input-kind="date"]:not([data-mc-modern]):not([data-mc-internal]),input[data-mc-action-button-kind="date-picker"]:not([data-mc-internal])',modules.date(controlContext));
registerControl("time-input",'input[data-mc-input-kind="time"]:not([data-mc-modern]):not([data-mc-internal]),input[data-mc-action-button-kind="time-picker"]:not([data-mc-internal])',modules.time(controlContext));

function orderedModules(){return [...controlModules.entries()].sort(([a],[b])=>{const p=n=>n==="typed-input"?0:(n==="date-input"||n==="time-input"||n==="date"||n==="time")?2:1;return p(a)-p(b)}).map(([,module])=>module)}
function scan(root=document){
 for(const module of orderedModules())root.querySelectorAll(module.selector).forEach(module.enhance);
 if(root.matches?.("input,textarea,select,button,.date-display")&&!root.hasAttribute(mark)){
  for(const module of orderedModules())if(root.matches(module.selector)){module.enhance(root);break}
 }
}
function configureInput(element,options={}){
 if(!element||!element.matches?.("input"))throw new TypeError("configureInput expects an input element.");
 if(element.hasAttribute(mark))throw new Error("نوع ورودی باید پیش از فعال‌سازی کنترل تنظیم شود.");
 const inputKind=String(options.inputKind||"text").trim().toLowerCase();
 const allowed=["text","integer","number","decimal","money","currency","percentage","email","phone","mobile","national-code","password","url","date","time","datetime"];
 if(!allowed.includes(inputKind))throw new TypeError("InputKind نامعتبر است: "+inputKind);
 const actionButtonKind=String(options.actionButtonKind||"none").trim().toLowerCase();
 const actions=["none","add","date-picker","time-picker","custom"];
 if(!actions.includes(actionButtonKind))throw new TypeError("ActionButtonKind نامعتبر است: "+actionButtonKind);
 element.dataset.mcInputKind=inputKind;
 element.dataset.mcShowActionButton=String(options.showActionButton===true);
 element.dataset.mcActionButtonKind=actionButtonKind;
 element.dataset.mcShowClearButton=String(options.showClearButton!==false);
 if(inputKind==="date"||inputKind==="time")element.type="text";
 scan(element);
 return element;
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>scan(),{once:true});else scan();
new MutationObserver(records=>records.forEach(r=>r.addedNodes.forEach(n=>{if(n.nodeType===1){if(n.matches?.("input,textarea,select,button,.date-display"))scan(n.parentNode||document);else scan(n)}}))).observe(document.documentElement,{childList:true,subtree:true});
window.ModernControls={refresh:scan,validate:el=>el?el.dispatchEvent(new Event("blur")):scan(),register:registerControl,configureInput,InputKind:Object.freeze({Text:"text",Integer:"integer",Number:"number",Decimal:"decimal",Money:"money",Currency:"currency",Percentage:"percentage",Email:"email",Phone:"phone",Mobile:"mobile",NationalCode:"national-code",Password:"password",Url:"url",Date:"date",Time:"time",DateTime:"datetime"}),ActionButtonKind:Object.freeze({None:"none",Add:"add",DatePicker:"date-picker",TimePicker:"time-picker",Custom:"custom"}),modules:()=>[...controlModules.keys()],get listProvider(){return configuredListProvider},configureLists(provider){configuredListProvider=provider;document.querySelectorAll('select[data-mc-modern="listbox"]').forEach(el=>dispatch(el,"mc:list-provider-ready"));return configuredListProvider},configureDate(adapter){if(adapter!==null&&(!adapter||typeof adapter.parse!=="function"||typeof adapter.commit!=="function"||typeof adapter.format!=="function"))throw new TypeError("Date adapter requires parse, format and commit methods.");configuredDateAdapter=adapter;return configuredDateAdapter},get dateAdapter(){return configuredDateAdapter},version:"2.4.1"};
})();
/* وضعیت: پل سازگاری API قدیمی فقط به اسکنر مرکزی ارجاع می‌دهد؛ enhancer موازی وجود ندارد و کلاس mc-v2-combo-field در ماژول‌های مستقل اعمال می‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است. */
window.ModernControlsV2 = Object.freeze({
 refresh: root => window.ModernControls?.refresh?.(root),
 version: "2.0.13"
});
