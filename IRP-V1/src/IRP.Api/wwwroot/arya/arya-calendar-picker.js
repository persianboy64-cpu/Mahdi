/* وضعیت: کنترل مستقل تقویم آریا؛ ساخت ورودی، مقدار ISO، popup، پیمایش، اعتبارسنجی، رویدادها و دسترس‌پذیری همگی در همین ماژول مدیریت می‌شوند. تغییر قرارداد این ماژول نیازمند تأیید مالک پروژه است. */
class AryaCalendarPicker extends HTMLElement {
  static get observedAttributes() {
    return ["disabled", "required", "readonly", "name", "value", "placeholder", "min", "max", "display-id", "hidden-id", "data-date-key", "data-date-required", "aria-label", "inputmode"];
  }

  static get popup() {
    let popup = document.getElementById("datePickerPopup");
    if (!popup) {
      popup = document.createElement("div");
      popup.id = "datePickerPopup";
      popup.className = "date-picker-popup hidden";
      popup.setAttribute("role", "dialog");
      popup.setAttribute("aria-label", "انتخاب تاریخ");
      (document.body || document.documentElement).append(popup);
    }
    return popup;
  }

  static installGlobalListeners() {
    if (this._globalListenersInstalled) return;
    this._globalListenersInstalled = true;
    document.addEventListener("pointerdown", event => {
      const active = this._active;
      if (!active) return;
      if (!this.popup.contains(event.target) && !active.contains(event.target)) active.close(false);
    });
    window.addEventListener("resize", () => this._active?.render());
    this.popup.addEventListener("keydown", event => {
      const active = this._active;
      if (!active) return;
      if (event.key === "Escape") {
        event.preventDefault();
        active.close(true);
        return;
      }
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
      const current = this.popup.querySelector("[data-date-iso]:focus");
      if (!current) return;
      event.preventDefault();
      const delta = event.key === "ArrowUp" ? -7 : event.key === "ArrowDown" ? 7 : event.key === "ArrowLeft" ? -1 : 1;
      const date = active.adapter.fromISODate(current.dataset.dateIso);
      if (!date) return;
      date.setUTCDate(date.getUTCDate() + delta);
      const next = active.adapter.toIsoDate(date);
      const target = this.popup.querySelector('[data-date-iso="' + next + '"]');
      if (target && !target.disabled) target.focus();
      else {
        active._activeDateFocus = next;
        active._activeDateMonth = date;
        active.render();
      }
    });
  }

  constructor() {
    super();
    this._input = null;
    this._hidden = null;
    this._button = null;
    this._activeDateMonth = null;
    this._activeDateFocus = null;
    this._form = null;
    this._resetHandler = null;
  }

