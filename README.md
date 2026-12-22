# سامانه هوشمند مدیریت پیمانکار آریا

مخزن مستقل نرم‌افزار آریا. این مخزن از پروژه افزونه اکسل/VBA جدا شده و فقط اجزای نرم‌افزار مدیریت پیمانکار را نگهداری می‌کند.

## ساختار
- `IRP-V1/src/IRP.Api`: سرویس API و برنامه وب/PWA
- `IRP-V1/src/IRP.Desktop`: برنامه دسکتاپ ویندوز
- `IRP-V1/src/IRP.Updater`: مدیر بروزرسانی
- `IRP-V1/src/IRP.OnlineSetup`: نصب‌کننده آنلاین
- `IRP-V1/e2e` و `IRP-V1/scripts`: آزمون‌ها و ابزارهای اعتبارسنجی
- `.github/workflows`: گردش‌کارهای ساخت و آزمون
- `scripts`: آزمون آفلاین ویندوز

## فناوری‌ها
.NET 10، C#، Avalonia UI، ASP.NET Core، PWA و پایگاه داده‌ای که در پیکربندی هر استقرار تعیین شده است. پیش از هر تغییر در راهبرد پایگاه داده، سازگاری و مهاجرت‌ها باید بررسی شوند.

## اجرای توسعه
از پوشه `IRP-V1`:
```powershell
dotnet restore src/IRP.Api/IRP.Api.csproj
dotnet run --project src/IRP.Api/IRP.Api.csproj
```
برای دسکتاپ:
```powershell
dotnet run --project src/IRP.Desktop/IRP.Desktop.csproj
```

## اصل نگهداری
هر تغییر باید محدود به بخش درخواست‌شده باشد. بخش‌های نهایی‌شده بدون تأیید صریح تغییر نمی‌کنند. مخزن اصلی `IrpDna` در زمان انتقال دست‌نخورده باقی می‌ماند.
