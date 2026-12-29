/**
 * یادداشت نسخه: چیدمان اکشن‌های ردیف با الگوی Flex خود Kashi انجام می‌شود؛ اکشن آغازین، بدنهٔ منعطف و اکشن انتهایی با جهت طبیعی RTL/LTR آینه می‌شوند. ویرایش و حذف ابتدا در UI اعمال و سپس در پس‌زمینه در provider ذخیره می‌شوند.
 * تغییرات بعدی این ماژول فقط با تأیید صریح مالک پروژه مجاز است.
 */
import { normalizePersian, persianMatch, matchRange } from "@kashi-ui/persian";
import { iconSvg } from "@kashi-ui/icons/core";
import { afterParse, define, emit, esc, fieldHTML, HTMLBase, msg, num, setMessages, syncHidden, uid } from "./base.js";

/** فهرست از آرایه یا iterable؛ مقدار نامعتبر به فهرست خالی تبدیل می‌شود. */
const toList = <T>(value: unknown): T[] =>
  value && typeof value === "object" && Symbol.iterator in value
    ? [...(value as Iterable<T>)].filter((item) => item != null)
    : [];

export interface ComboboxOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
  /** نام گروه برای دسته‌بندی گزینه‌ها */
  group?: string;
  /** کلمه‌های اضافه برای جستجو، مثل نام انگلیسی */
  keywords?: string[];
  /** اجازهٔ ویرایش این گزینه؛ فقط همراه provider.update */
  editable?: boolean;
  /** اجازهٔ حذف این گزینه؛ فقط همراه provider.remove */
  deletable?: boolean;
}

/** منبع دادهٔ تزریقی؛ هیچ درخواست شبکه‌ای از داخل کنترل انجام نمی‌شود. */
export interface ComboboxDataProvider {
  list: () => ComboboxOption[] | Promise<ComboboxOption[]>;
  add?: (option: ComboboxOption) => ComboboxOption | void | Promise<ComboboxOption | void>;
  update?: (value: string, changes: Partial<ComboboxOption>) => ComboboxOption | void | Promise<ComboboxOption | void>;
  remove?: (value: string) => void | Promise<void>;
}

/** متن یکدست برای جستجو: ي/ی، ك/ک، ارقام، حروف کوچک */
export const searchText = (s: string) => normalizePersian(s, { digits: "latin" }).toLowerCase();

/** بیشترین تعداد گزینهٔ رسم‌شده؛ برای فهرست‌های بلند مثل ۱۲۰۰ شهر، بقیه با تایپ پیدا می‌شوند */
const MAX_RENDER = 300;
const icon = (name: string) => iconSvg(name, { size: 16 }) ?? "";
const CHEVRON = icon("chevron-down");
const CHECK = icon("check");

/**
 * یادداشت معماری: انتقال مستقل کمبوباکس عمومی Kashi 2.44.0 به آریا؛ منطق و رفتار مرجع حفظ شده است.
 * فقط تگ عمومی arya-kashi-combobox ثبت می‌شود؛ انتخاب‌گرهای استان و شهر عمداً خارج از این ماژول‌اند.
 * Clear با clearable و همان کلاس/الگوی دکمهٔ پاک‌سازی KashiInput در جایگاه شروع فیلد نمایش داده می‌شود.
 * افزودن/ویرایش/حذف فقط از طریق dataProvider تزریقی و مجوزهای هر گزینه انجام می‌شود؛ حذف پس از تأیید ردیفی اجرا می‌شود.
 * دکمه‌های Edit/Delete و Confirm/Cancel از الگوی k-input__action استفاده می‌کنند؛ گروه در انتهای منطقی ردیف است و ترتیب با RTL/LTR آینه می‌شود.
 * آیکون‌ها از @kashi-ui/icons/core و build آفلاین محلی استفاده می‌کنند.
 * وابستگی‌های base.ts و @kashi-ui/persian و CSS محلی در build آفلاین بسته‌بندی می‌شوند.
 * تغییرات بعدی این کنترل نیازمند تأیید جداگانه است.
 */
