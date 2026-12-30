# کنترل‌های آریا — منبع واحد

<!-- وضعیت: فایل‌های منبع کنترل‌ها فقط در wwwroot/controls نگهداری می‌شوند؛ تغییر رفتار یا API نیازمند تأیید مالک پروژه است. -->

منبع معتبر JavaScript کنترل‌ها فقط این مسیر است:

`IRP-V1/src/IRP.Api/wwwroot/controls/`

صفحه‌های تشخیصی این پوشه مستقیماً همین ماژول‌ها را بارگذاری می‌کنند. هیچ نسخهٔ کپی‌شده یا bundle دستی از منطق کنترل‌ها نگهداری نمی‌شود.

## ترتیب وابستگی

1. `core.js`
2. `textbox.js`
3. `combo.js`
4. `listbox.js`
5. `date.js`
6. `time.js`
7. `button.js`
8. `checkbox.js`
9. `radio.js`
10. `file.js`
11. `standalone.js`

در صفحات تشخیصی، مسیرها به‌صورت مستقیم به همین فایل‌ها اشاره می‌کنند. API و رفتار فقط در ماژول‌های اصلی تغییر می‌کند.

## آزمون

از ریشه مخزن اجرا شود:

```sh
node IRP-V1/scripts/validate-web.js IRP-V1/src/IRP.Api/wwwroot/index.html
for f in IRP-V1/e2e/*.mjs; do node "$f"; done
```

آزمون‌های وابسته به سرویس پیش‌نمایش به متغیر `IRP_BASE_URL` و محیط Playwright نیاز دارند.
