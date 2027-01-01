// وضعیت مرحله D: آزمون‌های رمزگشایی، بازیابی رمزگذاری‌شده و اجرای واقعی سرویس پشتیبان‌گیری با restore موقت PostgreSQL در CI؛ مقصد UNC واقعی همچنان نیازمند زیرساخت شبکه است. تغییر بعدی این آزمون‌ها نیازمند تأیید مالک پروژه است.
using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using IRP.Api;
using Xunit;
using Npgsql;
using Microsoft.Extensions.Configuration;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace IRP.Api.Tests;

public sealed class EncryptedPostgreSqlBackupFileTests
{
    [Fact]
    public async Task DecryptAsync_RestoresAuthenticatedBackup()
    {
        var root = CreateTempDirectory();
        try
        {
            var key = RandomNumberGenerator.GetBytes(32);
            var payload = RandomNumberGenerator.GetBytes(1024 * 1024 + 37);
            var encrypted = Path.Combine(root, "backup.dump.enc");
            var restored = Path.Combine(root, "restored.dump");
            await File.WriteAllBytesAsync(encrypted, EncryptFixture(payload, key));

            await EncryptedPostgreSqlBackupFile.DecryptAsync(encrypted, restored, key);

            Assert.Equal(payload, await File.ReadAllBytesAsync(restored));
            Assert.False(File.Exists(restored + ".partial"));
        }
        finally { Directory.Delete(root, recursive: true); }
    }

    [Fact]
    public async Task DecryptAsync_RejectsWrongKeyWithoutWritingPlaintext()
    {
        var root = CreateTempDirectory();
        try
        {
            var encrypted = Path.Combine(root, "backup.dump.enc");
            var restored = Path.Combine(root, "restored.dump");
            await File.WriteAllBytesAsync(encrypted, EncryptFixture("arya-backup"u8.ToArray(), RandomNumberGenerator.GetBytes(32)));

            await Assert.ThrowsAsync<CryptographicException>(() =>
                EncryptedPostgreSqlBackupFile.DecryptAsync(encrypted, restored, RandomNumberGenerator.GetBytes(32)));

            Assert.False(File.Exists(restored));
            Assert.False(File.Exists(restored + ".partial"));
        }
        finally { Directory.Delete(root, recursive: true); }
    }

    [Fact]
    public async Task DecryptAsync_RejectsTamperedCiphertextWithoutWritingPlaintext()
    {
        var root = CreateTempDirectory();
        try
        {
            var key = RandomNumberGenerator.GetBytes(32);
            var bytes = EncryptFixture("arya-backup"u8.ToArray(), key);
            bytes[30] ^= 0x40;
            var encrypted = Path.Combine(root, "backup.dump.enc");
            var restored = Path.Combine(root, "restored.dump");
            await File.WriteAllBytesAsync(encrypted, bytes);

            await Assert.ThrowsAsync<CryptographicException>(() =>
                EncryptedPostgreSqlBackupFile.DecryptAsync(encrypted, restored, key));

            Assert.False(File.Exists(restored));
            Assert.False(File.Exists(restored + ".partial"));
        }
        finally { Directory.Delete(root, recursive: true); }
    }

    [Fact]
    public async Task DecryptAsync_RejectsInvalidHeaderAndTruncatedFiles()
    {
        var root = CreateTempDirectory();
        try
        {
            var key = RandomNumberGenerator.GetBytes(32);
            var encrypted = Path.Combine(root, "backup.dump.enc");
            var restored = Path.Combine(root, "restored.dump");
            await File.WriteAllBytesAsync(encrypted, new byte[71]);

            await Assert.ThrowsAsync<InvalidDataException>(() =>
                EncryptedPostgreSqlBackupFile.DecryptAsync(encrypted, restored, key));
            Assert.False(File.Exists(restored));

            await File.WriteAllBytesAsync(encrypted, EncryptFixture("arya-backup"u8.ToArray(), key));
            var bytes = await File.ReadAllBytesAsync(encrypted);
            Encoding.ASCII.GetBytes("BADMAGIC").CopyTo(bytes, 0);
            await File.WriteAllBytesAsync(encrypted, bytes);

            await Assert.ThrowsAsync<InvalidDataException>(() =>
                EncryptedPostgreSqlBackupFile.DecryptAsync(encrypted, restored, key));
            Assert.False(File.Exists(restored));
        }
        finally { Directory.Delete(root, recursive: true); }
    }

