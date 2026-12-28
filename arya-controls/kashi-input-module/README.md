# Arya KashiInput Module

> یادداشت نسخه: این ماژول از سورس Kashi 2.44.0 استخراج شده است. سورس مرجع در `third_party/kashi/` دست‌نخورده است. هر تغییر بعدی در این ماژول نیازمند تأیید جداگانه است.

## محدوده و وابستگی‌ها

- کلاس اصلی `KashiInput` و تمام ویژگی‌ها و منطق آن از `packages/elements/src/basic.ts` کپی شده است.
- وابستگی پایهٔ `HTMLBase` و توابع مشترک از `packages/elements/src/base.ts` به‌صورت کپی مستقل آمده‌اند.
- تابع `numAttr` تنها وابستگی لازم از `parts.ts` است و با منطق اصلی کپی شده است.
- وابستگی‌های فارسی و CSS فقط هنگام ساخت از بسته‌های محلی `third_party/kashi/packages` خوانده می‌شوند؛ خروجی نهایی JS و CSS آن‌ها را در خود دارد و در زمان اجرا به CDN یا بستهٔ خارجی نیاز ندارد.
- فقط CSSهای لازم برای TextBox شامل tokens، base، field و input به‌همراه فونت‌های اصلی Kashi در خروجی کپی می‌شوند.

## تغییرات مجاز آریا

- ترتیب DOM/Flex: Clear، Input، Action.
- ویژگی بولی `actionable` برای نمایش/مخفی‌سازی دکمهٔ + و Property متناظر JavaScript.
- دکمهٔ + از همان کلاس `k-input__action`، SVG با همان viewBox/stroke و اندازهٔ آیکون Kashi استفاده می‌کند؛ عملکرد آن عمداً خالی است.
- همهٔ دکمه‌های دیگر از جمله Reveal در جایگاه Action قرار می‌گیرند و منطق اصلی آن‌ها حفظ می‌شود.
- حاشیهٔ افقی هر دو دکمه طبق درخواست، `-2px` است.

## ساخت و آزمایش

1. در `third_party/kashi` وابستگی‌های workspace را نصب و build کنید تا بسته‌های محلی Kashi آماده شوند.
2. در این پوشه `npm install` و سپس `npm run build` را اجرا کنید.
3. فایل `test.html` را از طریق یک وب‌سرور محلی باز کنید؛ صفحه از `dist/index.js` و `dist/styles.css` استفاده می‌کند.

## خروجی مستقل

- `dist/index.js`: کامپوننت و وابستگی runtime فارسی bundle شده.
- `dist/styles.css`: فقط CSSهای موردنیاز TextBox و overrideهای تأییدشدهٔ آریا.
- `dist/fonts/`: فونت‌ها و لایسنس‌های اصلی Kashi.

هیچ فایل یا کدی در `third_party/kashi/` توسط این ماژول تغییر داده نمی‌شود.
