/*
 * یادداشت معماری: بسته‌بندی آفلاین کنترل‌های Kashi منتقل‌شده به ماژول مستقل آریا.
 * CSSهای لازم و JavaScript یکپارچهٔ IIFE در خروجی مستقل قرار می‌گیرند؛ runtime به CDN یا فایل محلی جدا وابسته نیست.
 * تغییرات بعدی در این فایل نیازمند تأیید جداگانه است.
 */
import { build } from "rolldown";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

mkdirSync("dist", { recursive: true });
await build({
  input: { index: "src/index.ts" },
  logLevel: "warn",
  output: {
    dir: "dist",
    format: "iife",
    codeSplitting: false,
    name: "AryaKashiControls",
    minify: false,
    entryFileNames: "[name].js",
    chunkFileNames: "chunks/[name]-[hash].js",
  },
});

// CSSهای لازم برای TextBox، تقویم و ساعت از build محلی Kashi کپی می‌شوند؛ runtime به CDN وابسته نیست.
const cssRoot = "node_modules/@kashi-ui/css/dist";
const cssFiles = [
  "tokens.css",
  "font.css",
  "base.css",
  "components/field.css",
  "components/input.css",
  "components/combobox.css",
  "components/button.css",
  "components/calendar.css",
  "components/time-picker.css",
  "components/month-picker.css",
  "components/date-time-picker.css",
  "components/event-calendar.css",
  "components/appointment.css",
  "components/hours.css",
  "components/countdown.css",
  "components/wheel-picker.css",
  "components/chart.css",
  "components/heatmap.css",
];
for (const file of cssFiles) {
  const target = `dist/kashi/${file}`;
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(`${cssRoot}/${file}`, target);
}
mkdirSync("dist/fonts", { recursive: true });
for (const file of ["Kashi.woff2", "Vazirmatn.woff2", "Kashi-OFL.txt", "Vazirmatn-OFL.txt"]) {
  copyFileSync(`${cssRoot}/fonts/${file}`, `dist/fonts/${file}`);
}
const read = (file) => readFileSync(`dist/kashi/${file}`, "utf8");
const tokens = read("tokens.css");
const font = read("font.css");
const base = read("base.css");
const field = read("components/field.css");
const input = read("components/input.css");
const combobox = read("components/combobox.css");
const button = read("components/button.css");
const calendar = read("components/calendar.css");
const timePicker = read("components/time-picker.css");
const monthPicker = read("components/month-picker.css");
const dateTimePicker = read("components/date-time-picker.css");
const eventCalendar = read("components/event-calendar.css");
const appointment = read("components/appointment.css");
const hours = read("components/hours.css");
const countdown = read("components/countdown.css");
const wheelPicker = read("components/wheel-picker.css");
const chart = read("components/chart.css");
const heatmap = read("components/heatmap.css");
const advancedCharts = readFileSync("src/advanced-charts.css", "utf8");
const dateTimePickerControls = `
/* DatePicker compact layout and the three-column TimePicker; Kashi semantic tokens only. */
.k-datepicker:not(.k-timepicker) .k-datepicker__popover {
  padding: var(--k-datepicker-compact-padding, var(--k-space-2));
}
.k-datepicker:not(.k-timepicker) .k-calendar {
  --k-calendar-day-size: var(--k-datepicker-compact-day-size, 1.9rem);
  gap: var(--k-datepicker-compact-gap, var(--k-space-1));
}
.k-datepicker:not(.k-timepicker) .k-calendar__header { gap: var(--k-datepicker-compact-header-gap, var(--k-space-1)); }
.k-datepicker:not(.k-timepicker) .k-calendar__selects { gap: var(--k-datepicker-compact-select-gap, var(--k-space-px)); }
.k-datepicker:not(.k-timepicker) .k-calendar__select {
  min-block-size: var(--k-datepicker-compact-select-height, 1.8rem);
  padding-inline: var(--k-space-2) var(--k-space-5);
  font-size: var(--k-text-sm);
}
.k-datepicker:not(.k-timepicker) .k-calendar__grid th { block-size: var(--k-datepicker-compact-weekday-height, 1.5rem); }
.k-datepicker:not(.k-timepicker) .k-calendar__grid td { padding: var(--k-datepicker-compact-cell-gap, 1px); }
.k-datepicker:not(.k-timepicker) .k-calendar__footer { padding-block-start: var(--k-space-1); }
.k-timepicker__columns {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, var(--k-timepicker-column-width, 5rem)));
  justify-content: center;
  gap: var(--k-timepicker-column-gap, var(--k-space-2));
}
.k-timepicker__column {
  display: grid;
  justify-items: center;
  align-content: start;
  gap: var(--k-timepicker-row-gap, var(--k-space-1));
  min-inline-size: 0;
  color: var(--k-text-primary);
}
.k-timepicker__label {
  color: var(--k-text-secondary);
  font-size: var(--k-text-sm);
  font-weight: var(--k-weight-medium);
}
.k-timepicker__step {
  inline-size: var(--k-timepicker-step-size, 1.8rem);
  block-size: var(--k-timepicker-step-size, 1.8rem);
}
.k-timepicker__value {
  min-inline-size: var(--k-timepicker-value-width, 2.5rem);
  padding: var(--k-timepicker-value-padding, var(--k-space-2));
  border-radius: var(--k-radius-md);
  background: var(--k-bg-secondary);
  color: var(--k-text-primary);
  font-size: var(--k-text-lg);
  font-weight: var(--k-weight-semibold);
  font-variant-numeric: tabular-nums;
  text-align: center;
}
.k-timepicker__popover { gap: var(--k-timepicker-popup-gap, var(--k-space-3)); }
@media (max-width: 22rem) {
  .k-timepicker__columns { gap: var(--k-space-1); grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .k-timepicker__value { min-inline-size: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .k-timepicker__step { transition: none; }
}
@media (forced-colors: active) {
  .k-timepicker__value { border: 1px solid CanvasText; }
}
`;
const layer = (name, css) => `@layer kashi.${name} {\n${css}\n}\n`;
const css = [
  "@layer kashi.elements, kashi.tokens, kashi.base, kashi.components;\n",
  font,
  layer("tokens", tokens),
  layer("base", base),
  layer("components", `${field}\n${input}\n${combobox}\n${button}\n${calendar}\n${timePicker}\n${monthPicker}\n${dateTimePicker}\n${eventCalendar}\n${appointment}\n${hours}\n${countdown}\n${wheelPicker}\n${chart}\n${heatmap}\n${advancedCharts}\n${dateTimePickerControls}`),
  "/* Arya shared field actions: DatePicker/TimePicker keep main action and Clear on opposite ends. */\n",
  ".k-input__start, .k-input__end { display: contents; }\n",
  "/* ترتیب کنترل‌های تاریخ/ساعت: action، input، clear؛ در RTL و LTR با جهت طبیعی قاب آینه می‌شود. */\n",
  ".k-input { flex-direction: row-reverse; }\n",
  ".k-input__action { margin-inline: -2px; }\n",
  ".k-datepicker .k-input { flex-direction: row; }\n",
  "/* Combobox row actions follow Kashi's native flex order: leading action, flexible body, trailing action. */\n",
  ".k-listbox .k-option { min-inline-size: 0; padding-inline: var(--k-space-1); }\n",
  ".k-listbox .k-option__body { flex: 1 1 auto; }\n",
  ".k-listbox .k-option > .k-input__action { margin-inline: 0; }\n",
  "/* Wrapperهای نمودار آریا؛ خود نمودار داخلی، CSS اصلی Kashi را نگه می‌دارد. */\n",
  ":where(arya-kashi-bar-chart, arya-kashi-line-chart, arya-kashi-pie-chart, arya-kashi-bar-list, arya-kashi-proportion-bar, arya-kashi-sparkline, arya-kashi-activity-heatmap, arya-kashi-area-chart, arya-kashi-scatter-chart, arya-kashi-radar-chart, arya-kashi-fuel-gauge) { display: block; min-inline-size: 0; }\n",
].join("\n");
writeFileSync("dist/styles.css", css);