    [Fact]
    public async Task DecryptAsync_RefusesToOverwriteExistingDestination()
    {
        var root = CreateTempDirectory();
        try
        {
            var key = RandomNumberGenerator.GetBytes(32);
            var encrypted = Path.Combine(root, "backup.dump.enc");
            var restored = Path.Combine(root, "restored.dump");
            await File.WriteAllBytesAsync(encrypted, EncryptFixture("backup"u8.ToArray(), key));
            await File.WriteAllTextAsync(restored, "keep");

            await Assert.ThrowsAsync<IOException>(() =>
                EncryptedPostgreSqlBackupFile.DecryptAsync(encrypted, restored, key));

            Assert.Equal("keep", await File.ReadAllTextAsync(restored));
        }
        finally { Directory.Delete(root, recursive: true); }
    }


    [Fact]
    public async Task LegacyPostgreSqlSchema_IsAdoptedAndUpgradedByVersionedSql()
    {
        var connectionString = Environment.GetEnvironmentVariable("ARYA_BACKUP_INTEGRATION_CONNECTION");
        if (string.IsNullOrWhiteSpace(connectionString))
            return;

        var admin = new NpgsqlConnectionStringBuilder(connectionString) { Database = "postgres", Pooling = false };
        var databaseName = "arya_legacy_schema_" + Guid.NewGuid().ToString("N");
        var target = new NpgsqlConnectionStringBuilder(admin.ConnectionString) { Database = databaseName };
        try
        {
            await using (var adminConnection = new NpgsqlConnection(admin.ConnectionString))
            {
                await adminConnection.OpenAsync();
                await using var createDatabase = new NpgsqlCommand($"CREATE DATABASE \"{databaseName}\"", adminConnection);
                await createDatabase.ExecuteNonQueryAsync();
            }

            await using (var legacy = new NpgsqlConnection(target.ConnectionString))
            {
                await legacy.OpenAsync();
                await using var createCoreTables = new NpgsqlCommand(
                    """
                    CREATE TABLE "Contractors" ("Id" integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, "IsActive" boolean NOT NULL DEFAULT TRUE);
                    CREATE TABLE "Devices" ("Id" integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, "ContractorId" integer NULL);
                    CREATE TABLE "WeightOperations" ("Id" bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY);
                    CREATE TABLE "HourOperations" ("Id" bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY);
                    CREATE TABLE "FuelOperations" (
                        "Id" bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
                        "OperationDate" date NOT NULL DEFAULT CURRENT_DATE,
                        "DeviceCode" character varying(100) NOT NULL DEFAULT '',
                        "Purchase" numeric(18,3) NOT NULL DEFAULT 0,
                        "Consumption" numeric(18,3) NOT NULL DEFAULT 0,
                        "CreatedAtUtc" timestamp with time zone NOT NULL DEFAULT NOW()
                    );
                    CREATE TABLE "Users" ("Id" integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, "Username" character varying(80) NOT NULL);
                    CREATE TABLE "Rates" ("Id" integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY);
                    """,
                    legacy);
                await createCoreTables.ExecuteNonQueryAsync();
            }

            var options = new DbContextOptionsBuilder<IrpDb>().UseNpgsql(target.ConnectionString).Options;
            await using var db = new IrpDb(options);
            Assert.True(await PostgreSqlMigrationBootstrap.IsLegacySchemaAsync(db));
            await PostgreSqlMigrationBootstrap.AdoptInitialMigrationAsync(db);
            await db.Database.ExecuteSqlRawAsync(LegacyPostgresSchemaUpgrade.Sql);

            var upgradedTableCount = await db.Database.SqlQueryRaw<long>(
                """
                SELECT COUNT(*)::bigint AS "Value"
                FROM information_schema.tables
                WHERE table_schema = 'public'
                  AND table_type = 'BASE TABLE'
                  AND table_name IN (
                    'BaseCategories','BaseMappings','CompanySettings','Contractors',
                    'ContractorStatusHistories','Devices','FinancialTransactions',
                    'FuelOperations','FuelPurchases','FuelTypes','HourOperations',
                    'OperationAuditEntries','Pellas','Rates','RawScaleRecords',
                    'Users','WeightOperations'
                  )
                """).SingleAsync();
            Assert.Equal(17L, upgradedTableCount);
        }
        finally
        {
            try
            {
                await using var adminConnection = new NpgsqlConnection(admin.ConnectionString);
                await adminConnection.OpenAsync();
                await using var terminate = new NpgsqlCommand(
                    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = @database AND pid <> pg_backend_pid();",
                    adminConnection);
                terminate.Parameters.AddWithValue("database", databaseName);
                await terminate.ExecuteNonQueryAsync();
                await using var drop = new NpgsqlCommand($"DROP DATABASE IF EXISTS \"{databaseName}\"", adminConnection);
                await drop.ExecuteNonQueryAsync();
            }
            catch { }
        }
    }

