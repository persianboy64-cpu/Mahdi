// وضعیت: قراردادهای مستقل حوزه سوخت و خرید سوخت؛ امضاهای فعلی بدون تغییر حفظ شده‌اند.
namespace IRP.Api;

public sealed record FuelInput(DateOnly OperationDate, string DeviceCode, decimal Purchase, decimal Consumption, string FuelType = "سوخت دولتی از شرکت نفت", uint? Version = null);
public sealed record FuelPurchaseInput(DateOnly OperationDate, string FuelType, decimal Quantity, decimal UnitPrice, string? Supplier = null, string? InvoiceNumber = null, string? Notes = null);
public sealed record FuelTypeInput(string Name);
