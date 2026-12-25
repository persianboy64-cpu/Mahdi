/* وضعیت: هسته مشترک کنترل‌های آریا؛ ابزارهای پاک‌کردن، اعتبارسنجی، نرمال‌سازی ارقام و همگام‌سازی توکن پوسته برای Popupهای خارج از DOM میزبان. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(function(){ "use strict";
const normalizeDigits=value=>String(value??"").replace(/[۰-۹٠-٩]/g,c=>{const n=c.charCodeAt(0);return String(n>=0x660&&n<=0x669?n-0x660:n-0x6f0)});
const toPersianDigits=value=>normalizeDigits(value).replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
const formatDigits=(value,mode="en")=>mode==="fa"?toPersianDigits(value):normalizeDigits(value);
const controlThemeTokens=["--arya-control-bg","--arya-control-ink","--arya-control-border","--arya-control-soft","--arya-control-muted","--arya-control-accent","--arya-control-on-accent","--arya-control-error","--arya-control-success"];
function syncControlTheme(source,target){if(!target)return target;const origin=source&&source.nodeType===1?source:document.documentElement,computed=getComputedStyle(origin);controlThemeTokens.forEach(name=>{const value=computed.getPropertyValue(name).trim();if(value)target.style.setProperty(name,value)});target.dataset.aryaControlThemeSurface="true";target._aryaControlThemeSource=origin;return target}
function refreshControlThemeSurfaces(){document.querySelectorAll('[data-arya-control-theme-surface="true"]').forEach(target=>{const source=target._aryaControlThemeSource;if(source?.isConnected)syncControlTheme(source,target)})}
function createClearButton(label="پاک کردن",placement="inline"){const b=document.createElement("button");b.type="button";b.className="arya-clear";b.textContent="×";b.title=label;b.setAttribute("aria-label",label);b.setAttribute("data-arya-internal","true");if(placement)b.dataset.aryaClearPlacement=placement;return b}
function attachMessage(host){const m=document.createElement("small");m.className="arya-field-message";m.setAttribute("aria-live","polite");host.after(m);return m}
window.AryaControlsCore=Object.freeze({createClearButton,attachMessage,normalizeDigits,toPersianDigits,formatDigits,syncControlTheme,refreshControlThemeSurfaces});
})();