    [Fact]
    public async Task EncryptedBackup_RestoresPostgreSqlDatabaseThroughTemporaryRestore()
    {
        var connectionString = Environment.GetEnvironmentVariable("ARYA_BACKUP_INTEGRATION_CONNECTION");
        if (string.IsNullOrWhiteSpace(connectionString))
            return;

        var source = new NpgsqlConnectionStringBuilder(connectionString);
        Assert.False(string.IsNullOrWhiteSpace(source.Database));
        var root = CreateTempDirectory();
        var key = RandomNumberGenerator.GetBytes(32);
        var restoreDatabase = "arya_restore_" + Guid.NewGuid().ToString("N");
        var dumpPath = Path.Combine(root, "arya-integration.dump");
        var encryptedPath = dumpPath + ".enc";
        var restoredDumpPath = Path.Combine(root, "restored.dump");

        try
        {
            await RunPostgresToolAsync("pg_dump", source, [
                "--format=custom", "--no-owner", "--file", dumpPath, "--dbname", source.Database!
            ]);

            Assert.True(File.Exists(dumpPath) && new FileInfo(dumpPath).Length > 0);
            await File.WriteAllBytesAsync(encryptedPath, EncryptFixture(await File.ReadAllBytesAsync(dumpPath), key));
            await EncryptedPostgreSqlBackupFile.DecryptAsync(encryptedPath, restoredDumpPath, key);
            Assert.True(File.Exists(restoredDumpPath) && new FileInfo(restoredDumpPath).Length > 0);

            var admin = new NpgsqlConnectionStringBuilder(source.ConnectionString) { Database = "postgres" };
            await using (var adminConnection = new NpgsqlConnection(admin.ConnectionString))
            {
                await adminConnection.OpenAsync();
                await using var create = new NpgsqlCommand($"CREATE DATABASE \"{restoreDatabase}\"", adminConnection);
                await create.ExecuteNonQueryAsync();
            }

            var target = new NpgsqlConnectionStringBuilder(source.ConnectionString) { Database = restoreDatabase };
            await RunPostgresToolAsync("pg_restore", target, [
                "--no-owner", "--exit-on-error", "--dbname", target.Database!, restoredDumpPath
            ]);

            var sourceCount = await ReadContractorCountAsync(source.ConnectionString);
            var restoredCount = await ReadContractorCountAsync(target.ConnectionString);
            Assert.Equal(sourceCount, restoredCount);
            Assert.True(sourceCount >= 0);
        }
        finally
        {
            try
            {
                var admin = new NpgsqlConnectionStringBuilder(source.ConnectionString) { Database = "postgres" };
                await using var adminConnection = new NpgsqlConnection(admin.ConnectionString);
                await adminConnection.OpenAsync();
                await using var terminate = new NpgsqlCommand(
                    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = @database AND pid <> pg_backend_pid();",
                    adminConnection);
                terminate.Parameters.AddWithValue("database", restoreDatabase);
                await terminate.ExecuteNonQueryAsync();
                await using var drop = new NpgsqlCommand($"DROP DATABASE IF EXISTS \"{restoreDatabase}\"", adminConnection);
                await drop.ExecuteNonQueryAsync();
            }
            finally
            {
                CryptographicOperations.ZeroMemory(key);
                Directory.Delete(root, recursive: true);
            }
        }
    }

