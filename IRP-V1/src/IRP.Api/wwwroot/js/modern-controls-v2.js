/* وضعیت: رجیستری باندل کنترل‌های آریا؛ باید با ماژول‌های controls همگام بماند. تغییر بعدی فقط با تأیید مالک پروژه. */
/* وضعیت: باندل رجیستری کنترل‌های آریا؛ با ماژول‌های controls همگام نگه داشته شود. تغییر بعدی فقط با تأیید مالک پروژه. */
/* وضعیت: هماهنگ‌کننده رجیستری کنترل‌های مستقل؛ هیچ enhancer موازی وجود ندارد و رفتار Popup در ماژول Combo مدیریت می‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(()=>{
"use strict";
const mark="data-arya-modern";
const dispatch=(el,type)=>el.dispatchEvent(new Event(type,{bubbles:true}));
const Core=window.AryaControlsCore;if(!Core)throw new Error("هسته مشترک کنترل‌های آریا بارگذاری نشده است.");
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

/* وضعیت: هسته مرکزی کنترل‌های آریا؛ تمام فرم‌ها فقط از این رجیستری استفاده می‌کنند.
   تغییر پیاده‌سازی هر کنترل باید فقط در ماژول متناظر همین فایل انجام شود. */
const controlModules=new Map();
function registerControl(name,selector,enhance){
 if(!name||typeof selector!=="string"||typeof enhance!=="function")throw new TypeError("تعریف ماژول کنترل نامعتبر است");
 controlModules.set(name,{selector,enhance});
}


let configuredListProvider=null,configuredDateAdapter=window.AryaDateAdapter||null;
const controlContext={mark,dispatch,Core,createClearButton,attachMessage,latinDigits,normalizeControlText,scoreControlOption,getListProvider:()=>configuredListProvider,getDateAdapter:()=>configuredDateAdapter};
const modules=window.AryaControlModules||{};
for(const name of ["combo","listbox","date","time"])if(typeof modules[name]!=="function")throw new Error("ماژول مستقل کنترل "+name+" بارگذاری نشده است.");
registerControl("combo",'select:not([multiple]):not([data-arya-listbox]):not([data-arya-modern]):not([data-arya-internal])',modules.combo(controlContext));
registerControl("listbox",'select[multiple]:not([data-arya-modern]):not([data-arya-internal]),select[data-arya-listbox]:not([data-arya-modern]):not([data-arya-internal])',modules.listbox(controlContext));
/* وضعیت: کنترل زمان مرکزی؛ ستون‌های ساعت/دقیقه/ثانیه از چپ به راست، با برچسب فارسی و حفظ ثانیه‌ها. تغییر بعدی نیازمند تأیید مالک پروژه است.
   تاریخ از موتور تقویم تنظیمات فعلی آریا استفاده می‌کند؛ ساعت از کنترل ساعت مشترک همین ماژول. */
registerControl("date",'.date-display:not([data-arya-internal]),input[data-arya-input-kind="date"]:not([data-arya-internal]),input[data-arya-action-button-kind="date-picker"]:not([data-arya-internal])',modules.date(controlContext));
registerControl("time",'input[type=time]:not([data-arya-internal]),input[data-arya-input-kind="time"]:not([data-arya-internal]),input[data-arya-action-button-kind="time-picker"]:not([data-arya-internal])',modules.time(controlContext));

/* وضعیت: ثبت کنترل‌های Button، Checkbox، Radio و File از ماژول‌های مستقل؛ رفتار موجود بدون تغییر حفظ شده است. */
for(const name of ["button","checkbox","radio","file"])if(typeof modules[name]!=="function")throw new Error("ماژول مستقل کنترل "+name+" بارگذاری نشده است.");
registerControl("button",'button:not([data-arya-modern]):not([data-arya-internal])',modules.button(controlContext));
registerControl("checkbox",'input[type="checkbox"]:not([data-arya-modern]):not([data-arya-internal])',modules.checkbox(controlContext));
registerControl("radio",'input[type="radio"]:not([data-arya-modern]):not([data-arya-internal])',modules.radio(controlContext));
registerControl("file",'input[type="file"]:not([data-arya-modern]):not([data-arya-internal])',modules.file(controlContext));

