# ModernControls.Web

/* وضعیت: راهنمای نسخه نهایی وب؛ تغییر بعدی فقط با تأیید صریح مالک مجاز است. */

این پوشه شامل سورس ماژول‌ها، بسته یکپارچه قابل استفاده و صفحه آزمایش مستقل است.

برای راه‌اندازی فقط فایل‌های `modern-controls.js` و `modern-controls.css` را به پروژه اضافه کنید. صفحه `demo.html` هر هشت کنترل را بدون سرویس بیرونی آزمایش می‌کند.

ماژول‌ها: ComboBox، ListBox، DatePicker شمسی، TimePicker، Button، Checkbox، Radio و FilePicker.

برای جزئیات اتصال اختیاری Provider و تنظیم ارقام فارسی/لاتین، راهنمای ریشه کتابخانه را بخوانید.

## TextBox و نوع ورودی

`ModernControls.configureInput(input, options)` نوع ورودی را از دکمه عملیاتی جدا تنظیم می‌کند. گزینه‌ها: `inputKind`، `showActionButton`، `actionButtonKind` و `showClearButton`. این تنظیم باید پیش از فعال‌سازی همان عنصر انجام شود.

نمونه:
```javascript
ModernControls.configureInput(document.querySelector("#date"), {
  inputKind: ModernControls.InputKind.Date,
  showActionButton: true,
  actionButtonKind: ModernControls.ActionButtonKind.DatePicker
});
```

انواع ورودی: Text، Integer، Number، Decimal، Money، Currency، Percentage، Email، Phone، Mobile، NationalCode، Password، Url، Date، Time و DateTime. نوع DateTime تاریخ شمسی و ساعت ۲۴ساعته را در قالب `yyyy/MM/dd HH:mm` اعتبارسنجی می‌کند؛ DatePicker و TimePicker نیز می‌توانند جداگانه بخش مربوط را بدون حذف بخش دیگر تغییر دهند. انواع دکمه: None، Add، DatePicker، TimePicker و Custom.
