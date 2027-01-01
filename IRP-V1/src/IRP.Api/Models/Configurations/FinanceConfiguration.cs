/* وضعیت: نگاشت مستقل تراکنش‌های مالی؛ دقت مبلغ و ایندکس گزارش‌گیری بدون تغییر حفظ شده‌اند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
namespace IRP.Api;
public sealed class FinancialTransactionConfiguration : IEntityTypeConfiguration<FinancialTransaction>
{
    public void Configure(EntityTypeBuilder<FinancialTransaction> b)
    {
        b.Property(x => x.Version).HasColumnName("xmin").HasColumnType("xid").IsRowVersion();
        b.Property(x => x.Amount).HasPrecision(18, 2);
        b.HasIndex(x => new { x.TransactionDate, x.Direction, x.Category });
    }
}
