/* وضعیت: نگاشت مستقل دستگاه و نرخ‌ها؛ ایندکس پلاک و دقت نرخ بدون تغییر حفظ شده‌اند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
namespace IRP.Api;
public sealed class DeviceConfiguration : IEntityTypeConfiguration<Device>
{
    public void Configure(EntityTypeBuilder<Device> b)
    {
        b.Property(x => x.Version).HasColumnName("xmin").HasColumnType("xid").IsRowVersion();
        b.HasIndex(x => x.Code).IsUnique().HasFilter("\"IsDeleted\" = false");
        b.HasIndex(x => x.ContractorId);
        b.Property(x => x.OwnerName).HasMaxLength(200);
        b.Property(x => x.IdentityMode).HasMaxLength(12).HasDefaultValue("name");
        b.Property(x => x.LicensePlate).HasMaxLength(40);
        b.Property(x => x.LicensePlateNormalized).HasMaxLength(40);
        b.HasIndex(x => x.LicensePlateNormalized).IsUnique().HasFilter("\"LicensePlateNormalized\" IS NOT NULL AND \"IsDeleted\" = false");
    }
}
public sealed class RateConfiguration : IEntityTypeConfiguration<Rate>
{
    public void Configure(EntityTypeBuilder<Rate> b)
    {
        b.Property(x => x.Version).IsRowVersion();
        b.HasIndex(x => new { x.EffectiveDate, x.DeviceCode, x.RateType });
        b.Property(x => x.Amount).HasPrecision(18, 2);
    }
}
