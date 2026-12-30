// وضعیت: قرارداد مستقل تنظیمات شرکت؛ امضای فعلی بدون تغییر حفظ شده است.
namespace IRP.Api;

public sealed record CompanySettingsInput(string Language, string CalendarType, string CompanyName, string WeightUnit, string CurrencyUnit, decimal RetentionPercent);
