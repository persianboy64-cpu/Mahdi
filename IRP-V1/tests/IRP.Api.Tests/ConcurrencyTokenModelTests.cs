// وضعیت مرحله E: آزمون مدل EF برای نگاشت xmin به توکن هم‌زمانی PostgreSQL؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
using IRP.Api;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Xunit;

namespace IRP.Api.Tests;

public sealed class ConcurrencyTokenModelTests
{
    [Fact]
    public async Task ConcurrentUpdates_ToSameContractor_RejectTheSecondSave()
    {
        var connectionString = Environment.GetEnvironmentVariable("ARYA_BACKUP_INTEGRATION_CONNECTION");
        if (string.IsNullOrWhiteSpace(connectionString)) return;

        var options = new DbContextOptionsBuilder<IrpDb>().UseNpgsql(connectionString).Options;
        var uniqueName = "Concurrency test " + Guid.NewGuid().ToString("N");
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
            await using var first = new IrpDb(options);
            await using var second = new IrpDb(options);
            var firstCopy = await first.Contractors.SingleAsync(x => x.Id == contractorId);
            var secondCopy = await second.Contractors.SingleAsync(x => x.Id == contractorId);

            firstCopy.Name = uniqueName + " first";
            await first.SaveChangesAsync();

            secondCopy.Name = uniqueName + " second";
            await Assert.ThrowsAsync<DbUpdateConcurrencyException>(() => second.SaveChangesAsync());
        }
        finally
        {
            await using var cleanup = new IrpDb(options);
            var row = await cleanup.Contractors.SingleOrDefaultAsync(x => x.Id == contractorId);
            if (row is not null)
            {
                cleanup.Contractors.Remove(row);
                await cleanup.SaveChangesAsync();
            }
        }
    }

    [Fact]
    public void MutableEntities_UsePostgreSqlXminAsDatabaseGeneratedConcurrencyToken()
    {
        var options = new DbContextOptionsBuilder<IrpDb>()
            .UseNpgsql("Host=127.0.0.1;Database=arya_model_only;Username=unused;Password=unused")
            .Options;
        using var db = new IrpDb(options);

        var entityTypes = new[]
        {
            typeof(Contractor),
            typeof(Device),
            typeof(Rate),
            typeof(WeightOperation),
            typeof(HourOperation),
            typeof(FuelOperation)
        };

        foreach (var clrType in entityTypes)
        {
            var entity = db.Model.FindEntityType(clrType);
            Assert.NotNull(entity);
            var property = entity!.FindProperty("Version");
            Assert.NotNull(property);
            Assert.True(property!.IsConcurrencyToken);
            Assert.Equal(ValueGenerated.OnAddOrUpdate, property.ValueGenerated);
            var table = StoreObjectIdentifier.Table(entity.GetTableName()!, entity.GetSchema());
            Assert.Equal("xmin", property.GetColumnName(table));
            Assert.Equal("xid", property.GetColumnType());
        }
    }
}
