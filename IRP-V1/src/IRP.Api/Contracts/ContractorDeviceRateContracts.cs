// وضعیت: قراردادهای مستقل حوزه پیمانکار، دستگاه و نرخ؛ امضاهای فعلی بدون تغییر حفظ شده‌اند.
namespace IRP.Api;

public sealed record ContractorInput(
    string Name,
    string? Address = null,
    string? Phone = null,
    string? NationalId = null,
    string? BankName = null,
    string? AccountNumber = null,
    string? Iban = null,
    DateOnly? ContractStartDate = null,
    DateOnly? ContractEndDate = null,
    uint? Version = null);
public sealed record ContractorStatusInput(bool IsActive, DateOnly EffectiveFrom, uint? Version = null);
public sealed record DeviceInput(string Code, string? Name, string Type, string WorkRole, int? ContractorId, string? IdentityMode = "name", string? LicensePlate = null, string? OwnerName = null, uint? Version = null);
public sealed record DeviceStatusInput(bool IsActive, uint? Version = null);
public sealed record RateInput(DateOnly EffectiveDate, string DeviceCode, string RateType, decimal Amount, uint? Version = null);
