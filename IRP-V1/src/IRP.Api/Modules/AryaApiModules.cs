/* وضعیت: ماژول مستقل API آریا؛ مسیرها و رفتار فعلی حفظ شده‌اند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Routing;

namespace IRP.Api.Modules;

internal static class AryaApiModules
{
    internal static void MapAll(WebApplication app)
    {
        var api = app.MapGroup("/api").RequireAuthorization();
        DiagnosticsEndpoints.Map(api);
        IdentitySettingsEndpoints.Map(api);
        ContractorDeviceRateEndpoints.Map(api);
        OperationsEndpoints.Map(api);
        FuelEndpoints.Map(api);
        FinanceEndpoints.Map(api);
        SoftDeleteEndpoints.Map(api);
        ReportsEndpoints.Map(api);
        ReferenceDataEndpoints.Map(api);
        LoadPlanningEndpoints.Map(api);
        ImportExportEndpoints.Map(api);
    }
}
