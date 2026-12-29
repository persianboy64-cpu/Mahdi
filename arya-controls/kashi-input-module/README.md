# Arya KashiInput Module

> یادداشت نسخه: این ماژول از سورس Kashi 2.44.0 استخراج شده است. سورس مرجع در `third_party/kashi/` دست‌نخورده است. قرارداد Action این نسخه: `actionable=false` همهٔ دکمه‌های جایگاه Action از جمله Reveal را مخفی می‌کند. هر تغییر بعدی نیازمند تأیید جداگانه است.

## محدوده و وابستگی‌ها

- کلاس اصلی `KashiInput` و تمام ویژگی‌ها و منطق آن از `packages/elements/src/basic.ts` کپی شده است.
- وابستگی پایهٔ `HTMLBase` و توابع مشترک از `packages/elements/src/base.ts` به‌صورت کپی مستقل آمده‌اند.
- helperهای `numAttr` و `shaped` از `parts.ts` برای کنترل‌های منتقل‌شده کپی شده‌اند.
- وابستگی‌های فارسی و CSS فقط هنگام ساخت از بسته‌های محلی `third_party/kashi/packages` خوانده می‌شوند؛ خروجی نهایی JS و CSS آن‌ها را در خود دارد و در زمان اجرا به CDN یا بستهٔ خارجی نیاز ندارد.
- CSSهای لازم برای TextBox، تقویم، ساعت و نمودارها شامل tokens، base، field، input، button، calendar، time-picker، chart و heatmap به‌همراه فونت‌های اصلی Kashi در خروجی کپی می‌شوند.
- موتور نمودارها از `charts.ts` نسخهٔ Kashi 2.44.0 به‌صورت کپی مستقل آمده و فقط با Composition در تگ‌های `arya-kashi-*` در دسترس برنامه قرار می‌گیرد.

## نمودارهای Kashi آریا

یازده کنترل نموداری مستقل با API عمومی آریا ثبت می‌شوند:

| تگ | کاربرد |
| --- | --- |
| `arya-kashi-bar-chart` | نمودار ستونی و ستونی انباشته |
| `arya-kashi-line-chart` | نمودار خطی چندسری |
| `arya-kashi-pie-chart` | نمودار دایره‌ای و دونات با `variant="pie"` یا حالت پیش‌فرض |
| `arya-kashi-bar-list` | نمودار میله‌ای افقی |
| `arya-kashi-proportion-bar` | سهم از کل |
| `arya-kashi-sparkline` | خط روند کوچک |
| `arya-kashi-activity-heatmap` | نقشهٔ فعالیت سالانه با تقویم شمسی |

عنوان از ویژگی `label` گرفته می‌شود. داده‌ها را می‌توان با ویژگی JSON یا property جاوااسکریپت تنظیم کرد:

```html
<arya-kashi-bar-chart id="sales" label="فروش ماهانه" unit="تومان"></arya-kashi-bar-chart>
<arya-kashi-line-chart id="trend" label="روند کاربران"></arya-kashi-line-chart>
<arya-kashi-pie-chart id="share" label="سهم پرداخت" variant="donut"></arya-kashi-pie-chart>
```

```js
document.querySelector("#sales").data = [
  { label: "فروردین", value: 82 },
  { label: "اردیبهشت", value: 96 }
];
document.querySelector("#trend").labels = ["فروردین", "اردیبهشت"];
document.querySelector("#trend").series = [
  { name: "وب", values: [320, 410] },
  { name: "اپ", values: [180, 260] }
];
document.querySelector("#share").data = [
  { label: "کارت", value: 72 },
  { label: "نقدی", value: 28 }
];
```

نمودارها از توکن‌های رنگ Kashi استفاده می‌کنند و با `data-theme="light|dark"` و جهت RTL/LTR صفحه هماهنگ می‌شوند. ویژگی مشترک `gradient` در تمام ۱۱ نمودار به‌صورت پیش‌فرض فعال است؛ با `gradient="false"` برای هر نمودار جداگانه خاموش می‌شود و با حذف ویژگی دوباره فعال خواهد بود. برای آزمایش همهٔ نمونه‌ها، `charts-test.html` را پس از build از طریق وب‌سرور محلی باز کنید.

