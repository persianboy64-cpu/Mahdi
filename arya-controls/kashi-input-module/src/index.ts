/*
 * یادداشت معماری: ورودی متن، تقویم شمسی و انتخاب ساعت Kashi در ماژول مستقل آریا.
 * calendar.ts و time.ts کپی مستقل سورس مرجع هستند؛ third_party/kashi فقط‌خواندنی است.
 * تغییر قرارداد یا وابستگی‌های این ماژول نیازمند تأیید جداگانه است.
 */
import { KashiInput } from "./kashi-input.js";
import { KashiCalendar, KashiDatePicker } from "./calendar.js";
import { KashiTimeClock, KashiTimePicker } from "./time.js";

export { KashiInput, KashiCalendar, KashiDatePicker, KashiTimeClock, KashiTimePicker };

// هر نام عمومی آریا کلاس مستقل دارد؛ یک constructor در Custom Elements نمی‌تواند دو نام بگیرد.
class AryaKashiCalendar extends KashiCalendar {}
class AryaKashiDatePicker extends KashiDatePicker {}
class AryaKashiTimeClock extends KashiTimeClock {}
class AryaKashiTimePicker extends KashiTimePicker {}

export const registerAryaKashiControls = () => {
  if (typeof customElements === "undefined") return;
  const definitions = [
    ["arya-kashi-input", KashiInput],
    ["arya-kashi-calendar", AryaKashiCalendar],
    ["arya-kashi-date-picker", AryaKashiDatePicker],
    ["arya-kashi-time-clock", AryaKashiTimeClock],
    ["arya-kashi-time-picker", AryaKashiTimePicker],
  ] as const;
  for (const [name, ctor] of definitions) {
    if (!customElements.get(name)) customElements.define(name, ctor);
  }
};
registerAryaKashiControls();
