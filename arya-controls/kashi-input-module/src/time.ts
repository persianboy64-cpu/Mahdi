/* یادداشت نسخه: TimePicker آریا با ورود سریع HHMM/HHMMSS، انتخاب سه‌ستونهٔ ساعت/دقیقه/ثانیه و Clear درون قاب؛ قرارداد Kashi حفظ شده است. تغییر بعدی این بخش نیازمند تأیید مالک پروژه است. */
// صفحهٔ ساعت و انتخاب ساعت؛ همتای TimeClock و TimePicker در @kashi-ui/react با همان کلاس‌های k-clock و k-timepicker.
import { formatTime, parseTime, toFaDigits } from "@kashi-ui/persian";
import { define, digitsOf, emit, esc, fieldHTML, HTMLBase, msg, setMessages, syncHidden, uid, keepInView, focusLeft } from "./base.js";

type View = "hour" | "minute";
const DAY = 24 * 60;
const pad = (n: number) => String(n).padStart(2, "0");
const toMin = (s: string | null | undefined) => {
  const t = s ? parseTime(s) : null;
  return t ? t.hours * 60 + t.minutes : null;
};
const fmt = (m: number) => formatTime({ hours: Math.floor(m / 60), minutes: m % 60 });
type ParsedTime = { minutes: number; seconds: number };
function parseTimeParts(value: string): ParsedTime | null {
  const raw = String(value ?? "").replace(/[۰-۹٠-٩]/g, (digit) => {
    const code = digit.charCodeAt(0);
    return String(code >= 0x660 && code <= 0x669 ? code - 0x660 : code - 0x6f0);
  }).trim();
  if (!raw) return null;
  let parts: number[];
  if (raw.includes(":")) {
    if (!/^\d{1,2}:\d{1,2}(?::\d{1,2})?$/.test(raw)) return null;
    parts = raw.split(":").map(Number);
  } else {
    if (!/^\d{1,6}$/.test(raw)) return null;
    if (raw.length <= 2) parts = [Number(raw), 0, 0];
    else if (raw.length <= 4) parts = [Number(raw.slice(0, -2)), Number(raw.slice(-2)), 0];
    else parts = [Number(raw.slice(0, -4)), Number(raw.slice(-4, -2)), Number(raw.slice(-2))];
  }
  const [hour, minute, second = 0] = parts;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) return null;
  return { minutes: hour * 60 + minute, seconds: second };
}
// شعاع حلقه‌ها به درصدِ پهنای صفحه؛ ۱ تا ۱۲ داخل، ۰۰ و ۱۳ تا ۲۳ بیرون
const OUTER = 40;
const INNER = 26;
const isInner = (h: number) => h >= 1 && h <= 12;
const hourAngle = (h: number) => (h % 12) * 30;
const CLOCK = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M10 6v4l2.5 2"/></svg>';

/**
 * صفحهٔ ساعت عقربه‌ای ۲۴ساعته: اول ساعت، بعد دقیقه. کلیک، کشیدن یا کیبورد (↑↓←→، Home/End، Enter).
 * رویدادها: kashi-change با هر انتخاب، kashi-complete وقتی دقیقه انتخاب شد.
 */
export class KashiTimeClock extends HTMLBase {
  static observedAttributes = ["value", "view", "min", "max", "step", "digits", "aria-label"];
  private current: number | null = null;
  private mode: View = "hour";
  private valueSet = false;
  private rendered = false;
  private dragging = false;

