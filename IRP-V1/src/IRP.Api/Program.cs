// وضعیت: ارائه‌دهنده عملیاتی پایگاه‌داده فقط PostgreSQL است؛ پشتیبانی اجرایی SQLite حذف شده است. تغییر بعدی این بخش نیازمند تأیید است.
using IRP.Api;
using IRP.Api.Modules;

var builder = WebApplication.CreateBuilder(args);
builder.AddAryaServices();
var app = builder.Build();
app.UseAryaPipeline();
await ApplicationDatabaseInitializer.InitializeAsync(app);
// وضعیت: اطلاعات نسخه وب و PWA به‌صورت عمومی و فقط‌خواندنی ارائه می‌شود.
PublicEndpoints.Map(app);
AryaApiModules.MapAll(app);
DiagnosticsEndpoints.MapIngest(app);

await AryaTestDataSeeder.RunIfEnabledAsync(app.Services, app.Configuration);

app.Run();

public partial class Program { }
