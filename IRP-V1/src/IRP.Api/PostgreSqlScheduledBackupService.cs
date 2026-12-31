// وضعیت مرحله D: نسخه منطقی فقط پس از restore آزمایشی معتبر می‌شود؛ در میزبان ویندوز دارای اتصال مدیریتی، نسخه فیزیکی پایه برای WAL/PITR نیز ساخته می‌شود. بازیابی نقطه‌ای هنوز عملیاتی نشده است.
using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using Npgsql;
using Microsoft.Extensions.Hosting;

namespace IRP.Api;

internal sealed class PostgreSqlScheduledBackupService(
    IConfiguration configuration,
    ILogger<PostgreSqlScheduledBackupService> logger) : BackgroundService
{
    private readonly SemaphoreSlim backupGate = new(1, 1);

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

    internal static async Task CreateVerifiedBackupBeforeDestructiveWriteAsync(
        IEnumerable<IHostedService> hostedServices,
        CancellationToken cancellationToken)
    {
        var backupService = hostedServices.OfType<PostgreSqlScheduledBackupService>().FirstOrDefault()
            ?? throw new InvalidOperationException("عملیات حذف متوقف شد؛ سرویس پشتیبان‌گیری در دسترس نیست.");
        await backupService.CreateBackupAsync(cancellationToken);
    }

    internal async Task<string> CreateBackupAsync(CancellationToken stoppingToken)
    {
        await backupGate.WaitAsync(stoppingToken);
        try
        {
            return await CreateBackupCoreAsync(stoppingToken);
        }
        finally
        {
            backupGate.Release();
        }
    }

    internal IReadOnlyList<PostgreSqlBackupEntry> ListCompletedBackups()
    {
        var directory = ResolveBackupDirectory();
        if (!Directory.Exists(directory)) return Array.Empty<PostgreSqlBackupEntry>();

        return Directory.EnumerateFiles(directory, "arya-*.dump", SearchOption.TopDirectoryOnly)
            .Select(path => new FileInfo(path))
            .Where(file => file.Length > 0 && System.Text.RegularExpressions.Regex.IsMatch(file.Name, @"^arya-\d{8}T\d{9}Z\.dump$", System.Text.RegularExpressions.RegexOptions.CultureInvariant))
            .OrderByDescending(file => file.LastWriteTimeUtc)
            .Select(file => new PostgreSqlBackupEntry(file.Name, file.Length, file.LastWriteTimeUtc))
            .ToArray();
    }

    internal async Task RestoreBackupAsync(string fileName, CancellationToken cancellationToken)
    {
        await backupGate.WaitAsync(cancellationToken);
        try
        {
            await RestoreBackupCoreAsync(fileName, cancellationToken);
        }
        finally
        {
            backupGate.Release();
        }
    }

    private async Task RestoreBackupCoreAsync(string fileName, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(fileName) ||
            !System.Text.RegularExpressions.Regex.IsMatch(fileName, @"^arya-\d{8}T\d{9}Z\.dump$", System.Text.RegularExpressions.RegexOptions.CultureInvariant))
            throw new InvalidDataException("نام فایل نسخه پشتیبان معتبر نیست.");

        var directory = ResolveBackupDirectory();
        var backupPath = Path.GetFullPath(Path.Combine(directory, fileName));
        var prefix = Path.GetFullPath(directory) + Path.DirectorySeparatorChar;
        if (!backupPath.StartsWith(prefix, StringComparison.OrdinalIgnoreCase) || !File.Exists(backupPath))
            throw new FileNotFoundException("نسخه پشتیبان انتخاب‌شده در مسیر اصلی پیدا نشد.", fileName);

        var connectionString = configuration.GetConnectionString("Irp")
            ?? throw new InvalidOperationException("ConnectionStrings:Irp is required for restore.");
        var connection = BuildConnectionString(connectionString);
        var pgRestore = ResolvePgRestorePath(configuration["Arya:Backup:PgRestorePath"]);
        var start = new ProcessStartInfo(pgRestore)
        {
            WorkingDirectory = directory,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardError = true
        };
        foreach (var argument in new[]
        {
            "--no-password", "--clean", "--if-exists", "--no-owner", "--no-privileges",
            "--exit-on-error", "--single-transaction", "--host", connection.Host,
            "--port", connection.Port.ToString(System.Globalization.CultureInfo.InvariantCulture),
            "--username", connection.Username, "--dbname", connection.Database!, backupPath
        })
            start.ArgumentList.Add(argument);
        start.Environment["PGPASSWORD"] = connection.Password;
        start.Environment["PGCONNECT_TIMEOUT"] = "15";
        start.Environment["PGAPPNAME"] = "AryaVerifiedBackupRestore";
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

        using (var process = new Process { StartInfo = start })
        {
            if (!process.Start())
                throw new InvalidOperationException("pg_restore could not be started for database restore.");
            var errorTask = process.StandardError.ReadToEndAsync();
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeout.CancelAfter(TimeSpan.FromMinutes(45));
            try
            {
                await process.WaitForExitAsync(timeout.Token);
            }
            catch (OperationCanceledException)
            {
                try { if (!process.HasExited) process.Kill(entireProcessTree: true); }
                catch { }
                if (cancellationToken.IsCancellationRequested) throw;
                throw new TimeoutException("PostgreSQL restore exceeded the 45-minute time limit.");
            }

            var error = await errorTask;
            if (process.ExitCode != 0)
                throw new InvalidOperationException("pg_restore failed with exit code " + process.ExitCode + ". " + error);
        }

        await using var restored = new NpgsqlConnection(connection.ConnectionString);
        await restored.OpenAsync(cancellationToken);
        await using var verify = new NpgsqlCommand(
            """
            SELECT COUNT(*)
            FROM pg_catalog.pg_class AS c
            INNER JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
            WHERE n.nspname NOT IN ('pg_catalog', 'information_schema')
              AND n.nspname NOT LIKE 'pg_toast%'
              AND c.relkind IN ('r', 'p')
            """, restored);
        var tableCount = Convert.ToInt64(await verify.ExecuteScalarAsync(cancellationToken));
        if (tableCount <= 0)
            throw new InvalidDataException("The restored database contains no user tables.");
        logger.LogInformation("PostgreSQL database restore completed from {BackupFile}; {TableCount} user tables verified.", fileName, tableCount);
    }

    private string ResolveBackupDirectory()
    {
        var configuredDirectory = configuration["Arya:Backup:Directory"];
        var directory = string.IsNullOrWhiteSpace(configuredDirectory)
            ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "AryaContractorManagement", "Backups")
            : configuredDirectory;
        return Path.GetFullPath(directory);
    }

    private async Task<string> CreateBackupCoreAsync(CancellationToken stoppingToken)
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

        // Keep existing backups untouched until the new dump has passed an isolated restore verification.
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

            await VerifyRestoreAsync(partialPath, connection, stoppingToken);
            File.Move(partialPath, finalPath);
            await EnsurePhysicalBaseBackupAsync(stoppingToken);
            await CreateEncryptedSecondaryCopyAsync(finalPath, retentionDays, maxBackupCount, stoppingToken);
            var deletedCount = ApplyRetention(backupDirectory, retentionDays, maxBackupCount);
            logger.LogInformation(
                "PostgreSQL backup created and restore-verified at {BackupPath} ({BackupBytes} bytes). Retention removed {DeletedBackupCount} old backup(s).",
                finalPath, backupInfo.Length, deletedCount);
            return finalPath;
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

    private async Task EnsurePhysicalBaseBackupAsync(CancellationToken cancellationToken)
    {
        if (!bool.TryParse(configuration["Arya:Backup:PhysicalBaseBackupEnabled"], out var physicalBackupEnabled) || !physicalBackupEnabled)
            return;

        var adminConnectionString = configuration["Arya:Backup:AdminConnection"];
        if (string.IsNullOrWhiteSpace(adminConnectionString))
        {
            logger.LogInformation("Physical PostgreSQL base backups are not enabled because Arya:Backup:AdminConnection is not configured.");
            return;
        }

        var backupRoot = Path.Combine(ResolveBackupDirectory(), "PITR");
        Directory.CreateDirectory(backupRoot);
        var intervalHours = ReadBoundedSetting("Arya:Backup:PhysicalBaseBackupIntervalHours", 24, 1, 168);
        var latest = Directory.EnumerateDirectories(backupRoot, "arya-base-*", SearchOption.TopDirectoryOnly)
            .Select(path => new DirectoryInfo(path))
            .Where(directory => directory.Exists && File.Exists(Path.Combine(directory.FullName, "PG_VERSION")))
            .OrderByDescending(directory => directory.LastWriteTimeUtc)
            .FirstOrDefault();
        if (latest is not null && latest.LastWriteTimeUtc >= DateTime.UtcNow.AddHours(-intervalHours)) return;

        var admin = BuildConnectionString(adminConnectionString);
        var executable = ResolvePgBaseBackupPath(configuration["Arya:Backup:PgBaseBackupPath"]);
        var stamp = DateTime.UtcNow.ToString("yyyyMMddTHHmmssfffZ", System.Globalization.CultureInfo.InvariantCulture);
        var finalDirectory = Path.Combine(backupRoot, "arya-base-" + stamp);
        var partialDirectory = finalDirectory + ".partial";
        var start = new ProcessStartInfo(executable)
        {
            WorkingDirectory = backupRoot,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardError = true
        };
        foreach (var argument in new[] { "--no-password", "--format=plain", "--wal-method=stream", "--checkpoint=fast", "--pgdata", partialDirectory, "--host", admin.Host, "--port", admin.Port.ToString(System.Globalization.CultureInfo.InvariantCulture), "--username", admin.Username })
            start.ArgumentList.Add(argument);
        start.Environment["PGPASSWORD"] = admin.Password;
        start.Environment["PGCONNECT_TIMEOUT"] = "15";
        start.Environment["PGAPPNAME"] = "AryaPhysicalBaseBackup";
        start.Environment["PGSSLMODE"] = admin.SslMode switch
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
            if (!process.Start()) throw new InvalidOperationException("pg_basebackup could not be started.");
            var errorTask = process.StandardError.ReadToEndAsync();
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeout.CancelAfter(TimeSpan.FromMinutes(55));
            try { await process.WaitForExitAsync(timeout.Token); }
            catch (OperationCanceledException)
            {
                try { if (!process.HasExited) process.Kill(entireProcessTree: true); } catch { }
                if (cancellationToken.IsCancellationRequested) throw;
                throw new TimeoutException("pg_basebackup exceeded the 55-minute time limit.");
            }
            var error = await errorTask;
            if (process.ExitCode != 0)
                throw new InvalidOperationException("pg_basebackup exited with code " + process.ExitCode + ". " + error);
            if (!File.Exists(Path.Combine(partialDirectory, "PG_VERSION")))
                throw new InvalidDataException("pg_basebackup completed without a valid PostgreSQL base directory.");

            Directory.Move(partialDirectory, finalDirectory);
            logger.LogInformation("Physical PostgreSQL base backup created for WAL/PITR at {BaseBackupDirectory}.", finalDirectory);
            ApplyPhysicalBaseBackupRetention(backupRoot, 2);
        }
        catch
        {
            try { if (Directory.Exists(partialDirectory)) Directory.Delete(partialDirectory, recursive: true); }
            catch (Exception cleanupException) { logger.LogWarning(cleanupException, "Could not remove incomplete physical base backup directory {BackupDirectory}.", partialDirectory); }
            throw;
        }
    }

    private void ApplyPhysicalBaseBackupRetention(string backupRoot, int keepCount)
    {
        var backups = Directory.EnumerateDirectories(backupRoot, "arya-base-*", SearchOption.TopDirectoryOnly)
            .Select(path => new DirectoryInfo(path))
            .Where(directory => directory.Exists && File.Exists(Path.Combine(directory.FullName, "PG_VERSION")))
            .OrderByDescending(directory => directory.LastWriteTimeUtc)
            .ToArray();
        foreach (var oldBackup in backups.Skip(keepCount))
        {
            try { oldBackup.Delete(recursive: true); }
            catch (Exception exception) { logger.LogWarning(exception, "Could not remove expired physical base backup {BackupDirectory}.", oldBackup.FullName); }
        }
    }

    private static string ResolvePgBaseBackupPath(string? configuredPath)
    {
        var executableName = OperatingSystem.IsWindows() ? "pg_basebackup.exe" : "pg_basebackup";
        if (!string.IsNullOrWhiteSpace(configuredPath))
        {
            if (!File.Exists(configuredPath)) throw new FileNotFoundException("Configured pg_basebackup executable was not found.", configuredPath);
            return Path.GetFullPath(configuredPath);
        }
        var candidates = new[]
        {
            Path.Combine(AppContext.BaseDirectory, "PostgreSQL", "pgsql", "bin", executableName),
            Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "PostgreSQL", "pgsql", "bin", executableName))
        };
        var bundled = candidates.FirstOrDefault(File.Exists);
        if (bundled is not null) return bundled;
        foreach (var directory in (Environment.GetEnvironmentVariable("PATH") ?? string.Empty).Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries))
        {
            var candidate = Path.Combine(directory.Trim(), executableName);
            if (File.Exists(candidate)) return candidate;
        }
        throw new FileNotFoundException("pg_basebackup was not found. Set Arya:Backup:PgBaseBackupPath or include PostgreSQL client binaries in the application package.", executableName);
    }

    private async Task VerifyRestoreAsync(
        string backupPath,
        NpgsqlConnectionStringBuilder sourceConnection,
        CancellationToken cancellationToken)
    {
        var restoreDatabase = "arya_verify_" + Guid.NewGuid().ToString("N");
        var configuredAdminConnection = configuration["Arya:Backup:AdminConnection"];
        var maintenanceConnection = string.IsNullOrWhiteSpace(configuredAdminConnection)
            ? new NpgsqlConnectionStringBuilder(sourceConnection.ConnectionString)
            {
                Database = "postgres",
                Pooling = false,
                Timeout = 15,
                CommandTimeout = 30
            }
            : new NpgsqlConnectionStringBuilder(configuredAdminConnection)
            {
                Database = "postgres",
                Pooling = false,
                Timeout = 15,
                CommandTimeout = 30,
                ApplicationName = "AryaBackupRestoreAdmin"
            };
        var restoreConnection = new NpgsqlConnectionStringBuilder(sourceConnection.ConnectionString)
        {
            Database = restoreDatabase,
            Pooling = false,
            Timeout = 15,
            CommandTimeout = 60
        };
        var databaseCreated = false;

        try
        {
            await using (var admin = new NpgsqlConnection(maintenanceConnection.ConnectionString))
            {
                await admin.OpenAsync(cancellationToken);
                var ownerRole = "\"" + sourceConnection.Username.Replace("\"", "\"\"", StringComparison.Ordinal) + "\"";
                var createSql = "CREATE DATABASE \"" + restoreDatabase + "\" OWNER " + ownerRole;
                await using var create = new NpgsqlCommand(createSql, admin);
                await create.ExecuteNonQueryAsync(cancellationToken);
                databaseCreated = true;
            }

            var pgRestore = ResolvePgRestorePath(configuration["Arya:Backup:PgRestorePath"]);
            var start = new ProcessStartInfo(pgRestore)
            {
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardError = true
            };
            start.ArgumentList.Add("--no-password");
            start.ArgumentList.Add("--no-owner");
            start.ArgumentList.Add("--no-privileges");
            start.ArgumentList.Add("--exit-on-error");
            start.ArgumentList.Add("--single-transaction");
            start.ArgumentList.Add("--host");
            start.ArgumentList.Add(sourceConnection.Host);
            start.ArgumentList.Add("--port");
            start.ArgumentList.Add(sourceConnection.Port.ToString(System.Globalization.CultureInfo.InvariantCulture));
            start.ArgumentList.Add("--username");
            start.ArgumentList.Add(sourceConnection.Username);
            start.ArgumentList.Add("--dbname");
            start.ArgumentList.Add(restoreDatabase);
            start.ArgumentList.Add(backupPath);
            start.Environment["PGPASSWORD"] = sourceConnection.Password;
            start.Environment["PGCONNECT_TIMEOUT"] = "15";
            start.Environment["PGAPPNAME"] = "AryaBackupRestoreVerification";
            start.Environment["PGSSLMODE"] = sourceConnection.SslMode switch
            {
                SslMode.Disable => "disable",
                SslMode.Allow => "allow",
                SslMode.Prefer => "prefer",
                SslMode.Require => "require",
                SslMode.VerifyCA => "verify-ca",
                SslMode.VerifyFull => "verify-full",
                _ => "prefer"
            };

            using (var process = new Process { StartInfo = start })
            {
                if (!process.Start())
                    throw new InvalidOperationException("pg_restore could not be started for backup verification.");

                var errorTask = process.StandardError.ReadToEndAsync();
                using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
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

                    if (cancellationToken.IsCancellationRequested)
                        throw;
                    throw new TimeoutException("pg_restore exceeded the 30-minute backup verification time limit.");
                }

                var standardError = await errorTask;
                if (process.ExitCode != 0)
                    throw new InvalidOperationException(
                        "pg_restore backup verification failed with exit code " + process.ExitCode + ". " + standardError);
            }

            await using (var restored = new NpgsqlConnection(restoreConnection.ConnectionString))
            {
                await restored.OpenAsync(cancellationToken);
                await using var verify = new NpgsqlCommand(
                    """
                    SELECT COUNT(*)
                    FROM pg_catalog.pg_class AS c
                    INNER JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
                    WHERE n.nspname NOT IN ('pg_catalog', 'information_schema')
                      AND n.nspname NOT LIKE 'pg_toast%'
                      AND c.relkind IN ('r', 'p')
                    """,
                    restored);
                var tableCount = (long)(await verify.ExecuteScalarAsync(cancellationToken))!;
                if (tableCount <= 0)
                    throw new InvalidDataException("The restored backup contains no user tables; verification failed.");

                await using var health = new NpgsqlCommand("SELECT 1", restored);
                var healthResult = await health.ExecuteScalarAsync(cancellationToken);
                if (Convert.ToInt32(healthResult, System.Globalization.CultureInfo.InvariantCulture) != 1)
                    throw new InvalidDataException("The temporary restore database did not pass its health check.");

                logger.LogInformation(
                    "PostgreSQL backup restore verification succeeded in temporary database {RestoreDatabase}; {RestoredTableCount} user table(s) were found.",
                    restoreDatabase, tableCount);
            }
        }
        finally
        {
            if (databaseCreated)
            {
                await using var admin = new NpgsqlConnection(maintenanceConnection.ConnectionString);
                await admin.OpenAsync(CancellationToken.None);
                await using var terminate = new NpgsqlCommand(
                    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = @database AND pid <> pg_backend_pid();",
                    admin);
                terminate.Parameters.AddWithValue("database", restoreDatabase);
                await terminate.ExecuteNonQueryAsync(CancellationToken.None);

                await using var drop = new NpgsqlCommand($"DROP DATABASE IF EXISTS \"{restoreDatabase}\"" , admin);
                await drop.ExecuteNonQueryAsync(CancellationToken.None);
            }
        }
    }

    private static string ResolvePgRestorePath(string? configuredPath)
    {
        var executableName = OperatingSystem.IsWindows() ? "pg_restore.exe" : "pg_restore";
        if (!string.IsNullOrWhiteSpace(configuredPath))
        {
            if (!File.Exists(configuredPath))
                throw new FileNotFoundException("Configured pg_restore executable was not found.", configuredPath);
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
            "pg_restore was not found. Set Arya:Backup:PgRestorePath or include PostgreSQL client binaries in the application package.",
            executableName);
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

internal sealed record PostgreSqlBackupEntry(string FileName, long SizeBytes, DateTime LastWriteTimeUtc);
