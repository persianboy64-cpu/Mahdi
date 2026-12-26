/* وضعیت: مرحله دوم؛ هسته مستقل و بسته توزیعی همگام هستند؛ سازنده دکمه‌ها فقط در ModernControlsCore نگهداری می‌شود. تغییر بعدی نیازمند تأیید صریح مالک پروژه است. */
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
})()