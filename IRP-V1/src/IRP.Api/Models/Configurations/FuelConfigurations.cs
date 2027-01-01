/* وضعیت: نگاشت مستقل گردش، خرید و موجودی سوخت؛ دقت اعداد و ایندکس‌های موجود حفظ شده‌اند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
namespace IRP.Api;
public sealed class FuelOperationConfiguration : IEntityTypeConfiguration<FuelOperation>
{
    public void Configure(EntityTypeBuilder<FuelOperation> b)
    {
        b.Property(x => x.Version).HasColumnName("xmin").HasColumnType("xid").IsRowVersion();
        b.HasIndex(x => new { x.OperationDate, x.DeviceCode });
        b.HasIndex(x => new { x.FuelType, x.OperationDate });
        b.Property(x => x.Purchase).HasPrecision(18, 3);
        b.Property(x => x.Consumption).HasPrecision(18, 3);
        b.Property(x => x.FuelType).HasMaxLength(100);
    }
}
public sealed class FuelTypeDefinitionConfiguration : IEntityTypeConfiguration<FuelTypeDefinition>
{
    public void Configure(EntityTypeBuilder<FuelTypeDefinition> b)
    {
        b.HasIndex(x => x.Name).IsUnique();
        b.Property(x => x.Name).HasMaxLength(100);
    }
}
public sealed class FuelPurchaseConfiguration : IEntityTypeConfiguration<FuelPurchase>
{
    public void Configure(EntityTypeBuilder<FuelPurchase> b)
    {
        b.Property(x => x.Version).HasColumnName("xmin").HasColumnType("xid").IsRowVersion();
        b.HasIndex(x => new { x.FuelType, x.OperationDate });
        b.Property(x => x.Quantity).HasPrecision(18, 3);
        b.Property(x => x.UnitPrice).HasPrecision(18, 2);
        b.Property(x => x.TotalAmount).HasPrecision(18, 2);
    }
}
