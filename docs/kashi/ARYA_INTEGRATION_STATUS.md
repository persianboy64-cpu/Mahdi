# وضعیت یکپارچه‌سازی Kashi در آریا

> وضعیت مرحله C: مرجع نسخه، گردش‌کار به‌روزرسانی و نقشهٔ سفارشی‌سازی‌ها ثبت شده‌اند؛ تغییرات بعدی نیازمند تأیید مالک پروژه است.

> وضعیت: سند مکمل پروژه برای شاخه `feat/kashi-base`. این فایل وضعیت مصرف واقعی Kashi در برنامه آریا را ثبت می‌کند. مستند `KASHI_AI_REFERENCE.md` مرجع تولیدشدهٔ بالادستی Kashi است و نباید دستی ویرایش شود؛ هرجا وضعیت تاریخی آن با این سند تعارض دارد، این سند برای یکپارچه‌سازی محلی آریا ملاک است.

## ۱. مرزبندی منبع

- منبع Kashi در `third_party/kashi/` نگهداری می‌شود و فقط خواندنی است.
- تنها مرجع نسخه و commit بستهٔ عناصر Kashi فایل `IRP-V1/kashi-version.json` است؛ این فایل repository، tag، version و commit دقیق را نگه می‌دارد.
- نسخهٔ فعلی، tag و commit فقط از `IRP-V1/kashi-version.json` خوانده می‌شوند؛ SHA در این سند تکرار نمی‌شود.
- تمام workflowهای build ویندوز، کنترل‌های مستقل، Quality Gates و اعتبارسنجی برنامه این مرجع واحد را می‌خوانند؛ `build-kashi-vendor.mjs` نیز نسخهٔ package را با آن تطبیق می‌دهد.
- هیچ اصلاح اختصاصی آریا نباید در `third_party/**` انجام شود.
- توسعه و سفارشی‌سازی آریا در `IRP-V1/src/IRP.Api/wwwroot/arya/` و فایل‌های مرتبط برنامه انجام می‌شود.

## ۲. ساخت و بسته‌بندی آفلاین

گردش ساخت CI این مراحل را اجرا می‌کند:

- نسخهٔ دقیق از `IRP-V1/kashi-version.json` خوانده و سورس Kashi با همان commit checkout می‌شود؛ مقدار نسخهٔ package با مرجع تطبیق داده می‌شود.

1. نصب وابستگی‌های Kashi با `npm ci --ignore-scripts --prefix third_party/kashi`.
2. ساخت بسته‌های tokens، persian، schemas، bank-logos، icons، css و elements.
3. اجرای `IRP-V1/scripts/build-kashi-vendor.mjs`.
4. کپی خروجی‌های CDN عناصر، CSS بدون فونت و مجوز Kashi به `wwwroot/vendor/kashi/`.
5. ثبت اسکریپت‌ها و chunkهای لازم در `modules/manifest.json` و precache برای اجرای آفلاین.

در زمان اجرا هیچ CDN یا وابستگی شبکه‌ای برای بارگذاری کنترل‌های Kashi لازم نیست.

## ۳. معماری کنترل‌های مستقل

- `arya-controls.js` رجیستری عمومی کنترل‌های `arya-*` و آداپتورهای مبتنی بر composition را ارائه می‌کند.
- کنترل‌های مبتنی بر Kashi از تگ‌ها، propertyها، attributeها و eventهای عمومی استفاده می‌کنند؛ دسترسی به Shadow DOM یا patch کردن internals مجاز نیست.
- `arya-textbox.js` مرجع Base TextBox مستقل است و API ورودی، قالب‌بندی، اعتبارسنجی، قاب، دکمه Clear و adornmentها را فراهم می‌کند.
- `arya-calendar-picker.js` ورودی تاریخ را با Base TextBox ترکیب می‌کند. برای تقویم شمسی از `kashi-calendar` استفاده می‌شود و رندر تقویم‌های میلادی و قمری در لایهٔ مستقل آریا انجام می‌شود.
- `arya-time-picker.js` ورودی ساعت را با Base TextBox ترکیب می‌کند و محتوای انتخاب ساعت را از عنصر عمومی `kashi-time-clock` می‌گیرد.
- اندازه و جایگاه مشترک ورودی‌ها در CSS پایهٔ TextBox مدیریت می‌شود؛ ظاهر اختصاصی popup در CSS ماژول مربوط قرار می‌گیرد.

## ۴. کنترل‌های مصرف‌شده در برنامه

در DOM برنامه، کنترل‌های مهاجرت‌یافته شامل این مواردند:

| کنترل | تعداد |
|---|---:|
| Arya Select | ۲۸ |
| Arya ComboBox | ۱۱ |
| Arya Time Picker | ۵ |
| Arya Checkbox | ۲ |
| Arya File Upload | ۱ |
| Arya Calendar Picker | ۱۹ |
| ورودی‌های متنی ساده | ۴۹ |

