/* وضعیت: نگاشت مستقل سوابق ممیزی عملیات؛ طول فیلدها و ایندکس زمانی بدون تغییر حفظ شده‌اند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
namespace IRP.Api;
public sealed class OperationAuditEntryConfiguration : IEntityTypeConfiguration<OperationAuditEntry>
{
    public void Configure(EntityTypeBuilder<OperationAuditEntry> b)
    {
        b.HasIndex(x => new { x.OccurredAtUtc, x.Id });
        b.Property(x => x.EntityType).HasMaxLength(30);
        b.Property(x => x.Action).HasMaxLength(20);
        b.Property(x => x.Username).HasMaxLength(80);
    }
}
