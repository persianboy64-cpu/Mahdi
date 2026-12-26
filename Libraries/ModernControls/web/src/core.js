/* وضعیت: ماژول نهایی کتابخانه مستقل ModernControls.Web؛ هر تغییر بعدی فقط با تأیید صریح مالک مجاز است. */
(function(){ "use strict";
const normalizeDigits=value=>String(value??"").replace(/[۰-۹٠-٩]/g,c=>{const n=c.charCodeAt(0);return String(n>=0x660&&n<=0x669?n-0x660:n-0x6f0)});
const toPersianDigits=value=>normalizeDigits(value).replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
const formatDigits=(value,mode="en")=>mode==="fa"?toPersianDigits(value):normalizeDigits(value);
const controlThemeTokens=["--mc-control-bg","--mc-control-ink","--mc-control-border","--mc-control-soft","--mc-control-muted","--mc-control-accent","--mc-control-on-accent","--mc-control-error","--mc-control-success"];
function syncControlTheme(source,target){if(!target)return target;const origin=source&&source.nodeType===1?source:document.documentElement,computed=getComputedStyle(origin);controlThemeTokens.forEach(name=>{const value=computed.getPropertyValue(name).trim();if(value)target.style.setProperty(name,value)});target.dataset.mcControlThemeSurface="true";target._mcControlThemeSource=origin;return target}
function refreshControlThemeSurfaces(){document.querySelectorAll('[data-mc-control-theme-surface="true"]').forEach(target=>{const source=target._mcControlThemeSource;if(source?.isConnected)syncControlTheme(source,target)})}
function createClearButton(label="پاک کردن",placement="inline"){const b=document.createElement("button");b.type="button";b.className="mc-clear";b.textContent="×";b.title=label;b.setAttribute("aria-label",label);b.setAttribute("data-mc-internal","true");if(placement)b.dataset.mcClearPlacement=placement;return b}
function attachMessage(host){const m=document.createElement("small");m.className="mc-field-message";m.setAttribute("aria-live","polite");host.after(m);return m}
window.ModernControlsCore=Object.freeze({createClearButton,attachMessage,normalizeDigits,toPersianDigits,formatDigits,syncControlTheme,refreshControlThemeSurfaces});
})();