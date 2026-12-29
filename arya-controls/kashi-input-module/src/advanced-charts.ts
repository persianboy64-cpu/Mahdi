/*
 * یادداشت معماری: چهار نمودار تکمیلی آریا بر پایهٔ قرارداد داده و زبان بصری Kashi.
 * چون Kashi برای Area مستقل، Scatter، Radar و Fuel Gauge عنصر هم‌ارز ندارد،
 * این ماژول فقط primitiveهای SVG لازم را با توکن‌ها و الگوی دسترس‌پذیری Kashi پیاده می‌کند؛
 * هیچ کد یا وابستگی runtime از ModernControls وارد نمی‌شود.
 * API عمومی: labels/series برای Area و Radar، points یا series برای Scatter،
 * و total-consumption/active-days برای Fuel Gauge؛ حالت مقدار کل یا میانگین روزانه داخل گیج انتخاب می‌شود.
 * گزارش شناور، ناوبری صفحه‌کلید، خروجی جدولی صفحه‌خوان و formatter سفارشی مطابق الگوی Kashi هستند.
 * attributeهای HTML و propertyهای JavaScript هر دو پشتیبانی می‌شوند.
 * تغییرات بعدی این قرارداد نیازمند تأیید جداگانه است.
 */
import { formatNumber as fmtNumber } from "@kashi-ui/persian";
import { HTMLBase, esc, localeDigits, msg, uid } from "./base.js";

type AryaSeries = { name: string; values: number[] };
type ScatterPoint = { x: number; y: number; label?: string };
type ScatterSeries = { name: string; points: ScatterPoint[] };

const numberText = (value: number, unit = "") =>
  `${fmtNumber(Number.isFinite(value) ? value : 0, { digits: localeDigits() })}${unit ? ` ${unit}` : ""}`;
const finite = (value: unknown) => Number.isFinite(Number(value)) ? Number(value) : 0;
const json = <T,>(value: string | null, fallback: T): T => {
  if (!value) return fallback;
  try { return JSON.parse(value) as T; } catch { return fallback; }
};
const palette = (index: number) => `var(--k-chart-${(index % 8) + 1})`;
const svgText = (x: number, y: number, value: string, anchor = "middle") =>
  `<text class="k-chart__tick" x="${x}" y="${y}" text-anchor="${anchor}">${esc(value)}</text>`;

abstract class AryaAdvancedChart extends HTMLBase {
  protected props: Record<string, unknown> = {};
  private formatter?: (value: number) => string;
  protected readonly gradientKey = uid("arya-chart-gradient");
  static observedAttributes = ["label", "unit", "height", "labels", "series", "values", "points", "min", "max", "low", "mid", "gradient", "total-consumption", "active-days", "display-mode"];
  protected abstract readonly kind: "area" | "scatter" | "radar" | "fuel";
  protected abstract draw(): void;

  connectedCallback() { this.draw(); }
  attributeChangedCallback(_name: string) { if (this.isConnected) this.draw(); }

