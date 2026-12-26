/* وضعیت: آداپتور سازگاری آریا با کتابخانه مستقل ModernControls.Web؛ APIهای قدیمی و توکن‌های محلی پوسته را به کتابخانه نگاشت می‌کند. هر تغییر بعدی نیازمند تأیید صریح مالک است. */
(()=>{
"use strict";
const Core=window.ModernControlsCore;
const Controls=window.ModernControls;
if(!Core||!Controls)throw new Error("کتابخانه مستقل کنترل‌های مدرن بارگذاری نشده است.");
const createClearButton=Core.createClearButton;
const attachMessage=Core.attachMessage;
window.AryaControlsCore=Object.freeze({
 ...Core,
 createClearButton(...args){const element=createClearButton(...args);element.classList.add("arya-clear");return element;},
 attachMessage(host){const element=attachMessage(host);element.classList.add("arya-field-message");return element;}
});
window.AryaModernControls=Controls;
window.AryaModernControlsV2=Object.freeze({refresh:root=>Controls.refresh(root),version:Controls.version});
window.AryaControls=window.AryaControls||{};
if(window.AryaDateAdapter)Controls.configureDate(window.AryaDateAdapter);
const themeNames=["bg","ink","border","soft","muted","accent","on-accent","error","success"];
const themeHosts=".mc-modern-combo,.mc-modern-listbox,.mc-modern-date,.mc-modern-time";
const bridgeLocalTheme=element=>{
 if(!element||element.nodeType!==1||!element.matches(themeHosts))return;
 const computed=getComputedStyle(element),root=getComputedStyle(document.documentElement);
 themeNames.forEach(name=>{
  const source="--arya-control-"+name,target="--mc-control-"+name;
  const local=computed.getPropertyValue(source).trim(),base=root.getPropertyValue(source).trim(),current=element.style.getPropertyValue(target).trim();
  if(local&&local!==base){if(current!==local)element.style.setProperty(target,local);}
  else if(current)element.style.removeProperty(target);
 });
};
document.querySelectorAll(themeHosts).forEach(bridgeLocalTheme);
const themeObserver=new MutationObserver(records=>{
 records.forEach(record=>{
  if(record.type==="attributes"){
   if(record.attributeName==="data-theme"&&(record.target===document.documentElement||record.target===document.body))document.querySelectorAll(themeHosts).forEach(bridgeLocalTheme);
   else bridgeLocalTheme(record.target);
  }
  record.addedNodes?.forEach(node=>{
   if(node.nodeType!==1)return;
   if(node.matches(themeHosts))bridgeLocalTheme(node);
   node.querySelectorAll?.(themeHosts).forEach(bridgeLocalTheme);
  });
 });
});
themeObserver.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:["style","data-theme"]});
})();