  connectedCallback() {
    if (!this.rendered) {
      if (!this.valueSet) this.current = toMin(this.getAttribute("value"));
      if (this.getAttribute("view") === "minute") this.mode = "minute";
    }
    this.render();
  }
  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    if (!this.rendered || old === next) return;
    if (name === "value") this.current = toMin(next);
    if (name === "view") this.mode = next === "minute" ? "minute" : "hour";
    this.render();
  }

  /** ساعت به شکل HH:MM:SS، یا رشتهٔ خالی */
  get value() {
    return this.current === null ? "" : fmt(this.current);
  }
  set value(v: string) {
    this.valueSet = true;
    this.current = toMin(v);
    if (this.rendered) this.render();
  }
  /** "hour" یا "minute" */
  get view(): View {
    return this.mode;
  }
  set view(v: View) {
    this.mode = v === "minute" ? "minute" : "hour";
    if (this.rendered) this.render();
  }
  focus(options?: FocusOptions) {
    this.querySelector<HTMLElement>(".k-clock__dial")?.focus(options);
  }

  private get step() {
    return Math.max(1, Number(this.getAttribute("step")) || 5);
  }
  private get lo() {
    return toMin(this.getAttribute("min")) ?? 0;
  }
  private get hi() {
    return toMin(this.getAttribute("max")) ?? DAY - 1;
  }
  private hourOk(h: number) {
    return h * 60 + 59 >= this.lo && h * 60 <= this.hi;
  }
  private minuteOk(h: number, m: number) {
    return h * 60 + m >= this.lo && h * 60 + m <= this.hi;
  }
  private f(s: string) {
    return digitsOf(this) === "latin" ? s : toFaDigits(s);
  }

  private set(mins: number) {
    const v = Math.min(this.hi, Math.max(this.lo, mins));
    const changed = v !== this.current;
    this.current = v;
    this.render();
    if (changed) emit(this, "kashi-change", { value: fmt(v) });
  }
  private setMode(v: View) {
    this.mode = v;
    this.render();
  }
  private pickHour(h: number) {
    if (this.hourOk(h)) this.set(h * 60 + (this.current === null ? 0 : this.current % 60));
  }
  private pickMinute(m: number) {
    const h = this.current === null ? Math.floor(this.lo / 60) : Math.floor(this.current / 60);
    if (!this.minuteOk(h, m)) return false;
    this.set(h * 60 + m);
    return true;
  }
  private fromPoint(e: PointerEvent, dial: HTMLElement) {
    const r = dial.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const angle = (Math.atan2(dx, -dy) * 180) / Math.PI + 360;
    const dist = (Math.hypot(dx, dy) / r.width) * 100;
    if (this.mode === "hour") {
      const i = Math.round(angle / 30) % 12;
      return dist < (OUTER + INNER) / 2 ? (i === 0 ? 12 : i) : i === 0 ? 0 : i + 12;
    }
    return (Math.round(Math.round(angle / 6) / this.step) * this.step) % 60;
  }
  private pointer(e: PointerEvent, dial: HTMLElement) {
    const v = this.fromPoint(e, dial);
    return this.mode === "hour" ? (this.pickHour(v), false) : this.pickMinute(v);
  }

  private onKey(e: KeyboardEvent) {
    const k = e.key;
    if (k === "Enter" || k === " ") {
      e.preventDefault();
      if (this.current === null) return;
      if (this.mode === "hour") this.setMode("minute");
      else emit(this, "kashi-complete", { value: this.value });
      return;
    }
    const base = this.current ?? this.lo;
    const up = k === "ArrowUp" || k === "ArrowRight";
    const down = k === "ArrowDown" || k === "ArrowLeft";
    let next: number;
    if (this.mode === "hour") {
      if (up || down) {
        // ساعت مجاز بعدی یا قبلی؛ در ۲۳ به ۰۰ برمی‌گردد
        let n = Math.floor(base / 60);
        for (let i = 0; i < 24; i++) {
          n = (n + (up ? 1 : 23)) % 24;
          if (this.hourOk(n)) break;
        }
        next = n * 60 + (base % 60);
      } else if (k === "Home") next = this.lo;
      else if (k === "End") next = Math.floor(this.hi / 60) * 60 + (base % 60);
      else return;
    } else {
      const mm = base % 60, hh = base - mm, step = this.step;
      if (up) next = hh + ((Math.floor(mm / step) * step + step) % 60);
      else if (down) next = hh + ((Math.ceil(mm / step) * step - step + 60) % 60);
      else if (k === "Home") next = hh;
      else if (k === "End") next = hh + Math.floor(59 / step) * step;
      else return;
    }
    e.preventDefault();
    this.set(next);
  }

  /** پوسته یک بار ساخته می‌شود و صفحه (dial) همان عنصر می‌ماند تا فوکوس و صفحه‌خوان با هر کلید از دست نروند */
  private build() {
    const M = msg().timePicker;
    this.innerHTML = `<div class="k-clock" role="group"><div class="k-clock__header" dir="ltr">`
      + `<button type="button" class="k-clock__unit" data-view="hour"></button><span class="k-clock__sep" aria-hidden="true">:</span>`
      + `<button type="button" class="k-clock__unit" data-view="minute"></button></div>`
      + `<div class="k-clock__dial" role="slider" tabindex="0" dir="ltr" aria-valuemin="0"></div></div>`;
    const dial = this.querySelector<HTMLElement>(".k-clock__dial")!;
    for (const b of this.querySelectorAll<HTMLButtonElement>(".k-clock__unit")) b.addEventListener("click", () => this.setMode(b.dataset.view as View));
    dial.addEventListener("keydown", (e) => this.onKey(e));
    dial.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      dial.focus();
      this.dragging = true;
      dial.setPointerCapture?.(e.pointerId);
      this.pointer(e, dial);
    });
    dial.addEventListener("pointermove", (e) => {
      if (this.dragging) this.pointer(e, dial);
    });
    dial.addEventListener("pointerup", (e) => {
      if (!this.dragging) return;
      this.dragging = false;
      const picked = this.pointer(e, dial);
      if (this.mode === "hour") this.setMode("minute");
      else if (picked) emit(this, "kashi-complete", { value: this.value });
    });
    dial.addEventListener("pointercancel", () => (this.dragging = false));
  }

  private render() {
    if (!this.querySelector(":scope > .k-clock")) this.build();
    const M = msg().timePicker;
    const h = this.current === null ? null : Math.floor(this.current / 60);
    const m = this.current === null ? null : this.current % 60;
    const hour = this.mode === "hour";
    const nums = hour
      ? Array.from({ length: 24 }, (_, hh) => ({ label: hh === 0 ? "00" : String(hh), angle: hourAngle(hh), r: isInner(hh) ? INNER : OUTER, ring: isInner(hh) ? "inner" : "outer", on: h === hh, off: !this.hourOk(hh) }))
      : Array.from({ length: 12 }, (_, i) => ({ label: pad(i * 5), angle: i * 30, r: OUTER, ring: "outer", on: m === i * 5, off: h !== null && !this.minuteOk(h, i * 5) }));
    const handAngle = this.current === null ? null : hour ? hourAngle(h!) : m! * 6;
    const handR = hour && h !== null && isInner(h) ? INNER : OUTER;
    const numHTML = nums.map((n) => {
      const a = (n.angle * Math.PI) / 180;
      return `<span class="k-clock__num" data-ring="${n.ring}"${n.on ? ' data-selected=""' : ""}${n.off ? ' data-disabled=""' : ""} aria-hidden="true" style="left:${+(50 + Math.sin(a) * n.r).toFixed(2)}%;top:${+(50 - Math.cos(a) * n.r).toFixed(2)}%">${this.f(n.label)}</span>`;
    }).join("");
    const valueNow = hour ? h : m;

    this.querySelector(".k-clock")!.setAttribute("aria-label", this.getAttribute("aria-label") ?? M.clock);
    for (const [b, v, n, label] of [
      [this.querySelector<HTMLButtonElement>('.k-clock__unit[data-view="hour"]')!, "hour", h, M.hour],
      [this.querySelector<HTMLButtonElement>('.k-clock__unit[data-view="minute"]')!, "minute", m, M.minute],
    ] as const) {
      b.textContent = n === null ? "--" : this.f(pad(n));
      b.setAttribute("aria-pressed", String(this.mode === v));
      b.setAttribute("aria-label", n === null ? label : `${label} ${this.f(pad(n))}`);
    }
    const dial = this.querySelector<HTMLElement>(".k-clock__dial")!;
    dial.dataset.view = this.mode;
    dial.setAttribute("aria-label", hour ? M.hour : M.minute);
    dial.setAttribute("aria-valuemax", hour ? "23" : "59");
    if (valueNow === null) {
      dial.removeAttribute("aria-valuenow");
      dial.removeAttribute("aria-valuetext");
    } else {
      dial.setAttribute("aria-valuenow", String(valueNow));
      dial.setAttribute("aria-valuetext", this.f(this.value));
    }
    dial.innerHTML = `<span class="k-clock__center" aria-hidden="true"></span>`
      + (handAngle === null ? "" : `<span class="k-clock__hand" aria-hidden="true"${!hour && m! % 5 ? ' data-free=""' : ""} style="height:${handR}%;rotate:${handAngle}deg"></span>`)
      + numHTML;
    this.rendered = true;
  }
}