  protected read<T>(name: string, fallback: T): T {
    return (this.props[name] !== undefined ? this.props[name] : json(this.getAttribute(name), fallback)) as T;
  }
  protected write(name: string, value: unknown) {
    this.props[name] = value;
    if (this.isConnected) this.draw();
  }
  protected get heading() { return this.getAttribute("label") ?? ""; }
  get gradient(): boolean { return this.getAttribute("gradient") !== "false"; }
  set gradient(value: boolean) { this.setAttribute("gradient", String(value)); }
  protected paint(index: number) { return this.gradient ? `url(#${this.gradientKey}-${index})` : palette(index); }
  protected gradientDefs(count: number) {
    if (!this.gradient) return "";
    const defs = Array.from({ length: count }, (_, index) => {
      const color = palette(index);
      if (this.kind === "radar") return `<radialGradient id="${this.gradientKey}-${index}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="color-mix(in srgb, ${color} 40%, var(--k-bg-elevated))"/><stop offset="100%" stop-color="${color}"/></radialGradient>`;
      const horizontal = this.kind === "scatter";
      return `<linearGradient id="${this.gradientKey}-${index}" x1="0" y1="${horizontal ? "0" : "1"}" x2="${horizontal ? "1" : "0"}" y2="0"><stop offset="0%" stop-color="color-mix(in srgb, ${color} 40%, var(--k-bg-elevated))"/><stop offset="100%" stop-color="${color}"/></linearGradient>`;
    }).join("");
    return `<defs>${defs}</defs>`;
  }
  protected get unit() { return this.getAttribute("unit") ?? ""; }
  get format(): (value: number) => string {
    return this.formatter ?? ((value) => numberText(value, this.unit));
  }
  set format(callback: (value: number) => string) {
    this.formatter = callback;
    if (this.isConnected) this.draw();
  }
  protected get height() {
    const value = Number.parseFloat(this.getAttribute("height") ?? "");
    return Number.isFinite(value) && value >= 120 ? Math.min(value, 900) : 280;
  }
  protected get bounds() {
    const minAttr = this.getAttribute("min");
    const maxAttr = this.getAttribute("max");
    return { min: minAttr === null ? null : finite(minAttr), max: maxAttr === null ? null : finite(maxAttr) };
  }
  get labels(): string[] {
    const value = this.read<unknown>("labels", []);
    return Array.isArray(value) ? value.map(String) : [];
  }
  set labels(value: string[]) { this.write("labels", value); }
  get series(): AryaSeries[] {
    const source = this.read<unknown>("series", []);
    return (Array.isArray(source) ? source : []).slice(0, 8).map((item) => ({
      name: String(item?.name ?? ""),
      values: Array.isArray(item?.values) ? item.values.map(finite) : [],
    }));
  }
  set series(value: AryaSeries[]) { this.write("series", value); }
  get values(): number[] { const value = this.read<unknown>("values", []); return (Array.isArray(value) ? value : []).slice(0, 6).map(finite); }
  set values(value: number[]) { this.write("values", value); }
  get totalConsumption(): number | number[] {
    const value = this.read<unknown>("total-consumption", null);
    return Array.isArray(value) ? value.slice(0, 6).map(finite) : value === null ? 0 : finite(value);
  }
  set totalConsumption(value: number | number[]) { this.write("total-consumption", value); }
  get activeDays(): number | number[] {
    const value = this.read<unknown>("active-days", null);
    return Array.isArray(value) ? value.slice(0, 6).map(finite) : value === null ? 0 : finite(value);
  }
  set activeDays(value: number | number[]) { this.write("active-days", value); }
  get points(): ScatterPoint[] {
    const value = this.read<unknown>("points", []);
    return (Array.isArray(value) ? value : []).slice(0, 500).map((point) => ({
      x: finite(point?.x), y: finite(point?.y), label: point?.label === undefined ? undefined : String(point.label),
    }));
  }
  set points(value: ScatterPoint[]) { this.write("points", value); }
  get scatterSeries(): ScatterSeries[] {
    const value = this.read<unknown>("series", []);
    return (Array.isArray(value) ? value : []).slice(0, 8).map((item) => ({
      name: String(item?.name ?? ""),
      points: Array.isArray(item?.points) ? item.points.slice(0, 500).map((point: ScatterPoint) => ({
        x: finite(point?.x), y: finite(point?.y), label: point?.label === undefined ? undefined : String(point.label),
      })) : [],
    }));
  }
  set scatterSeries(value: ScatterSeries[]) { this.write("series", value); }

