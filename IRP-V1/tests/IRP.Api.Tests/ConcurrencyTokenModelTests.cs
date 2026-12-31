// وضعیت مرحله E: آزمون مدل EF برای نگاشت xmin به توکن هم‌زمانی PostgreSQL؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
using IRP.Api;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Xunit;

namespace IRP.Api.Tests;

public sealed class ConcurrencyTokenModelTests
{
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
