/* وضعیت: نگاشت مستقل پله، دسته‌بندی و نگاشت مبنا؛ روابط و محدودیت‌های فعلی بدون تغییر حفظ شده‌اند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
namespace IRP.Api;
public sealed class BaseMappingConfiguration : IEntityTypeConfiguration<BaseMapping>
{
    public void Configure(EntityTypeBuilder<BaseMapping> b)
    {
        b.Property(x => x.Version).HasColumnName("xmin").HasColumnType("xid").IsRowVersion();
        b.HasIndex(x => x.MatchKey).IsUnique().HasFilter("\"IsDeleted\" = false");
        b.HasOne(x => x.BaseCategory).WithMany().HasForeignKey(x => x.BaseCategoryId).IsRequired(false).OnDelete(DeleteBehavior.Restrict);
    }
}
public sealed class PellaConfiguration : IEntityTypeConfiguration<Pella>
{
    public void Configure(EntityTypeBuilder<Pella> b)
    {
        b.HasIndex(x => x.Name).IsUnique();
        b.Property(x => x.Name).HasMaxLength(100);
    }
}
public sealed class BaseCategoryConfiguration : IEntityTypeConfiguration<BaseCategory>
{
    public void Configure(EntityTypeBuilder<BaseCategory> b)
    {
        b.HasIndex(x => x.Name).IsUnique();
        b.Property(x => x.Name).HasMaxLength(150);
    }
}
