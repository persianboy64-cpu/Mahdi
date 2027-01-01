// وضعیت مرحله E: ذخیره نتیجه درخواست‌های نوشتنی برای جلوگیری از اجرای دوباره یک کلید idempotency؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
namespace IRP.Api;

public sealed class IdempotencyRecord
{
    public long Id { get; set; }
    public string UserName { get; set; } = "";
    public string Key { get; set; } = "";
    public string Method { get; set; } = "";
    public string Path { get; set; } = "";
    public string RequestHash { get; set; } = "";
    public int StatusCode { get; set; }
    public string? ResponseJson { get; set; }
    public string? ContentType { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
