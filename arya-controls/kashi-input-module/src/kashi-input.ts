/*
 * Arya KashiInput Module — نسخهٔ پایه ۲.۴۴.۰
 * منبع مرجع: third_party/kashi/packages/elements/src/basic.ts
 * SHA منبع: 298ace91c4e542f90693e24d6e26f89a1921b736
 * سیاست تأییدشدهٔ آریا: actionable تمام دکمه‌های جایگاه Action، از جمله Reveal داخلی، را کنترل می‌کند.
 * دکمهٔ عمومی ثابت وجود ندارد؛ دکمهٔ داخلی Kashi اولویت دارد و Action سفارشی فقط با action-label تعریف می‌شود.
 * سورس مرجع third_party/kashi دست‌نخورده می‌ماند؛ تغییرات بعدی این ماژول نیازمند تأیید است.
 */
import { numAttr } from "./parts.js";
import { bool, emit, esc, fieldHTML, HTMLBase, msg, num, setMessages, uid } from "./base.js";

const EYE = (off: boolean) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.8 10S4.8 4.5 10 4.5 18.2 10 18.2 10 15.2 15.5 10 15.5 1.8 10 1.8 10Z"/><circle cx="10" cy="10" r="2.5"/>${off ? '<path d="m3 3 14 14"/>' : ""}</svg>`;
const X = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m6 6 8 8M14 6l-8 8"/></svg>';

/** ویژگی‌هایی که مستقیم روی input یا textarea داخلی می‌روند */
/** autocomplete حدسی از روی type (WCAG 1.3.5)؛ ویژگی autocomplete خودتان (حتی off) جایش را می‌گیرد */
const INFER: Partial<Record<string, string>> = { email: "email", tel: "tel", url: "url" };
const PASS = ["name", "placeholder", "autocomplete", "inputmode", "maxlength", "minlength", "pattern", "min", "max", "step", "dir", "spellcheck"];

/**
 * فیلد متنی کاشی با برچسب، راهنما و خطا؛ با clearable دکمهٔ پاک کردن، با type="password" دکمهٔ نمایش رمز،
 * با show-count شمارندهٔ نویسه («۱۲ / ۱۰۰» با maxlength) و با loading اسپینر. input واقعی داخل عنصر است و با name مستقیم در فرم ارسال می‌شود.
 */
export class KashiInput extends HTMLBase {
  static observedAttributes = ["label", "hint", "error", "type", "required", "disabled", "readonly", "clearable", "actionable", "action-label", "revealable", "show-count", "loading", "size", "optional", "aria-label", "value", "variant", ...PASS];
  protected multiline = false;
  protected key = uid("kashi-input");
  protected control!: HTMLInputElement | HTMLTextAreaElement;
  private text = "";
  private revealed = false;
  private rendered = false;
  private valueSet = false;

