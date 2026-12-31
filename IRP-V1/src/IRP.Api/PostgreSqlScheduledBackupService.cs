// وضعیت مرحله D: پشتیبان‌گیری زمان‌بندی‌شده PostgreSQL با pg_dump، نگهداری محدود و کنترل فضای آزاد؛ تا زمان آزمون restore، خروجی «پشتیبان تأییدشده» محسوب نمی‌شود. تغییر بعدی این ماژول نیازمند تأیید مالک پروژه است.
using System.Diagnostics;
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
