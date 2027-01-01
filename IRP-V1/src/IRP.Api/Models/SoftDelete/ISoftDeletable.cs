// وضعیت مرحله E: قرارداد مشترک حذف نرم و بازیابی موجودیت‌ها؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
namespace IRP.Api;

public interface ISoftDeletable
{
    bool IsDeleted { get; set; }
    DateTime? DeletedAtUtc { get; set; }
    string? DeletedBy { get; set; }
}
