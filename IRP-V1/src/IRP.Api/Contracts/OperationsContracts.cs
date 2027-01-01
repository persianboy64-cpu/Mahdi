// وضعیت: قراردادهای مستقل ثبت عملیات باسکول و کارکرد؛ امضاهای فعلی بدون تغییر حفظ شده‌اند.
namespace IRP.Api;

public sealed record WeightInput(DateOnly OperationDate, string DeviceCode, string BaseName, decimal Weight, int Services, string? SourceReference = null, string? BaseCategoryName = null, TimeOnly? OperationTime = null, string? CargoType = null, string? Origin = null, string? Pella = null, string? Destination = null, uint? Version = null);
public sealed record HoursInput(DateOnly OperationDate, string DeviceCode, decimal RegularHours, decimal OvertimeHours, TimeOnly? StartTime = null, TimeOnly? EndTime = null, decimal BreakHours = 0, string? WorkType = null, bool IsApproved = false, string? Notes = null, uint? Version = null);