// صفحهٔ مستقل موبایل: CSS، JS و فونت‌ها داخل یک HTML قرار می‌گیرند تا file:// به ماژول‌های خارجی وابسته نباشد.
const html = readFileSync("test.html", "utf8");
let standaloneCss = css;
standaloneCss = standaloneCss.replace(
  /url\(([^)]*(?:Kashi|Vazirmatn)\.woff2[^)]*)\)/g,
  (_match, assetPath) => {
    const file = assetPath.includes("Kashi.woff2") ? "Kashi.woff2" : "Vazirmatn.woff2";
    const data = readFileSync(`dist/fonts/${file}`).toString("base64");
    return `url("data:font/woff2;base64,${data}")`;
  },
);
const js = readFileSync("dist/index.js", "utf8");
const standalone = html
  .replace('<link rel="stylesheet" href="./dist/styles.css">', () => `<style>\n${standaloneCss}\n</style>`)
  .replace('<script type="module" src="./dist/index.js"></script>', () => `<script>\n${js}\n</script>`);
if (standalone.includes('<link rel="stylesheet" href="./dist/styles.css">') || standalone.includes('<script type="module" src="./dist/index.js"></script>')) {
  throw new Error("Standalone HTML still contains external local asset references.");
}
writeFileSync("Arya-KashiInput-Standalone.html", standalone);

