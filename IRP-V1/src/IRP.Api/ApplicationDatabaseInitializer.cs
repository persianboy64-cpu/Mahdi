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
        var migrationConnection = app.Configuration.GetConnectionString("IrpMigrations");
        if (string.IsNullOrWhiteSpace(migrationConnection))
            throw new InvalidOperationException(
                "اتصال مستقل مهاجرت پایگاه‌داده تنظیم نشده است؛ ConnectionStrings:IrpMigrations را با اعتبارنامه arya_migrator تنظیم کنید.");

        var migrationOptions = new DbContextOptionsBuilder<IrpDb>()
            .UseNpgsql(migrationConnection, npgsql => npgsql.EnableRetryOnFailure(5, TimeSpan.FromSeconds(2), null))
            .Options;
        await using var migrationDb = new IrpDb(migrationOptions);

        // وضعیت مرحله E: تمام تشخیص Schema، baseline و EF Migration با arya_migrator انجام می‌شود؛ حساب runtime فقط DML دارد.
        var legacyPostgresSchema = await PostgreSqlMigrationBootstrap.IsLegacySchemaAsync(migrationDb);
        var migrationRequired = legacyPostgresSchema;
        if (!legacyPostgresSchema)
        {
            var pendingMigrations = await migrationDb.Database.GetPendingMigrationsAsync();
            migrationRequired = pendingMigrations.Any();
        }

        if (migrationRequired)
        {
            var existingTableCount = legacyPostgresSchema ? 1 : await CountExistingTablesAsync(migrationDb);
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
        {
            // Record the six-table legacy schema as the baseline; the following versioned migration upgrades it idempotently.
            await PostgreSqlMigrationBootstrap.AdoptInitialMigrationAsync(migrationDb);
        }

        await migrationDb.Database.MigrateAsync();

        // وضعیت مرحله D: پس از بازیابی با pg_restore --no-owner، جدول Users ممکن است مالکیت نقش مدیریتی را داشته باشد؛ ساخت ایندکس یکتا باید با اتصال مدیریتی همان پایگاه انجام شود. تغییر مجدد این بخش نیازمند تأیید مالک پروژه است.
        var adminConnectionString = app.Configuration["Arya:Backup:AdminConnection"];
        if (!string.IsNullOrWhiteSpace(adminConnectionString))
        {
            var adminConnection = new Npgsql.NpgsqlConnectionStringBuilder(adminConnectionString)
            {
                Database = migrationDb.Database.GetDbConnection().Database,
                Pooling = false
            };
            await using var admin = new Npgsql.NpgsqlConnection(adminConnection.ConnectionString);
            await admin.OpenAsync();
            await using var createUsernameIndex = new Npgsql.NpgsqlCommand(
                """CREATE UNIQUE INDEX IF NOT EXISTS "IX_Users_Username" ON "Users" ("Username");""", admin);
            await createUsernameIndex.ExecuteNonQueryAsync();
        }
        else
        {
            await migrationDb.Database.ExecuteSqlRawAsync(
                "CREATE UNIQUE INDEX IF NOT EXISTS \\"IX_Users_Username\\" ON \\"Users\\" (\\"Username\\");");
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
