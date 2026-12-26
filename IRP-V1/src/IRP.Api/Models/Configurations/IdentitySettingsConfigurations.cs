/* وضعیت: نگاشت مستقل کاربران و تنظیمات شرکت؛ بدون تغییر کلیدها و محدودیت‌های موجود. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
namespace IRP.Api;
public sealed class AppUserConfiguration : IEntityTypeConfiguration<AppUser>
{
    public void Configure(EntityTypeBuilder<AppUser> b) => b.HasIndex(x => x.Username).IsUnique();
}
public sealed class CompanySettingsConfiguration : IEntityTypeConfiguration<CompanySettings>
{
    public void Configure(EntityTypeBuilder<CompanySettings> b)
    {
        b.HasKey(x => x.Id);
        b.Property(x => x.CompanyName).HasMaxLength(200);
        b.Property(x => x.RetentionPercent).HasPrecision(5, 2);
    }
}
