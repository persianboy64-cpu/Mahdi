/* وضعیت: مدل مستقل حوزه آریا؛ انتقال از Data.cs بدون تغییر نام، ویژگی یا قرارداد ذخیره‌سازی. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using IRP.Api;

namespace IRP.Api;

public sealed record ContractorReportRow(
    int ContractorId, string ContractorName, string? NationalId,
    decimal Weight, int Services, decimal RegularHours, decimal OvertimeHours,
    decimal WeightAmount, decimal HoursAmount, decimal GrossAmount,
    decimal RetentionAmount, decimal NetAmount, decimal FuelPurchase, decimal FuelConsumption);
