// وضعیت مرحله E: نگاشت کلید یکتای idempotency و پاسخ ذخیره‌شده؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace IRP.Api;

public sealed class IdempotencyRecordConfiguration : IEntityTypeConfiguration<IdempotencyRecord>
{
    public void Configure(EntityTypeBuilder<IdempotencyRecord> b)
    {
        b.HasKey(x => x.Id);
        b.HasIndex(x => new { x.UserName, x.Key }).IsUnique();
        b.Property(x => x.UserName).HasMaxLength(256).IsRequired();
        b.Property(x => x.Key).HasMaxLength(128).IsRequired();
        b.Property(x => x.Method).HasMaxLength(10).IsRequired();
        b.Property(x => x.Path).HasMaxLength(512).IsRequired();
        b.Property(x => x.RequestHash).HasMaxLength(64).IsRequired();
        b.Property(x => x.ResponseJson).HasColumnType("text");
        b.Property(x => x.ContentType).HasMaxLength(128);
        b.Property(x => x.CreatedAtUtc).HasColumnType("timestamp with time zone");
    }
}
