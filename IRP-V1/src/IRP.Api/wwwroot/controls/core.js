/* وضعیت: هسته مشترک کنترل‌های آریا؛ ابزارهای پاک‌کردن، اعتبارسنجی، نرمال‌سازی و نمایش مستقل ارقام هر کنترل. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(function(){ "use strict";
const normalizeDigits=value=>String(value??"").replace(/[۰-۹٠-٩]/g,c=>{const n=c.charCodeAt(0);return String(n>=0x660&&n<=0x669?n-0x660:n-0x6f0)});
const toPersianDigits=value=>normalizeDigits(value).replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
const formatDigits=(value,mode="en")=>mode==="fa"?toPersianDigits(value):normalizeDigits(value);
function createClearButton(label="پاک کردن",placement="inline"){const b=document.createElement("button");b.type="button";b.className="arya-clear";b.textContent="×";b.title=label;b.setAttribute("aria-label",label);b.setAttribute("data-arya-internal","true");if(placement)b.dataset.aryaClearPlacement=placement;return b}
function attachMessage(host){const m=document.createElement("small");m.className="arya-field-message";m.setAttribute("aria-live","polite");host.after(m);return m}
window.AryaControlsCore=Object.freeze({createClearButton,attachMessage,normalizeDigits,toPersianDigits,formatDigits});
})();