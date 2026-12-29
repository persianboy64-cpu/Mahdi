/* وضعیت: کتابخانهٔ مستقل کنترل‌های سفارشی آریا؛ تمام کنترل‌ها با قرارداد arya-* و ترکیب کنترل‌های Kashi پیاده‌سازی می‌شوند. تغییر این قرارداد نیازمند تأیید مالک پروژه است. */
import "/vendor/kashi/elements/kashi-elements.js";

const definitions = Object.freeze({
  "arya-combobox": "kashi-combobox",
  "arya-select": "kashi-select",
  "arya-date-picker": "kashi-date-picker",
  "arya-time-picker": "kashi-time-picker",
  "arya-button": "kashi-button",
  "arya-checkbox": "kashi-checkbox",
  "arya-radio-group": "kashi-radio-group",
  "arya-multi-select": "kashi-multi-select",
  "arya-tree-select": "kashi-tree-select",
  "arya-cascader": "kashi-cascader",
  "arya-date-range-picker": "kashi-date-range-picker",
  "arya-month-picker": "kashi-month-picker",
  "arya-file-upload": "kashi-file-upload",
  "arya-data-table": "kashi-data-table",
  "arya-filter-builder": "kashi-filter-builder",
  "arya-pagination": "kashi-pagination",
  "arya-virtual-list": "kashi-virtual-list",
  "arya-pivot-table": "kashi-pivot-table",
  "arya-dialog": "kashi-dialog",
  "arya-drawer": "kashi-drawer",
  "arya-tabs": "kashi-tabs",
  "arya-tooltip": "kashi-tooltip",
  "arya-toaster": "kashi-toaster",
  "arya-switch": "kashi-switch",
  "arya-segmented-control": "kashi-segmented-control",
  "arya-tag-input": "kashi-tag-input",
  "arya-rich-text": "kashi-rich-text",
  "arya-address-form": "kashi-address-form",
  "arya-province-select": "kashi-province-select",
  "arya-city-select": "kashi-city-select",
  "arya-password-strength": "kashi-password-strength"
});
const eventNames = ["change","input","invalid","submit","open","close","select","remove","add","update","delete","page-change","sort-change","filter-change","upload","success","error"];
const pendingValues = new WeakMap();

class AryaKashiElement extends HTMLElement {
  static get observedAttributes() {
    return [
      "disabled","readonly","required","name","value","label","placeholder","dir","id","title","role","tabindex",
      "aria-label","aria-labelledby","aria-describedby","aria-controls","aria-expanded","aria-haspopup","aria-pressed",
      "multiple","accept","min","max","step","rows","cols","size","autocomplete","inputmode","pattern",
      "checked","indeterminate","variant","digits","hint","error","description","label-position","native","empty-message",
      "loading","loading-label","type","href","block","icon-only","target","rel","download","form",
      "max-size","max-files","preview","max-dimension","quality","min-length","max-length"
    ];
  }

  constructor() {
    super();
    this._control = null;
    this._ready = false;
  }

  connectedCallback() {
    if (this._control) return;
    const tag = definitions[this.localName];
    const control = document.createElement(tag);
    this._control = control;
    for (const name of this.constructor.observedAttributes) {
      if (this.hasAttribute(name)) control.setAttribute(name, this.getAttribute(name) ?? "");
    }
    for (const name of eventNames) {
      control.addEventListener("kashi-" + name, event => {
        const detail = event.detail && typeof event.detail === "object" ? event.detail : { value: this.value };
        this.dispatchEvent(new CustomEvent("arya-" + name, { bubbles: true, composed: true, detail }));
      });
    }
    this.classList.add("arya-kashi-scope");
    const contentNodes = document.createDocumentFragment();
    while (this.firstChild) contentNodes.append(this.firstChild);
    control.append(contentNodes);
    this.append(control);
    customElements.whenDefined(tag).then(() => {
      if (this._control !== control || !this.isConnected) return;
      this._ready = true;
      const values = pendingValues.get(this) || {};
      for (const [name, value] of Object.entries(values)) control[name] = value;
      pendingValues.delete(this);
      if (this.hasAttribute("value") && "value" in control) control.value = this.getAttribute("value");
      this.dispatchEvent(new CustomEvent("arya-ready", { bubbles: true, detail: { tag: this.localName } }));
    });
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue || !this._control) return;
    if (newValue === null) this._control.removeAttribute(name);
    else this._control.setAttribute(name, newValue);
  }

  get value() {
    if (this._control && "value" in this._control) return this._control.value;
    return this.getAttribute("value") ?? "";
  }

  set value(value) {
    if (this._control && this._ready && "value" in this._control) this._control.value = value;
    else {
      const values = pendingValues.get(this) || {};
      values.value = value;
      pendingValues.set(this, values);
      if (value === null || value === undefined) this.removeAttribute("value");
      else if (typeof value !== "object") this.setAttribute("value", String(value));
    }
  }

  get checked() {
    return this._control && "checked" in this._control ? this._control.checked : this.hasAttribute("checked");
  }

  set checked(value) {
    this.setControlProperty("checked", !!value);
    if (value) this.setAttribute("checked", "");
    else this.removeAttribute("checked");
  }

  get date() {
    return this._control && "date" in this._control ? this._control.date : null;
  }

  set date(value) {
    this.setControlProperty("date", value);
  }

  get options() {
    return this._control && "options" in this._control ? this._control.options : [];
  }

  set options(value) {
    this.setControlProperty("options", value);
  }

  get selectedOption() {
    return this._control?.selectedOption ?? null;
  }

  open() {
    if (typeof this._control?.open === "function") return this._control.open();
  }

  close() {
    if (typeof this._control?.close === "function") return this._control.close();
  }

  setControlProperty(name, value) {
    if (this._control && this._ready) this._control[name] = value;
    else {
      const values = pendingValues.get(this) || {};
      values[name] = value;
      pendingValues.set(this, values);
    }
  }
}

for (const name of Object.keys(definitions)) {
  if (!customElements.get(name)) customElements.define(name, class extends AryaKashiElement {});
}

const tags = Object.freeze([...Object.keys(definitions), "arya-textbox"]);
window.AryaControls = Object.freeze({
  version: "1.0.0",
  get textbox() { return window.AryaTextBox?.textbox || null; },
  get text() { return window.AryaTextBox?.text || null; },
  components: tags,
  mount(tag, host, attributes = {}, properties = {}) {
    if (!tags.includes(tag)) throw new TypeError("کنترل در کتابخانهٔ مستقل آریا تعریف نشده است: " + tag);
    if (!(host instanceof Element)) throw new TypeError("محل قرارگیری کنترل معتبر نیست.");
    const element = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes || {})) {
      if (value === undefined || value === null || value === false) continue;
      element.setAttribute(name, value === true ? "" : typeof value === "object" ? JSON.stringify(value) : String(value));
    }
    for (const [name, value] of Object.entries(properties || {})) {
      if (name === "value") element.value = value;
      else element.setControlProperty(name, value);
    }
    host.append(element);
    return element;
  },
  whenDefined(tag) {
    if (!tags.includes(tag)) return Promise.reject(new TypeError("کنترل در کتابخانهٔ مستقل آریا تعریف نشده است: " + tag));
    return customElements.whenDefined(tag);
  },
  isDefined(tag) { return tags.includes(tag) && !!customElements.get(tag); }
});
window.dispatchEvent(new CustomEvent("arya-controls-ready", { detail: { version: window.AryaControls.version, components: tags } }));
