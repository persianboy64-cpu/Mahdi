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

## نسخه Windows Forms
نسخه مستقل WinForms همراه با کد کامل کنترل‌ها، پروژه کتابخانه و پروژه آزمون قرارداد ورودی در مسیر `winforms/ModernControls.WinForms.Validation.zip` قرار دارد. هدف آن `net10.0-windows` و Windows Forms است. وابستگی `Microsoft.Data.SqlClient` فقط برای قابلیت `SqlItemStore` در همین فایل حفظ شده است؛ کنترل‌های ورودی برای کارکرد مستقل به دیتابیس آریا متصل نیستند. آزمون‌ها با دستور `dotnet test` در پروژه آزمون داخل بسته اجرا می‌شوند.


## DataGrid سفارشی

/* وضعیت: DataGrid در هسته اصلی ModernControls.Web یکپارچه شده است؛ هر تغییر بعدی فقط با تأیید صریح مالک مجاز است. */

DataGrid بخشی از هسته اصلی کتابخانه است و به بارگذاری جداگانه فایل نیاز ندارد. با بارگذاری همان دو فایل اصلی کتابخانه فعال می‌شود:

- `web/modern-controls.css`
- `web/modern-controls.js`

API عمومی:
```javascript
const grid = ModernControls.datagrid.init(element, {
  columns,
  rows,
  provider
});
```

برای عملیات داده، متدهای اختیاری `provider.add`، `provider.update` و `provider.remove` پشتیبانی می‌شوند. ورودی‌های تاریخ DataGrid نیز از اسکنر و DatePicker مشترک کتابخانه استفاده می‌کنند.

## قرارداد یکپارچه TextBox

نوع ورودی و دکمه عملیاتی دو ویژگی مستقل‌اند. برای ورودی HTML می‌توان پیش از اسکن کنترل، قرارداد را با API مرکزی تنظیم کرد:

```javascript
const dateInput = document.querySelector("#workDate");
ModernControls.configureInput(dateInput, {
  inputKind: ModernControls.InputKind.Date,
  showActionButton: true,
  actionButtonKind: ModernControls.ActionButtonKind.DatePicker,
  showClearButton: true
});

const emailInput = document.querySelector("#email");
ModernControls.configureInput(emailInput, {
  inputKind: ModernControls.InputKind.Email,
  showActionButton: false
});
```

انواع ورودی پشتیبانی‌شده: Text، Integer، Number، Decimal، Money، Currency، Percentage، Email، Phone، Mobile، NationalCode، Password، Url، Date، Time و DateTime. نوع DateTime تاریخ شمسی و ساعت ۲۴ساعته را در قالب `yyyy/MM/dd HH:mm` اعتبارسنجی می‌کند؛ DatePicker و TimePicker می‌توانند جداگانه بخش مربوط را بدون حذف بخش دیگر تغییر دهند.

انواع دکمه عملیاتی: None، Add، DatePicker، TimePicker و Custom. برای دکمه‌های Add و Custom رویداد `mc:action-button` با `detail.kind` و `detail.input` ارسال می‌شود. مخفی‌کردن دکمه عملیاتی، قواعد اعتبارسنجی نوع ورودی را غیرفعال نمی‌کند.