/**
 * انتخاب ساعت: تایپ مستقیم (۰۹:۳۰) یا انتخاب از صفحهٔ ساعت؛ تغییرها تا «تأیید» پیش‌نویس‌اند و Esc بدون تغییر می‌بندد.
 * با name، مقدار به شکل HH:MM با ارقام لاتین در فرم ارسال می‌شود.
 */
export class KashiTimePicker extends HTMLBase {
  static observedAttributes = ["label", "hint", "error", "value", "min", "max", "step", "digits", "required", "disabled", "name", "placeholder", "open-label", "no-now", "aria-label"];
  private current: number | null = null;
  private seconds = 0;
  private invalid: false | "format" | "range" = false;
  private valueSet = false;
  private rendered = false;
  private key = uid("kashi-timepicker");
  private input!: HTMLInputElement;
  private toggle!: HTMLButtonElement;
  private pop: HTMLElement | null = null;

  connectedCallback() {
    if (!this.rendered && !this.valueSet) {
      const parsed = parseTimeParts(this.getAttribute("value") ?? "");
      this.current = parsed?.minutes ?? null;
      this.seconds = parsed?.seconds ?? 0;
    }
    this.render();
  }
  disconnectedCallback() {
    this.close(false);
  }
  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    if (!this.rendered || old === next) return;
    if (name === "value") this.value = next ?? "";
    else this.render();
  }

  /** ساعت به شکل HH:MM، یا رشتهٔ خالی */
  get value() {
    return this.current === null ? "" : `${fmt(this.current)}:${pad(this.seconds)}`;
  }
  set value(v: string) {
    this.valueSet = true;
    const parsed = parseTimeParts(v ?? "");
    this.current = parsed?.minutes ?? null;
    this.seconds = parsed?.seconds ?? 0;
    this.invalid = false;
    if (this.rendered) this.paint();
  }
  focus(options?: FocusOptions) {
    this.input?.focus(options);
  }

  private get step() {
    return Math.max(1, Number(this.getAttribute("step")) || 5);
  }
  private get lo() {
    return toMin(this.getAttribute("min")) ?? 0;
  }
  private get hi() {
    return toMin(this.getAttribute("max")) ?? DAY - 1;
  }
  private show(m: number | null) {
    return m === null ? "" : digitsOf(this) === "latin" ? `${fmt(m)}:${pad(this.seconds)}` : toFaDigits(`${fmt(m)}:${pad(this.seconds)}`);
  }
  private get openLabel() {
    return this.getAttribute("open-label") ?? msg().timePicker.open;
  }

  private render() {
    const id = this.key;
    const ariaLabel = this.getAttribute("aria-label");
    const label = this.hasAttribute("label") ? this.getAttribute("label") : ariaLabel ? null : msg().persianInput.time;
    const required = this.hasAttribute("required");
    const disabled = this.hasAttribute("disabled");
    const fa = digitsOf(this) === "fa";
    this.close(false);
    this.querySelector(":scope > .k-timepicker")?.remove();
    const control = `<div class="k-input"${disabled ? ' data-state="disabled"' : ""}><input id="${id}" class="k-input__control" type="text" inputmode="numeric" dir="ltr" autocomplete="off" placeholder="${esc(this.getAttribute("placeholder") ?? (fa ? "۰۹:۳۰" : "09:30"))}"${required ? " required" : ""}${disabled ? " disabled" : ""}${!label && ariaLabel ? ` aria-label="${esc(ariaLabel)}"` : ""}><span class="k-input__addon"><button type="button" class="k-btn k-btn--tertiary k-btn--icon k-btn--sm k-datepicker__toggle" aria-haspopup="dialog" aria-expanded="false"${disabled ? " disabled" : ""}>${CLOCK}</button></span><button type="button" class="k-input__action" data-act="clear" aria-label="${esc(msg().input.clear)}" hidden${disabled ? " disabled" : ""}>${'<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m6 6 8 8M14 6l-8 8"/></svg>'}</button></div>`;
    this.insertAdjacentHTML("afterbegin", `<div class="k-datepicker k-timepicker">${fieldHTML({ id, label, required, control })}</div>`);
    this.input = this.querySelector("input.k-input__control")!;
    this.toggle = this.querySelector(".k-datepicker__toggle")!;
    this.querySelector<HTMLButtonElement>("[data-act='clear']")!.addEventListener("click", () => {
      this.commit(null);
      this.input.focus();
      emit(this, "kashi-clear", {});
    });
    this.input.addEventListener("blur", () => this.commitText());
    this.input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") this.commitText();
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      e.preventDefault();
      const base = toMin(this.input.value) ?? this.current ?? this.lo;
      const s = this.step;
      const next = e.key === "ArrowUp" ? Math.floor(base / s) * s + s : Math.ceil(base / s) * s - s;
      this.commit(Math.min(this.hi, Math.max(this.lo, next)), this.seconds);
    });
    this.toggle.addEventListener("click", () => (this.pop ? this.close() : this.open()));
    this.rendered = true;
    this.paint();
  }

  private paint(syncText = true) {
    if (syncText) this.input.value = this.show(this.current);
    const text = this.invalid === "range"
      ? msg().invalid.timeRange(this.show(this.lo), this.show(this.hi))
      : this.invalid ? msg().invalid.time : null;
    this.input.setCustomValidity(text ?? "");
    this.toggle.setAttribute("aria-label", this.current === null ? this.openLabel : `${this.openLabel}${msg().common.list}${this.show(this.current)}`);
    const clear = this.querySelector<HTMLButtonElement>("[data-act='clear']");
    if (clear) {
      clear.hidden = this.current === null;
      clear.disabled = this.hasAttribute("disabled") || this.hasAttribute("readonly");
    }
    setMessages(this.querySelector(".k-field")!, this.input, this.key, this.getAttribute("error") || text, this.getAttribute("hint"));
    syncHidden(this, this.getAttribute("name"), this.value);
  }

  private commitText() {
    const t = this.input.value.trim();
    if (!t) return this.commit(null);
    const parsed = parseTimeParts(t);
    const m = parsed?.minutes ?? null;
    if (m === null) this.invalid = "format";
    else if (m < this.lo || m > this.hi) this.invalid = "range";
    else return this.commit(m, parsed!.seconds);
    this.paint(false);
  }

  private commit(m: number | null, seconds = 0) {
    const changed = m !== this.current || (m !== null && seconds !== this.seconds);
    this.current = m;
    this.seconds = m === null ? 0 : seconds;
    this.invalid = false;
    this.paint();
    if (changed) emit(this, "kashi-change", { value: this.value });
  }

  /** باز کردن انتخاب‌گر سه‌ستونهٔ ساعت، دقیقه و ثانیه؛ تغییرها تا «تأیید» پیش‌نویس‌اند. */
  open() {
    if (this.pop || this.hasAttribute("disabled")) return;
    const wrap = this.querySelector(".k-timepicker")!;
    const box = this.querySelector<HTMLElement>(".k-input")!;
    const pop = document.createElement("div");
    pop.className = "k-datepicker__popover k-timepicker__popover";
    pop.id = `${this.key}-clock`;
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", this.openLabel);
    pop.style.insetBlockStart = `${box.offsetTop + box.offsetHeight + 6}px`;

    const now = new Date();
    const draft = this.current === null
      ? [now.getHours(), now.getMinutes(), now.getSeconds()]
      : [Math.floor(this.current / 60), this.current % 60, this.seconds];
    const labels = [msg().timePicker.hour, msg().timePicker.minute, msg().countdown.seconds];
    const limits = [24, 60, 60];
    const columns = document.createElement("div");
    columns.className = "k-timepicker__columns";
    columns.dir = "ltr";
    const outputs: HTMLOutputElement[] = [];
    let confirm: HTMLButtonElement;

    const paintDraft = () => draft.forEach((value, index) => {
      outputs[index].textContent = digitsOf(this) === "latin" ? pad(value) : toFaDigits(pad(value));
    });
    labels.forEach((label, index) => {
      const column = document.createElement("div");
      column.className = "k-timepicker__column";
      const heading = document.createElement("span");
      heading.className = "k-timepicker__label";
      heading.textContent = label;
      const makeStep = (delta: number) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "k-btn k-btn--tertiary k-btn--icon k-btn--sm k-timepicker__step";
        button.textContent = delta > 0 ? "▲" : "▼";
        button.setAttribute("aria-label", `${label} ${delta > 0 ? msg().numberInput.increment : msg().numberInput.decrement}`);
        button.addEventListener("click", () => {
          draft[index] = (draft[index] + delta + limits[index]) % limits[index];
          paintDraft();
          confirm.disabled = false;
        });
        return button;
      };
      const output = document.createElement("output");
      output.className = "k-timepicker__value";
      output.setAttribute("aria-live", "polite");
      outputs.push(output);
      column.append(heading, makeStep(1), output, makeStep(-1));
      columns.append(column);
    });

    const footer = document.createElement("div");
    footer.className = "k-timepicker__footer";
    if (!this.hasAttribute("no-now")) {
      const nowButton = document.createElement("button");
      nowButton.type = "button";
      nowButton.className = "k-btn k-btn--link";
      nowButton.textContent = msg().timePicker.now;
      nowButton.addEventListener("click", () => {
        const current = new Date();
        draft[0] = current.getHours();
        draft[1] = current.getMinutes();
        draft[2] = current.getSeconds();
        paintDraft();
        confirm.disabled = false;
      });
      footer.append(nowButton);
    } else {
      footer.append(document.createElement("span"));
    }
    confirm = document.createElement("button");
    confirm.type = "button";
    confirm.className = "k-btn k-btn--primary k-btn--sm";
    confirm.textContent = msg().common.confirm;
    confirm.addEventListener("click", () => {
      this.commit(draft[0] * 60 + draft[1], draft[2]);
      this.close();
    });
    footer.append(confirm);
    paintDraft();
    pop.append(columns, footer);
    pop.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        this.close();
      }
    });
    pop.addEventListener("focusout", (e) => {
      if (this.pop !== pop) return;
      if (focusLeft(this, (e as FocusEvent).relatedTarget)) this.close(false);
    });
    wrap.append(pop);
    this.pop = pop;
    this.toggle.setAttribute("aria-expanded", "true");
    this.toggle.setAttribute("aria-controls", pop.id);
    document.addEventListener("pointerdown", this.onOutside);
    keepInView(pop);
    pop.querySelector<HTMLButtonElement>(".k-timepicker__step")?.focus();
  }

  /** بستن صفحهٔ ساعت بدون ثبت؛ فوکوس به دکمهٔ ساعت برمی‌گردد */
  close(returnFocus = true) {
    if (!this.pop) return;
    this.pop.remove();
    this.pop = null;
    document.removeEventListener("pointerdown", this.onOutside);
    this.toggle.setAttribute("aria-expanded", "false");
    this.toggle.removeAttribute("aria-controls");
    if (returnFocus) this.toggle.focus();
  }

  private onOutside = (e: PointerEvent) => {
    if (!this.contains(e.target as Node)) this.close(false);
  };
}

define("kashi-time-clock", KashiTimeClock, "block");
define("kashi-time-picker", KashiTimePicker, "block");