### چهار نمودار تکمیلی

چهار نمودار زیر در Kashi عنصر هم‌ارز مستقلی نداشتند؛ پیاده‌سازی آن‌ها در `src/advanced-charts.ts` با الگوی داده، توکن‌های CSS، تایپوگرافی و دسترس‌پذیری Kashi انجام شده است. هیچ وابستگی runtime از ModernControls وارد نشده است.

| تگ | داده و ویژگی‌ها |
| --- | --- |
| `arya-kashi-area-chart` | `labels` و `series`؛ هر سری دارای `name` و `values` است. |
| `arya-kashi-scatter-chart` | `points` با نقاط `{ x, y, label? }`؛ یا Property جاوااسکریپت `scatterSeries` شامل `{ name, points }`. |
| `arya-kashi-radar-chart` | `labels` و `series`؛ حداقل سه محور لازم است. |
| `arya-kashi-fuel-gauge` | `labels` و `values`؛ حداکثر شش گیج، با `min`، `max`، `low` و `mid`. |

نمونه:

```html
<arya-kashi-area-chart id="area" label="فروش و هزینه"></arya-kashi-area-chart>
<arya-kashi-scatter-chart id="scatter" label="رابطهٔ زمان و فروش"></arya-kashi-scatter-chart>
<arya-kashi-radar-chart id="radar" label="مقایسهٔ عملکرد"></arya-kashi-radar-chart>
<arya-kashi-fuel-gauge id="fuel" label="وضعیت سوخت" min="0" max="100" low="25" mid="60"></arya-kashi-fuel-gauge>
```

```js
document.querySelector("#area").labels = ["فروردین", "اردیبهشت", "خرداد"];
document.querySelector("#area").series = [{ name: "فروش", values: [42, 58, 51] }];
document.querySelector("#scatter").points = [{ x: 1, y: 18 }, { x: 2, y: 27 }];
document.querySelector("#radar").labels = ["کیفیت", "سرعت", "هزینه"];
document.querySelector("#radar").series = [{ name: "الف", values: [82, 72, 65] }];
document.querySelector("#fuel").labels = ["خودرو ۱", "خودرو ۲"];
document.querySelector("#fuel").values = [88, 42];
```

## کمبوباکس عمومی

- تگ مستقل: `arya-kashi-combobox`؛ منطق کنترل از `kashi-combobox` نسخهٔ Kashi 2.44.0 منتقل شده است.
- قابلیت‌ها: جستجوی زنده و هوشمند فارسی، یکسان‌سازی حروف و ارقام، تطبیق فینگلیش/چیدمان صفحه‌کلید، گروه‌بندی، توضیحات، کلمات کلیدی، گزینهٔ غیرفعال، انتخاب با صفحه‌کلید، پیام نتیجهٔ جستجو و پشتیبانی فرم.
- Propertyهای `options`، `value` و `selectedOption` و رویدادهای `kashi-input` و `kashi-change` مطابق رفتار Kashi حفظ شده‌اند.
- انتخاب‌گرهای استان و شهر منتقل نشده‌اند.
- CSS اختصاصی `combobox.css` به خروجی محلی افزوده شده و فایل تست `combobox-test.html` برای مرورگر دسکتاپ/موبایل در نظر گرفته شده است.
- خروجی تک‌فایلی آفلاین: `Arya-KashiCombobox-Standalone.html`.

نمونه:

```html
<arya-kashi-combobox label="انتخاب شهر" name="city" placeholder="جستجو کنید">
  <option value="tehran" data-keywords="تهران، tehran">تهران</option>
  <option value="mashhad" data-keywords="مشهد، mashhad">مشهد</option>
</arya-kashi-combobox>
```

```js
const combo = document.querySelector("arya-kashi-combobox");
combo.options = [{ value: "a", label: "گزینه الف", description: "توضیحات" }];
combo.value = "a";
combo.addEventListener("kashi-change", (event) => console.log(event.detail));
```

## قرارداد Action