  protected empty() {
    this.innerHTML = `<figure class="k-chart k-chart--advanced" style="margin:0">${this.heading ? `<figcaption class="k-chart__head"><p class="k-chart__title">${esc(this.heading)}</p></figcaption>` : ""}<div class="k-chart__empty" role="status">${esc(msg().common.noData)}</div></figure>`;
  }
  protected frame(svg: string, description: string, seriesNames: string[] = [], table?: { headers: string[]; rows: string[][] }) {
    const legend = seriesNames.length > 1
      ? `<ul class="k-chart__legend" aria-hidden="true">${seriesNames.map((name) => `<li><span class="k-chart__key"></span>${esc(name)}</li>`).join("")}</ul>`
      : "";
    const caption = this.heading || legend
      ? `<figcaption class="k-chart__head">${this.heading ? `<p class="k-chart__title">${esc(this.heading)}</p>` : ""}${legend}</figcaption>`
      : "";
    const accessibleTable = table ? `<div class="k-sr-only"><table><caption>${esc(description)}</caption><thead><tr>${table.headers.map((header) => `<th scope="col">${esc(header)}</th>`).join("")}</tr></thead><tbody>${table.rows.map((row) => `<tr>${row.map((cell, index) => `<${index === 0 ? "th scope=\"row\"" : "td"}>${esc(cell)}</${index === 0 ? "th" : "td"}>`).join("")}</tr>`).join("")}</tbody></table></div>` : "";
    this.innerHTML = `<figure class="k-chart k-chart--advanced" style="margin:0">${caption}<div class="k-chart__plot" tabindex="0" style="position:relative;block-size:${this.height}px"><svg class="k-chart__svg" viewBox="0 0 640 ${this.height}" role="img" aria-label="${esc(description)}" xmlns="http://www.w3.org/2000/svg"><title>${esc(description)}</title>${this.gradientDefs(Math.max(seriesNames.length, 8))}${svg}</svg></div><span class="k-sr-only" aria-live="polite"></span>${accessibleTable}</figure>`;
    this.bindInteractions();
  }
  protected tip(box: HTMLElement, x: number | null, y = 0, title?: string, rows: Array<{ name?: string; value: string; color?: string }> = []) {
    let node = box.querySelector<HTMLElement>(":scope > .k-chart__tip");
    if (x === null) { node?.remove(); return; }
    if (!node) {
      node = document.createElement("div");
      node.className = "k-chart__tip";
      node.setAttribute("aria-hidden", "true");
      box.append(node);
    }
    const width = box.clientWidth;
    node.style.left = `${width ? Math.min(Math.max(x, 80), width - 80) : x}px`;
    node.style.top = `${y}px`;
    node.innerHTML = `${title ? `<span class="k-chart__tip-title">${esc(title)}</span>` : ""}${rows.map((row) => `<span class="k-chart__tip-row"${row.color ? ` style="--_c:${row.color}"` : ""}>${row.name !== undefined ? `<span>${row.color ? "<i></i>" : ""}${esc(row.name)}</span>` : ""}<strong>${esc(row.value)}</strong></span>`).join("")}`;
  }
  protected bindInteractions() {
    const plot = this.querySelector<HTMLElement>(".k-chart__plot");
    if (!plot) return;
    const dots = [...plot.querySelectorAll<HTMLElement>(".k-chart__dot[data-tip-rows]")];
    const hide = () => this.tip(plot, null);
    const show = (dot: HTMLElement) => {
      let rows: Array<{ name?: string; value: string; color?: string }> = [];
      try { rows = JSON.parse(dot.dataset.tipRows ?? "[]"); } catch { rows = []; }
      const rect = dot.getBoundingClientRect(), box = plot.getBoundingClientRect();
      this.tip(plot, rect.left + rect.width / 2 - box.left, rect.top - box.top - 8, dot.dataset.tipTitle, rows);
      const live = this.querySelector<HTMLElement>('[aria-live="polite"]');
      if (live) live.textContent = `${dot.dataset.tipTitle ?? ""}: ${rows.map((row) => `${row.name ?? ""} ${row.value}`).join("، ")}`;
    };
    dots.forEach((dot, index) => {
      dot.setAttribute("tabindex", "0");
      dot.addEventListener("pointerenter", () => show(dot));
      dot.addEventListener("focus", () => show(dot));
      dot.addEventListener("pointerleave", hide);
      dot.addEventListener("blur", hide);
      dot.addEventListener("keydown", (event) => {
        const key = (event as KeyboardEvent).key;
        if (key === "ArrowRight" || key === "ArrowDown" || key === "ArrowLeft" || key === "ArrowUp") {
          event.preventDefault();
          const delta = key === "ArrowRight" || key === "ArrowDown" ? 1 : -1;
          dots[(index + delta + dots.length) % dots.length]?.focus();
        } else if (key === "Home") { event.preventDefault(); dots[0]?.focus(); }
        else if (key === "End") { event.preventDefault(); dots.at(-1)?.focus(); }
        else if (key === "Escape") { hide(); dot.blur(); }
      });
    });
    plot.addEventListener("pointerleave", hide);
  }
  protected axis(min: number, max: number, left: number, right: number, top: number, bottom: number) {
    const span = max - min || 1;
    const y = (v: number) => bottom - ((v - min) / span) * (bottom - top);
    let svg = "";
    for (let i = 0; i <= 4; i++) {
      const value = min + span * i / 4;
      const py = y(value);
      svg += `<line class="k-chart__grid-line" x1="${left}" y1="${py}" x2="${right}" y2="${py}"/>`;
      svg += svgText(left - 8, py + 4, this.format(value), "end");
    }
    return { svg, y };
  }
}

