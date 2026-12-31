// وضعیت مرحله D: آزمون‌های رمزگشایی، بازیابی رمزگذاری‌شده و اجرای واقعی سرویس پشتیبان‌گیری با restore موقت PostgreSQL در CI؛ مقصد UNC واقعی همچنان نیازمند زیرساخت شبکه است. تغییر بعدی این آزمون‌ها نیازمند تأیید مالک پروژه است.
using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using IRP.Api;
using Xunit;
using Npgsql;
using Microsoft.Extensions.Configuration;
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
            Assert.True(backupPath.EndsWith(".dump", StringComparison.OrdinalIgnoreCase));
            Assert.Empty(Directory.EnumerateFiles(root, "*.partial", SearchOption.TopDirectoryOnly));
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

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
        start.ArgumentList.Add(connection.Host);
        start.ArgumentList.Add("--port");
        start.ArgumentList.Add(connection.Port.ToString(System.Globalization.CultureInfo.InvariantCulture));
        start.ArgumentList.Add("--username");
        start.ArgumentList.Add(connection.Username);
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
