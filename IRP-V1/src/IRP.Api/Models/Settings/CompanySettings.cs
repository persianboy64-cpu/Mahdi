/* وضعیت: مدل مستقل حوزه آریا؛ انتقال از Data.cs بدون تغییر نام، ویژگی یا قرارداد ذخیره‌سازی. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using IRP.Api;

namespace IRP.Api;

public sealed class CompanySettings
{
    public int Id { get; set; } = 1;
    public string Language { get; set; } = "fa";
    public string CalendarType { get; set; } = "jalali";
    public string CompanyName { get; set; } = "";
    public string WeightUnit { get; set; } = "ton";
    public string CurrencyUnit { get; set; } = "rial";
    public decimal RetentionPercent { get; set; } = 10m;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}