پس از ترکیب تاریخ و ساعت با Base TextBox، آزمون برنامه باید تمام ۷۳ ورودی متنی/تاریخی/ساعتی را در پوستهٔ مشترک TextBox پیدا کند: ۴۹ ورودی ساده، ۱۹ ورودی تاریخ و ۵ ورودی ساعت.

## ۵. Legacy و Manifest

- ماژول `modernControls` در manifest فعال برنامه وجود ندارد.
- Loader فقط Legacy را در صورت `enabled === true` صریح بارگذاری می‌کند.
- دارایی‌های حذف‌شدهٔ Modern Controls در precache پوسته ثبت نمی‌شوند.
- `aryaControls` و `aryaTextBox` به‌صورت مستقل ثبت می‌شوند.
- فایل‌های قدیمی فقط در صورت حفظ‌شدن برای نیازهای تاریخی/غیر اجرایی باقی می‌مانند و نباید از مسیر runtime بارگذاری شوند.

## ۶. اعتبارسنجی

دو مسیر CI اصلی وجود دارد:

- `.github/workflows/arya-custom-controls.yml`: ساخت آفلاین Kashi، آزمون مستقل مرورگری، آزمون یکپارچگی DOM واقعی برنامه و اعتبارسنجی قرارداد عمومی.
- `.github/workflows/arya-windows.yml`: ساخت نسخه Windows، آزمون API/PostgreSQL، Desktop، Updater، Online Setup، نصب‌کننده و smoke test نصب و اجرا.
- `.github/workflows/kashi-update.yml`: بررسی هفتگی و اجرای دستی؛ ورودی نسخه برای ارتقا یا rollback صریح، `dry_run`، no-op برای نسخهٔ جاری، build و تست‌های Kashi و Arya، آزمون چیدمان تقویم و dropdown با screenshot artifact و ایجاد/به‌روزرسانی PR بازبینی؛ همهٔ بررسی‌ها داخل همین workflow اجرا می‌شوند و ادغام خودکار انجام نمی‌شود.
- اگر سورس vendored در default branch track شده باشد، workflow ابتدا tree را با commit فعلی pin تطبیق می‌دهد و سپس برای جلوگیری از ویرایش سورس، تغییر خودکار pin را متوقف می‌کند؛ همگام‌سازی چنین کپی‌ای باید جداگانه و با بازبینی انجام شود. فایل pin فقط یک tag، version و commit دارد و baseline دوم نگهداری نمی‌شود.
- `IRP-V1/src/IRP.Api/wwwroot/controls-test.html`: صفحهٔ مستقل آزمون کنترل‌های نسخهٔ ویندوز؛ دارایی‌های آن hash-versioned و در پوستهٔ آفلاین precache می‌شوند. آزمون مرورگری آن در `IRP-V1/e2e/arya-app-controls.mjs` اجرا می‌شود و درخواست API ندارد.
- `IRP-V1/kashi-customizations.json` نقشهٔ فایل‌های سفارشی‌شده را نگه می‌دارد. `IRP-V1/scripts/merge-kashi-customizations.mjs` با `git merge-file` ادغام سه‌طرفه انجام می‌دهد؛ در تعارض، فایل محلی دست‌نخورده می‌ماند و گزارش در PR ثبت می‌شود.
- کپی سفارشیِ قابل‌ردیابی فعلی در `wwwroot/arya/arya-calendar-picker.js` است و مبنای ادغام آن با `baseTag` ثبت‌شده در `IRP-V1/kashi-customizations.json` مشخص می‌شود. پوشهٔ قدیمی `wwwroot/controls` پیاده‌سازی مستقل Arya است و بدون تطبیق مستند با فایل upstream وارد نقشهٔ Kashi نشده است.

تغییر در کد کنترل‌ها باید در هر دو مسیر مرتبط آزموده شود. موفقیت آزمون یک کنترل یا یک workflow به‌تنهایی اثبات نمی‌کند تمام ویژگی‌های تمام کنترل‌ها در همهٔ ترکیب‌ها آزموده شده‌اند.

## ۷. قاعده نگهداری

- `third_party/**` خواندنی است.
- قبل از تغییر هر ماژول نهایی‌شده، وابستگی‌ها و آزمون‌های رگرسیون آن بررسی شود.
- قرارداد عمومی `arya-*` بدون تأیید مالک پروژه حذف یا تغییر نام داده نشود.
- تغییرات خارج از محدودهٔ مهاجرت کنترل‌ها مجاز نیست.

## وضعیت انتشار

- مرجع نسخهٔ Kashi در `main` فقط از `IRP-V1/kashi-version.json` خوانده می‌شود؛ tag و commit در فایل دیگری تکرار نمی‌شوند.
- Workflow زمان‌بندی‌شده فقط پس از قرارگرفتن نسخهٔ نهایی آن در default branch فعال خواهد بود؛ تغییرات توسعهٔ قابلیت در branch مستقل و PR بازبینی نگهداری می‌شوند.
- ادغام به `main` نیازمند تأیید صریح مالک است؛ ادغام، انتشار Windows را فعال می‌کند.
