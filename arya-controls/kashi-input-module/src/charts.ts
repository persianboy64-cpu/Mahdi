/*
 * یادداشت معماری: Wrapperهای نمودار آریا بر پایهٔ Composition و کنترل‌های داخلی Kashi.
 * API عمومی فقط تگ‌های arya-kashi-* است؛ کنترل‌های kashi-* درون Wrapper نگهداری می‌شوند.
 * ویژگی‌ها و propertyهای داده به کنترل اصلی واگذار می‌شوند؛ منطق رسم Kashi تغییر نمی‌کند.
 * تغییرات بعدی این قرارداد نیازمند تأیید جداگانه است.
 */
import "./kashi-charts.js";

type ChartControl = HTMLElement & {
  data?: unknown;
  labels?: string[];
  series?: Array<{ name: string; values: number[] }>;
  values?: number[];
  format?: (value: number) => string;
  gradient?: boolean;
};

abstract class AryaChartWrapper<T extends ChartControl> extends HTMLElement {
  protected control: T | null = null;
  protected abstract readonly controlName: string;
  private pending: Record<string, unknown> = {};

  connectedCallback() {
    // انتقال DOM نباید نمونهٔ داخلی را دوباره بسازد.
    if (this.control) return;
    const control = document.createElement(this.controlName) as T;
    for (const name of this.getAttributeNames()) {
      const value = this.getAttribute(name);
      if (value !== null) control.setAttribute(name, value);
    }
    for (const [name, value] of Object.entries(this.pending)) {
      Reflect.set(control, name, value);
    }
    this.control = control;
    this.append(control);
  }

  attributeChangedCallback(name: string, _oldValue: string | null, newValue: string | null) {
    if (!this.control) return;
    if (newValue === null) this.control.removeAttribute(name);
    else this.control.setAttribute(name, newValue);
  }

  protected readProperty(name: string): unknown {
    return this.control ? Reflect.get(this.control, name) : this.pending[name];
  }

  protected writeProperty(name: string, value: unknown) {
    this.pending[name] = value;
    if (this.control) Reflect.set(this.control, name, value);
  }

  get data(): unknown { return this.readProperty("data"); }
  set data(value: unknown) { this.writeProperty("data", value); }
  get labels(): string[] | undefined { return this.readProperty("labels") as string[] | undefined; }
  set labels(value: string[] | undefined) { this.writeProperty("labels", value); }
  get series(): Array<{ name: string; values: number[] }> | undefined {
    return this.readProperty("series") as Array<{ name: string; values: number[] }> | undefined;
  }
  set series(value: Array<{ name: string; values: number[] }> | undefined) { this.writeProperty("series", value); }
  get values(): number[] | undefined { return this.readProperty("values") as number[] | undefined; }
  set values(value: number[] | undefined) { this.writeProperty("values", value); }
  get format(): ((value: number) => string) | undefined {
    return this.readProperty("format") as ((value: number) => string) | undefined;
  }
  set format(value: ((value: number) => string) | undefined) { this.writeProperty("format", value); }
  get gradient(): boolean { return this.control ? this.control.getAttribute("gradient") !== "false" : this.getAttribute("gradient") !== "false"; }
  set gradient(value: boolean) { this.setAttribute("gradient", String(value)); }
}

class AryaKashiBarChart extends AryaChartWrapper<ChartControl> {
  static observedAttributes = ["label", "data", "labels", "series", "unit", "label-max", "height", "gradient"];
  protected readonly controlName = "kashi-bar-chart";
}
class AryaKashiLineChart extends AryaChartWrapper<ChartControl> {
  static observedAttributes = ["label", "labels", "series", "unit", "area", "height", "gradient"];
  protected readonly controlName = "kashi-line-chart";
}
class AryaKashiPieChart extends AryaChartWrapper<ChartControl> {
  static observedAttributes = ["label", "data", "unit", "variant", "total-label", "size", "gradient"];
  protected readonly controlName = "kashi-pie-chart";
}
class AryaKashiBarList extends AryaChartWrapper<ChartControl> {
  static observedAttributes = ["label", "data", "unit", "gradient"];
  protected readonly controlName = "kashi-bar-list";
}
class AryaKashiProportionBar extends AryaChartWrapper<ChartControl> {
  static observedAttributes = ["label", "data", "unit", "percent", "gradient"];
  protected readonly controlName = "kashi-proportion-bar";
}
class AryaKashiSparkline extends AryaChartWrapper<ChartControl> {
  static observedAttributes = ["values", "tone", "area", "label", "gradient"];
  protected readonly controlName = "kashi-sparkline";
}
class AryaKashiActivityHeatmap extends AryaChartWrapper<ChartControl> {
  static observedAttributes = ["data", "year", "unit", "label", "gradient"];
  protected readonly controlName = "kashi-activity-heatmap";
}

export const registerAryaKashiCharts = () => {
  if (typeof customElements === "undefined") return;
  const definitions: [string, CustomElementConstructor][] = [
    ["arya-kashi-bar-chart", AryaKashiBarChart],
    ["arya-kashi-line-chart", AryaKashiLineChart],
    ["arya-kashi-pie-chart", AryaKashiPieChart],
    ["arya-kashi-bar-list", AryaKashiBarList],
    ["arya-kashi-proportion-bar", AryaKashiProportionBar],
    ["arya-kashi-sparkline", AryaKashiSparkline],
    ["arya-kashi-activity-heatmap", AryaKashiActivityHeatmap],
  ];
  for (const [name, constructor] of definitions) {
    if (!customElements.get(name)) customElements.define(name, constructor);
  }
};
declare global {
  interface HTMLElementTagNameMap {
    "arya-kashi-bar-chart": AryaKashiBarChart;
    "arya-kashi-line-chart": AryaKashiLineChart;
    "arya-kashi-pie-chart": AryaKashiPieChart;
    "arya-kashi-bar-list": AryaKashiBarList;
    "arya-kashi-proportion-bar": AryaKashiProportionBar;
    "arya-kashi-sparkline": AryaKashiSparkline;
    "arya-kashi-activity-heatmap": AryaKashiActivityHeatmap;
  }
}

registerAryaKashiCharts();
