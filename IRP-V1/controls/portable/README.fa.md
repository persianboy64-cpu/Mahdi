# بسته قابل‌انتقال کنترل‌های آریا

<!-- وضعیت: بسته مستقل نسخه ۱.۰.۰؛ تغییر قرارداد عمومی یا رفتار کنترل‌ها نیازمند تأیید مالک پروژه است. -->

**نسخه:** ۱.۰.۰  
**وضعیت:** بسته‌بندی اولیه برای استفاده در پروژه‌های وب و WebView2  
**مبدأ:** شاخه `feat/arya-controls` مخزن Mahdi

## محتویات

- `arya-controls.js`: هسته و ۹ کنترل (TextBox، ComboBox، ListBox، DatePicker، TimePicker، Button، Checkbox، Radio و FilePicker) در یک فایل.
- `arya-controls.css`: استایل پایه و تکمیلی کنترل‌ها.
- `controls-diagnostic.html`: نمونه خودبسنده آفلاین با بررسی‌های اولیه و گزارش خطا در صفحه.

## راه‌اندازی در پروژه میزبان

۱. دو فایل `arya-controls.js` و `arya-controls.css` را در پروژه خود قرار دهید.  
۲. CSS را در بخش `head` بارگذاری کنید.  
۳. فایل JavaScript را بعد از عناصر فرم یا با ویژگی `defer` بارگذاری کنید:

```html
<link rel="stylesheet" href="./controls/arya-controls.css">
<script defer src="./controls/arya-controls.js"></script>
```

کنترل‌های فرم با بارگذاری خودکار شناسایی می‌شوند. برای TextBox می‌توان از `data-arya-mode="integer"`، `decimal`، `money`، `mobile` یا `nationalcode` استفاده کرد. برای تاریخ شمسی، عنصر ورودی باید کلاس `date-display` و کلید همسان روی ورودی مخفی `data-date-value` داشته باشد؛ نمونه کامل در فایل تشخیصی قرار دارد.

## API عمومی

- `window.AryaControls.refresh(root?)`: اسکن یا تازه‌سازی کنترل‌ها.
- `window.AryaControls.modules()`: نام هشت ماژول رجیستری (TextBox API جداگانه است).
- `window.AryaControls.validate(element?)`: اعتبارسنجی کنترل/فرم.
- `window.AryaControls.text.init/get/set/destroy`: API اختصاصی TextBox.
- `configureDate(adapter)` و `configureLists(provider)`: اتصال اختیاری به میزبان؛ برای اجرای نمونه پایه لازم نیستند.

## استقلال و محدودیت‌ها

- وابستگی به API، دیتابیس، سرویس‌ها و runtime برنامه آریا وجود ندارد.
- موتور تقویم شمسی DatePicker داخلی است و برای نمایش تقویم به `Intl.DateTimeFormat` متکی نیست.
- اجرای رابط به مرورگر دارای DOM، JavaScript و CSS نیاز دارد؛ این بسته کنترل بومی WPF یا بسته NuGet نیست.
- Provider فهرست‌ها و Adapter تاریخ اختیاری‌اند؛ برای فهرست‌های HTML معمولی و تقویم داخلی لازم نیستند.
- فایل JavaScript به‌صورت bundle تجمیع شده و minify نشده است تا عیب‌یابی و بررسی منبع آسان بماند.

## آزمون

فایل `controls-diagnostic.html` را مستقیماً در مرورگر باز کنید. نمونه شامل هر ۹ کنترل، داده‌های نمایشی و گزارش بررسی‌های راه‌اندازی است. این آزمون، جایگزین آزمون سازگاری در مرورگرها و آزمون یکپارچه‌سازی در پروژه مقصد نیست.

## سیاست تغییر

این بسته snapshot نسخه ۱.۰.۰ از کنترل‌های تأییدشده است. هر تغییر در API عمومی یا رفتار کنترل‌ها باید با تأیید مالک پروژه انجام شود. اصلاحات بعدی باید با نسخه جدید منتشر شوند و نسخه قبلی بدون تغییر باقی بماند.
