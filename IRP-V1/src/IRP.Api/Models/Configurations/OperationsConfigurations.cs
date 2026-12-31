/* وضعیت: نگاشت مستقل عملیات وزنی، ساعات و باسکول؛ ایندکس‌ها و دقت عددی PostgreSQL بدون تغییر حفظ شده‌اند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
namespace IRP.Api;
public sealed class WeightOperationConfiguration : IEntityTypeConfiguration<WeightOperation>
{
    public void Configure(EntityTypeBuilder<WeightOperation> b)
    {
        b.Property(x => x.Version).HasColumnName("xmin").HasColumnType("xid").IsRowVersion();
        b.HasIndex(x => new { x.OperationDate, x.DeviceCode, x.BaseName });
        b.Property(x => x.Weight).HasPrecision(18, 3);
        b.Property(x => x.UnitRate).HasPrecision(18, 2);
        b.Property(x => x.Amount).HasPrecision(18, 2);
    }
}
public sealed class HourOperationConfiguration : IEntityTypeConfiguration<HourOperation>
{
    public void Configure(EntityTypeBuilder<HourOperation> b)
    {
        b.Property(x => x.Version).IsRowVersion();
        b.HasIndex(x => new { x.OperationDate, x.DeviceCode });
        b.Property(x => x.BreakHours).HasPrecision(10, 2);
        b.Property(x => x.RegularHours).HasPrecision(10, 2);
        b.Property(x => x.OvertimeHours).HasPrecision(10, 2);
        b.Property(x => x.Amount).HasPrecision(18, 2);
    }
}
public sealed class RawScaleRecordConfiguration : IEntityTypeConfiguration<RawScaleRecord>
{
    public void Configure(EntityTypeBuilder<RawScaleRecord> b)
    {
        b.HasIndex(x => new { x.OperationDate, x.VehiclePlateNormalized });
        b.Property(x => x.Weight).HasPrecision(18, 3);
    }
}