- هیچ دکمهٔ عمومی ثابتی مثل `+` وجود ندارد.
- `actionable` یک ویژگی بولی و Property مشترک است. وقتی false باشد، تمام دکمه‌های جایگاه Action مخفی می‌شوند؛ از جمله چشم داخلی Password.
- وقتی true باشد، اگر کنترل دکمهٔ داخلی Kashi داشته باشد، همان دکمه در جایگاه Action نمایش داده می‌شود و عملکرد اصلی‌اش حفظ می‌شود.
- اگر کنترل دکمهٔ داخلی نداشته باشد، `action-label` یک Action سفارشی اختیاری تعریف می‌کند. این دکمه رویداد `arya-action` را با `detail.value` ارسال می‌کند.
- دکمهٔ داخلی و سفارشی هرگز هم‌زمان نمایش داده نمی‌شوند؛ دکمهٔ داخلی اولویت دارد.
- هنگام غیرفعال‌شدن Action در Password، رمز نیز دوباره پنهان می‌شود.
- `disabled` و `readonly` دکمه‌های Action و Clear را مخفی می‌کنند؛ منطق Clear تغییر نکرده است.
- Clear و Action از کلاس اصلی `k-input__action` و ظاهر Kashi استفاده می‌کنند؛ فقط فاصلهٔ افقی تأییدشدهٔ `-2px` اعمال شده است.
- ترتیب DOM در wrapper: Clear، Input، Action.

نمونه:

```html
<!-- Password: دکمهٔ چشم داخلی Kashi، بدون دکمهٔ تکراری -->
<arya-kashi-input type="password" actionable label="گذرواژه"></arya-kashi-input>

<!-- Text: Action سفارشی فقط در صورت تعریف action-label -->
<arya-kashi-input actionable action-label="اجرا" label="عبارت"></arya-kashi-input>
```

```js
const field = document.querySelector("arya-kashi-input");
field.addEventListener("arya-action", (event) => {
  // event.detail.value contains the current input value.
});
field.actionable = false; // تمام دکمه‌های Action، از جمله چشم Password، مخفی می‌شوند.
```

## ساخت و آزمایش

1. در `third_party/kashi` وابستگی‌های workspace را نصب و build کنید تا بسته‌های محلی Kashi آماده شوند.
2. در این پوشه `npm install` و سپس `npm run build` را اجرا کنید.
3. برای آزمایش TextBox، تقویم و ساعت در رایانه، `test.html` را از طریق وب‌سرور محلی باز کنید.
4. برای آزمایش نمودارها، `charts-test.html` را از طریق همان وب‌سرور باز کنید؛ این صفحه هر یازده نمودار را در تم روشن/تیره و جهت RTL/LTR نشان می‌دهد.
5. برای آزمایش روی گوشی، فایل مستقل `Arya-KashiInput-Standalone.html` را مستقیماً در مرورگر باز کنید. CSS، JavaScript و فونت‌ها داخل همان فایل قرار دارند و به CDN، اینترنت یا پوشهٔ جانبی نیاز ندارد.

## خروجی مستقل

- `dist/index.js`: کامپوننت و وابستگی runtime فارسی bundle شده.
- `dist/styles.css`: CSSهای TextBox، تقویم، ساعت، نمودارها و overrideهای تأییدشدهٔ آریا.
- `dist/fonts/`: فونت‌ها و لایسنس‌های اصلی Kashi.
- `Arya-KashiInput-Standalone.html`: نسخهٔ تک‌فایلی کنترل‌های ورودی، قابل اجرای محلی برای گوشی.\n- `dist/Arya-KashiCharts-Standalone.html`: نسخهٔ تک‌فایلی آزمایش هر یازده نمودار، همراه CSS، JavaScript و فونت‌ها؛ بدون نیاز به پوشهٔ جانبی یا اینترنت.
- `arya-kashi-input-test.zip`: بستهٔ کامل آزمایش شامل HTML مستقل، خروجی‌های dist و README؛ در CI ساخته می‌شود.

هیچ فایل یا کدی در `third_party/kashi/` توسط این ماژول تغییر داده نمی‌شود.
