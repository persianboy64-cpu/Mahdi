/* وضعیت: کنترل مستقل تقویم آریا؛ ورودی نمایشی و مقدار ISO فرم را بدون وابستگی به Modern Controls یا Kashi داخلی ایجاد می‌کند. تغییر بعدی این قرارداد نیازمند تأیید مالک پروژه است. */
class AryaCalendarPicker extends HTMLElement {
  static get observedAttributes() {
    return ["disabled", "required", "readonly", "name", "value", "placeholder", "min", "max", "display-id", "hidden-id", "data-date-key", "data-date-required", "aria-label", "inputmode"];
  }

  constructor() {
    super();
    this._input = null;
    this._hidden = null;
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

    const key = this.getAttribute("data-date-key") || "";
    if (key) input.dataset.dateKey = key;
    const displayId = this.getAttribute("display-id");
    if (displayId) input.id = displayId;
    const placeholder = this.getAttribute("placeholder");
    if (placeholder) input.placeholder = placeholder;
    const ariaLabel = this.getAttribute("aria-label") || placeholder;
    if (ariaLabel) input.setAttribute("aria-label", ariaLabel);
    for (const name of ["required", "disabled", "readonly", "min", "max"]) {
      if (this.hasAttribute(name)) {
        if (["required", "disabled", "readonly"].includes(name)) input[name === "readonly" ? "readOnly" : name] = true;
        else input.setAttribute(name, this.getAttribute(name));
      }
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
    hidden.addEventListener("change", () => {
      const value = hidden.value;
      const date = value ? new Date(value + "T00:00:00Z") : null;
      this.dispatchEvent(new CustomEvent("arya-change", {
        detail: { value, date },
        bubbles: true,
        composed: true
      }));
    });

    this._input = input;
    this._hidden = hidden;
    this.append(input, hidden);
  }

  disconnectedCallback() {
    this._input = null;
    this._hidden = null;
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
      const attribute = name === "inputmode" ? "inputmode" : name;
      if (newValue === null) this._input.removeAttribute(attribute);
      else this._input.setAttribute(attribute, newValue);
    }
  }

  get value() {
    return this._hidden?.value ?? this.getAttribute("value") ?? "";
  }

  set value(value) {
    const next = String(value ?? "");
    if (this._hidden) this._hidden.value = next;
    if (this._input) {
      this._input.value = next && window.AryaDateAdapter
        ? window.AryaDateAdapter.format(next)
        : next;
      this._input.setCustomValidity("");
    } else if (next) this.setAttribute("value", next);
    else this.removeAttribute("value");
  }

  get input() { return this._input; }
  get hiddenInput() { return this._hidden; }
  get form() { return this._hidden?.form ?? this.closest("form"); }
  get disabled() { return this.hasAttribute("disabled"); }
  set disabled(value) { this.toggleAttribute("disabled", !!value); }
  get required() { return this.hasAttribute("required"); }
  set required(value) { this.toggleAttribute("required", !!value); }

  focus(options) { this._input?.focus(options); }
  open() { this._input?.click(); }
  clear() {
    this.value = "";
    this._hidden?.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

if (!customElements.get("arya-calendar-picker")) {
  customElements.define("arya-calendar-picker", AryaCalendarPicker);
}
