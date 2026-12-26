// وضعیت: قراردادهای مستقل تراکنش‌های مالی؛ امضاهای فعلی بدون تغییر حفظ شده‌اند.
namespace IRP.Api;

public sealed record FinancialTransactionInput(DateOnly TransactionDate, string Direction, string Category, decimal Amount, string? Party = null, string? Account = null, string? Reference = null, string? Description = null);