/**
 * جستجو و انتخاب با الگوی Combobox در WAI-ARIA: تایپ فهرست را فیلتر می‌کند، ↑↓ حرکت، Enter انتخاب،
 * Esc بستن (و در حالت بسته، پاک کردن). جستجو «علي» و «علی» را یکی می‌داند.
 * گزینه‌ها از فرزندان <option> (با data-description و <optgroup>) یا ویژگی options با JavaScript.
 */
export class AryaKashiCombobox extends HTMLBase {
  static slotted = true;
  static observedAttributes = ["label", "hint", "error", "placeholder", "required", "disabled", "clearable", "actionable", "name", "value", "empty-message", "aria-label"];
  protected selected: ComboboxOption | null = null;
  protected query = "";
  private list: ComboboxOption[] | null = null;
  private provider: ComboboxDataProvider | null = null;
  private filtered: ComboboxOption[] = [];
  private editingValue: string | null = null;
  private deleteConfirmValue: string | null = null;
  private actionButton!: HTMLButtonElement;
  private typing = false;
  private isOpen = false;
  private active = -1;
  private rendered = false;
  protected valueSet = false;
  protected key = uid("kashi-combo");
  protected input!: HTMLInputElement;
  private listbox!: HTMLUListElement;
  private live!: HTMLElement;
  /** برچسب پیش‌فرض وقتی label داده نشود */
  protected get defaultLabel(): string | null {
    return null;
  }
  protected get defaultPlaceholder(): string {
    return "";
  }

