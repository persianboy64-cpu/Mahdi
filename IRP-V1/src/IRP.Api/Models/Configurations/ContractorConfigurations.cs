/* وضعیت: نگاشت مستقل مدل پیمانکار و تاریخچه وضعیت؛ بدون تغییر محدودیت‌ها و روابط پایگاه داده. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
namespace IRP.Api;
public sealed class ContractorConfiguration : IEntityTypeConfiguration<Contractor>
{
    public void Configure(EntityTypeBuilder<Contractor> b)
    {
        b.Property(x => x.Version).HasColumnName("xmin").HasColumnType("xid").IsRowVersion();
        b.HasIndex(x => x.Name).IsUnique().HasFilter("\"IsDeleted\" = false");
        b.Property(x => x.Name).HasMaxLength(200);
        b.Property(x => x.Address).HasMaxLength(500);
        b.Property(x => x.Phone).HasMaxLength(40);
        b.Property(x => x.NationalId).HasMaxLength(20);
        b.Property(x => x.BankName).HasMaxLength(100);
        b.Property(x => x.AccountNumber).HasMaxLength(50);
        b.Property(x => x.Iban).HasMaxLength(34);
    }
}
public sealed class ContractorStatusHistoryConfiguration : IEntityTypeConfiguration<ContractorStatusHistory>
{
    public void Configure(EntityTypeBuilder<ContractorStatusHistory> b)
    {
        b.HasIndex(x => new { x.ContractorId, x.EffectiveFrom });
        b.HasOne<Contractor>().WithMany().HasForeignKey(x => x.ContractorId).IsRequired().OnDelete(DeleteBehavior.Cascade);
    }
}