// صفحهٔ مستقل نمودارها: CSS، فونت‌ها و موتور نمودارها در خود HTML قرار می‌گیرند.
const chartsHtml = readFileSync("charts-test.html", "utf8");
const chartsScriptMatch = chartsHtml.match(/<script type="module">([\s\S]*?)<\/script>/);
if (!chartsScriptMatch) throw new Error("Charts test module script was not found.");
const chartsInit = chartsScriptMatch[1].replace('await import("./dist/index.js");', "");
const chartsStandalone = chartsHtml
  .replace('<link rel="stylesheet" href="./dist/styles.css">', () => `<style>\n${standaloneCss}\n</style>`)
  .replace(chartsScriptMatch[0], () => `<script>\n${js}\n${chartsInit}\n</script>`);
if (chartsStandalone.includes('<link rel="stylesheet" href="./dist/styles.css">') ||
    chartsStandalone.includes('await import("./dist/index.js")')) {
  throw new Error("Standalone charts HTML still contains external local asset references.");
}
writeFileSync("dist/Arya-KashiCharts-Standalone.html", chartsStandalone);


// صفحهٔ مستقل تاریخ و ساعت: CSS، JavaScript و فونت‌ها داخل یک HTML قرار می‌گیرند.
const dateTimeHtml = readFileSync("date-time-test.html", "utf8");
const dateTimeStandalone = dateTimeHtml
  .replace('<link rel="stylesheet" href="./dist/styles.css">', () => `<style>\n${standaloneCss}\n</style>`)
  .replace('<script type="module" src="./dist/index.js"></script>', () => `<script>\n${js}\n</script>`);
if (dateTimeStandalone.includes('<link rel="stylesheet" href="./dist/styles.css">') || dateTimeStandalone.includes('<script type="module" src="./dist/index.js"></script>')) throw new Error("Standalone date/time HTML still has external assets.");
writeFileSync("Arya-KashiDateTime-Standalone.html", dateTimeStandalone);

// صفحهٔ مستقل DatePicker و TimePicker: فقط دو کنترل هدف، با CSS، JS و فونت‌های داخلی.
const dateTimePickerHtml = readFileSync("date-time-picker-test.html", "utf8");
const dateTimePickerStandalone = dateTimePickerHtml
  .replace('<link rel="stylesheet" href="./dist/styles.css">', () => `<style>\\n${standaloneCss}\\n</style>`)
  .replace('<script type="module" src="./dist/index.js"></script>', () => `<script>\\n${js}\\n</script>`);
if (dateTimePickerStandalone.includes('<link rel="stylesheet" href="./dist/styles.css">') ||
    dateTimePickerStandalone.includes('<script type="module" src="./dist/index.js"></script>')) {
  throw new Error("Standalone DatePicker/TimePicker HTML still has external assets.");
}
writeFileSync("Arya-KashiDateTimePicker-Standalone.html", dateTimePickerStandalone);

// صفحهٔ مستقل کمبوباکس: CSS، JavaScript و فونت‌ها داخل یک HTML قرار می‌گیرند.
const comboboxHtml = readFileSync("combobox-test.html", "utf8");
const comboboxStandalone = comboboxHtml
  .replace('<link rel="stylesheet" href="./dist/styles.css">', () => `<style>\n${standaloneCss}\n</style>`)
  .replace('<script type="module" src="./dist/index.js"></script>', () => `<script>\n${js}\n</script>`);
if (comboboxStandalone.includes('<link rel="stylesheet" href="./dist/styles.css">') ||
    comboboxStandalone.includes('<script type="module" src="./dist/index.js"></script>')) {
  throw new Error("Standalone combobox HTML still contains external local asset references.");
}
writeFileSync("Arya-KashiCombobox-Standalone.html", comboboxStandalone);
