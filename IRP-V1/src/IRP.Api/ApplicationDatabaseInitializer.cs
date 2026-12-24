// وضعیت: راه‌اندازی مستقل پایگاه‌داده آریا؛ مهاجرت، سازگاری طرح قدیمی و داده‌های اولیه فقط در این ماژول نگهداری می‌شوند. تغییر بعدی نیازمند تأیید مالک پروژه است.
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace IRP.Api;

internal static class ApplicationDatabaseInitializer
{
    internal static async Task InitializeAsync(WebApplication app)
    {
        await using var scope = app.Services.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<IrpDb>();
            var legacyPostgresSchema = await PostgreSqlMigrationBootstrap.IsLegacySchemaAsync(db);
            if (legacyPostgresSchema)
                await db.Database.EnsureCreatedAsync();
            else
                await db.Database.MigrateAsync();
            await db.Database.ExecuteSqlRawAsync("CREATE UNIQUE INDEX IF NOT EXISTS \"IX_Users_Username\" ON \"Users\" (\"Username\");");
            await LegacyPostgresSchemaUpgrade.ApplyAsync(db, legacyPostgresSchema);
            if (legacyPostgresSchema)
            {
                await PostgreSqlMigrationBootstrap.AdoptInitialMigrationAsync(db);
                // Apply every migration newer than the adopted legacy baseline.
                await db.Database.MigrateAsync();
            }
        
            await ApplicationSeedInitializer.SeedAsync(db, scope.ServiceProvider, app.Configuration);

    }
}
