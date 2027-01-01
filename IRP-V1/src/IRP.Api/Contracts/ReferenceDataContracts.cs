// وضعیت: قراردادهای مستقل اطلاعات پایه و ورود اطلاعات باسکول؛ امضاهای فعلی بدون تغییر حفظ شده‌اند.
namespace IRP.Api;

public sealed record BaseMappingInput(string CargoType, string Pella, string BaseName, int? BaseCategoryId = null, uint? Version = null);
public sealed record BaseMappingKeyInput(string CargoType, string Pella);
public sealed record BaseMappingDiscoverInput(List<BaseMappingKeyInput> Items);
public sealed record PellaInput(string Name);
public sealed record BaseCategoryInput(string Name);
public sealed record ScaleImportRow(int ServiceNumber, string CargoType, DateOnly OperationDate, TimeOnly OperationTime, decimal Weight, string VehiclePlate, string? Pella, string? LoadingDeviceCode, string CarrierDeviceCode);
public sealed record ScaleImportFinalizeInput(List<ScaleImportRow> Rows);

public sealed record LoadTypeInput(string Name);
public sealed record MonthlyLoadTargetItemInput(string LoadType, decimal TargetTons);
public sealed record MonthlyLoadTargetsInput(IReadOnlyList<MonthlyLoadTargetItemInput> Items);
