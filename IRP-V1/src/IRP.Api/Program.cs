// وضعیت: تنظیمات مسیر کپی ثانویه پشتیبان‌گیری از فایل اختصاصی میزبان ویندوز با بارگذاری مجدد زنده خوانده می‌شود؛ SQLite پشتیبانی اجرایی ندارد. تغییر بعدی نیازمند تأیید مالک پروژه است.
using IRP.Api;
using IRP.Api.Modules;

var builder = WebApplication.CreateBuilder(args);
var backupSettingsFile = builder.Configuration["Arya:Backup:SettingsFile"];
if (!string.IsNullOrWhiteSpace(backupSettingsFile))
    builder.Configuration.AddJsonFile(backupSettingsFile, optional: true, reloadOnChange: true);
builder.AddAryaServices();
var app = builder.Build();
app.UseAryaPipeline();
app.UseMiddleware<IdempotencyRequestHashMiddleware>();
await ApplicationDatabaseInitializer.InitializeAsync(app);
// وضعیت: اطلاعات نسخه وب و PWA به‌صورت عمومی و فقط‌خواندنی ارائه می‌شود.
PublicEndpoints.Map(app);
AryaApiModules.MapAll(app);
DiagnosticsEndpoints.MapIngest(app);

await AryaTestDataSeeder.RunIfEnabledAsync(app.Services, app.Configuration);

app.Run();

public partial class Program { }
