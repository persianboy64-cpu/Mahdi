/* وضعیت: درگاه کنترل‌های منتخب Kashi در آریا؛ کنترل‌های موجود آریا (TextBox، ComboBox، DatePicker، TimePicker، Button، Checkbox، Radio و File) جایگزین نمی‌شوند. */
import "/vendor/kashi/elements/kashi-elements.js";

const components = Object.freeze([
  "kashi-multi-select",
  "kashi-tree-select",
  "kashi-cascader",
  "kashi-date-range-picker",
  "kashi-month-picker",
  "kashi-file-upload",
  "kashi-data-table",
  "kashi-filter-builder",
  "kashi-pagination",
  "kashi-virtual-list",
  "kashi-pivot-table",
  "kashi-dialog",
  "kashi-drawer",
  "kashi-tabs",
  "kashi-tooltip",
  "kashi-toaster",
  "kashi-switch",
  "kashi-segmented-control",
  "kashi-tag-input",
  "kashi-rich-text",
  "kashi-address-form",
  "kashi-province-select",
  "kashi-city-select",
  "kashi-password-strength"
]);
const allowed = new Set(components);

async function mount(tag, host, attributes = {}, properties = {}) {
  if (!allowed.has(tag)) throw new TypeError("این کنترل در فهرست کنترل‌های منتخب آریا نیست: " + tag);
  if (!(host instanceof Element)) throw new TypeError("محل قرارگیری کنترل معتبر نیست.");
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes || {})) {
    if (value === undefined || value === null || value === false) continue;
    element.setAttribute(name, value === true ? "" : typeof value === "object" ? JSON.stringify(value) : String(value));
  }
  host.append(element);
  await customElements.whenDefined(tag);
  for (const [name, value] of Object.entries(properties || {})) element[name] = value;
  return element;
}

window.AryaKashiControls = Object.freeze({
  version: "2.44.0",
  components,
  mount,
  whenDefined(tag) {
    if (!allowed.has(tag)) return Promise.reject(new TypeError("کنترل در فهرست آریا نیست: " + tag));
    return customElements.whenDefined(tag);
  },
  isDefined(tag) {
    return allowed.has(tag) && !!customElements.get(tag);
  }
});
window.dispatchEvent(new CustomEvent("arya-kashi-ready", {
  detail: { version: window.AryaKashiControls.version, components }
}));
