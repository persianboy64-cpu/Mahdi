// وضعیت مرحله D: نسخه‌های منطقی و فیزیکی بررسی می‌شوند؛ PITR در خوشه موقت بازیابی و سپس روی پایگاه اصلی اعمال می‌شود. کپی ثانویه SMB/UNC در Windows smoke با HMAC، رمزگشایی و restore واقعی روی share محلی Runner آزموده می‌شود؛ آزمون فایل‌سرور راه‌دور جداگانه است.
using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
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

    internal async Task<string> CreateBackupAsync(CancellationToken stoppingToken, bool includePhysicalBaseBackup = true)
    {
        await backupGate.WaitAsync(stoppingToken);
        try
        {
            return await CreateBackupCoreAsync(stoppingToken, includePhysicalBaseBackup);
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

    internal IReadOnlyList<PostgreSqlPitrBaseBackupEntry> ListPhysicalBaseBackups()
    {
        var root = Path.Combine(ResolveBackupDirectory(), "PITR");
        if (!Directory.Exists(root)) return Array.Empty<PostgreSqlPitrBaseBackupEntry>();
        return Directory.EnumerateDirectories(root, "arya-base-*", SearchOption.TopDirectoryOnly)
            .Select(path => new DirectoryInfo(path))
            .Where(directory => directory.Exists
                && System.Text.RegularExpressions.Regex.IsMatch(directory.Name, @"^arya-base-\d{8}T\d{9}Z$", System.Text.RegularExpressions.RegexOptions.CultureInvariant)
                && File.Exists(Path.Combine(directory.FullName, "PG_VERSION"))
                && File.Exists(Path.Combine(directory.FullName, "backup_manifest")))
            .OrderByDescending(directory => directory.LastWriteTimeUtc)
            .Select(directory => new PostgreSqlPitrBaseBackupEntry(directory.Name, directory.LastWriteTimeUtc))
            .ToArray();
    }

    internal async Task<string> RestorePointInTimeWithSafetyBackupAsync(string baseBackupDirectoryName, DateTimeOffset targetTimeUtc, CancellationToken cancellationToken)
    {
        await backupGate.WaitAsync(cancellationToken);
        try
        {
            var safetyBackup = await CreateBackupCoreAsync(cancellationToken, includePhysicalBaseBackup: false);
            try
            {
                await RestorePointInTimeCoreAsync(baseBackupDirectoryName, targetTimeUtc, cancellationToken);
                return safetyBackup;
            }
            catch (Exception recoveryException)
            {
                logger.LogError(recoveryException, "PITR failed; restoring the verified pre-operation safety backup.");
                try
                {
                    await RestoreBackupCoreAsync(Path.GetFileName(safetyBackup), CancellationToken.None);
                    logger.LogWarning("The pre-PITR safety backup was restored after the failed point-in-time recovery.");
                }
                catch (Exception rollbackException)
                {
                    logger.LogCritical(rollbackException, "Automatic rollback to the pre-PITR safety backup failed. The safety backup remains available at {SafetyBackupPath}.", safetyBackup);
                }
                throw;
            }
        }
        finally { backupGate.Release(); }
    }


    private async Task RestorePointInTimeCoreAsync(string baseBackupDirectoryName, DateTimeOffset targetTimeUtc, CancellationToken cancellationToken)
    {
        if (!bool.TryParse(configuration["Arya:Backup:PhysicalBaseBackupEnabled"], out var enabled) || !enabled)
            throw new InvalidOperationException("بازیابی نقطه‌ای در زمان فقط در میزبان ویندوز دارای آرشیو WAL فعال است.");
        if (string.IsNullOrWhiteSpace(baseBackupDirectoryName)
            || !System.Text.RegularExpressions.Regex.IsMatch(baseBackupDirectoryName, @"^arya-base-\d{8}T\d{9}Z$", System.Text.RegularExpressions.RegexOptions.CultureInvariant))
            throw new InvalidDataException("نام نسخه پایه PITR معتبر نیست.");
        if (targetTimeUtc > DateTimeOffset.UtcNow.AddSeconds(-5))
            throw new InvalidDataException("زمان بازیابی باید حداقل پنج ثانیه در گذشته باشد.");

        var backupRoot = Path.Combine(ResolveBackupDirectory(), "PITR");
        var baseBackupPath = Path.GetFullPath(Path.Combine(backupRoot, baseBackupDirectoryName));
        var backupPrefix = Path.GetFullPath(backupRoot) + Path.DirectorySeparatorChar;
        if (!baseBackupPath.StartsWith(backupPrefix, StringComparison.OrdinalIgnoreCase)
            || !File.Exists(Path.Combine(baseBackupPath, "backup_manifest")))
            throw new FileNotFoundException("نسخه پایه PITR پیدا نشد یا manifest آن موجود نیست.", baseBackupDirectoryName);

        var dataDirectory = configuration["Arya:Backup:DataDirectory"];
        if (string.IsNullOrWhiteSpace(dataDirectory))
            dataDirectory = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AryaContractorManagement", "PostgreSQLData");
        dataDirectory = Path.GetFullPath(dataDirectory);
        if (!File.Exists(Path.Combine(dataDirectory, "PG_VERSION")))
            throw new DirectoryNotFoundException("پوشه داده PostgreSQL محلی برای بازیابی نقطه‌ای پیدا نشد.");

        var walArchive = configuration["Arya:Backup:WalArchiveDirectory"];
        if (string.IsNullOrWhiteSpace(walArchive))
            walArchive = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AryaContractorManagement", "WalArchive");
        if (!Directory.Exists(walArchive)) throw new InvalidOperationException("آرشیو WAL پیدا نشد؛ بازیابی نقطه‌ای ممکن نیست.");

        var connectionString = configuration.GetConnectionString("Irp")
            ?? throw new InvalidOperationException("ConnectionStrings:Irp is required for PITR restore.");
        var liveConnection = BuildConnectionString(connectionString);
        var adminConnectionString = configuration["Arya:Backup:AdminConnection"];
        if (string.IsNullOrWhiteSpace(adminConnectionString))
            throw new InvalidOperationException("اتصال مدیریتی PostgreSQL برای نهایی‌کردن WAL و بازیابی PITR در دسترس نیست.");
        var adminConnection = BuildConnectionString(adminConnectionString);
        string archivedWalFile;
        await using (var admin = new NpgsqlConnection(adminConnection.ConnectionString))
        {
            await admin.OpenAsync(cancellationToken);
            await using var switchWal = new NpgsqlCommand("SELECT pg_walfile_name(pg_switch_wal() - 1);", admin);
            archivedWalFile = Convert.ToString(await switchWal.ExecuteScalarAsync(cancellationToken))
                ?? throw new InvalidOperationException("PostgreSQL did not return the WAL segment name.");
        }
        var archiveDeadline = DateTime.UtcNow.AddSeconds(60);
        var archived = false;
        await using (var archiveProbe = new NpgsqlConnection(adminConnection.ConnectionString))
        {
            await archiveProbe.OpenAsync(cancellationToken);
            await using var archiveStatus = new NpgsqlCommand("SELECT COALESCE(last_archived_wal >= @wal_file, false) FROM pg_stat_archiver;", archiveProbe);
            archiveStatus.Parameters.AddWithValue("wal_file", archivedWalFile);
            while (DateTime.UtcNow < archiveDeadline)
            {
                archived = Convert.ToBoolean(await archiveStatus.ExecuteScalarAsync(cancellationToken));
                if (archived && File.Exists(Path.Combine(walArchive, archivedWalFile))) break;
                await Task.Delay(TimeSpan.FromSeconds(1), cancellationToken);
            }
        }
        if (!archived || !File.Exists(Path.Combine(walArchive, archivedWalFile)))
            throw new TimeoutException("PostgreSQL did not finish archiving the latest WAL segment within 60 seconds.");
        var pgCtl = ResolvePostgreSqlToolPath("pg_ctl");
        var pgDump = ResolvePgDumpPath(configuration["Arya:Backup:PgDumpPath"]);
        var pgRestore = ResolvePgRestorePath(configuration["Arya:Backup:PgRestorePath"]);
        var stagingPort = FindAvailableLoopbackPort();
        var stagingDirectory = Path.Combine(Path.GetDirectoryName(dataDirectory)!, "PostgreSQL-PITR-" + Guid.NewGuid().ToString("N"));
        var stagingLog = stagingDirectory + ".log";
        var stagedDump = Path.Combine(ResolveBackupDirectory(), "arya-pitr-" + Guid.NewGuid().ToString("N") + ".dump.partial");
        var stagingStarted = false;

        try
        {
            EnsurePitrStagingSpace(baseBackupPath, stagingDirectory);
            CopyDirectory(baseBackupPath, stagingDirectory);
            // backup_label identifies the WAL segment containing the checkpoint required to start recovery.
            // Replace that local copy with the complete archived segment, then remove only later/stale local segment copies so restore_command supplies the remaining WAL.
            var stagedWalDirectory = Path.Combine(stagingDirectory, "pg_wal");
            var checkpointWalSegment = PreparePitrStagingWal(baseBackupPath, stagedWalDirectory, walArchive);
            logger.LogInformation(
                "Prepared PITR staging WAL. Preserved checkpoint segment {CheckpointWalSegment} from the complete archive and removed other copied WAL segments.",
                checkpointWalSegment);
            var archiveForCommand = walArchive.Replace("'", "''", StringComparison.Ordinal);
            var targetText = targetTimeUtc.UtcDateTime.ToString("yyyy-MM-dd HH:mm:ss.fff+00:00", System.Globalization.CultureInfo.InvariantCulture);
            var restoreCommandLog = Path.Combine(stagingDirectory, "restore-command.log");
            // PostgreSQL 16 requires restore_command in postgresql.conf (or the server command line), not postgresql.auto.conf.
            var restoreCommandSetting =
                "restore_command = 'copy /Y \"" + archiveForCommand + "\\%f\" \"%p\" >>\"" + restoreCommandLog + "\" 2>&1'" + Environment.NewLine;
            await File.AppendAllTextAsync(Path.Combine(stagingDirectory, "postgresql.conf"), restoreCommandSetting, new UTF8Encoding(false), cancellationToken);
            var autoConfigPath = Path.Combine(stagingDirectory, "postgresql.auto.conf");
            if (File.Exists(autoConfigPath))
            {
                var autoConfigLines = File.ReadAllLines(autoConfigPath)
                    .Where(line => !System.Text.RegularExpressions.Regex.IsMatch(
                        line,
                        @"^\s*restore_command\s*=",
                        System.Text.RegularExpressions.RegexOptions.CultureInvariant | System.Text.RegularExpressions.RegexOptions.IgnoreCase));
                await File.WriteAllLinesAsync(autoConfigPath, autoConfigLines, new UTF8Encoding(false), cancellationToken);
            }
            var recoverySettings = Environment.NewLine +
                "recovery_target_time = '" + targetText + "'" + Environment.NewLine +
                "recovery_target_action = 'promote'" + Environment.NewLine +
                "recovery_target_timeline = 'latest'" + Environment.NewLine;
            await File.AppendAllTextAsync(autoConfigPath, recoverySettings, new UTF8Encoding(false), cancellationToken);

            await File.WriteAllTextAsync(Path.Combine(stagingDirectory, "recovery.signal"), string.Empty, cancellationToken);

            stagingStarted = true;
            try
            {
                var restoreCommandValue = "copy /Y \"" + archiveForCommand + "\\%f\" \"%p\" >>\"" + restoreCommandLog + "\" 2>&1";
                var restoreCommandOption = " -c \"restore_command=" + restoreCommandValue.Replace("\"", "\\\"", StringComparison.Ordinal) + "\"";
                var postgresStartupOptions = "-h 127.0.0.1 -p " +
                    stagingPort.ToString(System.Globalization.CultureInfo.InvariantCulture) + restoreCommandOption;
                await RunPostgreSqlToolAsync(pgCtl, new[] { "-D", stagingDirectory, "-l", stagingLog, "-o", postgresStartupOptions, "-w", "start" }, TimeSpan.FromMinutes(3), cancellationToken, captureStandardError: false);
            }
            catch (Exception exception) when (File.Exists(stagingLog))
            {
                var startupLogTail = string.Join(Environment.NewLine, File.ReadLines(stagingLog).TakeLast(100));
                var restoreCommandLogTail = File.Exists(restoreCommandLog)
                    ? string.Join(Environment.NewLine, File.ReadLines(restoreCommandLog).TakeLast(100))
                    : "The restore-command log was not created.";
                var restoreCommandConfig = string.Join(Environment.NewLine,
                    File.ReadLines(Path.Combine(stagingDirectory, "postgresql.conf"))
                        .Where(line => line.Contains("restore_command", StringComparison.OrdinalIgnoreCase)));
                throw new InvalidOperationException(
                    "The temporary PostgreSQL PITR cluster failed to start. Effective staged restore_command line: " +
                    restoreCommandConfig + Environment.NewLine + "Startup log: " + startupLogTail +
                    Environment.NewLine + "WAL restore-command log: " + restoreCommandLogTail,
                    exception);
            }

            logger.LogInformation("PITR temporary cluster started on port {StagingPort}; waiting for recovery target {TargetTimeUtc}.", stagingPort, targetTimeUtc);
            var stagingAdmin = new NpgsqlConnectionStringBuilder(configuration["Arya:Backup:AdminConnection"] ?? liveConnection.ConnectionString)
            { Port = stagingPort, Database = liveConnection.Database, Pooling = false, Timeout = 3, CommandTimeout = 10 };
            var recovered = false;
            Exception? lastRecoveryConnectionException = null;
            string? lastReplayLsn = null;
            string? lastReplayTimestamp = null;
            var nextRecoveryDiagnostic = DateTime.UtcNow;
            // Keep this below the smoke-test HTTP timeout so the caller receives diagnostics instead of canceling this operation first.
            var recoveryDeadline = DateTime.UtcNow.AddMinutes(8);
            while (DateTime.UtcNow < recoveryDeadline)
            {
                cancellationToken.ThrowIfCancellationRequested();
                try
                {
                    await using var probe = new NpgsqlConnection(stagingAdmin.ConnectionString);
                    await probe.OpenAsync(cancellationToken);
                    await using var state = new NpgsqlCommand(
                        "SELECT pg_is_in_recovery(), pg_last_wal_replay_lsn()::text, pg_last_xact_replay_timestamp()::text;",
                        probe);
                    await using var reader = await state.ExecuteReaderAsync(cancellationToken);
                    if (await reader.ReadAsync(cancellationToken))
                    {
                        var inRecovery = reader.GetBoolean(0);
                        lastReplayLsn = reader.IsDBNull(1) ? null : reader.GetString(1);
                        lastReplayTimestamp = reader.IsDBNull(2) ? null : reader.GetString(2);
                        if (!inRecovery) { recovered = true; break; }
                    }
                    lastRecoveryConnectionException = null;
                }
                catch (NpgsqlException exception)
                {
                    lastRecoveryConnectionException = exception;
                }

                if (lastRecoveryConnectionException is not null && File.Exists(stagingLog))
                {
                    var currentStagingLog = File.ReadAllText(stagingLog);
                    if (currentStagingLog.Contains("database system is shut down", StringComparison.OrdinalIgnoreCase))
                    {
                        var restoreLog = File.Exists(restoreCommandLog)
                            ? string.Join(Environment.NewLine, File.ReadLines(restoreCommandLog).TakeLast(100))
                            : "The restore-command log was not created.";
                        var recoveryConfig = File.Exists(Path.Combine(stagingDirectory, "postgresql.conf"))
                            ? string.Join(Environment.NewLine, File.ReadLines(Path.Combine(stagingDirectory, "postgresql.conf")).Where(line => line.Contains("restore_command", StringComparison.OrdinalIgnoreCase)))
                            : "postgresql.conf is unavailable.";
                        throw new InvalidOperationException(
                            "The temporary PostgreSQL PITR server exited before reaching the target. Restore command setting: " +
                            recoveryConfig + Environment.NewLine + "WAL restore-command log: " + restoreLog +
                            Environment.NewLine + "Temporary PostgreSQL log: " +
                            string.Join(Environment.NewLine, File.ReadLines(stagingLog).TakeLast(100)),
                            lastRecoveryConnectionException);
                    }
                }

                if (DateTime.UtcNow >= nextRecoveryDiagnostic)
                {
                    logger.LogInformation(
                        "PITR recovery is still pending. Last replay LSN: {ReplayLsn}; last replay timestamp: {ReplayTimestamp}; last connection error: {ConnectionError}.",
                        lastReplayLsn ?? "unavailable",
                        lastReplayTimestamp ?? "unavailable",
                        lastRecoveryConnectionException?.Message ?? "none");
                    nextRecoveryDiagnostic = DateTime.UtcNow.AddSeconds(30);
                }
                await Task.Delay(TimeSpan.FromSeconds(1), cancellationToken);
            }
            if (!recovered)
            {
                var logTail = File.Exists(stagingLog) ? string.Join(Environment.NewLine, File.ReadLines(stagingLog).TakeLast(80)) : "Temporary PostgreSQL startup log is unavailable.";
                var connectionError = lastRecoveryConnectionException is null
                    ? "No connection exception was recorded."
                    : "Last connection error: " + lastRecoveryConnectionException;
                throw new TimeoutException(
                    "PostgreSQL did not reach the requested PITR target within 8 minutes. " +
                    connectionError + Environment.NewLine +
                    "Last replay LSN: " + (lastReplayLsn ?? "unavailable") +
                    "; last replay timestamp: " + (lastReplayTimestamp ?? "unavailable") +
                    Environment.NewLine + "Temporary PostgreSQL log:" + Environment.NewLine + logTail);
            }

            logger.LogInformation("PITR recovery target reached on temporary cluster {StagingPort}.", stagingPort);
            var stagedConnection = new NpgsqlConnectionStringBuilder(liveConnection.ConnectionString)
            { Port = stagingPort, Pooling = false, Timeout = 15, CommandTimeout = 60 };
            var dumpStart = CreatePgToolStartInfo(pgDump, stagedConnection, stagedDump);
            dumpStart.ArgumentList.Insert(0, "--format=custom");
            dumpStart.ArgumentList.Insert(1, "--no-owner");
            dumpStart.ArgumentList.Insert(2, "--no-privileges");
            logger.LogInformation("PITR exporting the recovered temporary database.");
            await RunPostgreSqlToolAsync(dumpStart, TimeSpan.FromMinutes(45), cancellationToken);
            if (!File.Exists(stagedDump) || new FileInfo(stagedDump).Length <= 0)
                throw new InvalidDataException("نسخه بازیابی‌شده PITR خالی است.");
            logger.LogInformation("PITR temporary database export completed ({DumpBytes} bytes).", new FileInfo(stagedDump).Length);

            NpgsqlConnection.ClearAllPools();
            // وضعیت مرحله D: اعمال نهایی PITR با اتصال مدیریتی و روی همان پایگاه اصلی انجام می‌شود تا مالکیت همه اشیای بازیابی‌شده رعایت شود.
            var primaryRestoreConnection = new NpgsqlConnectionStringBuilder(adminConnection.ConnectionString)
            {
                Database = liveConnection.Database,
                Pooling = false,
                Timeout = 15,
                CommandTimeout = 60
            };
            var restoreStart = CreatePgRestoreStartInfo(pgRestore, primaryRestoreConnection, stagedDump);
            logger.LogInformation("PITR applying the recovered database to the primary database in a single transaction.");
            await RunPostgreSqlToolAsync(restoreStart, TimeSpan.FromMinutes(45), cancellationToken);
            logger.LogInformation("PITR transactional restore completed; verifying primary database tables.");
            await using var live = new NpgsqlConnection(primaryRestoreConnection.ConnectionString);
            await live.OpenAsync(cancellationToken);

            // وضعیت مرحله E: پس از PITR مالکیت اشیای بازیابی‌شده به نقش مهاجرت منتقل و مجوزهای DML نقش runtime بازگردانده می‌شوند.
            await RestoreDatabaseRolesAsync(
                live,
                liveConnection.Username,
                cancellationToken);

            await using var verify = new NpgsqlCommand("SELECT COUNT(*) FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%' AND c.relkind IN ('r','p');", live);
            var tableCount = Convert.ToInt64(await verify.ExecuteScalarAsync(cancellationToken));
            if (tableCount <= 0) throw new InvalidDataException("بازیابی PITR انجام شد اما جدول‌های برنامه قابل تأیید نیستند.");
            logger.LogInformation("PostgreSQL point-in-time recovery completed from {BaseBackup} to {TargetTimeUtc}; {TableCount} user tables verified.", baseBackupDirectoryName, targetTimeUtc, tableCount);
        }
        finally
        {
            if (stagingStarted)
            {
                try { await RunPostgreSqlToolAsync(pgCtl, new[] { "-D", stagingDirectory, "-m", "fast", "-w", "stop" }, TimeSpan.FromMinutes(2), CancellationToken.None, allowNonZeroExit: true); }
                catch (Exception exception) { logger.LogWarning(exception, "Could not stop temporary PITR PostgreSQL cluster {StagingDirectory}.", stagingDirectory); }
            }
            try { if (Directory.Exists(stagingDirectory)) Directory.Delete(stagingDirectory, recursive: true); }
            catch (Exception exception) { logger.LogWarning(exception, "Could not remove temporary PITR directory {StagingDirectory}.", stagingDirectory); }
            try { if (File.Exists(stagingLog)) File.Delete(stagingLog); }
            catch (Exception exception) { logger.LogWarning(exception, "Could not remove temporary PITR log {StagingLog}.", stagingLog); }
            try { if (File.Exists(stagedDump)) File.Delete(stagedDump); }
            catch (Exception exception) { logger.LogWarning(exception, "Could not remove temporary PITR dump {DumpPath}.", stagedDump); }
        }
    }

    internal static string PreparePitrStagingWal(string baseBackupPath, string stagedWalDirectory, string walArchiveDirectory)
    {
        var backupLabelPath = Path.Combine(baseBackupPath, "backup_label");
        if (!File.Exists(backupLabelPath))
            throw new InvalidDataException("The PITR base backup is missing backup_label.");

        var backupLabel = File.ReadAllText(backupLabelPath);
        var checkpointMatch = System.Text.RegularExpressions.Regex.Match(
            backupLabel,
            @"(?m)^START WAL LOCATION:\s*[0-9A-F]+/[0-9A-F]+\s+\(file\s+([0-9A-F]{24})\)\s*$",
            System.Text.RegularExpressions.RegexOptions.CultureInvariant | System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        if (!checkpointMatch.Success)
            throw new InvalidDataException("The PITR backup_label does not contain a valid START WAL LOCATION segment.");

        if (!Directory.Exists(stagedWalDirectory))
            throw new InvalidDataException("The PITR base backup does not contain its pg_wal directory.");
        if (!Directory.Exists(walArchiveDirectory))
            throw new DirectoryNotFoundException("The PostgreSQL WAL archive directory is missing.");

        var checkpointWalSegment = checkpointMatch.Groups[1].Value.ToUpperInvariant();
        var archivedCheckpointPath = Path.Combine(walArchiveDirectory, checkpointWalSegment);
        if (!File.Exists(archivedCheckpointPath))
            throw new FileNotFoundException(
                "The complete checkpoint WAL segment required by backup_label is not present in the WAL archive.",
                archivedCheckpointPath);
        if (new FileInfo(archivedCheckpointPath).Length <= 0)
            throw new InvalidDataException("The archived checkpoint WAL segment is empty.");

        var stagedCheckpointPath = Path.Combine(stagedWalDirectory, checkpointWalSegment);
        File.Copy(archivedCheckpointPath, stagedCheckpointPath, overwrite: true);

        var staleWalSegments = Directory.EnumerateFiles(stagedWalDirectory, "*", SearchOption.TopDirectoryOnly)
            .Where(path => System.Text.RegularExpressions.Regex.IsMatch(
                Path.GetFileName(path),
                @"^[0-9A-F]{24}(?:\.partial)?$",
                System.Text.RegularExpressions.RegexOptions.CultureInvariant | System.Text.RegularExpressions.RegexOptions.IgnoreCase))
            .Where(path => !string.Equals(
                Path.GetFileName(path),
                checkpointWalSegment,
                StringComparison.OrdinalIgnoreCase))
            .ToArray();
        foreach (var staleWalSegment in staleWalSegments)
            File.Delete(staleWalSegment);

        return checkpointWalSegment;
    }

    private static ProcessStartInfo CreatePgToolStartInfo(string executable, NpgsqlConnectionStringBuilder connection, string outputPath)
    {
        var start = new ProcessStartInfo(executable) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardError = true };
        foreach (var argument in new[] { "--no-password", "--host", connection.Host ?? "127.0.0.1", "--port", connection.Port.ToString(System.Globalization.CultureInfo.InvariantCulture), "--username", connection.Username ?? "postgres", "--dbname", connection.Database!, "--file", outputPath }) start.ArgumentList.Add(argument);
        start.Environment["PGPASSWORD"] = connection.Password;
        start.Environment["PGCONNECT_TIMEOUT"] = "15";
        start.Environment["PGAPPNAME"] = "AryaPointInTimeRecovery";
        return start;
    }

    private static ProcessStartInfo CreatePgRestoreStartInfo(string executable, NpgsqlConnectionStringBuilder connection, string dumpPath)
    {
        var start = new ProcessStartInfo(executable) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardError = true };
        foreach (var argument in new[] { "--no-password", "--clean", "--if-exists", "--no-owner", "--no-privileges", "--exit-on-error", "--single-transaction", "--host", connection.Host, "--port", connection.Port.ToString(System.Globalization.CultureInfo.InvariantCulture), "--username", connection.Username, "--dbname", connection.Database!, dumpPath }) start.ArgumentList.Add(argument);
        start.Environment["PGPASSWORD"] = connection.Password;
        start.Environment["PGCONNECT_TIMEOUT"] = "15";
        start.Environment["PGAPPNAME"] = "AryaPointInTimeRestore";
        return start;
    }

    private static int FindAvailableLoopbackPort()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        return ((IPEndPoint)listener.LocalEndpoint).Port;
    }

    private void EnsurePitrStagingSpace(string baseBackupPath, string stagingDirectory)
    {
        var baseBackupBytes = Directory.EnumerateFiles(baseBackupPath, "*", SearchOption.AllDirectories)
            .Sum(path => new FileInfo(path).Length);
        var volumeRoot = Path.GetPathRoot(stagingDirectory);
        if (string.IsNullOrWhiteSpace(volumeRoot)) throw new IOException("The PITR staging volume could not be determined.");
        var minimumFreeSpaceMb = ReadBoundedSetting("Arya:Backup:MinimumFreeSpaceMb", 512, 64, 65536);
        var requiredBytes = baseBackupBytes + (long)minimumFreeSpaceMb * 1024 * 1024;
        var availableBytes = new DriveInfo(volumeRoot).AvailableFreeSpace;
        if (availableBytes < requiredBytes)
            throw new IOException("PITR staging was stopped because the local volume does not have enough free space for a safe temporary restore.");
    }

    private static void CopyDirectory(string source, string destination)
    {
        Directory.CreateDirectory(destination);
        foreach (var file in Directory.EnumerateFiles(source, "*", SearchOption.TopDirectoryOnly))
            File.Copy(file, Path.Combine(destination, Path.GetFileName(file)), overwrite: false);
        foreach (var child in Directory.EnumerateDirectories(source, "*", SearchOption.TopDirectoryOnly))
            CopyDirectory(child, Path.Combine(destination, Path.GetFileName(child)));
    }

    private static async Task RunPostgreSqlToolAsync(string executable, IReadOnlyList<string> arguments, TimeSpan timeout, CancellationToken cancellationToken, bool allowNonZeroExit = false, bool captureStandardError = true)
    {
        var start = new ProcessStartInfo(executable) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardError = captureStandardError };
        foreach (var argument in arguments) start.ArgumentList.Add(argument);
        await RunPostgreSqlToolAsync(start, timeout, cancellationToken, allowNonZeroExit);
    }

    private static async Task RunPostgreSqlToolAsync(ProcessStartInfo start, TimeSpan timeout, CancellationToken cancellationToken, bool allowNonZeroExit = false)
    {
        using var process = new Process { StartInfo = start };
        if (!process.Start()) throw new InvalidOperationException("PostgreSQL utility could not be started: " + Path.GetFileName(start.FileName));
        var errorTask = start.RedirectStandardError ? process.StandardError.ReadToEndAsync() : Task.FromResult(string.Empty);
        using var timeoutSource = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeoutSource.CancelAfter(timeout);
        try { await process.WaitForExitAsync(timeoutSource.Token); }
        catch (OperationCanceledException)
        {
            try { if (!process.HasExited) process.Kill(entireProcessTree: true); } catch { }
            if (cancellationToken.IsCancellationRequested) throw;
            throw new TimeoutException(Path.GetFileName(start.FileName) + " exceeded its time limit.");
        }
        var error = await errorTask;
        if (!allowNonZeroExit && process.ExitCode != 0)
            throw new InvalidOperationException(Path.GetFileName(start.FileName) + " failed with exit code " + process.ExitCode + ". " + error);
    }

    private static string ResolvePostgreSqlToolPath(string toolName)
    {
        var executableName = toolName + (OperatingSystem.IsWindows() ? ".exe" : string.Empty);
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
        throw new FileNotFoundException("PostgreSQL utility was not found: " + executableName, executableName);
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

    // وضعیت مرحله D: بازیابی نسخه پشتیبان با اتصال مدیریتی انجام می‌شود تا مالکیت اشیای مقصد رعایت شود؛ دسترسی DML نقش runtime پس از restore صریحاً بازگردانده می‌شود.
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

        var runtimeConnectionString = configuration.GetConnectionString("Irp")
            ?? throw new InvalidOperationException("ConnectionStrings:Irp is required for restore.");
        var runtimeConnection = BuildConnectionString(runtimeConnectionString);
        if (string.IsNullOrWhiteSpace(runtimeConnection.Database) || string.IsNullOrWhiteSpace(runtimeConnection.Username))
            throw new InvalidOperationException("The runtime PostgreSQL database and username are required for restore.");

        var adminConnectionString = configuration["Arya:Backup:AdminConnection"];
        if (string.IsNullOrWhiteSpace(adminConnectionString))
            throw new InvalidOperationException("Arya:Backup:AdminConnection is required for PostgreSQL restore; runtime credentials are never used for privileged restore operations.");

        var restoreConnection = BuildConnectionString(adminConnectionString);
        restoreConnection.Database = runtimeConnection.Database;
        restoreConnection.Pooling = false;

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
            "--exit-on-error", "--single-transaction", "--host", restoreConnection.Host,
            "--port", restoreConnection.Port.ToString(System.Globalization.CultureInfo.InvariantCulture),
            "--username", restoreConnection.Username, "--dbname", restoreConnection.Database!, backupPath
        })
            start.ArgumentList.Add(argument);
        start.Environment["PGPASSWORD"] = restoreConnection.Password;
        start.Environment["PGCONNECT_TIMEOUT"] = "15";
        start.Environment["PGAPPNAME"] = "AryaVerifiedBackupRestore";
        start.Environment["PGSSLMODE"] = restoreConnection.SslMode switch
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

        await using var restored = new NpgsqlConnection(restoreConnection.ConnectionString);
        await restored.OpenAsync(cancellationToken);

        // وضعیت مرحله E: بازیابی پشتیبان نیز مالکیت Schema و اشیای برنامه را به نقش مستقل مهاجرت می‌دهد.
        await RestoreDatabaseRolesAsync(
            restored,
            runtimeConnection.Username,
            cancellationToken);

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

    // وضعیت مرحله E: pg_restore با حساب مدیریتی اجرا می‌شود؛ پس از بازیابی، مالکیت فقط اشیای برنامه و schemaهای غیرسیستمی به نقش مهاجرت منتقل می‌شود و دسترسی DML runtime بازتنظیم می‌شود.
    private async Task RestoreDatabaseRolesAsync(
        NpgsqlConnection connection,
        string runtimeRoleName,
        CancellationToken cancellationToken)
    {
        var migrationConnectionString = configuration.GetConnectionString("IrpMigrations");
        if (string.IsNullOrWhiteSpace(migrationConnectionString))
            throw new InvalidOperationException("ConnectionStrings:IrpMigrations is required to restore migration ownership.");

        var migrationRoleName = new NpgsqlConnectionStringBuilder(migrationConnectionString).Username;
        if (string.IsNullOrWhiteSpace(migrationRoleName) || string.IsNullOrWhiteSpace(runtimeRoleName))
            throw new InvalidOperationException("Migration and runtime PostgreSQL role names are required after restore.");

        static string QuoteIdentifier(string value) =>
            "\"" + value.Replace("\"", "\"\"", StringComparison.Ordinal) + "\"";

        var quotedMigrationRole = QuoteIdentifier(migrationRoleName);
        var quotedRuntimeRole = QuoteIdentifier(runtimeRoleName);

        var schemas = new List<string>();
        await using (var schemaQuery = new NpgsqlCommand(
            """
            SELECT n.nspname
            FROM pg_catalog.pg_namespace AS n
            WHERE n.nspname NOT IN ('pg_catalog', 'information_schema')
              AND n.nspname NOT LIKE 'pg_toast%'
              AND n.nspname NOT LIKE 'pg_temp_%'
              AND n.nspname NOT LIKE 'pg_toast_temp_%'
              AND NOT EXISTS (
                  SELECT 1
                  FROM pg_catalog.pg_extension AS e
                  WHERE e.extnamespace = n.oid
              )
            ORDER BY n.nspname
            """, connection))
        await using (var schemaReader = await schemaQuery.ExecuteReaderAsync(cancellationToken))
        {
            while (await schemaReader.ReadAsync(cancellationToken))
                schemas.Add(schemaReader.GetString(0));
        }

        foreach (var schema in schemas)
        {
            var quotedSchema = QuoteIdentifier(schema);
            await using (var schemaOwner = new NpgsqlCommand(
                $"ALTER SCHEMA {quotedSchema} OWNER TO {quotedMigrationRole};",
                connection))
            {
                await schemaOwner.ExecuteNonQueryAsync(cancellationToken);
            }

            var relations = new List<(string Name, char Kind)>();
            await using (var relationQuery = new NpgsqlCommand(
                """
                SELECT c.relname, c.relkind
                FROM pg_catalog.pg_class AS c
                WHERE c.relnamespace = (
                    SELECT n.oid
                    FROM pg_catalog.pg_namespace AS n
                    WHERE n.nspname = @schema
                )
                  AND c.relkind IN ('r', 'p', 'v', 'm', 'S', 'f')
                  AND NOT EXISTS (
                      SELECT 1
                      FROM pg_catalog.pg_depend AS d
                      WHERE d.classid = 'pg_catalog.pg_class'::regclass
                        AND d.objid = c.oid
                        AND d.refclassid = 'pg_catalog.pg_extension'::regclass
                        AND d.deptype = 'e'
                  )
                ORDER BY
                    CASE c.relkind
                        WHEN 'p' THEN 0
                        WHEN 'r' THEN 1
                        WHEN 'v' THEN 2
                        WHEN 'm' THEN 3
                        WHEN 'f' THEN 4
                        WHEN 'S' THEN 5
                        ELSE 6
                    END,
                    c.relname
                """, connection))
            {
                relationQuery.Parameters.AddWithValue("schema", schema);
                await using var relationReader = await relationQuery.ExecuteReaderAsync(cancellationToken);
                while (await relationReader.ReadAsync(cancellationToken))
                    relations.Add((relationReader.GetString(0), relationReader.GetValue(1).ToString()![0]));
            }

            foreach (var relation in relations)
            {
                var objectType = relation.Kind switch
                {
                    'r' or 'p' => "TABLE",
                    'v' => "VIEW",
                    'm' => "MATERIALIZED VIEW",
                    'S' => "SEQUENCE",
                    'f' => "FOREIGN TABLE",
                    _ => throw new InvalidOperationException("Unsupported PostgreSQL relation kind during ownership recovery.")
                };
                await using var relationOwner = new NpgsqlCommand(
                    $"ALTER {objectType} {quotedSchema}.{QuoteIdentifier(relation.Name)} OWNER TO {quotedMigrationRole};",
                    connection);
                await relationOwner.ExecuteNonQueryAsync(cancellationToken);
            }

            await using var restoreSchemaAccess = new NpgsqlCommand(
                $"GRANT USAGE ON SCHEMA {quotedSchema} TO {quotedRuntimeRole}; " +
                $"GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA {quotedSchema} TO {quotedRuntimeRole}; " +
                $"GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA {quotedSchema} TO {quotedRuntimeRole}; " +
                $"ALTER DEFAULT PRIVILEGES FOR ROLE {quotedMigrationRole} IN SCHEMA {quotedSchema} " +
                $"GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO {quotedRuntimeRole}; " +
                $"ALTER DEFAULT PRIVILEGES FOR ROLE {quotedMigrationRole} IN SCHEMA {quotedSchema} " +
                $"GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO {quotedRuntimeRole};",
                connection);
            await restoreSchemaAccess.ExecuteNonQueryAsync(cancellationToken);
        }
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

    private async Task<string> CreateBackupCoreAsync(CancellationToken stoppingToken, bool includePhysicalBaseBackup)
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
            if (includePhysicalBaseBackup)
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
            .Where(directory => directory.Exists
                && System.Text.RegularExpressions.Regex.IsMatch(directory.Name, @"^arya-base-\d{8}T\d{9}Z$", System.Text.RegularExpressions.RegexOptions.CultureInvariant)
                && File.Exists(Path.Combine(directory.FullName, "PG_VERSION"))
                && File.Exists(Path.Combine(directory.FullName, "backup_manifest")))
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
        foreach (var argument in new[] { "--no-password", "--format=plain", "--wal-method=stream", "--checkpoint=fast", "--pgdata", partialDirectory, "--host", admin.Host ?? "127.0.0.1", "--port", admin.Port.ToString(System.Globalization.CultureInfo.InvariantCulture), "--username", admin.Username ?? "postgres" })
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
            if (!File.Exists(Path.Combine(partialDirectory, "PG_VERSION")) || !File.Exists(Path.Combine(partialDirectory, "backup_manifest")))
                throw new InvalidDataException("pg_basebackup completed without a valid PostgreSQL base directory and manifest.");
            var pgVerifyBackup = ResolvePostgreSqlToolPath("pg_verifybackup");
            await RunPostgreSqlToolAsync(pgVerifyBackup, new[] { partialDirectory }, TimeSpan.FromMinutes(30), cancellationToken);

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
            .Where(directory => directory.Exists
                && System.Text.RegularExpressions.Regex.IsMatch(directory.Name, @"^arya-base-\d{8}T\d{9}Z$", System.Text.RegularExpressions.RegexOptions.CultureInvariant)
                && File.Exists(Path.Combine(directory.FullName, "PG_VERSION"))
                && File.Exists(Path.Combine(directory.FullName, "backup_manifest")))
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
                    "The encrypted secondary backup destination must be a Windows UNC network share (for example, \\server\\share\\AryaBackups).");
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
internal sealed record PostgreSqlPitrBaseBackupEntry(string DirectoryName, DateTime LastWriteTimeUtc);
