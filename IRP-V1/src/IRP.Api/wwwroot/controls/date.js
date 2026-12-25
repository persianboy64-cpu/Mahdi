/* وضعیت: ماژول مستقل DatePicker آریا؛ رفتار مرجع حفظ شده و تغییر بعدی نیازمند تأیید مالک پروژه است. */
(function(){"use strict";const modules=window.AryaControlModules=window.AryaControlModules||{};modules.date=function(context){const {mark,dispatch,Core,createClearButton,attachMessage,latinDigits}=context;
function enhanceDate(el){
 if(el.hasAttribute(mark))return;
 el.setAttribute(mark,"date");el.setAttribute("autocomplete","off");
 const wrap=el.parentElement;if(!wrap)return;const message=attachMessage(wrap);
 const validate=()=>{const valid=typeof parseManualDate==="function"?!!parseManualDate(el.value):/^\d{4}[\/-]\d{1,2}[\/-]\d{1,2}$/.test(latinDigits(el.value));const error=el.required&&!el.value?"تاریخ الزامی است":el.value&&!valid?"تاریخ شمسی نادرست است":"";el.setCustomValidity(error);el.setAttribute("aria-invalid",String(!!error));wrap.classList.toggle("arya-invalid",!!error);message.textContent=error;return !error};
 let clear=wrap.querySelector(".arya-clear");
 if(!clear){clear=createClearButton("خالی کردن تاریخ","overlay-left");wrap.appendChild(clear)}
 const hidden=()=>[...document.querySelectorAll("[data-date-value]")].find(x=>x.dataset.dateValue===el.dataset.dateKey);
 el.maxLength=10;
 const sync=()=>{clear.hidden=!el.value||el.disabled;clear.disabled=el.disabled};
 clear.addEventListener("mousedown",e=>e.preventDefault());
 clear.addEventListener("click",()=>{const value=hidden();if(value){value.value="";dispatch(value,"change")}el.value="";el.setCustomValidity("");el.setAttribute("aria-invalid","false");dispatch(el,"input");dispatch(el,"change");sync();el.focus()});
 el.addEventListener("input",sync);
 const commit=()=>{if(typeof commitManualDateInput==="function")commitManualDateInput(el);sync();validate()};
 el.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key==="Tab")commit()});
 el.addEventListener("keydown",event=>{if(event.key!=="ArrowUp"&&event.key!=="ArrowDown")return;const field=hidden(),iso=field?.value||parseManualDate?.(el.value);if(!iso)return;const date=new Date(iso+"T12:00:00Z");if(Number.isNaN(date.getTime()))return;date.setUTCDate(date.getUTCDate()+(event.key==="ArrowUp"?1:-1));const next=date.toISOString().slice(0,10);if(field){field.value=next;dispatch(field,"change")}if(typeof jalaliInputValue==="function")el.value=jalaliInputValue(next);dispatch(el,"input");dispatch(el,"change");event.preventDefault()});
 el.addEventListener("change",commit);el.addEventListener("blur",commit);
 el.form?.addEventListener("reset",()=>setTimeout(()=>{sync();el.setCustomValidity("");el.setAttribute("aria-invalid","false");el.parentElement.classList.remove("arya-invalid");message.textContent=""},0));sync();
}

return enhanceDate;
};})();