  connectedCallback() {
    if (this._input && this._hidden) return;
    this.classList.add("date-control");
    const input = document.createElement("input");
    input.type = "text";
    input.className = "date-display";
    input.inputMode = this.getAttribute("inputmode") || "numeric";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("aria-haspopup", "dialog");
    input.setAttribute("aria-controls", "datePickerPopup");
    input.setAttribute("aria-expanded", "false");

    const key = this.getAttribute("data-date-key") || "";
    if (key) input.dataset.dateKey = key;
    const displayId = this.getAttribute("display-id");
    if (displayId) input.id = displayId;
    const placeholder = this.getAttribute("placeholder");
    if (placeholder) input.placeholder = placeholder;
    const ariaLabel = this.getAttribute("aria-label") || placeholder;
    if (ariaLabel) input.setAttribute("aria-label", ariaLabel);

    for (const name of ["required", "disabled", "readonly", "min", "max"]) {
      if (!this.hasAttribute(name)) continue;
      if (["required", "disabled", "readonly"].includes(name)) input[name === "readonly" ? "readOnly" : name] = true;
      else input.setAttribute(name, this.getAttribute(name));
    }

    const hidden = document.createElement("input");
    hidden.type = "hidden";
    const hiddenId = this.getAttribute("hidden-id");
    if (hiddenId) hidden.id = hiddenId;
    const fieldName = this.getAttribute("name");
    if (fieldName) hidden.name = fieldName;
    if (key) hidden.dataset.dateValue = key;
    if (this.hasAttribute("data-date-required")) hidden.dataset.dateRequired = this.getAttribute("data-date-required") || "true";
    if (this.hasAttribute("value")) hidden.value = this.getAttribute("value") || "";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "date-open-btn";
    button.textContent = "▦";
    button.setAttribute("aria-label", "باز کردن تقویم");

    this._input = input;
    this._hidden = hidden;
    this._button = button;
    this.append(input, hidden, button);

    input.addEventListener("click", () => this.open());
    button.addEventListener("click", () => this.open());
    input.addEventListener("keydown", event => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        this.open();
      }
    });
    input.addEventListener("change", () => this.commit());
    input.addEventListener("blur", () => this.commit());
    hidden.addEventListener("change", () => {
      const value = hidden.value;
      const date = value ? new Date(value + "T00:00:00Z") : null;
      if (this._input && document.activeElement !== this._input) this._input.value = value ? this.adapter.format(value) : "";
      this.dispatchEvent(new CustomEvent("arya-change", {
        detail: { value, date },
        bubbles: true,
        composed: true
      }));
    });

    this._form = hidden.form || this.closest("form");
    if (this._form) {
      this._resetHandler = () => setTimeout(() => this.refresh(), 0);
      this._form.addEventListener("reset", this._resetHandler);
    }
    this.refresh();
    AryaCalendarPicker.installGlobalListeners();
  }

  disconnectedCallback() {
    if (this._form && this._resetHandler) this._form.removeEventListener("reset", this._resetHandler);
    if (AryaCalendarPicker._active === this) this.close(false);
    this._form = null;
    this._resetHandler = null;
    this._input = null;
    this._hidden = null;
    this._button = null;
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue || !this._input || !this._hidden) return;
    if (name === "data-date-key") {
      if (newValue) {
        this._input.dataset.dateKey = newValue;
        this._hidden.dataset.dateValue = newValue;
      } else {
        delete this._input.dataset.dateKey;
        delete this._hidden.dataset.dateValue;
      }
      return;
    }
    if (name === "data-date-required") {
      if (newValue === null) delete this._hidden.dataset.dateRequired;
      else this._hidden.dataset.dateRequired = newValue || "true";
      return;
    }
    if (name === "name") {
      if (newValue === null) this._hidden.removeAttribute("name");
      else this._hidden.name = newValue;
      return;
    }
    if (name === "value") {
      this.value = newValue ?? "";
      return;
    }
    if (name === "display-id") {
      this._input.id = newValue || "";
      return;
    }
    if (name === "hidden-id") {
      this._hidden.id = newValue || "";
      return;
    }
    if (["required", "disabled", "readonly"].includes(name)) {
      const property = name === "readonly" ? "readOnly" : name;
      this._input[property] = newValue !== null;
      if (name === "disabled") this._hidden.disabled = newValue !== null;
      return;
    }
    if (["placeholder", "min", "max", "inputmode", "aria-label"].includes(name)) {
      if (newValue === null) this._input.removeAttribute(name);
      else this._input.setAttribute(name, newValue);
    }
  }

  get adapter() { return window.AryaDateAdapter || null; }
  get calendar() { return this.adapter?.currentCalendar?.() || "persian"; }
  get input() { return this._input; }
  get hiddenInput() { return this._hidden; }
  get form() { return this._hidden?.form ?? this.closest("form"); }
  get disabled() { return this.hasAttribute("disabled"); }
  set disabled(value) { this.toggleAttribute("disabled", !!value); }
  get required() { return this.hasAttribute("required"); }
  set required(value) { this.toggleAttribute("required", !!value); }
  get date() { return this.value ? new Date(this.value + "T00:00:00Z") : null; }

  get value() {
    return this._hidden?.value ?? this.getAttribute("value") ?? "";
  }

  set value(value) {
    const next = String(value ?? "");
    if (this._hidden) this._hidden.value = next;
    if (this._input) {
      this._input.value = next && this.adapter ? this.adapter.format(next) : next;
      this._input.setCustomValidity("");
    } else if (next) this.setAttribute("value", next);
    else this.removeAttribute("value");
  }

  focus(options) { this._input?.focus(options); }
  open() {
    if (!this._input || this.disabled || this._input.readOnly || !this.adapter) return;
    AryaCalendarPicker._active?.close(false);
    AryaCalendarPicker._active = this;
    this._input.setAttribute("aria-expanded", "true");
    const iso = this.value || this.adapter.today();
    this._activeDateMonth = this.adapter.fromISODate(iso) || this.adapter.fromISODate(this.adapter.today());
    this._activeDateFocus = this.value || this.adapter.today();
    this.render();
  }

  close(restoreFocus = false) {
    const popup = AryaCalendarPicker.popup;
    popup.classList.add("hidden");
    if (this._input) this._input.setAttribute("aria-expanded", "false");
    if (AryaCalendarPicker._active === this) AryaCalendarPicker._active = null;
    this._activeDateMonth = null;
    this._activeDateFocus = null;
    if (restoreFocus) this._input?.focus({ preventScroll: true });
  }

  inRange(iso) {
    const min = this._input?.getAttribute("min");
    const max = this._input?.getAttribute("max");
    return (!min || iso >= min) && (!max || iso <= max);
  }

  commit() {
    if (!this._input || !this._hidden || !this.adapter) return false;
    const raw = this._input.value.trim();
    if (!raw) {
      this._input.setCustomValidity("");
      if (this._hidden.value) {
        this._hidden.value = "";
        this._hidden.dispatchEvent(new Event("change", { bubbles: true }));
      }
      return true;
    }
    const iso = this.adapter.parse(raw, this.calendar);
    if (!iso || !this.inRange(iso)) {
      this._input.setCustomValidity("تاریخ معتبر نیست یا خارج از محدوده مجاز است.");
      this._input.reportValidity();
      return false;
    }
    this._input.setCustomValidity("");
    this._input.value = this.adapter.format(iso, this.calendar);
    if (this._hidden.value !== iso) {
      this._hidden.value = iso;
      this._hidden.dispatchEvent(new Event("change", { bubbles: true }));
    }
    return true;
  }

  refresh() {
    if (!this._input || !this._hidden) return;
    if (this._hidden.value) {
      this._input.value = this.adapter ? this.adapter.format(this._hidden.value, this.calendar) : this._hidden.value;
      this._input.setCustomValidity("");
    } else if (document.activeElement !== this._input) this._input.value = "";
    if (AryaCalendarPicker._active === this) this.close(false);
  }

  step(delta) {
    if (!this.adapter) return null;
    const iso = this.value || this.adapter.parse(this._input?.value || "", this.calendar);
    const date = iso ? this.adapter.fromISODate(iso) : null;
    if (!date) return null;
    date.setUTCDate(date.getUTCDate() + delta);
    const next = this.adapter.toIsoDate(date);
    if (!this.inRange(next)) return null;
    this.value = next;
    this._hidden?.dispatchEvent(new Event("change", { bubbles: true }));
    return this.adapter.format(next, this.calendar);
  }

  select(iso) {
    if (!this.inRange(iso)) return;
    this.value = iso;
    this._input?.setCustomValidity("");
    this._input?.dispatchEvent(new Event("input", { bubbles: true }));
    this._input?.dispatchEvent(new Event("change", { bubbles: true }));
    this._hidden?.dispatchEvent(new Event("change", { bubbles: true }));
    this.close(true);
  }

  render() {
    if (AryaCalendarPicker._active !== this || !this._activeDateMonth || !this.adapter) return;
    const popup = AryaCalendarPicker.popup;
    const adapter = this.adapter;
    const calendar = this.calendar;
    const bounds = adapter.monthBounds(this._activeDateMonth, calendar);
    if (!bounds?.first || !bounds?.last) return;
    const isGregorian = calendar === "gregory";
    const week = isGregorian ? ["ی", "د", "س", "چ", "پ", "ج", "ش"] : ["ش", "ی", "د", "س", "چ", "پ", "ج"];
    const offset = isGregorian ? bounds.first.getUTCDay() : (bounds.first.getUTCDay() + 1) % 7;
    const count = Math.round((bounds.last - bounds.first) / 86400000) + 1;
    const selected = this.value;
    const today = adapter.today();
    const min = this._input.getAttribute("min");
    const max = this._input.getAttribute("max");
    const current = adapter.parts(adapter.toIsoDate(this._activeDateMonth), calendar);
    if (!current) return;

    popup.replaceChildren();
    const head = document.createElement("div");
    head.className = "date-picker-head";
    const makeButton = (label, aria, action) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.setAttribute("aria-label", aria);
      button.addEventListener("click", action);
      return button;
    };
    const previousMonth = makeButton("‹", "ماه قبل", () => this.changeMonth(-1));
    previousMonth.dataset.dateNav = "-1";
    head.append(previousMonth);
    const month = document.createElement("select");
    month.className = "date-picker-month";
    month.setAttribute("aria-label", "انتخاب ماه");
    for (let index = 1; index <= 12; index++) {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = adapter.monthLabel(current.year, index, calendar);
      option.selected = index === current.month;
      month.append(option);
    }
    month.addEventListener("change", () => {
      this._activeDateMonth = adapter.monthStart(current.year, Number(month.value), calendar);
      this._activeDateFocus = null;
      this.render();
    });
    head.append(month);
    const year = document.createElement("select");
    year.className = "date-picker-year";
    year.setAttribute("aria-label", "انتخاب سال");
    for (let value = current.year + 15; value >= current.year - 15; value--) {
      const option = document.createElement("option");
      option.value = String(value);
      option.textContent = new Intl.NumberFormat("fa-IR-u-nu-arabext", { useGrouping: false }).format(value);
      option.selected = value === current.year;
      year.append(option);
    }
    year.addEventListener("change", () => {
      this._activeDateMonth = adapter.monthStart(Number(year.value), current.month, calendar);
      this._activeDateFocus = null;
      this.render();
    });
    const nextMonth = makeButton("›", "ماه بعد", () => this.changeMonth(1));
    nextMonth.dataset.dateNav = "1";
    head.append(year, nextMonth);
    popup.append(head);

    const grid = document.createElement("div");
    grid.className = "date-picker-grid";
    grid.setAttribute("role", "grid");
    const title = calendar === "persian"
      ? adapter.monthLabel(current.year, current.month, calendar) + " " + current.year
      : new Intl.DateTimeFormat("fa-IR-u-nu-arabext", { calendar, month: "long", year: "numeric", timeZone: "UTC" }).format(this._activeDateMonth);
    grid.setAttribute("aria-label", title);
    for (const label of week) {
      const weekday = document.createElement("span");
      weekday.className = "date-picker-weekday";
      weekday.setAttribute("role", "columnheader");
      weekday.textContent = label;
      grid.append(weekday);
    }
    for (let index = 0; index < 42; index++) {
      const day = index - offset + 1;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "date-picker-day";
      if (day < 1 || day > count) {
        button.classList.add("empty");
        button.tabIndex = -1;
        button.setAttribute("aria-hidden", "true");
        grid.append(button);
        continue;
      }
      const date = new Date(bounds.first.getTime() + (day - 1) * 86400000);
      const iso = adapter.toIsoDate(date);
      const parts = adapter.parts(iso, calendar);
      const disabled = !!((min && iso < min) || (max && iso > max) || this.disabled);
      const isSelected = iso === selected;
      const focused = iso === (this._activeDateFocus || selected || today);
      if (isSelected) button.classList.add("selected");
      if (iso === today) button.classList.add("today");
      button.dataset.dateIso = iso;
      button.setAttribute("role", "gridcell");
      button.setAttribute("aria-label", adapter.format(iso, calendar));
      button.setAttribute("aria-selected", String(isSelected));
      button.setAttribute("aria-current", iso === today ? "date" : "false");
      button.setAttribute("aria-disabled", String(disabled));
      button.tabIndex = focused && !disabled ? 0 : -1;
      button.disabled = disabled;
      button.textContent = new Intl.NumberFormat("fa-IR-u-nu-arabext").format(parts.day);
      button.addEventListener("click", () => this.select(iso));
      grid.append(button);
    }
    popup.append(grid);

    const foot = document.createElement("div");
    foot.className = "date-picker-foot";
    foot.append(
      makeButton("امروز", "انتخاب امروز", () => this.select(today)),
      makeButton("پاک کردن", "پاک کردن تاریخ", () => this.select(""))
    );
    popup.append(foot);
    popup.classList.remove("hidden");

    const rect = this._input.getBoundingClientRect();
    const popupHeight = popup.offsetHeight;
    const popupWidth = popup.offsetWidth;
    const top = rect.bottom + 6 + popupHeight > window.innerHeight
      ? Math.max(8, rect.top - popupHeight - 6)
      : rect.bottom + 6;
    const left = Math.max(8, Math.min(window.innerWidth - popupWidth - 8, rect.left));
    popup.style.top = top + "px";
    popup.style.left = left + "px";
    const focusTarget = popup.querySelector('[data-date-iso][tabindex="0"]') || popup.querySelector('[data-date-iso]:not([disabled])');
    focusTarget?.focus({ preventScroll: true });
  }

  changeMonth(delta) {
    const next = this.adapter.addMonths(this.adapter.toIsoDate(this._activeDateMonth), delta, this.calendar);
    this._activeDateMonth = next ? this.adapter.fromISODate(next) : null;
    this._activeDateFocus = null;
    this.render();
  }

  clear() {
    this.value = "";
    this._input?.setCustomValidity("");
    this._hidden?.dispatchEvent(new Event("change", { bubbles: true }));
    this._input?.dispatchEvent(new Event("input", { bubbles: true }));
    this._input?.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

if (!customElements.get("arya-calendar-picker")) customElements.define("arya-calendar-picker", AryaCalendarPicker);