  connectedCallback() {
    if (!this.rendered && !this.valueSet) this.text = this.getAttribute("value") ?? "";
    this.render();
  }
  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    if (!this.rendered || old === next) return;
    if (name === "value") this.value = next ?? "";
    else {
      this.text = this.control.value;
      this.render();
    }
  }
  get value() {
    return this.rendered ? this.control.value : this.text;
  }
  set value(v: string) {
    this.valueSet = true;
    this.text = String(v ?? "");
    if (this.rendered) {
      this.control.value = this.text;
      this.paint();
    }
  }
  /** ویژگی افزودهٔ آریا؛ منطق اصلی KashiInput در سایر بخش‌ها حفظ شده است. */
  get actionable() { return this.hasAttribute("actionable"); }
  set actionable(value: boolean) { this.toggleAttribute("actionable", Boolean(value)); }
  /** نام دسترس‌پذیر و متن کوتاه Action سفارشی؛ دکمهٔ داخلی Kashi اولویت دارد. */
  get actionLabel() { return this.getAttribute("action-label") ?? ""; }
  set actionLabel(value: string) {
    if (value) this.setAttribute("action-label", value);
    else this.removeAttribute("action-label");
  }

  focus(options?: FocusOptions) {
    this.control?.focus(options);
  }

  protected render() {
    const id = this.key;
    const ariaLabel = this.getAttribute("aria-label");
    const label = this.getAttribute("label");
    const type = this.getAttribute("type") ?? "text";
    const size = this.getAttribute("size");
    const disabled = this.hasAttribute("disabled");
    const code = !this.multiline && this.getAttribute("variant") === "code";
    const attrs = PASS.map((a) => (this.hasAttribute(a) ? ` ${a}="${esc(this.getAttribute(a))}"` : "")).join("");
    const flags = `${this.hasAttribute("required") ? " required" : ""}${disabled ? " disabled" : ""}${this.hasAttribute("readonly") ? " readonly" : ""}${!label && ariaLabel ? ` aria-label="${esc(ariaLabel)}"` : ""}`;
    const control = this.multiline
      ? `<textarea id="${id}" class="k-input__control" rows="${Number(this.getAttribute("rows")) || 4}"${attrs}${flags}></textarea>`
      : `<input id="${id}" class="k-input__control" type="${esc(type === "password" && this.revealed ? "text" : type)}"${attrs}${flags}${code && !this.hasAttribute("spellcheck") ? ' spellcheck="false" autocapitalize="off" autocorrect="off"' : ""}${code && !this.hasAttribute("autocomplete") ? ' autocomplete="off"' : ""}${!code && !this.hasAttribute("autocomplete") && INFER[type] ? ` autocomplete="${INFER[type]}"` : ""}>`;
    const box = `<div class="k-input${code ? " k-input--code" : ""}${this.multiline ? " k-input--textarea" : ""}${bool(this, "autoresize") ? " k-input--autoresize" : ""}${size === "sm" || size === "lg" ? ` k-input--${size}` : ""}" data-size="${size ?? "md"}"${disabled ? ' data-state="disabled"' : ""}><span class="k-input__start"></span>${control}<span class="k-input__end"></span></div>`;
    const optional = this.getAttribute("optional");
    this.querySelector(":scope > .k-field")?.remove();
    this.insertAdjacentHTML("afterbegin", fieldHTML({ id, label, required: this.hasAttribute("required"), optional: optional === null ? null : optional || msg().common.optional, control: box }));
    this.control = this.querySelector(".k-input__control")!;
    this.control.value = this.text;
    this.control.addEventListener("input", () => {
      this.paint();
      emit(this, "kashi-change", { value: this.control.value });
    });
    this.querySelector(".k-input")!.addEventListener("click", (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>("button");
      if (!b) return;
      if (b.dataset.act === "clear") {
        this.control.value = "";
        this.control.dispatchEvent(new Event("input", { bubbles: true }));
        this.control.focus();
        emit(this, "kashi-clear", {});
      } else if (b.dataset.act === "reveal") {
        if (!this.actionable || this.hasAttribute("disabled") || this.hasAttribute("readonly")) return;
        this.revealed = !this.revealed;
        (this.control as HTMLInputElement).type = this.revealed ? "text" : "password";
        this.paint();
        this.querySelector<HTMLButtonElement>('[data-act="reveal"]')?.focus();
      } else if (b.dataset.act === "custom") {
        if (!this.actionable || this.hasAttribute("disabled") || this.hasAttribute("readonly")) return;
        emit(this, "arya-action", { value: this.control.value });
      }
    });
    this.rendered = true;
    this.paint();
  }

  /** دکمه‌های انتهای فیلد، شمارنده و پیام‌ها */
  private paint() {
    const el = this.control;
    const len = el.value.length;
    const off = this.hasAttribute("disabled") || this.hasAttribute("readonly");
    if ((!bool(this, "actionable") || off) && this.getAttribute("type") === "password" && this.revealed) {
      this.revealed = false;
      (el as HTMLInputElement).type = "password";
    }
    const start = this.querySelector<HTMLElement>(".k-input__start")!;
    const end = this.querySelector<HTMLElement>(".k-input__end")!;
    const password = !this.multiline && this.getAttribute("type") === "password" && this.getAttribute("revealable") !== "false";
    // Clear در ابتدای DOM قرار می‌گیرد؛ کنترل اصلی Kashi بدون تغییر در میانه می‌ماند.
    start.innerHTML = bool(this, "clearable") && len > 0 && !off
      ? `<button type="button" class="k-input__action" data-act="clear" aria-label="${esc(msg().input.clear)}">${X}</button>`
      : "";
    start.style.display = start.innerHTML ? "contents" : "none";
    // هر کنترل فقط یک Action دارد: دکمهٔ داخلی Kashi اولویت دارد؛ در غیر این صورت Action سفارشی اختیاری است.
    const actionable = bool(this, "actionable") && !off;
    const customLabel = this.getAttribute("action-label")?.trim() ?? "";
    const actionButton = !actionable
      ? ""
      : password
        ? `<button type="button" class="k-input__action" data-act="reveal" aria-label="${esc(this.revealed ? msg().input.hide : msg().input.show)}" aria-pressed="${this.revealed}">${EYE(this.revealed)}</button>`
        : customLabel
          ? `<button type="button" class="k-input__action" data-act="custom" aria-label="${esc(customLabel)}">${esc(customLabel)}</button>`
          : "";
    end.innerHTML = [
      bool(this, "loading") ? `<span class="k-input__addon"><span class="k-spinner k-spinner--sm" role="status" aria-label="${esc(msg().input.checking)}"></span></span>` : "",
      actionButton,
    ].join("");
    end.style.display = end.innerHTML ? "contents" : "none";
    const field = this.querySelector<HTMLElement>(":scope > .k-field")!;
    const countId = `${this.key}-count`;
    // شمارندهٔ قبلی پیش از هر paint حذف می‌شود تا با تایپ/تغییر ویژگی‌ها تکثیر نشود.
    field.querySelector(":scope > .k-field__hint-row .k-counter")?.remove();
    setMessages(field, el, this.key, this.getAttribute("error"), this.getAttribute("hint"), bool(this, "show-count") ? countId : null);
    if (bool(this, "show-count")) {
      const max = numAttr(this, "maxlength", 0);
      let row = field.querySelector(":scope > .k-field__hint-row");
      if (!row) {
        row = document.createElement("div");
        row.className = "k-field__hint-row";
        row.innerHTML = '<div class="k-field__hints"></div>';
        field.append(row);
      }
      const counter = document.createElement("span");
      counter.className = "k-counter";
      counter.id = countId;
      if (max && len > max) counter.setAttribute("data-over", "");
      counter.textContent = max ? `${num(this, len)} / ${num(this, max)}` : num(this, len);
      row.append(counter);
    }
  }
}
