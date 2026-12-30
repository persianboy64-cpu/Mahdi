/* وضعیت مرحله B: مدیریت گزینه‌ها فقط با قابلیت‌های مجاز Provider نمایش داده می‌شود؛ فهرست‌ها هنگام تمرکز/تعامل کنترل باز می‌شوند و تغییرات از API می‌گذرند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
import "../vendor/kashi/elements/kashi-elements.js";
import "./arya-time-picker.js";

const definitions = Object.freeze({
  "arya-combobox": "kashi-combobox",
  "arya-select": "kashi-select",
  "arya-date-picker": "kashi-date-picker",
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
let configuredListProvider = null;
class AryaKashiElement extends HTMLElement {
  static get observedAttributes() {
    return [
      "disabled","readonly","required","name","value","label","placeholder","dir","id","title","role","tabindex",
      "aria-label","aria-labelledby","aria-describedby","aria-controls","aria-expanded","aria-haspopup","aria-pressed",
      "multiple","accept","min","max","step","rows","cols","size","autocomplete","inputmode","pattern",
      "checked","indeterminate","variant","digits","hint","error","description","label-position","native","empty-message",
      "loading","loading-label","type","href","block","icon-only","target","rel","download","form",
      "max-size","max-files","preview","max-dimension","quality","min-length","max-length","data-arya-list"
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
    this.wireControlEvents(control);
    this.classList.add("arya-kashi-scope");
    if (["arya-select", "arya-combobox"].includes(this.localName) && this.id) {
      const label = [...document.querySelectorAll("label[for]")].find(item => item.htmlFor === this.id);
      if (label) {
        if (!control.hasAttribute("aria-label") && !control.hasAttribute("label")) control.setAttribute("aria-label", label.textContent.trim());
        this._associatedLabel = label;
        this._focusFromLabel = () => typeof control.focus === "function" ? control.focus() : this.focus();
        label.addEventListener("click", this._focusFromLabel);
      }
    }
    if (this.localName === "arya-combobox") {
      const placeholder = this.querySelector(":scope > option[value='']");
      if (placeholder) {
        if (!this.hasAttribute("placeholder")) this.setAttribute("placeholder", placeholder.textContent.trim());
        placeholder.remove();
      }
    }
    const contentNodes = document.createDocumentFragment();
    while (this.firstChild) contentNodes.append(this.firstChild);
    control.append(contentNodes);
    this.append(control);
    if (["arya-select", "arya-combobox", "arya-time-picker"].includes(this.localName)) {
      this.addEventListener("change", event => {
        if (event.target !== this || !this._control) return;
        const native = this._control.querySelector("select.k-select__native, select.k-select__control, input[type=hidden]");
        if (native) this._control.value = native.value;
      });
    }
    customElements.whenDefined(tag).then(() => {
      if (this._control !== control || !this.isConnected) return;
      this._ready = true;
      const values = pendingValues.get(this) || {};
      for (const [name, value] of Object.entries(values)) control[name] = value;
      pendingValues.delete(this);
      if (this.hasAttribute("value") && "value" in control) control.value = this.getAttribute("value");
      if (["arya-select", "arya-combobox", "arya-time-picker"].includes(this.localName)) {
        this._selectInitialValue = control.value;
        this._selectForm = this.closest("form");
        if (this._selectForm) {
          this._resetSelect = () => setTimeout(() => {
            if (this._control === control && this.isConnected) {
              control.value = this._selectInitialValue ?? "";
              this.dispatchEvent(new Event("input", { bubbles: true }));
              this.dispatchEvent(new Event("change", { bubbles: true }));
            }
          }, 0);
          this._selectForm.addEventListener("reset", this._resetSelect);
        }
      }
      this.dispatchEvent(new CustomEvent("arya-ready", { bubbles: true, detail: { tag: this.localName } }));
      if (this.localName === "arya-combobox") {
        if (this.hasAttribute("data-arya-list")) setTimeout(() => this.configureManagedCombobox(control), 0);
      }
    });
  }

  wireControlEvents(control) {
    for (const name of eventNames) {
      control.addEventListener("kashi-" + name, event => {
        const detail = event.detail && typeof event.detail === "object" ? event.detail : { value: this.value };
        this.dispatchEvent(new CustomEvent("arya-" + name, { bubbles: true, composed: true, detail }));
        if (["arya-select", "arya-combobox", "arya-time-picker", "arya-checkbox", "arya-file-upload"].includes(this.localName) && name === "change") {
          this.dispatchEvent(new Event("input", { bubbles: true }));
          this.dispatchEvent(new Event("change", { bubbles: true }));
        } else if (this.localName === "arya-combobox" && name === "input") {
          this.dispatchEvent(new Event("input", { bubbles: true }));
        }
      });
    }
  }

  disconnectedCallback() {
    if (this._associatedLabel && this._focusFromLabel) this._associatedLabel.removeEventListener("click", this._focusFromLabel);
    if (this._selectForm && this._resetSelect) this._selectForm.removeEventListener("reset", this._resetSelect);
    this._associatedLabel = null;
    this._focusFromLabel = null;
    this._selectForm = null;
    this._resetSelect = null;
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue || !this._control) return;
    if (newValue === null) this._control.removeAttribute(name);
    else this._control.setAttribute(name, newValue);
  }

  get value() {
    if (this.localName === "arya-file-upload") return this.files.map(file => file.name).join(", ");
    if (this._control && "value" in this._control) return this._control.value;
    return this.getAttribute("value") ?? "";
  }

  set value(value) {
    if (this.localName === "arya-file-upload") {
      if (value === "" || value === null || value === undefined) this.clear();
      else throw new TypeError("مقدار فایل فقط از طریق انتخاب فایل قابل تنظیم است.");
      return;
    }
    if (this._control && this._ready && "value" in this._control) this._control.value = value;
    else {
      const values = pendingValues.get(this) || {};
      values.value = value;
      pendingValues.set(this, values);
      if (value === null || value === undefined) this.removeAttribute("value");
      else if (typeof value !== "object") this.setAttribute("value", String(value));
    }
  }

  /* وضعیت: FileUpload هنگام پاک‌سازی callback بارگذاری را حفظ می‌کند و رویداد تغییر را با قرارداد عمومی Kashi منتشر می‌کند. */
  get files() { return this.localName === "arya-file-upload" ? (this._control?.files ?? []) : undefined; }

  get uploader() { return this.localName === "arya-file-upload" ? this._control?.uploader : undefined; }

  set uploader(value) {
    if (this.localName !== "arya-file-upload") throw new TypeError("uploader فقط برای Arya File Upload پشتیبانی می‌شود.");
    if (value != null && typeof value !== "function") throw new TypeError("uploader باید تابع باشد.");
    this.setControlProperty("uploader", value ?? undefined);
  }

  clear() {
    if (this.localName !== "arya-file-upload") throw new TypeError("clear فقط برای Arya File Upload پشتیبانی می‌شود.");
    const previous = this._control;
    const uploader = previous?.uploader;
    const hadFiles = (previous?.files?.length ?? 0) > 0;
    const tag = definitions[this.localName];
    const next = document.createElement(tag);
    for (const name of this.constructor.observedAttributes) {
      if (this.hasAttribute(name)) next.setAttribute(name, this.getAttribute(name) ?? "");
    }
    this._control = next;
    this._ready = false;
    this.wireControlEvents(next);
    previous.replaceWith(next);
    customElements.whenDefined(tag).then(() => {
      if (this._control !== next || !this.isConnected) return;
      if (uploader !== undefined) next.uploader = uploader;
      this._ready = true;
      this.dispatchEvent(new CustomEvent("arya-ready", { bubbles: true, detail: { tag: this.localName } }));
      if (hadFiles) {
        next.dispatchEvent(new CustomEvent("kashi-change", {
          bubbles: true,
          composed: true,
          detail: { files: [] }
        }));
      }
    });
    return this;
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

  configureManagedCombobox(control) {
    if (this._listToolbar || this._control !== control) return;
    const key = this.getAttribute("data-arya-list");
    if (!key) return;
    const toolbar = document.createElement("div");
    toolbar.className = "arya-combobox-actions";
    toolbar.setAttribute("role", "group");
    toolbar.setAttribute("aria-label", "مدیریت گزینه‌های فهرست");
    const makeButton = (text, title, action) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.title = title;
      button.setAttribute("aria-label", title);
      button.setAttribute("data-arya-internal", "true");
      button.addEventListener("click", async event => {
        event.preventDefault();
        event.stopPropagation();
        try { await action(); }
        catch (error) { configuredListProvider?.error?.(error); }
      });
      toolbar.append(button);
      return button;
    };
    this._listAddButton = makeButton("+", "افزودن گزینه", async () => {
      const provider = configuredListProvider;
      if (!provider?.canManage?.()) return;
      const query = String(this._listQuery ?? "").trim();
      await provider.add(key, query);
      await this.refreshManagedOptions();
      const added = (this._managedRows ?? []).find(row =>
        String(row.label ?? "").trim().toLocaleLowerCase("fa") === query.toLocaleLowerCase("fa") ||
        String(row.value ?? "") === query
      );
      if (added) { control.value = String(added.value); this.updateManagedActions(); }
    });
    this._listEditButton = makeButton("✎", "ویرایش گزینه انتخاب‌شده", () => {
      const provider = configuredListProvider;
      const row = (this._managedRows ?? []).find(item => String(item.value) === String(control.value));
      if (!provider?.canManage?.() || typeof provider.edit !== "function" || !row?.canEdit) return;
      this._listEditInput.value = String(row.label ?? row.name ?? "");
      this._listEditInput.hidden = false;
      this._listSaveButton.hidden = false;
      this._listCancelButton.hidden = false;
      this._listAddButton.hidden = true;
      this._listEditButton.hidden = true;
      this._listDeleteButton.hidden = true;
      this._listRestoreButton.hidden = true;
      this._listEditInput.focus();
      this._listEditInput.select();
    });
    this._listEditInput = document.createElement("input");
    this._listEditInput.type = "text";
    this._listEditInput.className = "arya-combobox-edit-input";
    this._listEditInput.hidden = true;
    this._listEditInput.setAttribute("aria-label", document.documentElement.dataset.listEditInputLabel || "");
    this._listSaveButton = makeButton("✓", document.documentElement.dataset.listEditSaveLabel || "", async () => {
      const provider = configuredListProvider;
      const row = (this._managedRows ?? []).find(item => String(item.value) === String(control.value));
      const name = this._listEditInput.value.trim();
      if (!provider?.canManage?.() || typeof provider.edit !== "function" || !row?.canEdit) return;
      if (!name) { provider.error?.(new Error("")); return; }
      await provider.edit(key, row, this, name);
      this._listEditInput.hidden = true;
      this._listSaveButton.hidden = true;
      this._listCancelButton.hidden = true;
      await this.refreshManagedOptions();
    });
    this._listCancelButton = makeButton("↶", document.documentElement.dataset.listEditCancelLabel || "", () => {
      this._listEditInput.hidden = true;
      this._listSaveButton.hidden = true;
      this._listCancelButton.hidden = true;
      this.updateManagedActions();
    });
    toolbar.insertBefore(this._listEditInput, this._listSaveButton);
    this._listSaveButton.hidden = true;
    this._listCancelButton.hidden = true;
    this._listEditInput.addEventListener("keydown", event => {
      if (event.key === "Enter") { event.preventDefault(); this._listSaveButton.click(); }
      else if (event.key === "Escape") { event.preventDefault(); this._listCancelButton.click(); }
    });
    this._listDeleteButton = makeButton("×", "حذف گزینه انتخاب‌شده", async () => {
      const provider = configuredListProvider;
      const row = (this._managedRows ?? []).find(item => String(item.value) === String(control.value));
      if (provider?.canManage?.() && row?.canDelete) {
        await provider.remove(key, row, this);
        await this.refreshManagedOptions();
      }
    });
    this._listRestoreButton = makeButton("↶", "فعال‌سازی گزینه انتخاب‌شده", async () => {
      const provider = configuredListProvider;
      const row = (this._managedRows ?? []).find(item => String(item.value) === String(control.value));
      if (provider?.canManage?.() && row?.canRestore) {
        await provider.restore(key, row);
        await this.refreshManagedOptions();
      }
    });
    this._listToolbar = toolbar;
    this.append(toolbar);
    control.addEventListener("kashi-input", event => {
      this._listQuery = event.detail?.query ?? "";
      this.updateManagedActions();
    });
    control.addEventListener("kashi-change", () => {
      this._listQuery = "";
      this.updateManagedActions();
    });
    this.addEventListener("arya:list-provider-ready", () => this.refreshManagedOptions());
    this.addEventListener("focusin", () => this.refreshManagedOptions());
    this.updateManagedActions();
    this.refreshManagedOptions();
  }

  updateManagedActions() {
    if (!this._listToolbar) return;
    const provider = configuredListProvider;
    const canManage = !!provider?.canManage?.();
    const row = (this._managedRows ?? []).find(item => String(item.value) === String(this.value));
    this._listAddButton.hidden = !canManage || typeof provider?.add !== "function";
    this._listEditButton.hidden = !canManage || typeof provider?.edit !== "function" || !row?.canEdit;
    this._listDeleteButton.hidden = !canManage || typeof provider?.remove !== "function" || !row?.canDelete;
    this._listRestoreButton.hidden = !canManage || typeof provider?.restore !== "function" || !row?.canRestore;
    this._listToolbar.hidden = this._listAddButton.hidden && this._listEditButton.hidden &&
      this._listDeleteButton.hidden && this._listRestoreButton.hidden &&
      this._listSaveButton.hidden && this._listCancelButton.hidden;
  }

  async refreshManagedOptions() {
    const provider = configuredListProvider;
    const key = this.getAttribute("data-arya-list");
    if (!provider?.load || !key || !this._control || this._managedLoading) return;
    this._managedLoading = true;
    try {
      const current = String(this.value ?? "");
      const rows = await provider.load(key);
      if (!Array.isArray(rows) || this._control === null) return;
      this._managedRows = rows;
      this._control.options = rows.map(row => ({
        value: String(row.value ?? ""),
        label: String(row.label ?? row.value ?? ""),
        disabled: !!row.disabled,
        ...(row.description ? { description: row.description } : {}),
        ...(row.group ? { group: row.group } : {})
      }));
      this._control.value = rows.some(row => String(row.value) === current) ? current : "";
      this.updateManagedActions();
    } catch (error) {
      provider.error?.(error);
    } finally {
      this._managedLoading = false;
    }
  }

  get options() {
    if (!["arya-select", "arya-combobox"].includes(this.localName)) return this._control && "options" in this._control ? this._control.options : [];
    return (this._control?.options ?? []).map((item, index) => {
      const option = {
        value: String(item.value ?? ""),
        label: String(item.label ?? item.value ?? ""),
        disabled: !!item.disabled,
        group: item.group,
        description: item.description,
        keywords: item.keywords,
        index
      };
      Object.defineProperties(option, {
        text: { get: () => option.label, set: value => { option.label = String(value); this._setChoiceOptions(this.options); } },
        textContent: { get: () => option.label, set: value => { option.label = String(value); this._setChoiceOptions(this.options); } },
        selected: { get: () => this.value === option.value, set: value => { if (value) this.value = option.value; else if (this.value === option.value) this.value = ""; } }
      });
      return option;
    });
  }

  set options(value) {
    if (!["arya-select", "arya-combobox"].includes(this.localName)) { this.setControlProperty("options", value); return; }
    this._setChoiceOptions(value);
  }

  _setChoiceOptions(value) {
    const items = Array.from(value || []);
    let source = items;
    if (this.localName === "arya-combobox" && items[0] && String(items[0].value ?? "") === "" && !items[0].selected) {
      if (!this.hasAttribute("placeholder") && items[0].label) this.setAttribute("placeholder", String(items[0].label));
      source = items.slice(1);
    }
    const options = source.map(item => ({
      value: String(item.value ?? ""),
      label: String(item.label ?? item.textContent ?? item.text ?? item.value ?? ""),
      disabled: !!item.disabled,
      ...(item.group ? { group: String(item.group) } : {}),
      ...(item.description ? { description: String(item.description) } : {}),
      ...(item.keywords ? { keywords: Array.from(item.keywords) } : {})
    }));
    const current = this.value;
    this.setControlProperty("options", options);
    const explicit = source.find(item => item.selected);
    const nextValue = explicit ? String(explicit.value ?? "") :
      options.some(item => item.value === current) ? current :
      this.localName === "arya-select" ? (options.find(item => item.value === "")?.value ?? options.find(item => !item.disabled)?.value ?? "") : "";
    this.value = nextValue;
    if (!this.hasAttribute("value")) this._selectInitialValue = nextValue;
  }

  get selectedIndex() {
    if (!["arya-select", "arya-combobox"].includes(this.localName)) return -1;
    return this.options.findIndex(option => option.value === this.value);
  }

  set selectedIndex(index) {
    if (!["arya-select", "arya-combobox"].includes(this.localName)) return;
    const option = this.options[Number(index)];
    this.value = option ? option.value : "";
  }

  get length() { return ["arya-select", "arya-combobox"].includes(this.localName) ? this.options.length : undefined; }

  add(option, index) {
    if (!["arya-select", "arya-combobox"].includes(this.localName)) throw new TypeError("add فقط برای کنترل‌های انتخاب آریا پشتیبانی می‌شود.");
    const items = this.options.map(item => ({ value: item.value, label: item.label, disabled: item.disabled, group: item.group, description: item.description, keywords: item.keywords }));
    const next = { value: String(option?.value ?? ""), label: String(option?.textContent ?? option?.text ?? option?.label ?? option?.value ?? ""), disabled: !!option?.disabled };
    if (index === undefined || index === null) items.push(next);
    else items.splice(Math.max(0, Math.min(items.length, Number(index))), 0, next);
    this._setChoiceOptions(items);
  }

  remove(index) {
    if (!["arya-select", "arya-combobox"].includes(this.localName)) return;
    const items = this.options.map(item => ({ value: item.value, label: item.label, disabled: item.disabled, group: item.group, description: item.description, keywords: item.keywords }));
    items.splice(Number(index), 1);
    this._setChoiceOptions(items);
  }

  get innerHTML() {
    if (!["arya-select", "arya-combobox"].includes(this.localName)) return super.innerHTML;
    return this.options.map(option => `<option value="${String(option.value).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;")}">${String(option.label).replace(/&/g,"&amp;").replace(/</g,"&lt;")}</option>`).join("");
  }

  set innerHTML(markup) {
    if (!["arya-select", "arya-combobox"].includes(this.localName)) { super.innerHTML = markup; return; }
    const template = document.createElement("template");
    template.innerHTML = String(markup ?? "");
    const options = [...template.content.querySelectorAll("option")].map(option => ({
      value: option.value,
      label: option.textContent?.trim() ?? option.value,
      disabled: option.disabled,
      group: option.parentElement?.tagName === "OPTGROUP" ? option.parentElement.getAttribute("label") : undefined,
      description: option.dataset.description,
      keywords: option.dataset.keywords?.split(/[,،]\\s*/),
      selected: option.hasAttribute("selected")
    }));
    this._setChoiceOptions(options);
  }

  get selectedOption() {
    return this._control?.selectedOption ?? null;
  }

  get disabled() { return this.hasAttribute("disabled"); }
  set disabled(value) { this.toggleAttribute("disabled", !!value); }
  get required() { return this.hasAttribute("required"); }
  set required(value) { this.toggleAttribute("required", !!value); }
  get name() { return this.getAttribute("name") ?? ""; }
  set name(value) { this.setAttribute("name", String(value ?? "")); }
  get multiple() { return this.hasAttribute("multiple"); }
  set multiple(value) { this.toggleAttribute("multiple", !!value); }
  get form() { return this.closest("form"); }
  get selectedOptions() { return this.options.filter(option => option.selected); }
  get defaultValue() { return this._selectInitialValue ?? this.getAttribute("value") ?? ""; }
  set defaultValue(value) { this._selectInitialValue = String(value ?? ""); }

  focus(options) {
    if (this.localName === "arya-file-upload") {
      const target = this._control?.querySelector("button, input:not([type=hidden])");
      target?.focus(options);
      return;
    }
    if (["arya-select", "arya-combobox", "arya-date-picker", "arya-time-picker"].includes(this.localName) && typeof this._control?.focus === "function") {
      return this._control.focus(options);
    }
    return super.focus(options);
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

const tags = Object.freeze([...Object.keys(definitions), "arya-time-picker", "arya-textbox"]);
window.AryaControls = Object.freeze({
  version: "1.0.0",
  get textbox() { return window.AryaTextBox?.textbox || null; },
  get text() { return window.AryaTextBox?.text || null; },
  get listProvider() { return configuredListProvider; },
  configureLists(provider) {
    if (provider !== null && (!provider || typeof provider.load !== "function")) throw new TypeError("List provider requires load().");
    configuredListProvider = provider;
    document.querySelectorAll("arya-combobox[data-arya-list]").forEach(element => element.dispatchEvent(new CustomEvent("arya:list-provider-ready")));
    return configuredListProvider;
  },
  refreshLists(key) {
    const targets = [...document.querySelectorAll("arya-combobox[data-arya-list]")].filter(element => {
      const current = element.getAttribute("data-arya-list") ?? "";
      return !key || current === key || (String(key).startsWith("base-categories") && current.startsWith("base-categories"));
    });
    return Promise.all(targets.map(element => element.refreshManagedOptions()));
  },
  scan(root = document) {
    if (root && typeof customElements?.upgrade === "function") customElements.upgrade(root);
    return root;
  },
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
