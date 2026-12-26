/* وضعیت: آداپتور سازگاری آریا با کتابخانه مستقل ModernControls.Web؛ هیچ کنترل موازی ایجاد نمی‌کند و فقط APIهای قدیمی را به کتابخانه ارجاع می‌دهد. هر تغییر بعدی نیازمند تأیید صریح مالک است. */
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
})();