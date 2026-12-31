// وضعیت مرحله D: پیش از هر Migration روی پایگاه دارای داده، نسخه پشتیبان با بازیابی آزمایشی اجباری است؛ در صورت شکست، تغییر Schema متوقف می‌شود. تغییر بعدی این ماژول نیازمند تأیید مالک پروژه است.
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using System.Data;

namespace IRP.Api;

internal static class ApplicationDatabaseInitializer
{
    internal static async Task InitializeAsync(WebApplication app)
    {
        await using var scope = app.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<IrpDb>();
        var legacyPostgresSchema = await PostgreSqlMigrationBootstrap.IsLegacySchemaAsync(db);
        var migrationRequired = legacyPostgresSchema;
        if (!legacyPostgresSchema)
        {
            var pendingMigrations = await db.Database.GetPendingMigrationsAsync();
            migrationRequired = pendingMigrations.Any();
        }

        if (migrationRequired)
        {
            var existingTableCount = legacyPostgresSchema ? 1 : await CountExistingTablesAsync(db);
            if (existingTableCount > 0)
            {
                if (!bool.TryParse(app.Configuration["Arya:Backup:Enabled"], out var backupEnabled) || !backupEnabled)
                    throw new InvalidOperationException(
                        "به‌روزرسانی ساختار پایگاه‌داده متوقف شد؛ پشتیبان‌گیری خودکار فعال نیست.");

                var backupService = app.Services.GetServices<IHostedService>()
                    .OfType<PostgreSqlScheduledBackupService>()
                    .FirstOrDefault();
                if (backupService is null)
                    throw new InvalidOperationException(
                        "به‌روزرسانی ساختار پایگاه‌داده متوقف شد؛ سرویس پشتیبان‌گیری در دسترس نیست.");

                await backupService.CreateBackupAsync(CancellationToken.None);
            }
        }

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

    private static async Task<long> CountExistingTablesAsync(IrpDb db)
    {
        var connection = db.Database.GetDbConnection();
        var openedHere = connection.State != ConnectionState.Open;
        if (openedHere)
            await connection.OpenAsync();

        try
        {
            await using var command = connection.CreateCommand();
            command.CommandText = """
                SELECT COUNT(*)
                FROM information_schema.tables
                WHERE table_schema = 'public'
                  AND table_type = 'BASE TABLE'
                  AND table_name NOT LIKE 'pg_%';
                """;
            return Convert.ToInt64(await command.ExecuteScalarAsync());
        }
        finally
        {
            if (openedHere)
                await connection.CloseAsync();
        }
    }
}