function scan(root=document){
 for(const module of controlModules.values())root.querySelectorAll(module.selector).forEach(module.enhance);
 if(root.matches?.("input,textarea,select,button,.date-display")&&!root.hasAttribute(mark)){
  for(const module of controlModules.values())if(root.matches(module.selector)){module.enhance(root);break}
 }
}
function configureInput(element,options={}){
 if(!element||!element.matches?.("input"))throw new TypeError("configureInput expects an input element.");
 const inputKind=String(options.inputKind||"text").trim().toLowerCase();
 const allowed=["text","integer","number","decimal","money","currency","percentage","email","phone","mobile","nationalcode","password","url","date","time","datetime"];
 if(!allowed.includes(inputKind))throw new TypeError("InputKind نامعتبر است: "+inputKind);
 const actionButtonKind=String(options.actionButtonKind||"none").trim().toLowerCase();
 const actions=["none","add","date-picker","time-picker","custom"];
 if(!actions.includes(actionButtonKind))throw new TypeError("ActionButtonKind نامعتبر است: "+actionButtonKind);
 if(element.dataset.aryaDatePickerAttached==="true"||element.dataset.aryaTimePickerAttached==="true"||(element.hasAttribute(mark)&&element.getAttribute(mark)!=="text"))throw new Error("کنترل قبلاً توسط ماژول تخصصی فعال شده است.");
 if(element.getAttribute(mark)==="text")window.AryaControls?.text?.destroy(element);
 element.dataset.aryaInputKind=inputKind;
 element.dataset.aryaShowActionButton=String(options.showActionButton===true);
 element.dataset.aryaActionButtonKind=actionButtonKind;
 element.dataset.aryaShowClearButton=String(options.showClearButton!==false);
 if(inputKind==="date"||inputKind==="time"||inputKind==="datetime")element.type="text";
 if(inputKind!=="date"&&inputKind!=="time")window.AryaControls?.text?.init(element,{...options,inputKind});
 scan(element);
 return element;
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>scan(),{once:true});else scan();
new MutationObserver(records=>records.forEach(r=>r.addedNodes.forEach(n=>{if(n.nodeType===1){if(n.matches?.("input,textarea,select,button,.date-display"))scan(n.parentNode||document);else scan(n)}}))).observe(document.documentElement,{childList:true,subtree:true});
window.AryaModernControls={refresh:scan,validate:el=>el?el.dispatchEvent(new Event("blur")):scan(),register:registerControl,configureInput,InputKind:Object.freeze({Text:"text",Integer:"integer",Number:"number",Decimal:"decimal",Money:"money",Currency:"currency",Percentage:"percentage",Email:"email",Phone:"phone",Mobile:"mobile",NationalCode:"nationalcode",Password:"password",Url:"url",Date:"date",Time:"time",DateTime:"datetime"}),ActionButtonKind:Object.freeze({None:"none",Add:"add",DatePicker:"date-picker",TimePicker:"time-picker",Custom:"custom"}),modules:()=>[...controlModules.keys()],get listProvider(){return configuredListProvider},configureLists(provider){configuredListProvider=provider;document.querySelectorAll('select[data-arya-modern="listbox"]').forEach(el=>dispatch(el,"arya:list-provider-ready"));return configuredListProvider},configureDate(adapter){if(adapter!==null&&(!adapter||typeof adapter.parse!=="function"||typeof adapter.commit!=="function"||typeof adapter.format!=="function"))throw new TypeError("Date adapter requires parse, format and commit methods.");configuredDateAdapter=adapter;return configuredDateAdapter},get dateAdapter(){return configuredDateAdapter},version:"2.4.1"};
})();
/* وضعیت: پل سازگاری API قدیمی فقط به اسکنر مرکزی ارجاع می‌دهد؛ enhancer موازی وجود ندارد و کلاس arya-v2-combo-field در ماژول‌های مستقل اعمال می‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است. */
window.AryaModernControlsV2 = Object.freeze({
 refresh: root => window.AryaModernControls?.refresh?.(root),
 version: "2.0.14"
});