export class AryaKashiAreaChart extends AryaAdvancedChart {
  protected readonly kind = "area" as const;
  protected draw() {
    const labels = this.labels, series = this.series.filter((s) => s.values.length);
    const rtl = getComputedStyle(this).direction === "rtl";
    if (!labels.length || !series.length) return this.empty();
    const all = series.flatMap((s) => s.values.slice(0, labels.length));
    const bounds = this.bounds;
    const min = bounds.min ?? Math.min(0, ...all), max = bounds.max ?? Math.max(1, ...all);
    const left = 64, right = 620, top = 18, bottom = this.height - 34;
    const { svg: grid, y } = this.axis(min, max, left, right, top, bottom);
    const x = (i: number) => rtl ? right - (labels.length < 2 ? (right-left)/2 : i*(right-left)/(labels.length-1)) : left + (labels.length < 2 ? (right-left)/2 : i*(right-left)/(labels.length-1));
    let svg = grid;
    series.forEach((item, index) => {
      const values = labels.map((_, i) => item.values[i] ?? 0);
      const points = values.map((value, i) => [x(i), y(value)] as const);
      const path = points.map(([px, py], i) => `${i ? "L" : "M"}${px},${py}`).join(" ");
      const baseline = y(Math.max(min, Math.min(max, 0)));
      const area = `${path} L${points.at(-1)?.[0] ?? right},${baseline} L${points[0]?.[0] ?? left},${baseline} Z`;
      svg += `<path class="k-chart__area" fill="${this.paint(index)}" fill-opacity=".18" d="${area}"/><path class="k-chart__line" stroke="${this.paint(index)}" d="${path}"/>`;
      points.forEach(([px, py], i) => {
        const rows = series.map((entry, si) => ({ name: entry.name, value: this.format(entry.values[i] ?? 0), color: palette(si) }));
        if (series.length > 1) rows.push({ name: msg().common.total, value: this.format(series.reduce((sum, entry) => sum + (entry.values[i] ?? 0), 0)), color: "var(--k-text-secondary)" });
        svg += `<circle class="k-chart__dot" cx="${px}" cy="${py}" r="3" fill="${this.paint(index)}" data-tip-title="${esc(labels[i])}" data-tip-rows="${esc(JSON.stringify(rows))}"><title>${esc(item.name)} · ${esc(labels[i])}: ${this.format(values[i])}</title></circle>`;
      });
    });
    labels.forEach((label, i) => { if (labels.length <= 8 || i % Math.ceil(labels.length/8) === 0) svg += svgText(x(i), bottom + 22, label); });
    this.frame(svg, this.heading, series.map((item) => item.name), {
      headers: ["دوره", ...series.map((item) => item.name)],
      rows: labels.map((label, i) => [label, ...series.map((item) => this.format(item.values[i] ?? 0))]),
    });
  }
}

export class AryaKashiScatterChart extends AryaAdvancedChart {
  protected readonly kind = "scatter" as const;
  protected draw() {
    const series = this.scatterSeries;
    const source = series.length ? series.slice(0, 8).flatMap((s, i) =>
      (Array.isArray(s.points) ? s.points : []).slice(0, 500).map((p) => ({ ...p, group: i, name: String(s.name ?? "") })))
      : this.points.map((p) => ({ ...p, group: 0, name: "" }));
    const points = source.filter((p) => Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)));
    if (!points.length) return this.empty();
    const bounds = this.bounds;
    const minX = bounds.min ?? Math.min(0, ...points.map((p) => finite(p.x)));
    const maxX = bounds.max ?? Math.max(1, ...points.map((p) => finite(p.x)));
    const minY = Math.min(0, ...points.map((p) => finite(p.y)));
    const maxY = Math.max(1, ...points.map((p) => finite(p.y)));
    const left = 64, right = 620, top = 18, bottom = this.height - 34;
    const { svg: grid, y } = this.axis(minY, maxY, left, right, top, bottom);
    const rtl = getComputedStyle(this).direction === "rtl";
    const x = (v: number) => rtl ? right - ((v-minX)/(maxX-minX || 1))*(right-left) : left + ((v-minX)/(maxX-minX || 1))*(right-left);
    let svg = grid;
    points.forEach((point) => {
      const cx = x(finite(point.x)), cy = y(finite(point.y)), color = this.paint(point.group);
      const rows = [
        { name: "X", value: this.format(finite(point.x)) },
        { name: "Y", value: this.format(finite(point.y)), color },
      ];
      svg += `<circle class="k-chart__dot" cx="${cx}" cy="${cy}" r="4" fill="${color}" data-tip-title="${esc(point.label ?? point.name ?? "نقطه")}" data-tip-rows="${esc(JSON.stringify(rows))}"><title>${esc(point.label ?? point.name ?? "")}: (${this.format(finite(point.x))}, ${this.format(finite(point.y))})</title></circle>`;
    });
    this.frame(svg, this.heading, series.map((item) => item.name), {
      headers: ["سری", "برچسب نقطه", "X", "Y"],
      rows: points.map((point) => [point.name || "—", point.label ?? "—", this.format(finite(point.x)), this.format(finite(point.y))]),
    });
  }
}

