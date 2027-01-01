/* وضعیت مرحله E: ماژول‌های CRUD از فیلتر تراکنش اتمیک و Idempotency استفاده می‌کنند؛ مسیرهای Import/Backup و عملیات دارای تراکنش طولانی مستقل باقی مانده‌اند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Routing;

namespace IRP.Api.Modules;

internal static class AryaApiModules
{
    internal static void MapAll(WebApplication app)
    {
        var api = app.MapGroup("/api").RequireAuthorization();
        var transactionalApi = app.MapGroup("/api").RequireAuthorization()
            .AddEndpointFilter(new WriteTransactionEndpointFilter());
        DiagnosticsEndpoints.Map(api);
        IdentitySettingsEndpoints.Map(transactionalApi);
        ContractorDeviceRateEndpoints.Map(transactionalApi);
        OperationsEndpoints.Map(transactionalApi);
        FuelEndpoints.Map(transactionalApi);
        FinanceEndpoints.Map(transactionalApi);
        SoftDeleteEndpoints.Map(transactionalApi);
        ReportsEndpoints.Map(transactionalApi);
        ReferenceDataEndpoints.Map(transactionalApi);
        LoadPlanningEndpoints.Map(api);
        ImportExportEndpoints.Map(api);
    }
}