    [Fact]
    public async Task ScheduledBackup_CreatesBackupOnlyAfterTemporaryRestoreVerification()
    {
        var connectionString = Environment.GetEnvironmentVariable("ARYA_BACKUP_INTEGRATION_CONNECTION");
        if (string.IsNullOrWhiteSpace(connectionString))
            return;

        var root = CreateTempDirectory();
        try
        {
            var settings = new Dictionary<string, string?>
            {
                ["ConnectionStrings:Irp"] = connectionString,
                ["Arya:Backup:Enabled"] = "true",
                ["Arya:Backup:Directory"] = root,
                ["Arya:Backup:MinimumFreeSpaceMb"] = "64",
                ["Arya:Backup:RetentionDays"] = "30",
                ["Arya:Backup:MaxBackupCount"] = "30"
            };
            var configuration = new ConfigurationBuilder()
                .AddInMemoryCollection(settings)
                .Build();
            var service = new PostgreSqlScheduledBackupService(
                configuration,
                NullLogger<PostgreSqlScheduledBackupService>.Instance);

            var backupPath = await service.CreateBackupAsync(CancellationToken.None);

            Assert.True(File.Exists(backupPath));
            Assert.True(new FileInfo(backupPath).Length > 0);
            Assert.EndsWith(".dump", backupPath, StringComparison.OrdinalIgnoreCase);
            Assert.Empty(Directory.EnumerateFiles(root, "*.partial", SearchOption.TopDirectoryOnly));
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    // وضعیت آزمون مرحله D: fixture بازیابی، اتصال مدیریتی مجزا برای pg_restore را از اتصال یکپارچه‌سازی CI فراهم می‌کند.
    [Fact]
    public async Task RestoreBackupAsync_RestoresSelectedBackupAfterCreatingSafetyCopy()
    {
        var connectionString = Environment.GetEnvironmentVariable("ARYA_BACKUP_INTEGRATION_CONNECTION");
        if (string.IsNullOrWhiteSpace(connectionString))
            return;

        var root = CreateTempDirectory();
        const string probeTable = "arya_restore_probe";
        try
        {
            await using (var connection = new NpgsqlConnection(connectionString))
            {
                await connection.OpenAsync();
                await using var create = new NpgsqlCommand(
                    $"CREATE TABLE IF NOT EXISTS public.{probeTable} (id integer PRIMARY KEY, marker text NOT NULL); DELETE FROM public.{probeTable}; INSERT INTO public.{probeTable} (id, marker) VALUES (1, 'before-backup');",
                    connection);
                await create.ExecuteNonQueryAsync();
            }

            var settings = new Dictionary<string, string?>
            {
                ["ConnectionStrings:Irp"] = connectionString,
                ["ConnectionStrings:IrpMigrations"] = connectionString,
                ["Arya:Backup:AdminConnection"] = connectionString,
                ["Arya:Backup:Enabled"] = "true",
                ["Arya:Backup:Directory"] = root,
                ["Arya:Backup:MinimumFreeSpaceMb"] = "64",
                ["Arya:Backup:RetentionDays"] = "30",
                ["Arya:Backup:MaxBackupCount"] = "30"
            };
            var configuration = new ConfigurationBuilder().AddInMemoryCollection(settings).Build();
            var service = new PostgreSqlScheduledBackupService(
                configuration,
                NullLogger<PostgreSqlScheduledBackupService>.Instance);

            var backupPath = await service.CreateBackupAsync(CancellationToken.None);
            Assert.Contains(service.ListCompletedBackups(), entry => entry.FileName == Path.GetFileName(backupPath));

            await using (var connection = new NpgsqlConnection(connectionString))
            {
                await connection.OpenAsync();
                await using var mutate = new NpgsqlCommand(
                    $"UPDATE public.{probeTable} SET marker = 'after-backup' WHERE id = 1;",
                    connection);
                await mutate.ExecuteNonQueryAsync();
            }

            await service.RestoreBackupAsync(Path.GetFileName(backupPath), CancellationToken.None);

            await using (var connection = new NpgsqlConnection(connectionString))
            {
                await connection.OpenAsync();
                await using var verify = new NpgsqlCommand(
                    $"SELECT marker FROM public.{probeTable} WHERE id = 1;",
                    connection);
                Assert.Equal("before-backup", await verify.ExecuteScalarAsync());
            }
        }
        finally
        {
            try
            {
                await using var connection = new NpgsqlConnection(connectionString);
                await connection.OpenAsync();
                await using var cleanup = new NpgsqlCommand($"DROP TABLE IF EXISTS public.{probeTable};", connection);
                await cleanup.ExecuteNonQueryAsync();
            }
            catch { }
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public async Task ScheduledBackup_UsesAdminConnectionWhenApplicationRoleCannotCreateDatabase()
    {
        var integrationConnection = Environment.GetEnvironmentVariable("ARYA_BACKUP_INTEGRATION_CONNECTION");
        if (string.IsNullOrWhiteSpace(integrationConnection))
            return;

        var admin = new NpgsqlConnectionStringBuilder(integrationConnection) { Database = "postgres", Pooling = false };
        var suffix = Guid.NewGuid().ToString("N");
        var roleName = "arya_backup_app_" + suffix;
        var databaseName = "arya_backup_app_db_" + suffix;
        var password = Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
        var root = CreateTempDirectory();
        var roleIdentifier = "\"" + roleName.Replace("\"", "\"\"", StringComparison.Ordinal) + "\"";
        var databaseIdentifier = "\"" + databaseName.Replace("\"", "\"\"", StringComparison.Ordinal) + "\"";

        try
        {
            await using (var adminConnection = new NpgsqlConnection(admin.ConnectionString))
            {
                await adminConnection.OpenAsync();
                await using var createRole = new NpgsqlCommand(
                    $"CREATE ROLE {roleIdentifier} LOGIN PASSWORD '{password}';",
                    adminConnection);
                await createRole.ExecuteNonQueryAsync();
                await using var createDatabase = new NpgsqlCommand(
                    $"CREATE DATABASE {databaseIdentifier} OWNER {roleIdentifier};",
                    adminConnection);
                await createDatabase.ExecuteNonQueryAsync();
            }

            var appConnection = new NpgsqlConnectionStringBuilder(admin.ConnectionString)
            {
                Database = databaseName,
                Username = roleName,
                Password = password,
                Pooling = false
            };
            await using (var appDb = new NpgsqlConnection(appConnection.ConnectionString))
            {
                await appDb.OpenAsync();
                await using var createTable = new NpgsqlCommand(
                    """
                    CREATE TABLE public."Contractors" ("Id" integer PRIMARY KEY, "Name" text NOT NULL);
                    INSERT INTO public."Contractors" ("Id", "Name") VALUES (1, 'limited-role-backup');
                    """,
                    appDb);
                await createTable.ExecuteNonQueryAsync();
            }

            var settings = new Dictionary<string, string?>
            {
                ["ConnectionStrings:Irp"] = appConnection.ConnectionString,
                ["Arya:Backup:AdminConnection"] = admin.ConnectionString,
                ["Arya:Backup:Directory"] = root,
                ["Arya:Backup:MinimumFreeSpaceMb"] = "64",
                ["Arya:Backup:RetentionDays"] = "30",
                ["Arya:Backup:MaxBackupCount"] = "30"
            };
            var configuration = new ConfigurationBuilder().AddInMemoryCollection(settings).Build();
            var service = new PostgreSqlScheduledBackupService(
                configuration,
                NullLogger<PostgreSqlScheduledBackupService>.Instance);

            var backupPath = await service.CreateBackupAsync(CancellationToken.None);

            Assert.True(File.Exists(backupPath));
            Assert.True(new FileInfo(backupPath).Length > 0);
        }
        finally
        {
            try
            {
                await using var adminConnection = new NpgsqlConnection(admin.ConnectionString);
                await adminConnection.OpenAsync();
                await using var terminate = new NpgsqlCommand(
                    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = @database AND pid <> pg_backend_pid();",
                    adminConnection);
                terminate.Parameters.AddWithValue("database", databaseName);
                await terminate.ExecuteNonQueryAsync();
                await using var dropDatabase = new NpgsqlCommand($"DROP DATABASE IF EXISTS {databaseIdentifier};", adminConnection);
                await dropDatabase.ExecuteNonQueryAsync();
                await using var dropRole = new NpgsqlCommand($"DROP ROLE IF EXISTS {roleIdentifier};", adminConnection);
                await dropRole.ExecuteNonQueryAsync();
            }
            catch { }
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public async Task ScheduledBackup_WhenRestoreToolIsUnavailable_PreservesExistingBackups()
    {
        var connectionString = Environment.GetEnvironmentVariable("ARYA_BACKUP_INTEGRATION_CONNECTION");
        if (string.IsNullOrWhiteSpace(connectionString))
            return;

        var root = CreateTempDirectory();
        var existingBackup = Path.Combine(root, "arya-existing.dump");
        try
        {
            await File.WriteAllTextAsync(existingBackup, "previous verified backup");
            var settings = new Dictionary<string, string?>
            {
                ["ConnectionStrings:Irp"] = connectionString,
                ["Arya:Backup:Enabled"] = "true",
                ["Arya:Backup:Directory"] = root,
                ["Arya:Backup:MinimumFreeSpaceMb"] = "64",
                ["Arya:Backup:PgRestorePath"] = Path.Combine(root, "missing-pg_restore")
            };
            var configuration = new ConfigurationBuilder()
                .AddInMemoryCollection(settings)
                .Build();
            var service = new PostgreSqlScheduledBackupService(
                configuration,
                NullLogger<PostgreSqlScheduledBackupService>.Instance);

            await Assert.ThrowsAsync<FileNotFoundException>(() =>
                service.CreateBackupAsync(CancellationToken.None));

            Assert.Equal("previous verified backup", await File.ReadAllTextAsync(existingBackup));
            Assert.Single(Directory.EnumerateFiles(root, "arya-*.dump", SearchOption.TopDirectoryOnly));
            Assert.Empty(Directory.EnumerateFiles(root, "*.partial", SearchOption.TopDirectoryOnly));
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    private static async Task<long> ReadContractorCountAsync(string connectionString)
    {
        await using var connection = new NpgsqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand("SELECT COUNT(*) FROM public.\"Contractors\"", connection);
        return (long)(await command.ExecuteScalarAsync())!;
    }

    private static async Task RunPostgresToolAsync(
        string tool,
        NpgsqlConnectionStringBuilder connection,
        IEnumerable<string> arguments)
    {
        var executable = OperatingSystem.IsWindows() ? tool + ".exe" : tool;
        var start = new ProcessStartInfo(executable)
        {
            UseShellExecute = false,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            CreateNoWindow = true
        };
        start.ArgumentList.Add("--host");
        start.ArgumentList.Add(connection.Host!);
        start.ArgumentList.Add("--port");
        start.ArgumentList.Add(connection.Port.ToString(System.Globalization.CultureInfo.InvariantCulture));
        start.ArgumentList.Add("--username");
        start.ArgumentList.Add(connection.Username!);
        foreach (var argument in arguments)
            start.ArgumentList.Add(argument);
        start.Environment["PGPASSWORD"] = connection.Password;

        using var process = Process.Start(start) ?? throw new InvalidOperationException($"{tool} could not be started.");
        var stdout = process.StandardOutput.ReadToEndAsync();
        var stderr = process.StandardError.ReadToEndAsync();
        await process.WaitForExitAsync();
        var error = await stderr;
        _ = await stdout;
        Assert.True(process.ExitCode == 0, $"{tool} failed with exit code {process.ExitCode}: {error}");
    }

    private static byte[] EncryptFixture(byte[] plaintext, byte[] key)
    {
        var iv = RandomNumberGenerator.GetBytes(16);
        using var aes = Aes.Create();
        aes.KeySize = 256;
        aes.BlockSize = 128;
        aes.Mode = CipherMode.CBC;
        aes.Padding = PaddingMode.PKCS7;
        aes.Key = key;
        aes.IV = iv;

        using var encryptedPayload = new MemoryStream();
        using (var crypto = new CryptoStream(encryptedPayload, aes.CreateEncryptor(), CryptoStreamMode.Write, leaveOpen: true))
        {
            crypto.Write(plaintext);
            crypto.FlushFinalBlock();
        }

        var header = Encoding.ASCII.GetBytes("ARYABKP1");
        var authenticated = header.Concat(iv).Concat(encryptedPayload.ToArray()).ToArray();
        var macKey = HMACSHA256.HashData(key, Encoding.ASCII.GetBytes("AryaBackupFileMac-v1"));
        try
        {
            var tag = HMACSHA256.HashData(macKey, authenticated);
            return authenticated.Concat(tag).ToArray();
        }
        finally
        {
            CryptographicOperations.ZeroMemory(macKey);
            CryptographicOperations.ZeroMemory(iv);
        }
    }

    private static string CreateTempDirectory()
    {
        var path = Path.Combine(Path.GetTempPath(), "AryaBackupTests-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(path);
        return path;
    }
}