export class AryaKashiRadarChart extends AryaAdvancedChart {
  protected readonly kind = "radar" as const;
  protected draw() {
    const labels = this.labels, series = this.series.filter((s) => s.values.length);
    if (labels.length < 3 || !series.length) return this.empty();
    const all = series.flatMap((s) => s.values.slice(0, labels.length));
    const bounds = this.bounds;
    const min = bounds.min ?? 0, max = bounds.max ?? Math.max(1, ...all);
    const rtl = getComputedStyle(this).direction === "rtl";
    const cx = 320, cy = (this.height - 12) / 2, radius = Math.max(30, Math.min(210, this.height * .36));
    const point = (index: number, value: number) => {
      const angle = -Math.PI/2 + (rtl ? -1 : 1)*index/labels.length*Math.PI*2;
      const ratio = Math.max(0, Math.min(1, (value-min)/(max-min || 1)));
      return [cx + Math.cos(angle)*radius*ratio, cy + Math.sin(angle)*radius*ratio] as const;
    };
    let svg = "";
    for (let ring = 1; ring <= 4; ring++) {
      const coords = labels.map((_, i) => point(i, min+(max-min)*ring/4).join(",")).join(" ");
      svg += `<polygon points="${coords}" fill="none" stroke="var(--k-border-secondary)" stroke-width="1"/>`;
    }
    labels.forEach((label, i) => {
      const [px, py] = point(i, max);
      const angle = -Math.PI/2 + (rtl ? -1 : 1)*i/labels.length*Math.PI*2;
      const lx = cx + Math.cos(angle)*(radius+18), ly = cy + Math.sin(angle)*(radius+18);
      svg += `<line x1="${cx}" y1="${cy}" x2="${px}" y2="${py}" stroke="var(--k-border-secondary)"/>`;
      svg += svgText(lx, ly+4, label);
    });
    series.forEach((item, index) => {
      const coords = labels.map((_, i) => point(i, item.values[i] ?? 0).join(",")).join(" ");
      svg += `<polygon points="${coords}" fill="${this.paint(index)}" fill-opacity=".16" stroke="${this.paint(index)}" stroke-width="2"/>`;
      labels.forEach((label, i) => {
        const [px, py] = point(i, item.values[i] ?? 0);
        const value = item.values[i] ?? 0;
        const rows = [{ name: item.name, value: this.format(value), color: palette(index) },
          { name: "درصد از بازه", value: `${Math.round(Math.max(0, Math.min(1, (value-min)/(max-min || 1))) * 100)}٪` }];
        svg += `<circle class="k-chart__dot" cx="${px}" cy="${py}" r="3" fill="${this.paint(index)}" data-tip-title="${esc(label)}" data-tip-rows="${esc(JSON.stringify(rows))}"><title>${esc(item.name)} · ${esc(label)}: ${this.format(value)}</title></circle>`;
      });
    });
    this.frame(svg, this.heading, series.map((item) => item.name), {
      headers: ["محور", ...series.map((item) => item.name)],
      rows: labels.map((label, i) => [label, ...series.map((item) => this.format(item.values[i] ?? 0))]),
    });
  }
}

export class AryaKashiFuelGauge extends AryaAdvancedChart {
  protected readonly kind = "fuel" as const;
  private selectedMode: "total" | "daily-average" = "total";
  private modeTouched = false;

