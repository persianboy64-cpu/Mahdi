/* وضعیت مرحله B: ورودی ساعت از قالب‌های کوتاه و ثانیه پشتیبانی می‌کند؛ انتخابگر لمسی/ماوس نیز ثانیه را جداگانه تنظیم می‌کند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
/* وضعیت مرحله A: Popup ساعت مستقل است، آیکون ساعت SVG است و دکمه ساعت در سمت راست ورودی قرار می‌گیرد؛ اعتبارسنجی required پس از تعامل/ارسال فرم فعال می‌شود. تغییر این ماژول فقط با تأیید مالک پروژه مجاز است. */
"use strict";

const toLatin = value => String(value ?? "").replace(/[۰-۹٠-٩]/g, digit => {
  const code = digit.charCodeAt(0);
  return String(code >= 0x660 && code <= 0x669 ? code - 0x660 : code - 0x6f0);
});
const parseTime = value => {
  const match = toLatin(value).trim().match(/^([01]?[0-9]|2[0-3])(?:([:.])([0-5]?[0-9])(?:[:.]([0-5]?[0-9]))?)?$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[3] ?? 0);
  const seconds = Number(match[4] ?? 0);
  return {
    totalSeconds: hours * 3600 + minutes * 60 + seconds,
    clockValue: String(hours).padStart(2, "0") + ":" + String(minutes).padStart(2, "0"),
    seconds,
    includeSeconds: match[4] !== undefined || match[2] === "." || match[2] === undefined
  };
};
const parseSeconds = value => parseTime(value)?.totalSeconds ?? null;
const formatMinutes = value => String(Math.floor(value / 60)).padStart(2, "0") + ":" + String(value % 60).padStart(2, "0");
const formatTime = (value, includeSeconds = true) => {
  const hours = Math.floor(value / 3600);
  const minutes = Math.floor(value % 3600 / 60);
  const seconds = value % 60;
  const base = String(hours).padStart(2, "0") + ":" + String(minutes).padStart(2, "0");
  return includeSeconds ? base + ":" + String(seconds).padStart(2, "0") : base;
};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const pickerIcon=()=>{
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("viewBox","0 0 24 24");
  svg.setAttribute("width","18");
  svg.setAttribute("height","18");
  svg.setAttribute("fill","none");
  svg.setAttribute("stroke","currentColor");
  svg.setAttribute("stroke-width","1.8");
  svg.setAttribute("stroke-linecap","round");
  svg.setAttribute("stroke-linejoin","round");
  svg.setAttribute("aria-hidden","true");
  svg.setAttribute("focusable","false");
  const path=document.createElementNS("http://www.w3.org/2000/svg","path");
  path.setAttribute("d","M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z");
  svg.append(path);
  return svg;
};
let nextPopupId = 0;

class AryaTimePicker extends HTMLElement {
  static get observedAttributes() {
    return ["value", "name", "required", "disabled", "readonly", "min", "max", "step", "placeholder", "aria-label", "open-label", "now-label", "confirm-label", "invalid-message", "digits"];
  }

  constructor() {
    super();
    this._input = null;
    this._button = null;
    this._textboxApi = null;
    this._popup = null;
    this._form = null;
    this._resetHandler = null;
    this._pickerSession = null;
    this._ready = false;
  }

