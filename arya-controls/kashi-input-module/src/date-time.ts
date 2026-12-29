/*
 * یادداشت نسخه: Wrapperهای تکمیلی تاریخ و ساعت Kashi برای آریا.
 * از custom elementهای رسمی Kashi با Composition استفاده می‌شود؛ third_party فقط‌خواندنی است.
 * تغییرات بعدی قرارداد این ماژول نیازمند تأیید جداگانه است.
 */
import "@kashi-ui/elements/calendar.js";
import "@kashi-ui/elements/forms.js";
import "@kashi-ui/elements/pickers.js";
import "@kashi-ui/elements/time.js";
import "@kashi-ui/elements/appointment.js";
import "@kashi-ui/elements/display.js";
import "@kashi-ui/elements/cards.js";
import "@kashi-ui/elements/hours.js";
import "@kashi-ui/elements/compose.js";
import "@kashi-ui/elements/wheel.js";

type Inner = HTMLElement & { value?: unknown; date?: Date | null; range?: unknown; open?: () => void; close?: (focus?: boolean) => void; restart?: () => void };
type Config = { arya: string; kashi: string; attrs: string[] };
const common = ["value","name","label","hint","error","required","disabled","digits","min","max"];
const configs: Config[] = [
 {arya:"arya-kashi-date-range-picker",kashi:"kashi-date-range-picker",attrs:[...common,"start","end","separator","placeholder","open-label","today-label","invalid-message"]},
 {arya:"arya-kashi-month-picker",kashi:"kashi-month-picker",attrs:[...common,"year","placeholder","open-label","min-year","max-year"]},
 {arya:"arya-kashi-time-input",kashi:"kashi-time-input",attrs:[...common,"step","placeholder","format","seconds","readonly"]},
 {arya:"arya-kashi-date-time-picker",kashi:"kashi-date-time-picker",attrs:[...common,"step","no-now","placeholder","open-label","min-date","max-date","min-time","max-time"]},
 {arya:"arya-kashi-event-calendar",kashi:"kashi-event-calendar",attrs:[...common,"events","month","year","week-start","show-weekends","readonly"]},
 {arya:"arya-kashi-appointment-picker",kashi:"kashi-appointment-picker",attrs:[...common,"start","days","from","to","step","booked","closed"]},
 {arya:"arya-kashi-business-hours",kashi:"kashi-business-hours",attrs:[...common,"week","now","readonly"]},
 {arya:"arya-kashi-date",kashi:"kashi-date",attrs:["datetime","format","digits"]},
 {arya:"arya-kashi-relative-time",kashi:"kashi-relative-time",attrs:["datetime","digits","refresh"]},
 {arya:"arya-kashi-countdown",kashi:"kashi-countdown",attrs:["to","seconds","variant","digits","label","warn-at"]},
 {arya:"arya-kashi-date-tile",kashi:"kashi-date-tile",attrs:["date","holidays","gregorian","size","digits"]},
 {arya:"arya-kashi-wheel-picker",kashi:"kashi-wheel-picker",attrs:[...common,"columns","options","loop","visible"]},
 {arya:"arya-kashi-date-wheel-picker",kashi:"kashi-date-wheel-picker",attrs:[...common,"year","month","day","start-year","end-year"]},
 {arya:"arya-kashi-time-wheel-picker",kashi:"kashi-time-wheel-picker",attrs:[...common,"step","no-now"]}
];
function wrapper(c:Config):CustomElementConstructor {
 return class extends HTMLElement {
  static observedAttributes=c.attrs;
  private inner:Inner|null=null;
  connectedCallback(){
   if(this.inner)return;
   const el=document.createElement(c.kashi) as Inner;
   for(const a of c.attrs)if(this.hasAttribute(a))el.setAttribute(a,this.getAttribute(a)??"");
   for(const eventName of ["kashi-change","kashi-complete","kashi-select"])el.addEventListener(eventName,e=>{
    e.stopPropagation(); const name=eventName==="kashi-change"?"arya-change":eventName==="kashi-complete"?"arya-complete":"arya-select";
    this.dispatchEvent(new CustomEvent(name,{detail:(e as CustomEvent).detail,bubbles:true,composed:true}));
   });
   this.inner=el;this.append(el);
  }
  attributeChangedCallback(n:string,_o:string|null,v:string|null){if(!this.inner)return;if(v===null)this.inner.removeAttribute(n);else this.inner.setAttribute(n,v);}
  get value():unknown{return this.inner?.value??this.getAttribute("value")??"";}
  set value(v:unknown){if(this.inner)this.inner.value=v;else if(v==null)this.removeAttribute("value");else this.setAttribute("value",String(v));}
  get date():Date|null|undefined{return this.inner?.date;}
  set date(v:Date|null|undefined){if(this.inner)this.inner.date=v;else if(v)this.setAttribute("value",v.toISOString().slice(0,10));}
  get range():unknown{return this.inner?.range;}
  set range(v:unknown){if(this.inner)this.inner.range=v;}
  open(){this.inner?.open?.();}
  close(focus=true){this.inner?.close?.(focus);}
  restart(){this.inner?.restart?.();}
  focus(options?:FocusOptions){this.inner?.focus(options);}
 };
}
for(const c of configs)if(!customElements.get(c.arya))customElements.define(c.arya,wrapper(c));
export const ARYA_DATE_TIME_CONTROLS=configs.map(c=>c.arya);