  attributeChangedCallback(name: string) {
    if (name === "display-mode") this.modeTouched = false;
    super.attributeChangedCallback(name);
  }

  protected draw() {
    if (!this.modeTouched) {
      this.selectedMode = this.getAttribute("display-mode") === "daily-average" ? "daily-average" : "total";
    }
    const rawTotal = this.read<unknown>("total-consumption", null);
    const rawDays = this.read<unknown>("active-days", null);
    const hasNewInputs = rawTotal !== null;
    const totals = hasNewInputs
      ? (Array.isArray(rawTotal) ? rawTotal.slice(0, 6).map(finite) : [finite(rawTotal)])
      : this.values;
    if (!totals.length) return this.empty();

    const days = Array.isArray(rawDays) ? rawDays.slice(0, 6).map(finite) : totals.map(() => finite(rawDays));
    const legacy = !hasNewInputs;
    const min = this.bounds.min ?? 0, max = this.bounds.max ?? 100;
    const safeMax = max > min ? max : min + 1;
    const low = Math.max(0, Math.min(100, finite(this.getAttribute("low") ?? 25))) / 100;
    const mid = Math.max(low, Math.min(100, finite(this.getAttribute("mid") ?? 60))) / 100;
    const count = Math.min(6, totals.length), cols = count > 4 || count === 3 ? 3 : count === 1 ? 1 : 2;
    const rows = Math.ceil(count / cols), cellW = 640 / cols, cellH = this.height / rows;
    let svg = "";
    for (let i = 0; i < count; i++) {
      const total = totals[i];
      const activeDays = days[i] ?? days[0] ?? 0;
      const average = activeDays > 0 ? total / activeDays : null;
      const value = this.selectedMode === "daily-average" && !legacy ? (average ?? 0) : total;
      const ratio = Math.max(0, Math.min(1, (value-min)/(safeMax-min)));
      const cx = cellW*(i%cols+.5), cy = cellH*Math.floor(i/cols)+cellH*.58;
      const radius = Math.max(24, Math.min(cellW*.36, cellH*.42));
      const pt = (t: number, r: number) => {
        const angle = (-120+t*240)*Math.PI/180;
        return [cx+Math.sin(angle)*r, cy-Math.cos(angle)*r] as const;
      };
      const arc = (from: number, to: number, color: string) => {
        const width = Math.max(5, radius * .13);
        if (!this.gradient) {
          const [x1,y1]=pt(from,radius), [x2,y2]=pt(to,radius);
          return `<path d="M${x1},${y1} A${radius},${radius} 0 ${to-from>.5?1:0} 1 ${x2},${y2}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
        }
        const segments = Math.max(1, Math.ceil((to-from)*72));
        return Array.from({ length: segments }, (_, segment) => {
          const a = from + (to-from)*segment/segments, b = from + (to-from)*Math.min(1,(segment+1.12)/segments);
          const t = (a+b)/2;
          const base = t <= low ? "var(--k-text-success)" : t <= mid ? "var(--k-text-warning)" : "var(--k-text-error)";
          const intensity = Math.max(58, Math.min(100, 58 + t * 42));
          const tone = `color-mix(in srgb, ${base} ${intensity}%, var(--k-bg-elevated))`;
          const [x1,y1]=pt(a,radius), [x2,y2]=pt(b,radius);
          return `<path d="M${x1},${y1} A${radius},${radius} 0 ${(b-a)>.5?1:0} 1 ${x2},${y2}" fill="none" stroke="${tone}" stroke-width="${width}" stroke-linecap="round"/>`;
        }).join("");
      };
      svg += arc(0,low,"var(--k-text-success)") + arc(low,mid,"var(--k-text-warning)") + arc(mid,1,"var(--k-text-error)");
      for (let tick=0;tick<=8;tick++) {
        const [x1,y1]=pt(tick/8,radius*.82), [x2,y2]=pt(tick/8,radius*.72);
        svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--k-text-tertiary)" stroke-width="1.5"/>`;
      }
      const [nx,ny]=pt(ratio,radius*.67);
      svg += `<path d="M${cx},${cy} L${nx},${ny}" stroke="var(--k-text-primary)" stroke-width="2.5" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="4" fill="var(--k-text-primary)"/>`;
      const label = this.labels[i] ?? numberText(i+1);
      svg += svgText(cx-radius*.76,cy-radius*.16,"E") + svgText(cx+radius*.76,cy-radius*.16,"F");
      svg += svgText(cx,cy+radius*.48,label);
      const shown = this.displayMode === "daily-average" && !legacy ? average : total;
      const shownText = shown === null ? "—" : numberText(shown,this.unit);
      svg += `<text class="k-chart__end" x="${cx}" y="${cy+radius*.78}" text-anchor="middle">${esc(shownText)} · ${numberText(Math.round(ratio*100))}٪</text>`;
      svg += `<g transform="translate(${cx-7} ${cy-radius*.43})" fill="none" stroke="var(--k-text-secondary)" stroke-width="1.5" stroke-linejoin="round"><path d="M0 0h11v18H0zM2 3h7v5H2zM11 4h3l3 4v8h-3v-6h-3"/></g>`;
      const band = ratio <= low ? "محدودهٔ سبز" : ratio <= mid ? "محدودهٔ زرد" : "محدودهٔ قرمز";
      const reportRows = [
        { name: msg().common.total, value: this.format(total) },
        { name: "روزهای فعال", value: numberText(activeDays) },
        { name: msg().pivot.aggregates.avg, value: average === null ? "—" : this.format(average) },
        { name: "درصد بازه", value: `${Math.round(ratio * 100)}٪` },
        { name: "وضعیت", value: band },
      ];
      svg += `<circle class="k-chart__dot" cx="${cx}" cy="${cy}" r="${radius*1.08}" fill="transparent" stroke="none" data-tip-title="${esc(label)}" data-tip-rows="${esc(JSON.stringify(reportRows))}" style="fill:transparent;stroke:none;pointer-events:all"/>`;
    }
    this.frame(svg, this.heading, [], {
      headers: ["مورد", "مصرف کل", "روز فعال", "میانگین روزانه", "درصد بازه"],
      rows: totals.slice(0, count).map((total, i) => {
        const activeDays = days[i] ?? days[0] ?? 0;
        const average = activeDays > 0 ? total / activeDays : null;
        const value = this.selectedMode === "daily-average" && !legacy ? (average ?? 0) : total;
        return [this.labels[i] ?? numberText(i + 1), this.format(total), numberText(activeDays), average === null ? "—" : this.format(average), `${Math.round(Math.max(0, Math.min(1, (value-min)/(safeMax-min))) * 100)}٪`];
      }),
    });
    if (!legacy) {
      const select = document.createElement("select");
      select.className = "k-chart__fuel-mode";
      select.setAttribute("aria-label", msg().chart.value);
      const totalOption = document.createElement("option");
      totalOption.value = "total";
      totalOption.textContent = msg().common.total;
      const averageOption = document.createElement("option");
      averageOption.value = "daily-average";
      averageOption.textContent = msg().pivot.aggregates.avg;
      select.append(totalOption, averageOption);
      select.value = this.selectedMode;
      select.addEventListener("change", () => {
        this.selectedMode = select.value === "daily-average" ? "daily-average" : "total";
        this.modeTouched = true;
        this.draw();
      });
      this.querySelector(".k-chart")?.append(select);
    }
  }

  get displayMode(): "total" | "daily-average" { return this.selectedMode; }
  set displayMode(value: "total" | "daily-average") {
    this.selectedMode = value === "daily-average" ? "daily-average" : "total";
    this.modeTouched = false;
    this.setAttribute("display-mode", this.selectedMode);
  }
}
export const registerAryaKashiAdvancedCharts = () => {
  if (typeof customElements === "undefined") return;
  const definitions: [string, CustomElementConstructor][] = [
    ["arya-kashi-area-chart", AryaKashiAreaChart],
    ["arya-kashi-scatter-chart", AryaKashiScatterChart],
    ["arya-kashi-radar-chart", AryaKashiRadarChart],
    ["arya-kashi-fuel-gauge", AryaKashiFuelGauge],
  ];
  for (const [name, constructor] of definitions) {
    if (!customElements.get(name)) customElements.define(name, constructor);
  }
};
registerAryaKashiAdvancedCharts();

declare global {
  interface HTMLElementTagNameMap {
    "arya-kashi-area-chart": AryaKashiAreaChart;
    "arya-kashi-scatter-chart": AryaKashiScatterChart;
    "arya-kashi-radar-chart": AryaKashiRadarChart;
    "arya-kashi-fuel-gauge": AryaKashiFuelGauge;
  }
}
