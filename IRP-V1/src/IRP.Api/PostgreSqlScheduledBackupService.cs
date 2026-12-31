// وضعیت مرحله D: پشتیبان‌گیری زمان‌بندی‌شده PostgreSQL با نگهداری محدود، کنترل فضای آزاد و کپی ثانویه رمزگذاری‌شده روی UNC؛ رمزگشایی و اعتبارسنجی HMAC در EncryptedPostgreSqlBackupFile پیاده‌سازی شده و آزمون‌های واحد آن اضافه شده‌اند، اما آزمون انتقال/بازیابی واقعی روی UNC و PostgreSQL هنوز انجام نشده است. تغییر بعدی این ماژول نیازمند تأیید مالک پروژه است.
using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using Npgsql;

namespace IRP.Api;

internal sealed class PostgreSqlScheduledBackupService(
    IConfiguration configuration,
    ILogger<PostgreSqlScheduledBackupService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!bool.TryParse(configuration["Arya:Backup:Enabled"], out var enabled) || !enabled)
        {
            logger.LogInformation("Scheduled PostgreSQL backups are disabled.");
            return;
        }

        var intervalHours = ReadBoundedSetting("Arya:Backup:IntervalHours", 24, 1, 168);
        var interval = TimeSpan.FromHours(intervalHours);

        try
        {
            await Task.Delay(TimeSpan.FromMinutes(2), stoppingToken);
            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    await CreateBackupAsync(stoppingToken);
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                {
                    break;
                }
                catch (Exception exception)
                {
                    logger.LogError(exception, "Scheduled PostgreSQL backup failed. Existing backups were preserved.");
                }

                await Task.Delay(interval, stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Normal host shutdown.
        }
    }

    private async Task CreateBackupAsync(CancellationToken stoppingToken)
    {
        var connectionString = configuration.GetConnectionString("Irp");
        if (string.IsNullOrWhiteSpace(connectionString))
            throw new InvalidOperationException("ConnectionStrings:Irp is required for PostgreSQL backup.");

        var connection = BuildConnectionString(connectionString);
        if (string.IsNullOrWhiteSpace(connection.Database))
            throw new InvalidOperationException("The PostgreSQL database name is missing; backup was not started.");

        var configuredDirectory = configuration["Arya:Backup:Directory"];
        var backupDirectory = string.IsNullOrWhiteSpace(configuredDirectory)
            ? Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "AryaContractorManagement", "Backups")
            : configuredDirectory;
        if (string.IsNullOrWhiteSpace(backupDirectory))
            throw new InvalidOperationException("A backup directory could not be resolved.");

        backupDirectory = Path.GetFullPath(backupDirectory);
        Directory.CreateDirectory(backupDirectory);

        var retentionDays = ReadBoundedSetting("Arya:Backup:RetentionDays", 30, 1, 3650);
        var maxBackupCount = ReadBoundedSetting("Arya:Backup:MaxBackupCount", 30, 2, 365);
        var minimumFreeSpaceMb = ReadBoundedSetting("Arya:Backup:MinimumFreeSpaceMb", 512, 64, 65536);

        // Prune only this service's completed dump files. Always retain the newest backup.
        ApplyRetention(backupDirectory, retentionDays, maxBackupCount);
        EnsureMinimumFreeSpace(backupDirectory, minimumFreeSpaceMb);

        var pgDump = ResolvePgDumpPath(configuration["Arya:Backup:PgDumpPath"]);
        var stamp = DateTime.UtcNow.ToString("yyyyMMdd'T'HHmmssfff'Z'", System.Globalization.CultureInfo.InvariantCulture);
        var finalPath = Path.Combine(backupDirectory, "arya-" + stamp + ".dump");
        var partialPath = finalPath + ".partial";

        var start = new ProcessStartInfo(pgDump)
        {
            WorkingDirectory = backupDirectory,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardError = true
        };
        start.ArgumentList.Add("--format=custom");
        start.ArgumentList.Add("--no-password");
        start.ArgumentList.Add("--verbose");
        start.ArgumentList.Add("--file");
        start.ArgumentList.Add(partialPath);
        start.Environment["PGHOST"] = connection.Host;
        start.Environment["PGPORT"] = connection.Port.ToString(System.Globalization.CultureInfo.InvariantCulture);
        start.Environment["PGDATABASE"] = connection.Database;
        start.Environment["PGUSER"] = connection.Username;
        start.Environment["PGPASSWORD"] = connection.Password;
        start.Environment["PGCONNECT_TIMEOUT"] = "15";
        start.Environment["PGAPPNAME"] = "AryaScheduledBackup";
        start.Environment["PGSSLMODE"] = connection.SslMode switch
        {
            SslMode.Disable => "disable",
            SslMode.Allow => "allow",
            SslMode.Prefer => "prefer",
            SslMode.Require => "require",
            SslMode.VerifyCA => "verify-ca",
            SslMode.VerifyFull => "verify-full",
            _ => "prefer"
        };

        try
        {
            using var process = new Process { StartInfo = start };
            if (!process.Start())
                throw new InvalidOperationException("pg_dump could not be started.");

            var errorTask = process.StandardError.ReadToEndAsync();
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken);
            timeout.CancelAfter(TimeSpan.FromMinutes(30));
            try
            {
                await process.WaitForExitAsync(timeout.Token);
            }
            catch (OperationCanceledException)
            {
                try
                {
                    if (!process.HasExited)
                        process.Kill(entireProcessTree: true);
                }
                catch { }

                if (stoppingToken.IsCancellationRequested)
                    throw;
                throw new TimeoutException("pg_dump exceeded the 30-minute backup time limit.");
            }

            var standardError = await errorTask;
            if (process.ExitCode != 0)
                throw new InvalidOperationException(
                    "pg_dump exited with code " + process.ExitCode + ". " + standardError);

            var backupInfo = new FileInfo(partialPath);
            if (!backupInfo.Exists || backupInfo.Length <= 0)
                throw new InvalidDataException("pg_dump completed without producing a non-empty backup file.");

            File.Move(partialPath, finalPath);
            await CreateEncryptedSecondaryCopyAsync(finalPath, retentionDays, maxBackupCount, stoppingToken);
            var deletedCount = ApplyRetention(backupDirectory, retentionDays, maxBackupCount);
            logger.LogInformation(
                "PostgreSQL backup created at {BackupPath} ({BackupBytes} bytes). Retention removed {DeletedBackupCount} old backup(s). Restore verification is not part of this step.",
                finalPath, backupInfo.Length, deletedCount);
        }
        catch
        {
            try
            {
                if (File.Exists(partialPath))
                    File.Delete(partialPath);
            }
            catch (Exception cleanupException)
            {
                logger.LogWarning(cleanupException, "Could not remove incomplete PostgreSQL backup file {BackupPath}.", partialPath);
            }
            throw;
        }
    }

    private void EnsureMinimumFreeSpace(string backupDirectory, int minimumFreeSpaceMb)
    {
        var root = Path.GetPathRoot(backupDirectory);
        if (string.IsNullOrWhiteSpace(root))
            throw new InvalidOperationException("The backup directory volume could not be determined.");

        var availableBytes = new DriveInfo(root).AvailableFreeSpace;
        var requiredBytes = (long)minimumFreeSpaceMb * 1024 * 1024;
        if (availableBytes < requiredBytes)
        {
            throw new IOException(
                $"PostgreSQL backup was skipped because the destination has {availableBytes / (1024 * 1024)} MB free; at least {minimumFreeSpaceMb} MB is required. Existing backups were preserved.");
        }
    }

    private int ApplyRetention(string backupDirectory, int retentionDays, int maxBackupCount)
    {
        var cutoff = DateTime.UtcNow.AddDays(-retentionDays);
        var backups = Directory.EnumerateFiles(backupDirectory, "arya-*.dump", SearchOption.TopDirectoryOnly)
            .Select(path => new FileInfo(path))
            .Where(file => file.Exists && file.Length > 0)
            .OrderByDescending(file => file.LastWriteTimeUtc)
            .ToArray();

        var deletedCount = 0;
        for (var index = 0; index < backups.Length; index++)
        {
            var backup = backups[index];
            var expired = backup.LastWriteTimeUtc < cutoff;
            var overCount = index >= maxBackupCount;
            if ((!expired && !overCount) || index == 0)
                continue;

            try
            {
                backup.Delete();
                deletedCount++;
            }
            catch (Exception exception)
            {
                logger.LogWarning(exception, "Could not remove expired PostgreSQL backup {BackupPath}.", backup.FullName);
            }
        }

        return deletedCount;
    }

    private int ReadBoundedSetting(string key, int defaultValue, int minimum, int maximum)
    {
        if (!int.TryParse(configuration[key], out var value))
            return defaultValue;

        if (value < minimum || value > maximum)
        {
            logger.LogWarning(
                "Backup setting {SettingKey} was outside the allowed range {Minimum}-{Maximum}; using default {DefaultValue}.",
                key, minimum, maximum, defaultValue);
            return defaultValue;
        }

        return value;
    }


    private async Task CreateEncryptedSecondaryCopyAsync(
        string sourcePath,
        int retentionDays,
        int maxBackupCount,
        CancellationToken cancellationToken)
    {
        var secondaryDirectory = configuration["Arya:Backup:SecondaryDirectory"];
        var encodedKey = configuration["Arya:Backup:EncryptionKey"];
        if (string.IsNullOrWhiteSpace(secondaryDirectory) && string.IsNullOrWhiteSpace(encodedKey))
        {
            logger.LogWarning(
                "Encrypted secondary PostgreSQL backup is not configured. Set Arya:Backup:SecondaryDirectory to a Windows UNC share and Arya:Backup:EncryptionKey to a base64-encoded 32-byte key.");
            return;
        }

        if (string.IsNullOrWhiteSpace(secondaryDirectory) || string.IsNullOrWhiteSpace(encodedKey))
        {
            logger.LogError(
                "Encrypted secondary PostgreSQL backup is disabled because both SecondaryDirectory and EncryptionKey must be configured.");
            return;
        }

        byte[]? encryptionKey = null;
        string? partialPath = null;
        try
        {
            if (!OperatingSystem.IsWindows()
                || !(secondaryDirectory.StartsWith(@"\\", StringComparison.Ordinal)
                    || secondaryDirectory.StartsWith("//", StringComparison.Ordinal)))
            {
                throw new InvalidOperationException(
                    "The encrypted secondary backup destination must be a Windows UNC network share (for example, \\\\server\\share\\AryaBackups).");
            }

            encryptionKey = Convert.FromBase64String(encodedKey);
            if (encryptionKey.Length != 32)
                throw new InvalidOperationException("Arya:Backup:EncryptionKey must decode to exactly 32 bytes (AES-256).");

            var destinationDirectory = Path.GetFullPath(secondaryDirectory);
            Directory.CreateDirectory(destinationDirectory);
            var fileName = Path.GetFileName(sourcePath) + ".enc";
            var destinationPath = Path.Combine(destinationDirectory, fileName);
            partialPath = destinationPath + ".partial";
            if (File.Exists(destinationPath))
                throw new IOException("An encrypted secondary backup with the same timestamp already exists.");

            var nonce = RandomNumberGenerator.GetBytes(16);
            var header = Encoding.ASCII.GetBytes("ARYABKP1");
            var macKey = HMACSHA256.HashData(encryptionKey, Encoding.ASCII.GetBytes("AryaBackupFileMac-v1"));

            try
            {
                await using (var output = new FileStream(
                    partialPath, FileMode.CreateNew, FileAccess.Write, FileShare.None, 128 * 1024, useAsync: true))
                {
                    await output.WriteAsync(header, cancellationToken);
                    await output.WriteAsync(nonce, cancellationToken);

                    using var aes = Aes.Create();
                    aes.KeySize = 256;
                    aes.BlockSize = 128;
                    aes.Mode = CipherMode.CBC;
                    aes.Padding = PaddingMode.PKCS7;
                    aes.Key = encryptionKey;
                    aes.IV = nonce;

                    await using (var encrypted = new CryptoStream(
                        output, aes.CreateEncryptor(), CryptoStreamMode.Write, leaveOpen: true))
                    await using (var input = new FileStream(
                        sourcePath, FileMode.Open, FileAccess.Read, FileShare.Read, 128 * 1024, useAsync: true))
                    {
                        await input.CopyToAsync(encrypted, 128 * 1024, cancellationToken);
                    }

                    await output.FlushAsync(cancellationToken);
                }

                byte[] authenticationTag;
                using (var hmac = new HMACSHA256(macKey))
                await using (var encryptedFile = new FileStream(
                    partialPath, FileMode.Open, FileAccess.Read, FileShare.Read, 128 * 1024, useAsync: true))
                {
                    authenticationTag = hmac.ComputeHash(encryptedFile);
                }

                await using (var output = new FileStream(
                    partialPath, FileMode.Append, FileAccess.Write, FileShare.None, 4096, useAsync: true))
                {
                    await output.WriteAsync(authenticationTag, cancellationToken);
                    await output.FlushAsync(cancellationToken);
                }

                File.Move(partialPath, destinationPath);
                partialPath = null;
                var removed = ApplyEncryptedSecondaryRetention(destinationDirectory, retentionDays, maxBackupCount);
                logger.LogInformation(
                    "Encrypted secondary PostgreSQL backup copied to the configured UNC destination. Retention removed {DeletedBackupCount} encrypted backup(s).",
                    removed);
            }
            finally
            {
                CryptographicOperations.ZeroMemory(macKey);
                CryptographicOperations.ZeroMemory(nonce);
            }
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception exception)
        {
            logger.LogError(
                exception,
                "Encrypted secondary PostgreSQL backup failed. The completed primary backup was preserved.");
        }
        finally
        {
            if (encryptionKey is not null)
                CryptographicOperations.ZeroMemory(encryptionKey);

            if (partialPath is not null)
            {
                try
                {
                    if (File.Exists(partialPath))
                        File.Delete(partialPath);
                }
                catch (Exception cleanupException)
                {
                    logger.LogWarning(cleanupException, "Could not remove incomplete encrypted secondary backup file.");
                }
            }
        }
    }

    private int ApplyEncryptedSecondaryRetention(string directory, int retentionDays, int maxBackupCount)
    {
        var cutoff = DateTime.UtcNow.AddDays(-retentionDays);
        var backups = Directory.EnumerateFiles(directory, "arya-*.dump.enc", SearchOption.TopDirectoryOnly)
            .Select(path => new FileInfo(path))
            .Where(file => file.Exists && file.Length > 0)
            .OrderByDescending(file => file.LastWriteTimeUtc)
            .ToArray();

        var deletedCount = 0;
        for (var index = 0; index < backups.Length; index++)
        {
            var backup = backups[index];
            if (index == 0 || (backup.LastWriteTimeUtc >= cutoff && index < maxBackupCount))
                continue;

            try
            {
                backup.Delete();
                deletedCount++;
            }
            catch (Exception exception)
            {
                logger.LogWarning(exception, "Could not remove expired encrypted secondary backup {BackupPath}.", backup.FullName);
            }
        }

        return deletedCount;
    }

    private static NpgsqlConnectionStringBuilder BuildConnectionString(string value)
    {
        if (Uri.TryCreate(value, UriKind.Absolute, out var uri)
            && (uri.Scheme.Equals("postgres", StringComparison.OrdinalIgnoreCase)
                || uri.Scheme.Equals("postgresql", StringComparison.OrdinalIgnoreCase)))
        {
            var userInfo = uri.UserInfo.Split(':', 2);
            return new NpgsqlConnectionStringBuilder
            {
                Host = uri.Host,
                Port = uri.IsDefaultPort ? 5432 : uri.Port,
                Database = Uri.UnescapeDataString(uri.AbsolutePath.TrimStart('/')),
                Username = userInfo.Length > 0 ? Uri.UnescapeDataString(userInfo[0]) : string.Empty,
                Password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : string.Empty,
                SslMode = SslMode.Require
            };
        }

        return new NpgsqlConnectionStringBuilder(value);
    }

    private static string ResolvePgDumpPath(string? configuredPath)
    {
        var executableName = OperatingSystem.IsWindows() ? "pg_dump.exe" : "pg_dump";
        if (!string.IsNullOrWhiteSpace(configuredPath))
        {
            if (!File.Exists(configuredPath))
                throw new FileNotFoundException("Configured pg_dump executable was not found.", configuredPath);
            return Path.GetFullPath(configuredPath);
        }

        var candidates = new[]
        {
            Path.Combine(AppContext.BaseDirectory, "PostgreSQL", "pgsql", "bin", executableName),
            Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "PostgreSQL", "pgsql", "bin", executableName))
        };
        var bundled = candidates.FirstOrDefault(File.Exists);
        if (bundled is not null)
            return bundled;

        var pathValue = Environment.GetEnvironmentVariable("PATH") ?? string.Empty;
        foreach (var directory in pathValue.Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries))
        {
            var candidate = Path.Combine(directory.Trim(), executableName);
            if (File.Exists(candidate))
                return candidate;
        }

        throw new FileNotFoundException(
            "pg_dump was not found. Set Arya:Backup:PgDumpPath or include PostgreSQL client binaries in the application package.",
            executableName);
    }
}
