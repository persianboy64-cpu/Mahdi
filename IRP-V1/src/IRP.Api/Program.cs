// وضعیت مرحله E: middleware هش درخواست و محدودکننده نرخ ورود پیش از endpointها فعال‌اند؛ وضعیت مرحله D: تنظیمات مسیر کپی ثانویه پشتیبان‌گیری از فایل اختصاصی میزبان ویندوز بارگذاری می‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است.
using IRP.Api;
using IRP.Api.Modules;

var builder = WebApplication.CreateBuilder(args);
var backupSettingsFile = builder.Configuration["Arya:Backup:SettingsFile"];
if (!string.IsNullOrWhiteSpace(backupSettingsFile))
    builder.Configuration.AddJsonFile(backupSettingsFile, optional: true, reloadOnChange: true);
builder.AddAryaServices();
var app = builder.Build();
app.UseAryaPipeline();
app.UseRateLimiter();
app.UseMiddleware<IdempotencyRequestHashMiddleware>();
await ApplicationDatabaseInitializer.InitializeAsync(app);
// وضعیت: اطلاعات نسخه وب و PWA به‌صورت عمومی و فقط‌خواندنی ارائه می‌شود.
PublicEndpoints.Map(app);
AryaApiModules.MapAll(app);
DiagnosticsEndpoints.MapIngest(app);

await AryaTestDataSeeder.RunIfEnabledAsync(app.Services, app.Configuration);

app.Run();

public partial class Program { }
