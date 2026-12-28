# Arya KashiInput Module

> یادداشت نسخه: این ماژول از سورس Kashi 2.44.0 استخراج شده است. سورس مرجع در `third_party/kashi/` دست‌نخورده است. قرارداد Action این نسخه: `actionable=false` همهٔ دکمه‌های جایگاه Action از جمله Reveal را مخفی می‌کند. هر تغییر بعدی نیازمند تأیید جداگانه است.

## محدوده و وابستگی‌ها

- کلاس اصلی `KashiInput` و تمام ویژگی‌ها و منطق آن از `packages/elements/src/basic.ts` کپی شده است.
- وابستگی پایهٔ `HTMLBase` و توابع مشترک از `packages/elements/src/base.ts` به‌صورت کپی مستقل آمده‌اند.
- تابع `numAttr` تنها وابستگی لازم از `parts.ts` است و با منطق اصلی کپی شده است.
- وابستگی‌های فارسی و CSS فقط هنگام ساخت از بسته‌های محلی `third_party/kashi/packages` خوانده می‌شوند؛ خروجی نهایی JS و CSS آن‌ها را در خود دارد و در زمان اجرا به CDN یا بستهٔ خارجی نیاز ندارد.
- فقط CSSهای لازم برای TextBox شامل tokens، base، field و input به‌همراه فونت‌های اصلی Kashi در خروجی کپی می‌شوند.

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
3. برای آزمایش در رایانه، `test.html` را از طریق وب‌سرور محلی باز کنید؛ این صفحه از خروجی `dist` استفاده می‌کند.
4. برای آزمایش روی گوشی، فایل مستقل `Arya-KashiInput-Standalone.html` را مستقیماً در مرورگر باز کنید. CSS، JavaScript و فونت‌ها داخل همان فایل قرار دارند و به CDN، اینترنت یا پوشهٔ جانبی نیاز ندارد.

## خروجی مستقل

- `dist/index.js`: کامپوننت و وابستگی runtime فارسی bundle شده.
- `dist/styles.css`: فقط CSSهای موردنیاز TextBox و overrideهای تأییدشدهٔ آریا.
- `dist/fonts/`: فونت‌ها و لایسنس‌های اصلی Kashi.
- `Arya-KashiInput-Standalone.html`: نسخهٔ تک‌فایلی قابل اجرای محلی برای گوشی.
- `arya-kashi-input-test.zip`: بستهٔ کامل آزمایش شامل HTML مستقل، خروجی‌های dist و README؛ در CI ساخته می‌شود.

هیچ فایل یا کدی در `third_party/kashi/` توسط این ماژول تغییر داده نمی‌شود.
