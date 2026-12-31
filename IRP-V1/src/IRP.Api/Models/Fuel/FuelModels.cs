/* وضعیت: مدل مستقل حوزه آریا؛ انتقال از Data.cs بدون تغییر نام، ویژگی یا قرارداد ذخیره‌سازی. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using IRP.Api;

namespace IRP.Api;

public sealed class FuelTypeDefinition { public int Id { get; set; } public string Name { get; set; } = ""; public bool IsActive { get; set; } = true; public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow; }
public sealed class FuelPurchase : ISoftDeletable { public long Id { get; set; } public uint Version { get; set; } public bool IsDeleted { get; set; } public DateTime? DeletedAtUtc { get; set; } public string? DeletedBy { get; set; } public DateOnly OperationDate { get; set; } public string FuelType { get; set; } = ""; public decimal Quantity { get; set; } public decimal UnitPrice { get; set; } public decimal TotalAmount { get; set; } public string? Supplier { get; set; } public string? InvoiceNumber { get; set; } public string? Notes { get; set; } public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow; }

public sealed class FuelBalanceRow
{
    public long Id { get; set; }
    public DateOnly OperationDate { get; set; }
    public string DeviceCode { get; set; } = "";
    public string FuelType { get; set; } = "";
    public decimal Purchase { get; set; }
    public decimal Consumption { get; set; }
    public decimal Balance { get; set; }
}
