# ModernControls — کتابخانه مستقل کنترل‌ها

/* وضعیت: بسته مستقل وب و ویندوز؛ هر تغییر بعدی فقط با تأیید صریح مالک مجاز است. */

این کتابخانه از کنترل‌های موجود استخراج شده و برای استفاده در پروژه‌های مستقل آماده شده است. فایل‌های اصلی برنامه آریا در این شاخه تغییر نکرده‌اند.

## اجزای وب
- ComboBox قابل جستجو
- ListBox تک/چندانتخابی
- DatePicker شمسی داخلی
- TimePicker با ثانیه و حالت ارقام فارسی/لاتین مستقل
- Button
- Checkbox
- Radio
- FilePicker

### راه‌اندازی
فقط این دو فایل را در پروژه وب قرار دهید:
- `web/modern-controls.css`
- `web/modern-controls.js`

سپس آن‌ها را در صفحه بارگذاری کنید:
```html
<link rel="stylesheet" href="modern-controls.css">
<script defer src="modern-controls.js"></script>
```

کنترل‌های بومی HTML با اسکن خودکار به کنترل‌های مدرن تبدیل می‌شوند. نیازی به jQuery، Bootstrap، API آریا یا دیتابیس نیست.

### ارقام فارسی/لاتین
برای هر کنترل به‌صورت مستقل:
```html
<input type="time" data-mc-digit-mode="fa">
<select data-mc-digit-mode="en">...</select>
```
مقدار `fa` ارقام فارسی و `en` ارقام لاتین را نمایش می‌دهد.

### اتصال اختیاری فهرست پویا
در حالت عادی ComboBox و ListBox از گزینه‌های بومی HTML استفاده می‌کنند. در صورت نیاز می‌توان یک Provider به `ModernControls.configureLists(provider)` داد. Provider باید `load(key)` و در صورت فعال بودن مدیریت، `canManage()`، `add(key,name)`، `edit(key,item,sourceElement)` و `remove(key,item,sourceElement)`؛ پارامتر سوم اختیاری است و عنصر فراخواننده را برای همگام‌سازی تم پنجره‌ها منتقل می‌کند. را پیاده کند. این اتصال اختیاری است و کتابخانه هیچ API یا دیتابیسی را تحمیل نمی‌کند.

### تاریخ
DatePicker دارای موتور داخلی تقویم شمسی است. در صورت نیاز می‌توان با `ModernControls.configureDate(adapter)` آداپتور دلخواهی با متدهای `parse`، `format` و `commit` ارائه کرد.

### آزمایش
فایل `web/demo.html` را در مرورگر باز کنید. تمام هشت ماژول بدون اتصال به برنامه اصلی بررسی می‌شوند.

## نسخه ویندوز
نسخه Windows Forms در بسته مستقل `ModernControls-Library-Windows.zip` ارائه شده است. این بسته فقط به .NET Windows Forms وابسته است و هیچ بسته دیتابیسی ندارد.


## DataGrid سفارشی

/* وضعیت: ماژول DataGrid به‌صورت فایل‌های مستقل و بدون تغییر در منطق کد اصلی اضافه شده است؛ هر تغییر بعدی فقط با تأیید صریح مالک مجاز است. */

فایل‌های زیر به بسته وب اضافه شده‌اند:
- `web/datagrid.css`
- `web/datagrid.js`

برای استفاده، فایل CSS و سپس فایل JavaScript را در صفحه بارگذاری کنید. پس از آن کنترل از طریق `AryaControls.datagrid.init(element,{columns,rows,provider})` در دسترس است. اتصال داده‌ها از طریق `provider` انجام می‌شود و عملیات `add`، `update` و `remove` اختیاری هستند.

**توجه:** به درخواست مالک، کد DataGrid عیناً و بدون بازنویسی یا اصلاح منطق به کتابخانه افزوده شده است؛ بنابراین نام فضای سراسری آن همچنان `AryaControls` است. این ماژول در حال حاضر به فایل یکپارچه `modern-controls.js` ادغام نشده و باید جداگانه بارگذاری شود. ورودی‌های تاریخ آن برای تبدیل به DatePicker شمسی به اتصال تابع `AryaControls.refresh` در برنامه میزبان نیاز دارند.
