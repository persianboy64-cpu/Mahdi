/* وضعیت: مدل مستقل حوزه آریا؛ انتقال از Data.cs بدون تغییر نام، ویژگی یا قرارداد ذخیره‌سازی. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using IRP.Api;

namespace IRP.Api;

public sealed class FinancialTransaction : ISoftDeletable { public long Id { get; set; } public uint Version { get; set; } public bool IsDeleted { get; set; } public DateTime? DeletedAtUtc { get; set; } public string? DeletedBy { get; set; } public DateOnly TransactionDate { get; set; } public string Direction { get; set; } = "expense"; public string Category { get; set; } = ""; public decimal Amount { get; set; } public string? Party { get; set; } public string? Account { get; set; } public string? Reference { get; set; } public string? Description { get; set; } public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow; }
