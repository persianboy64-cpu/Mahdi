// وضعیت مرحله E: آزمون مدل و چرخه حذف نرم/بازیابی برای موجودیت‌های قابل حذف؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
using IRP.Api;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Xunit;

namespace IRP.Api.Tests;

public sealed class SoftDeleteModelTests
{
    [Fact]
    public void SoftDeletableEntities_HaveGlobalFiltersAndDeletionMetadata()
    {
        var options = new DbContextOptionsBuilder<IrpDb>()
            .UseNpgsql("Host=127.0.0.1;Database=arya_model_only;Username=unused;Password=unused")
            .Options;
        using var db = new IrpDb(options);
        var entityTypes = new[]
        {
            typeof(Contractor), typeof(Device), typeof(Rate), typeof(WeightOperation),
            typeof(HourOperation), typeof(FuelOperation), typeof(FuelPurchase),
            typeof(FinancialTransaction), typeof(BaseMapping)
        };

        foreach (var clrType in entityTypes)
        {
            var entity = db.Model.FindEntityType(clrType);
            Assert.NotNull(entity);
            Assert.NotEmpty(entity!.GetDeclaredQueryFilters());
            var isDeleted = entity.FindProperty(nameof(ISoftDeletable.IsDeleted));
            Assert.NotNull(isDeleted);
            Assert.Equal(false, isDeleted!.GetDefaultValue());
            Assert.NotNull(entity.FindProperty(nameof(ISoftDeletable.DeletedAtUtc)));
            Assert.Equal(256, entity.FindProperty(nameof(ISoftDeletable.DeletedBy))!.GetMaxLength());
            var version = entity.FindProperty("Version");
            Assert.NotNull(version);
            Assert.True(version!.IsConcurrencyToken);
            Assert.Equal(ValueGenerated.OnAddOrUpdate, version.ValueGenerated);
        }
    }

    [Fact]
    public async Task SoftDeletedContractor_IsHiddenUntilRestored()
    {
        var connectionString = Environment.GetEnvironmentVariable("ARYA_BACKUP_INTEGRATION_CONNECTION");
        if (string.IsNullOrWhiteSpace(connectionString)) return;

        var options = new DbContextOptionsBuilder<IrpDb>().UseNpgsql(connectionString).Options;
        var uniqueName = "Soft delete test " + Guid.NewGuid().ToString("N");
        int contractorId;
        await using (var seed = new IrpDb(options))
        {
            var contractor = new Contractor { Name = uniqueName };
            seed.Contractors.Add(contractor);
            await seed.SaveChangesAsync();
            contractorId = contractor.Id;
        }

        try
        {
            await using (var delete = new IrpDb(options))
            {
                var contractor = await delete.Contractors.SingleAsync(x => x.Id == contractorId);
                contractor.IsDeleted = true;
                contractor.DeletedAtUtc = DateTime.UtcNow;
                contractor.DeletedBy = "soft-delete-test";
                await delete.SaveChangesAsync();
            }

            await using (var verify = new IrpDb(options))
            {
                Assert.Null(await verify.Contractors.SingleOrDefaultAsync(x => x.Id == contractorId));
                var deleted = await verify.Contractors.IgnoreQueryFilters().SingleAsync(x => x.Id == contractorId);
                Assert.True(deleted.IsDeleted);
                deleted.IsDeleted = false;
                deleted.DeletedAtUtc = null;
                deleted.DeletedBy = null;
                await verify.SaveChangesAsync();
            }

            await using var restored = new IrpDb(options);
            Assert.NotNull(await restored.Contractors.SingleOrDefaultAsync(x => x.Id == contractorId));
        }
        finally
        {
            await using var cleanup = new IrpDb(options);
            var row = await cleanup.Contractors.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.Id == contractorId);
            if (row is not null)
            {
                var id = row.Id;
                cleanup.Contractors.Remove(row);
                await cleanup.SaveChangesAsync();
                var auditRows = await cleanup.OperationAuditEntries
                    .Where(x => x.EntityType == nameof(Contractor) && x.EntityId == id).ToListAsync();
                cleanup.OperationAuditEntries.RemoveRange(auditRows);
                await cleanup.SaveChangesAsync();
            }
        }
    }
}
