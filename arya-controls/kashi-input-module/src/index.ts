/*
 * یادداشت معماری: ورودی‌های متن، تقویم شمسی و انتخاب ساعت Kashi در ماژول مستقل آریا.
 * calendar.ts و time.ts کپی مستقل سورس مرجع هستند؛ third_party/kashi فقط‌خواندنی است.
 * تغییر قرارداد یا وابستگی‌های این ماژول نیازمند تأیید جداگانه است.
 */
import { KashiInput } from "./kashi-input.js";
import { KashiCalendar, KashiDatePicker } from "./calendar.js";
import { KashiTimeClock, KashiTimePicker } from "./time.js";

export { KashiInput, KashiCalendar, KashiDatePicker, KashiTimeClock, KashiTimePicker };

export const registerAryaKashiControls = () => {
  if (typeof customElements === "undefined") return;
  const definitions = [
    ["arya-kashi-input", KashiInput],
    ["arya-kashi-calendar", KashiCalendar],
    ["arya-kashi-date-picker", KashiDatePicker],
    ["arya-kashi-time-clock", KashiTimeClock],
    ["arya-kashi-time-picker", KashiTimePicker],
  ] as const;
  for (const [name, ctor] of definitions) {
    if (!customElements.get(name)) customElements.define(name, ctor);
  }
  // کنترل‌های داخلی برای composition خود Kashi؛ نام‌های اصلی فقط داخل ماژول ثبت می‌شوند.
  if (!customElements.get("kashi-calendar")) customElements.define("kashi-calendar", KashiCalendar);
  if (!customElements.get("kashi-time-clock")) customElements.define("kashi-time-clock", KashiTimeClock);
};
registerAryaKashiControls();
