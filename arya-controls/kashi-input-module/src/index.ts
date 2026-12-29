/*
 * یادداشت معماری: ورودی متن Kashi و Wrapperهای Composition برای تقویم و ساعت آریا.
 * کنترل‌های داخلی kashi-* دست‌نخورده می‌مانند؛ API عمومی Wrapperها فقط arya-* است.
 * Wrapperها با Composition ساخته شده‌اند و از کلاس‌های کنترل Kashi ارث‌بری نمی‌کنند.
 * تغییر قرارداد یا وابستگی‌های این ماژول نیازمند تأیید جداگانه است.
 */
import { KashiInput } from "./kashi-input.js";
import "./calendar.js";
import "./time.js";
import type { KashiCalendar, KashiDatePicker } from "./calendar.js";
import type { KashiTimeClock, KashiTimePicker } from "./time.js";

export { KashiInput };

type AryaValueControl = HTMLElement & { value: string };

abstract class AryaKashiWrapper<T extends AryaValueControl> extends HTMLElement {
  protected control: T | null = null;
  protected abstract readonly controlName: string;

  private readonly onChange = (event: Event) => {
    event.stopPropagation();
    const detail = (event as CustomEvent<unknown>).detail;
    this.dispatchEvent(new CustomEvent("arya-change", { detail, bubbles: true, composed: true }));
  };

  private readonly onComplete = (event: Event) => {
    event.stopPropagation();
    const detail = (event as CustomEvent<unknown>).detail;
    this.dispatchEvent(new CustomEvent("arya-complete", { detail, bubbles: true, composed: true }));
  };

  connectedCallback() {
    // جابه‌جایی عنصر در DOM نباید کنترل داخلی را دوباره بسازد.
    if (this.control) return;
    const control = document.createElement(this.controlName) as T;
    for (const name of this.getAttributeNames()) {
      const value = this.getAttribute(name);
      if (value !== null) control.setAttribute(name, value);
    }
    control.addEventListener("kashi-change", this.onChange);
    control.addEventListener("kashi-complete", this.onComplete);
    this.control = control;
    this.append(control);
  }

  attributeChangedCallback(name: string, _oldValue: string | null, newValue: string | null) {
    if (!this.control) return;
    if (newValue === null) this.control.removeAttribute(name);
    else this.control.setAttribute(name, newValue);
  }

  get value(): string {
    return this.control?.value ?? this.getAttribute("value") ?? "";
  }

  set value(value: string) {
    if (this.control) this.control.value = value;
    else this.setAttribute("value", value);
  }

  focus(options?: FocusOptions) {
    (this.control as (T & { focus?: (options?: FocusOptions) => void }) | null)?.focus?.(options);
  }
}

class AryaKashiCalendar extends AryaKashiWrapper<KashiCalendar> {
  static observedAttributes = ["value", "min", "max", "digits", "holidays", "label", "today-label", "name"];
  protected readonly controlName = "kashi-calendar";

  get date(): Date | null {
    return this.control?.date ?? null;
  }
  set date(value: Date | null) {
    if (this.control) this.control.date = value;
    else this.value = value ? value.toISOString().slice(0, 10) : "";
  }
  get range() {
    return this.control?.range ?? null;
  }
  set range(value: { start: Date | null; end: Date | null } | null) {
    if (this.control) this.control.range = value;
  }
  get isDateDisabled() {
    return this.control?.isDateDisabled;
  }
  set isDateDisabled(value: ((date: Date) => boolean) | undefined) {
    if (this.control) this.control.isDateDisabled = value;
  }
  get holidayOf() {
    return this.control?.holidayOf;
  }
  set holidayOf(value: ((date: Date) => string | null | false | undefined) | undefined) {
    if (this.control) this.control.holidayOf = value;
  }
}

class AryaKashiDatePicker extends AryaKashiWrapper<KashiDatePicker> {
  static observedAttributes = ["label", "hint", "error", "required", "disabled", "value", "min", "max", "digits", "holidays", "name", "placeholder", "open-label", "today-label", "invalid-message", "aria-label"];
  protected readonly controlName = "kashi-date-picker";

  get date(): Date | null {
    return this.control?.date ?? null;
  }
  set date(value: Date | null) {
    if (this.control) this.control.date = value;
    else this.value = value ? value.toISOString().slice(0, 10) : "";
  }
  get isDateDisabled() {
    return this.control?.isDateDisabled;
  }
  set isDateDisabled(value: ((date: Date) => boolean) | undefined) {
    if (this.control) this.control.isDateDisabled = value;
  }
  open() {
    this.control?.open();
  }
  close(returnFocus = true) {
    this.control?.close(returnFocus);
  }
}

class AryaKashiTimeClock extends AryaKashiWrapper<KashiTimeClock> {
  static observedAttributes = ["value", "view", "min", "max", "step", "digits", "aria-label"];
  protected readonly controlName = "kashi-time-clock";

  get view(): "hour" | "minute" {
    return this.control?.view ?? "hour";
  }
  set view(value: "hour" | "minute") {
    if (this.control) this.control.view = value;
    else this.setAttribute("view", value);
  }
}

class AryaKashiTimePicker extends AryaKashiWrapper<KashiTimePicker> {
  static observedAttributes = ["label", "hint", "error", "value", "min", "max", "step", "digits", "required", "disabled", "name", "placeholder", "open-label", "no-now", "aria-label"];
  protected readonly controlName = "kashi-time-picker";

  open() {
    this.control?.open();
  }
  close(returnFocus = true) {
    this.control?.close(returnFocus);
  }
}

export const registerAryaKashiControls = () => {
  if (typeof customElements === "undefined") return;
  const definitions: [string, CustomElementConstructor][] = [
    ["arya-kashi-input", KashiInput],
    ["arya-kashi-calendar", AryaKashiCalendar],
    ["arya-kashi-date-picker", AryaKashiDatePicker],
    ["arya-kashi-time-clock", AryaKashiTimeClock],
    ["arya-kashi-time-picker", AryaKashiTimePicker],
  ];
  for (const [name, constructor] of definitions) {
    if (!customElements.get(name)) customElements.define(name, constructor);
  }
};
registerAryaKashiControls();