  connectedCallback() {
    afterParse(() => {
      if (!this.isConnected) return;
      if (!this.rendered) {
        if (this.list === null) this.list = this.readOptions();
        if (Object.prototype.hasOwnProperty.call(this, "value")) {
          const v = (this as { value?: string }).value;
          delete (this as { value?: unknown }).value;
          this.value = v ?? "";
        } else if (!this.valueSet) {
          const v = this.getAttribute("value");
          this.selected = v ? this.find(v) : null;
          this.query = this.selected?.label ?? "";
        }
      }
      this.render();
    });
  }
  disconnectedCallback() {
    document.removeEventListener("pointerdown", this.onOutside);
  }
  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    if (!this.rendered || old === next) return;
    if (name === "value") this.value = next ?? "";
    else if (name === "actionable") this.paintAction();
    else this.render();
  }

  /** گزینه‌ها با JavaScript: [{ value, label, description?, group?, keywords?, disabled? }] */
  get options(): ComboboxOption[] {
    return this.list ?? [];
  }
  set options(list: ComboboxOption[]) {
    this.list = toList(list);
    if (this.selected) this.selected = this.find(this.selected.value);
    if (this.rendered) this.sync();
  }
  /** مقدار گزینهٔ انتخاب‌شده، یا رشتهٔ خالی */
  get value(): string {
    return this.selected?.value ?? "";
  }
  set value(v: string) {
    this.valueSet = true;
    this.selected = v ? this.find(v) : null;
    this.query = this.selected?.label ?? "";
    this.typing = false;
    if (this.rendered) this.sync();
  }
  /** منبع داده؛ متدهای مفقود، اکشن متناظر را پنهان می‌کنند. */
  get dataProvider(): ComboboxDataProvider | null { return this.provider; }
  set dataProvider(provider: ComboboxDataProvider | null) {
    this.provider = provider;
    if (provider) void this.loadProvider();
    else this.paintAction();
  }
  /** گزینهٔ انتخاب‌شده با همهٔ اطلاعاتش */
  get selectedOption(): ComboboxOption | null {
    return this.selected;
  }
  focus(options?: FocusOptions) {
    this.input?.focus(options);
  }

  private readOptions(): ComboboxOption[] {
    const out: ComboboxOption[] = [];
    for (const el of [...this.querySelectorAll<HTMLOptionElement>(":scope > option, :scope > optgroup > option")]) {
      const group = el.parentElement?.tagName === "OPTGROUP" ? (el.parentElement.getAttribute("label") ?? undefined) : undefined;
      out.push({
        value: el.value,
        label: el.textContent?.trim() ?? el.value,
        description: el.dataset.description,
        keywords: el.dataset.keywords?.split(/[,،]\s*/),
        disabled: el.disabled,
        editable: el.dataset.editable === "true",
        deletable: el.dataset.deletable === "true",
        group,
      });
    }
    for (const el of [...this.querySelectorAll(":scope > option, :scope > optgroup")]) el.remove();
    return out;
  }

  /** گزینه‌های قابل نمایش برای این جستجو؛ زیرکلاس‌ها (شهر) گزینهٔ «شهر دیگر» اضافه می‌کنند */
  protected source(_query: string): ComboboxOption[] {
    return this.options;
  }
  protected accepts(o: ComboboxOption, query: string): boolean {
    // جستجوی فارسی کاشی: ي/ی و ك/ک، نیم‌فاصله، فینگلیش («mamad» ← «ممد») و چیدمان اشتباه صفحه‌کلید
    if (!query.trim()) return true;
    return [o.label, o.description ?? "", ...(o.keywords ?? [])].some((t) => persianMatch(query, t) > 0);
  }
  protected find(value: string): ComboboxOption | null {
    return this.source("").find((o) => o.value === value) ?? null;
  }
  /** اطلاعات رویداد kashi-change */
  protected detail(): Record<string, unknown> {
    return { value: this.value, option: this.selected };
  }

  private render() {
    const id = this.key;
    const ariaLabel = this.getAttribute("aria-label");
    const label = this.hasAttribute("label") ? this.getAttribute("label") : ariaLabel ? null : this.defaultLabel;
    const required = this.hasAttribute("required");
    const disabled = this.hasAttribute("disabled");
    const listId = `${id}-list`;
    const control = `<div class="k-combobox"><div class="k-input"${disabled ? ' data-state="disabled"' : ""}><span class="k-input__start"></span><input id="${id}" class="k-input__control" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${listId}" autocomplete="off" placeholder="${esc(this.getAttribute("placeholder") ?? this.defaultPlaceholder)}"${required ? " required" : ""}${disabled ? " disabled" : ""}${!label && ariaLabel ? ` aria-label="${esc(ariaLabel)}"` : ""}><button type="button" tabindex="-1" class="k-input__action k-combobox__toggle" aria-label="${esc(msg().combobox.toggle)}"${disabled ? " disabled" : ""}>${CHEVRON}</button></div><ul id="${listId}" role="listbox" class="k-listbox" hidden style="inset-block-start: calc(100% + 6px)"${label ? ` aria-label="${esc(label)}"` : ` aria-labelledby="${id}"`}></ul><span class="k-sr-only" aria-live="polite"></span></div>`;
    this.querySelector(":scope > .k-field")?.remove();
    this.insertAdjacentHTML("afterbegin", fieldHTML({ id, label, required, control }));
    this.input = this.querySelector("input.k-input__control")!;
    this.listbox = this.querySelector(".k-listbox")!;
    this.live = this.querySelector(".k-combobox > .k-sr-only")!;
    this.actionButton = this.querySelector(".k-combobox__toggle")!;
    this.isOpen = false;
    this.input.addEventListener("input", () => {
      this.paintClear();
      this.query = this.input.value;
      this.typing = true;
      this.active = -1;
      this.open(false);
      this.paintAction();
      emit(this, "kashi-input", { query: this.query });
    });
    this.input.addEventListener("keydown", (e) => this.onKey(e));
    this.input.addEventListener("click", () => !this.isOpen && this.open());
    this.input.addEventListener("blur", (e) => {
      if (this.contains(e.relatedTarget as Node)) return;
      this.close();
    });
    this.querySelector(".k-combobox")!.addEventListener("click", (e) => {
      const clear = (e.target as Element).closest<HTMLButtonElement>('[data-act="clear"]');
      if (!clear) return;
      e.preventDefault();
      e.stopPropagation();
      this.commit(null);
      emit(this, "kashi-clear", {});
      this.input.focus();
    });
    this.actionButton.addEventListener("click", () => {
      if (this.actionButton.dataset.act === "add") { void this.addTypedOption(); return; }
      if (this.isOpen) this.close();
      else { this.typing = false; this.query = this.selected?.label ?? ""; this.open(); this.input.focus(); }
    });
    this.listbox.addEventListener("pointerdown", (e) => {
      if (!(e.target as Element).closest("button,input")) e.preventDefault(); // فوکوس فیلد و اکشن‌های داخل گزینه حفظ شود
    });
    this.listbox.addEventListener("click", (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>("button[data-act]");
      if (button) {
        e.preventDefault(); e.stopPropagation();
        const value = button.dataset.value ?? "";
        if (button.dataset.act === "edit-option") this.startEdit(value);
        else if (button.dataset.act === "save-option") void this.saveEdit(value);
        else if (button.dataset.act === "cancel-option") this.cancelEdit();
        else if (button.dataset.act === "delete-option") this.startDelete(value);
        else if (button.dataset.act === "confirm-delete") void this.deleteOption(value);
        else if (button.dataset.act === "cancel-delete") this.cancelDelete();
        return;
      }
      const li = (e.target as Element).closest<HTMLElement>('[role="option"]');
      if (!li || li.getAttribute("aria-disabled") === "true") return;
      this.commit(this.filtered[Number(li.dataset.i)]);
    });
    this.listbox.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this.deleteConfirmValue) {
        e.preventDefault();
        this.cancelDelete();
        return;
      }
      const target = e.target as HTMLInputElement;
      if (!target.matches(".k-combobox__edit-input")) return;
      if (e.key === "Enter") { e.preventDefault(); void this.saveEdit(target.dataset.value ?? ""); }
      else if (e.key === "Escape") { e.preventDefault(); this.cancelEdit(); }
    });
    this.listbox.addEventListener("pointermove", (e) => {
      const li = (e.target as Element).closest<HTMLElement>('[role="option"]');
      if (li && li.getAttribute("aria-disabled") !== "true" && Number(li.dataset.i) !== this.active) this.setActive(Number(li.dataset.i));
    });
    this.rendered = true;
    this.paintClear();
    this.paintAction();
    this.sync();
  }

  /** متن فیلد، فیلد پنهان، خطا و فهرست را با وضعیت فعلی هماهنگ می‌کند */
  protected sync() {
    if (!this.typing && this.input.value !== this.query) this.input.value = this.query;
    this.paintClear();
    this.paintAction();
    setMessages(this.querySelector(":scope > .k-field")!, this.input, this.key, this.getAttribute("error"), this.getAttribute("hint"));
    this.syncHidden();
    if (this.isOpen) this.renderList();
  }
  protected syncHidden() {
    syncHidden(this, this.getAttribute("name"), this.value);
  }

  /** نمایش Clear مطابق قرارداد clearable در KashiInput؛ دکمه فقط هنگام وجود متن و فعال بودن کنترل دیده می‌شود. */
  private paintClear() {
    const start = this.querySelector<HTMLElement>(".k-input__start");
    if (!start) return;
    const visible = this.hasAttribute("clearable") && !!this.input?.value && !this.hasAttribute("disabled");
    start.innerHTML = visible
      ? `<button type="button" class="k-input__action" data-act="clear" aria-label="${esc(msg().input.clear)}"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m6 6 8 8M14 6l-8 8"/></svg></button>`
      : "";
    start.style.display = visible ? "contents" : "none";
  }

  private enabled() {
    return this.filtered.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0);
  }

  private open(reset = true, at: "first" | "last" | "selected" = "selected") {
    if (this.hasAttribute("disabled")) return;
    this.isOpen = true;
    this.input.setAttribute("aria-expanded", "true");
    this.listbox.hidden = false;
    this.toggleAttribute("data-open", true);
    this.querySelector(".k-combobox")!.setAttribute("data-open", "");
    this.filter();
    if (reset) {
      const en = this.enabled();
      const sel = this.filtered.findIndex((o) => o.value === this.selected?.value);
      this.active = at === "last" ? (en.at(-1) ?? -1) : at === "first" || sel < 0 ? (en[0] ?? -1) : sel;
    }
    this.renderList();
    this.paintAction();
    document.addEventListener("pointerdown", this.onOutside);
  }

  close() {
    if (!this.rendered) return;
    this.isOpen = false;
    this.input.setAttribute("aria-expanded", "false");
    this.input.removeAttribute("aria-activedescendant");
    this.listbox.hidden = true;
    this.querySelector(".k-combobox")!.removeAttribute("data-open");
    this.live.textContent = "";
    document.removeEventListener("pointerdown", this.onOutside);
    // متن تازه فقط وقتی حفظ می‌شود که گزینه‌ای هم‌نام وجود نداشته و provider اجازهٔ افزودن بدهد.
    if (this.typing && !(this.query.trim() && this.canAddQuery())) {
      this.typing = false;
      this.query = this.selected?.label ?? "";
      this.input.value = this.query;
    }
    this.paintAction();
  }

  private onOutside = (e: PointerEvent) => {
    if (!this.contains(e.target as Node)) this.close();
  };

  private filter() {
    const all = this.source(this.typing ? this.query : "");
    this.filtered = this.typing ? all.filter((o) => this.accepts(o, this.query)) : all;
  }

  private renderList() {
    const q = this.typing ? searchText(this.query.trim()) : "";
    const mark = (text: string) => {
      const r = q ? matchRange(text, q) : null; // اندیس روی متن اصلی، نه متن یکدست‌شده
      return !r ? esc(text) : `${esc(text.slice(0, r[0]))}<mark>${esc(text.slice(r[0], r[1]))}</mark>${esc(text.slice(r[1]))}`;
    };
    const listId = `${this.key}-list`;
    let last: string | undefined;
    const shown = this.filtered.slice(0, MAX_RENDER);
    const items = shown.map((o, i) => {
      const header = o.group && o.group !== last ? `<li role="presentation" class="k-listbox__group">${esc(o.group)}</li>` : "";
      last = o.group;
      const on = o.value === this.selected?.value;
      const editing = this.editingValue === o.value;
      const confirmingDelete = this.deleteConfirmValue === o.value;
      const canEdit = o.editable === true && typeof this.provider?.update === "function";
      const canDelete = o.deletable === true && typeof this.provider?.remove === "function";
      const leadingAction = editing
        ? `<button type="button" class="k-input__action" data-act="save-option" data-value="${esc(o.value)}" aria-label="${esc(msg().common.save)}">${icon("check")}</button>`
        : confirmingDelete
          ? `<button type="button" class="k-input__action" data-act="confirm-delete" data-value="${esc(o.value)}" aria-label="${esc(msg().common.removeShort)}">${icon("check")}</button>`
          : canEdit
            ? `<button type="button" class="k-input__action" data-act="edit-option" data-value="${esc(o.value)}" aria-label="${esc(msg().common.edit)}">${icon("edit")}</button>`
            : "";
      const trailingAction = editing
        ? `<button type="button" class="k-input__action" data-act="cancel-option" data-value="${esc(o.value)}" aria-label="${esc(msg().common.cancel)}">${icon("close")}</button>`
        : confirmingDelete
          ? `<button type="button" class="k-input__action" data-act="cancel-delete" data-value="${esc(o.value)}" aria-label="${esc(msg().common.cancel)}">${icon("close")}</button>`
          : canDelete
            ? `<button type="button" class="k-input__action" data-act="delete-option" data-value="${esc(o.value)}" aria-label="${esc(msg().common.removeShort)}">${icon("trash")}</button>`
            : "";
      const body = editing
        ? `<span class="k-option__body"><input class="k-input__control k-combobox__edit-input" data-value="${esc(o.value)}" aria-label="${esc(msg().common.edit)}" value="${esc(o.label)}"></span>`
        : `<span class="k-option__body"><span>${mark(o.label)}</span>${o.description ? `<span class="k-option__desc">${esc(o.description)}</span>` : ""}</span>`;
      const showSelectionCheck = on && !leadingAction && !trailingAction;
      return `${header}<li id="${listId}-${i}" data-i="${i}" role="option" aria-selected="${on}"${o.disabled ? ' aria-disabled="true"' : ""}${i === this.active ? " data-active" : ""} class="k-option">${leadingAction}${body}${showSelectionCheck ? `<span class="k-option__check">${CHECK}</span>` : ""}${trailingAction}</li>`;
    });
    if (!this.filtered.length) items.push(`<li class="k-listbox__empty" role="option" aria-disabled="true" aria-selected="false">${esc(this.getAttribute("empty-message") ?? msg().common.noResults)}</li>`);
    if (this.filtered.length > MAX_RENDER) items.push(`<li class="k-listbox__empty" role="presentation">${esc(msg().combobox.more(num(this, this.filtered.length - MAX_RENDER)))}</li>`);
    this.listbox.innerHTML = items.join("");
    this.live.textContent = this.typing ? msg().common.results(num(this, this.filtered.length)) : "";
    this.setActive(this.active);
    const edit = this.editingValue ? this.listbox.querySelector<HTMLInputElement>(".k-combobox__edit-input") : null;
    if (edit) { edit.focus(); edit.select(); }
    else if (this.deleteConfirmValue) this.listbox.querySelector<HTMLButtonElement>('[data-act="confirm-delete"]')?.focus();
  }

  private setActive(i: number) {
    this.active = i;
    this.listbox.querySelector("[data-active]")?.removeAttribute("data-active");
    const li = i >= 0 ? this.listbox.querySelector<HTMLElement>(`[data-i="${i}"]`) : null;
    if (li) {
      li.setAttribute("data-active", "");
      li.scrollIntoView?.({ block: "nearest" });
      this.input.setAttribute("aria-activedescendant", li.id);
    } else this.input.removeAttribute("aria-activedescendant");
  }

  private move(delta: number) {
    const en = this.enabled().filter((i) => i < MAX_RENDER);
    if (!en.length) return;
    const pos = en.indexOf(this.active);
    this.setActive(en[(pos + delta + en.length) % en.length]);
  }

  private onKey(e: KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      this.isOpen ? this.move(1) : this.open(true, e.altKey ? "selected" : "first");
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      this.isOpen ? this.move(-1) : this.open(true, "last");
    } else if (e.key === "Enter" && this.isOpen && this.active >= 0) {
      e.preventDefault();
      this.commit(this.filtered[this.active]);
    } else if (e.key === "Escape") {
      if (this.isOpen) {
        e.preventDefault();
        this.close();
      } else if (this.input.value) {
        e.preventDefault();
        this.commit(null);
      }
    } else if ((e.key === "Home" || e.key === "End") && this.isOpen) {
      e.preventDefault();
      const en = this.enabled();
      this.setActive((e.key === "Home" ? en[0] : en.at(-1)) ?? -1);
    }
  }

  protected commit(o: ComboboxOption | null) {
    const changed = (o?.value ?? null) !== (this.selected?.value ?? null);
    this.selected = o;
    this.query = o?.label ?? "";
    this.typing = false;
    this.input.value = this.query;
    this.paintClear();
    this.close();
    this.sync();
    if (changed) emit(this, "kashi-change", this.detail());
  }

  private canAddQuery(): boolean {
    const text = this.query.trim();
    return !!text && typeof this.provider?.add === "function" &&
      !this.options.some((option) => searchText(option.label.trim()) === searchText(text));
  }

  private paintAction() {
    if (!this.actionButton) return;
    const add = this.hasAttribute("actionable") && this.typing && this.canAddQuery();
    this.actionButton.hidden = this.isOpen && !add;
    this.actionButton.tabIndex = add ? 0 : -1;
    this.actionButton.dataset.act = add ? "add" : "toggle";
    this.actionButton.setAttribute("aria-label", add ? msg().common.save : msg().combobox.toggle);
    this.actionButton.innerHTML = add ? icon("plus") : CHEVRON;
    this.actionButton.disabled = this.hasAttribute("disabled");
  }

  private async loadProvider() {
    const provider = this.provider;
    if (!provider || typeof provider.list !== "function") return;
    const items = await provider.list();
    if (provider !== this.provider || !Array.isArray(items)) return;
    this.list = toList<ComboboxOption>(items);
    if (this.selected) this.selected = this.find(this.selected.value);
    if (this.rendered) this.sync();
  }

  private async addTypedOption() {
    const provider = this.provider;
    const label = this.query.trim();
    if (!provider || typeof provider.add !== "function" || !label || !this.canAddQuery()) return;
    const option: ComboboxOption = { value: label, label };
    const created = await provider.add(option);
    const result = created && typeof created === "object" ? created : option;
    if (!this.list) this.list = [];
    if (!this.list.some((item) => item.value === result.value)) this.list = [...this.list, result];
    this.editingValue = null;
    emit(this, "arya-option-add", { option: result });
    this.commit(result);

  }

  private startEdit(value: string) {
    const option = this.options.find((item) => item.value === value);
    if (!option || option.editable !== true || typeof this.provider?.update !== "function") return;
    this.deleteConfirmValue = null;
    this.editingValue = value;
    this.renderList();
  }

  private cancelEdit() {
    this.editingValue = null;
    if (this.isOpen) this.renderList();
  }

  private startDelete(value: string) {
    const option = this.options.find((item) => item.value === value);
    if (!option || option.deletable !== true || typeof this.provider?.remove !== "function") return;
    this.editingValue = null;
    this.deleteConfirmValue = value;
    this.renderList();
  }

  private cancelDelete() {
    this.deleteConfirmValue = null;
    if (this.isOpen) this.renderList();
  }

  private async saveEdit(value: string) {
    const provider = this.provider;
    const option = this.options.find((item) => item.value === value);
    const input = this.listbox.querySelector<HTMLInputElement>(".k-combobox__edit-input");
    const label = input?.value.trim();
    if (!provider || typeof provider.update !== "function" || !option || option.editable !== true || !label) return;

    // ابتدا UI و انتخاب فعلی فوراً به‌روز می‌شوند؛ ذخیره‌سازی provider در پس‌زمینه انجام می‌شود.
    const optimistic: ComboboxOption = { ...option, label };
    this.list = this.options.map((item) => item.value === value ? optimistic : item);
    this.editingValue = null;
    if (this.selected?.value === value) {
      this.selected = optimistic;
      this.query = label;
      this.input.value = label;
    }
    this.filter();
    this.sync();

    try {
      const updated = await provider.update(value, { label });
      if (this.options.find((item) => item.value === value) !== optimistic) return;
      const result = updated && typeof updated === "object" ? updated : optimistic;
      this.list = this.options.map((item) => item.value === value ? result : item);
      if (this.selected?.value === value) {
        this.selected = result;
        this.query = result.label;
        this.input.value = result.label;
      }
      this.filter();
      emit(this, "arya-option-update", { value, option: result });
      this.sync();
    } catch (error) {
      // فقط همان تغییر خوش‌بینانه rollback می‌شود؛ تغییر جدیدتر کاربر بازنویسی نخواهد شد.
      if (this.options.find((item) => item.value === value) === optimistic) {
        this.list = this.options.map((item) => item.value === value ? option : item);
        if (this.selected?.value === value) {
          this.selected = option;
          this.query = option.label;
          this.input.value = option.label;
        }
        this.filter();
        this.sync();
      }
      emit(this, "arya-option-update-error", { value, option, error });
    }
  }

  private async deleteOption(value: string) {
    const provider = this.provider;
    const before = this.options;
    const index = before.findIndex((item) => item.value === value);
    const option = index >= 0 ? before[index] : null;
    if (!provider || typeof provider.remove !== "function" || !option || option.deletable !== true) return;

    const selectedBefore = this.selected?.value === value ? this.selected : null;
    this.list = before.filter((item) => item.value !== value);
    this.editingValue = null;
    this.deleteConfirmValue = null;
    if (selectedBefore) {
      this.selected = null;
      this.query = "";
      this.typing = false;
      this.input.value = "";
    }
    this.filter();
    if (this.active >= this.filtered.length) this.active = this.filtered.length - 1;
    this.sync();

    try {
      await provider.remove(value);
      emit(this, "arya-option-remove", { value, option });
    } catch (error) {
      // در صورت شکست، فقط وقتی مقدار دیگری با همین کلید وارد فهرست نشده باشد، ردیف برمی‌گردد.
      if (!this.options.some((item) => item.value === value)) {
        const restored = [...this.options];
        restored.splice(Math.min(index, restored.length), 0, option);
        this.list = restored;
        if (selectedBefore && !this.selected) {
          this.selected = selectedBefore;
          this.query = selectedBefore.label;
          this.input.value = selectedBefore.label;
        }
        this.filter();
        this.sync();
      }
      emit(this, "arya-option-remove-error", { value, option, error });
    }
  }
}

define("arya-kashi-combobox", AryaKashiCombobox, "block");