  connectedCallback() {
    if (this._input) return;
    const input = document.createElement("input");
    input.type = "text";
    input.inputMode = "numeric";
    input.autocomplete = "off";
    input.dir = "ltr";
    input.setAttribute("aria-haspopup", "dialog");
    input.setAttribute("aria-expanded", "false");
    const fieldLabel = this.getAttribute("aria-label") || this.getAttribute("label") || this.previousElementSibling?.textContent?.trim() || "";
    if (this.id) input.id = this.id;
    if (fieldLabel) input.setAttribute("aria-label", fieldLabel);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "arya-time-open-btn";
    button.append(pickerIcon());
    const openLabel = this.getAttribute("open-label") || fieldLabel;
    if (openLabel) button.setAttribute("aria-label", openLabel);
    button.setAttribute("data-arya-internal", "true");
    for (const name of ["name", "required", "disabled", "readonly", "placeholder"]) {
      if (!this.hasAttribute(name)) continue;
      if (name === "readonly") input.readOnly = true;
      else if (name === "required" || name === "disabled") input[name] = true;
      else input.setAttribute(name, this.getAttribute(name));
    }
    const initial = this.getAttribute("value") || "";
    input.value = initial;
    input.defaultValue = initial;
    this._input = input;
    this._button = button;
    this.append(input);
    const textBox = window.AryaTextBox?.textbox;
    if (!textBox?.init) throw new Error("Base TextBox آریا پیش از Time Picker بارگذاری نشده است.");
    this._textboxApi = textBox.init(input, { type: "text", digits: "en", startAdornment: button, clearable: true, requiredAfterInteraction: true });
    input.inputMode = "numeric";
    input.dir = "ltr";
    this._textboxApi.host.dir = document.documentElement.dir || "rtl";
    button.addEventListener("click", () => this._popup ? this.close(true) : this.open());
    input.addEventListener("keydown", event => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        this.open();
      } else if (event.key === "Enter") {
        event.preventDefault();
        this.commit();
      } else if (event.key === "Escape") {
        this.close(true);
      }
    });
    input.addEventListener("change", () => this.commit());
    input.addEventListener("blur", () => this.commit());
    this._form = input.form || this.closest("form");
    if (this._form) {
      this._resetHandler = () => setTimeout(() => {
        this._textboxApi?.update({ value: input.defaultValue });
        input.setCustomValidity("");
      }, 0);
      this._form.addEventListener("reset", this._resetHandler);
    }
    this._ready = true;
    queueMicrotask(() => this.dispatchEvent(new CustomEvent("arya-ready", { bubbles: true })));
  }

  disconnectedCallback() {
    this.close(false);
    if (this._form && this._resetHandler) this._form.removeEventListener("reset", this._resetHandler);
    this._form = null;
    this._resetHandler = null;
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue || !this._input) return;
    if (name === "value") {
      this.value = newValue ?? "";
      this._input.defaultValue = newValue ?? "";
      return;
    }
    if (name === "name") {
      if (newValue === null) this._input.removeAttribute("name");
      else this._input.name = newValue;
      return;
    }
    if (name === "required" || name === "disabled" || name === "readonly") {
      this._input[name === "readonly" ? "readOnly" : name] = newValue !== null;
      this._textboxApi?.update({ required: this._input.required, disabled: this._input.disabled, readOnly: this._input.readOnly });
      if (name === "disabled" && newValue !== null) this.close(false);
      return;
    }
    if (name === "placeholder" || name === "aria-label") {
      if (newValue === null) this._input.removeAttribute(name);
      else this._input.setAttribute(name, newValue);
      return;
    }
    if (name === "open-label") {
      const label = newValue || this.getAttribute("aria-label") || this.previousElementSibling?.textContent?.trim() || "";
      if (label) this._button?.setAttribute("aria-label", label);
      else this._button?.removeAttribute("aria-label");
    }
  }

  get inputElement() { return this._input; }
  get value() { return this._textboxApi?.value ?? this.getAttribute("value") ?? ""; }
  set value(value) {
    const next = String(value ?? "");
    if (this._textboxApi) this._textboxApi.update({ value: next });
    else this.setAttribute("value", next);
    if (this._input) this._input.setCustomValidity("");
  }
  get disabled() { return this.hasAttribute("disabled"); }
  set disabled(value) { this.toggleAttribute("disabled", !!value); }
  get required() { return this.hasAttribute("required"); }
  set required(value) { this.toggleAttribute("required", !!value); }
  focus(options) { this._input?.focus(options); }

  setControlProperty(name, value) {
    if (name === "value") { this.value = value; return; }
    if (!["name", "required", "disabled", "readonly", "min", "max", "step", "placeholder", "aria-label", "open-label", "now-label", "confirm-label", "invalid-message", "digits"].includes(name)) {
      throw new TypeError("خاصیت Time Picker پشتیبانی نمی‌شود: " + name);
    }
    if (value === null || value === false) this.removeAttribute(name);
    else this.setAttribute(name, value === true ? "" : String(value));
  }

  get minSeconds() { return parseSeconds(this.getAttribute("min")) ?? 0; }
  get maxSeconds() { return parseSeconds(this.getAttribute("max")) ?? 86399; }
  get stepMinutes() { return Math.max(1, Number(this.getAttribute("step")) || 5); }

  commit(value = this._input?.value ?? "") {
    if (!this._input || !this._textboxApi) return false;
    const raw = String(value ?? "").trim();
    if (!raw) {
      this._textboxApi.update({ value: "" });
      if (!this._textboxApi.validate()) return false;
      this._input.setCustomValidity("");
      this.dispatchEvent(new CustomEvent("arya-change", { bubbles: true, detail: { value: "" } }));
      return true;
    }
    const parsed = parseTime(raw);
    if (!parsed) {
      this._textboxApi.validate();
      return false;
    }
    if (parsed.totalSeconds < this.minSeconds || parsed.totalSeconds > this.maxSeconds) {
      const message = this.getAttribute("invalid-message") || "";
      this._input.setCustomValidity(message);
      if (message) this._input.reportValidity();
      return false;
    }
    const normalized = formatTime(parsed.totalSeconds, parsed.includeSeconds);
    this._textboxApi.update({ value: normalized });
    this._input.setCustomValidity("");
    this.dispatchEvent(new CustomEvent("arya-change", { bubbles: true, detail: { value: normalized } }));
    return true;
  }

  makeButton(className, glyph, label) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = glyph;
    if (label) {
      button.setAttribute("aria-label", label);
      button.title = label;
    }
    return button;
  }

  async open() {
    if (!this._input || this.disabled || this._input.readOnly || this._popup) return;
    const host = this._textboxApi.popupHost;
    host.replaceChildren();
    host.hidden = false;
    const popup = document.createElement("div");
    popup.className = "arya-time-picker-popup arya-kashi-scope";
    popup.id = "arya-time-picker-popup-" + (++nextPopupId);
    popup.setAttribute("role", "dialog");
    popup.setAttribute("aria-label", this.getAttribute("open-label") || this.getAttribute("aria-label") || "");
    const clock = document.createElement("kashi-time-clock");
    popup.append(clock);
    host.append(popup);
    this._popup = popup;
    this._pickerSession = this._textboxApi.openPicker({
      popup,
      onClose: ({ restoreFocus }) => this.finishClose(restoreFocus)
    });

    // Kashi CDN registers feature chunks lazily after their public tag enters the document.
    await customElements.whenDefined("kashi-time-clock");
    if (this._popup !== popup || !this.isConnected) return;

    const step = this.getAttribute("step");
    if (step !== null) clock.setAttribute("step", step);
    clock.setAttribute("digits", "latin");
    const currentTime = parseTime(this.value);
    if (currentTime) clock.value = currentTime.clockValue;
    const footer = document.createElement("div");
    footer.className = "arya-time-picker-footer";
    const now = this.makeButton("arya-time-now", "↻", this.getAttribute("now-label"));
    const confirm = this.makeButton("arya-time-confirm", "✓", this.getAttribute("confirm-label"));
    const secondsField = document.createElement("label");
    secondsField.className = "arya-time-seconds-field";
    const secondsLabel = document.createElement("span");
    secondsLabel.textContent = this.getAttribute("seconds-label") || "";
    const secondsInput = document.createElement("input");
    secondsInput.type = "number";
    secondsInput.min = "0";
    secondsInput.max = "59";
    secondsInput.step = "1";
    secondsInput.inputMode = "numeric";
    secondsInput.value = String(currentTime?.seconds ?? 0);
    secondsInput.setAttribute("aria-label", secondsLabel.textContent);
    secondsField.append(secondsLabel, secondsInput);
    confirm.disabled = !this.value;
    clock.addEventListener("kashi-change", () => { confirm.disabled = false; });
    secondsInput.addEventListener("input", () => { confirm.disabled = false; });
    now.addEventListener("click", () => {
      const date = new Date();
      const stepMinutes = this.stepMinutes;
      const minutes = clamp(Math.round((date.getHours() * 60 + date.getMinutes()) / stepMinutes) * stepMinutes, Math.floor(this.minSeconds / 60), Math.floor(this.maxSeconds / 60));
      clock.value = formatMinutes(minutes);
      secondsInput.value = String(date.getSeconds());
      confirm.disabled = false;
      confirm.focus();
    });
    confirm.addEventListener("click", () => {
      const seconds = clamp(Number(secondsInput.value) || 0, 0, 59);
      if (this.commit(clock.value + ":" + String(seconds).padStart(2, "0"))) this.close(true);
    });
    footer.append(now, secondsField, confirm);
    popup.append(footer);
    popup.querySelector('[role="spinbutton"]')?.focus();
  }

  close(restoreFocus = false) {
    if (this._pickerSession?.active) {
      this._pickerSession.close(restoreFocus);
      return;
    }
    this.finishClose(restoreFocus);
  }

  finishClose(restoreFocus = false) {
    this._pickerSession = null;
    this._popup?.remove();
    this._popup = null;
    if (this._textboxApi?.popupHost) this._textboxApi.popupHost.hidden = true;
    if (restoreFocus) this._input?.focus({ preventScroll: true });
  }
}

if (!customElements.get("arya-time-picker")) customElements.define("arya-time-picker", AryaTimePicker);
