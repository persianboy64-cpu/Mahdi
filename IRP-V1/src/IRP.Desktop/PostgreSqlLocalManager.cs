// وضعیت مرحله E: اعتبارنامه مختص نصب با DPAPI و نقش برنامه PostgreSQL بدون مجوزهای مدیریتی خوشه؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
// وضعیت مرحله A: راه‌اندازی pg_ctl بدون pipe خروجیِ موروثی از پردازش PostgreSQL انجام می‌شود تا انتظار EOF متوقف‌کننده نشود؛ لاگ راه‌اندازی در فایل محلی حفظ می‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است.
using System.Diagnostics;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Npgsql;

namespace AryaContractorManagement;

internal sealed class PostgreSqlLocalManager
{
    private const int PreferredPort = 54329;
    private const int MaximumPort = 54379;
    private int _port = PreferredPort;
    private const string AdminRole = "postgres";
    private const string AppRole = "arya_app";
    private const string MigrationRole = "arya_migrator";
    private const string DatabaseName = "arya_local";

    private readonly string _binaryDirectory = Path.Combine(AppContext.BaseDirectory, "PostgreSQL", "pgsql", "bin");
    private readonly string _dataDirectory = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "AryaContractorManagement", "PostgreSQLData");
    private readonly string _credentialsPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "AryaContractorManagement", "Data", "postgres.credentials");

    private LocalPostgreSqlCredentials? _credentials;

    public string DataDirectory => _dataDirectory;
    public string BinaryDirectory => _binaryDirectory;

    public string WalArchiveDirectory => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "AryaContractorManagement", "WalArchive");

    /* وضعیت مرحله D: رشته اتصال مدیریتی فقط از اعتبارنامه محافظت‌شده DPAPI در حافظه ساخته و فقط به پردازش فرزند API تحویل می‌شود؛ در فایل تنظیمات ذخیره نمی‌شود. */
    /* وضعیت مرحله E: هویت مهاجرت EF از نقش اجرایی جداست و اعتبارنامه آن فقط از DPAPI همان نصب خوانده می‌شود. */
    public string MigrationConnectionString
    {
        get
        {
            if (_credentials is null || _port <= 0)
                throw new InvalidOperationException("اعتبارنامه مهاجرت PostgreSQL پیش از راه‌اندازی کامل در دسترس نیست.");

            return new NpgsqlConnectionStringBuilder
            {
                Host = "127.0.0.1",
                Port = _port,
                Database = DatabaseName,
                Username = MigrationRole,
                Password = _credentials.MigrationPassword
                    ?? throw new InvalidOperationException("اعتبارنامه مهاجرت PostgreSQL موجود نیست."),
                Pooling = false,
                Timeout = 15,
                CommandTimeout = 60,
                ApplicationName = "AryaLocalApiMigration"
            }.ConnectionString;
        }
    }

    public string AdminConnectionString
    {
        get
        {
            if (_credentials is null || _port <= 0)
                throw new InvalidOperationException("اعتبارنامه مدیریتی PostgreSQL پیش از راه‌اندازی کامل در دسترس نیست.");

            return new NpgsqlConnectionStringBuilder
            {
                Host = "127.0.0.1",
                Port = _port,
                Database = "postgres",
                Username = AdminRole,
                Password = _credentials.AdminPassword,
                Pooling = false,
                Timeout = 15,
                CommandTimeout = 30,
                ApplicationName = "AryaLocalApiBackupAdmin"
            }.ConnectionString;
        }
    }

    public async Task<string> StartAsync(CancellationToken cancellationToken = default)
    {
        DiagnosticService.Record("postgresql.start.begin", new { dataDirectory = _dataDirectory, binaryDirectory = _binaryDirectory });
        EnsureBinariesExist();
        DiagnosticService.Record("postgresql.start.binaries.ready");
        Directory.CreateDirectory(_dataDirectory);
        Directory.CreateDirectory(Path.GetDirectoryName(_credentialsPath)!);

        _credentials = PostgreSqlCredentialStore.LoadOrCreate(_credentialsPath);
        DiagnosticService.Record("postgresql.start.credentials.ready");
        await EnsureClusterInitializedAsync(_credentials, cancellationToken);
        DiagnosticService.Record("postgresql.start.cluster.ready");
        var walConfigurationChanged = await EnsureWalArchivingConfiguredAsync(cancellationToken);
        _port = await EnsureServerRunningAsync(cancellationToken, walConfigurationChanged);
        DiagnosticService.Record("postgresql.start.server.ready", new { port = _port });
        await EnsureApplicationDatabaseAsync(_credentials, _port, cancellationToken);
        DiagnosticService.Record("postgresql.start.database.ready", new { port = _port, database = DatabaseName });

        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = "127.0.0.1",
            Port = _port,
            Database = DatabaseName,
            Username = AppRole,
            Password = _credentials.AppPassword,
            Pooling = true,
            Timeout = 15,
            CommandTimeout = 30,
            ApplicationName = "AryaLocalApi"
        };
        DiagnosticService.Record("postgresql.start.completed", new { port = _port, database = DatabaseName });
        return builder.ConnectionString;
    }

    public async Task StopAsync(CancellationToken cancellationToken = default)
    {
        var pgCtl = Path.Combine(_binaryDirectory, "pg_ctl.exe");
        if (!File.Exists(pgCtl) || !File.Exists(Path.Combine(_dataDirectory, "PG_VERSION")))
            return;

        var status = await RunProcessAsync(
            pgCtl,
            new[] { "-D", _dataDirectory, "status" },
            TimeSpan.FromSeconds(20),
            allowNonZeroExit: true,
            cancellationToken);

        if (status.ExitCode != 0) return;

        await RunProcessAsync(
            pgCtl,
            new[] { "-D", _dataDirectory, "-m", "fast", "-w", "stop" },
            TimeSpan.FromSeconds(60),
            allowNonZeroExit: false,
            cancellationToken);
    }

    private void EnsureBinariesExist()
    {
        foreach (var executable in new[] { "initdb.exe", "pg_ctl.exe", "postgres.exe", "psql.exe" })
        {
            var path = Path.Combine(_binaryDirectory, executable);
            if (!File.Exists(path))
                throw new FileNotFoundException(
                    "بسته PostgreSQL محلی در نصب آریا کامل نیست. فایل موردنیاز: " + executable, path);
        }
    }

    /* وضعیت مرحله E: گذرواژه مدیر اولیه نیز تصادفیِ مختص نصب است و فقط به‌صورت DPAPI در فایل اعتبارنامه محلی نگهداری می‌شود. */
    public string InitialAdminPassword => _credentials?.ApplicationAdminPassword
        ?? throw new InvalidOperationException("اعتبارنامه مدیر اولیه PostgreSQL هنوز آماده نیست.");

    private async Task EnsureClusterInitializedAsync(
        LocalPostgreSqlCredentials credentials, CancellationToken cancellationToken)
    {
        var versionFile = Path.Combine(_dataDirectory, "PG_VERSION");
        if (File.Exists(versionFile)) return;

        if (Directory.EnumerateFileSystemEntries(_dataDirectory).Any())
            throw new InvalidOperationException(
                "پوشه داده PostgreSQL ناقص است؛ برای جلوگیری از حذف داده، مقداردهی اولیه خودکار متوقف شد.");

        var passwordFile = Path.Combine(
            Path.GetTempPath(), "arya-pg-init-" + Guid.NewGuid().ToString("N") + ".txt");
        try
        {
            await File.WriteAllTextAsync(passwordFile, credentials.AdminPassword, new UTF8Encoding(false), cancellationToken);
            File.SetAttributes(passwordFile, FileAttributes.Hidden);
            await RunProcessAsync(
                Path.Combine(_binaryDirectory, "initdb.exe"),
                new[]
                {
                    "-D", _dataDirectory,
                    "-U", AdminRole,
                    "--encoding=UTF8",
                    "--auth=scram-sha-256",
                    "--pwfile", passwordFile
                },
                TimeSpan.FromMinutes(3),
                allowNonZeroExit: false,
                cancellationToken);

            var configuration = Path.Combine(_dataDirectory, "postgresql.conf");
            await File.AppendAllTextAsync(configuration, Environment.NewLine + """
                listen_addresses = '127.0.0.1'
                port = 54329
                max_connections = 100
                password_encryption = 'scram-sha-256'
                logging_collector = on
                log_directory = 'log'
                log_filename = 'postgresql-%Y-%m-%d_%H%M%S.log'
                """, new UTF8Encoding(false), cancellationToken);
            Directory.CreateDirectory(Path.Combine(_dataDirectory, "log"));

            var hba = Path.Combine(_dataDirectory, "pg_hba.conf");
            await File.AppendAllTextAsync(hba,
                Environment.NewLine + "host all all 127.0.0.1/32 scram-sha-256" + Environment.NewLine,
                new UTF8Encoding(false), cancellationToken);
        }
        finally
        {
            try { if (File.Exists(passwordFile)) File.Delete(passwordFile); }
            catch { }
        }
    }

    /* وضعیت: PostgreSQL محلی در صورت اشغال پورت پیش‌فرض، یک پورت آزاد loopback انتخاب می‌کند؛ هیچ سرویس یا پایگاه‌داده دیگری متوقف/استفاده نمی‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است. */
    private async Task<bool> EnsureWalArchivingConfiguredAsync(CancellationToken cancellationToken)
    {
        var archiveDirectory = WalArchiveDirectory;
        Directory.CreateDirectory(archiveDirectory);
        var configuration = Path.Combine(_dataDirectory, "postgresql.conf");
        var safeArchiveDirectory = archiveDirectory.Replace("'", "''", StringComparison.Ordinal);
        const string marker = "# ARYA_WAL_ARCHIVING_V2";
        var existing = await File.ReadAllTextAsync(configuration, cancellationToken);
        var configurationChanged = !existing.Contains(marker, StringComparison.Ordinal);
        if (configurationChanged)
        {
            var walSettings = Environment.NewLine + marker + Environment.NewLine +
                "wal_level = replica" + Environment.NewLine +
                "archive_mode = on" + Environment.NewLine +
                "archive_timeout = 300" + Environment.NewLine +
                $"""archive_command = 'copy /Y "%p" "{safeArchiveDirectory}\%f" >NUL'""" + Environment.NewLine;
            await File.AppendAllTextAsync(configuration, walSettings, new UTF8Encoding(false), cancellationToken);
        }

        var hba = Path.Combine(_dataDirectory, "pg_hba.conf");
        var hbaText = await File.ReadAllTextAsync(hba, cancellationToken);
        const string replicationRule = "host replication postgres 127.0.0.1/32 scram-sha-256";
        var hbaChanged = !hbaText.Contains(replicationRule, StringComparison.OrdinalIgnoreCase);
        if (hbaChanged)
            await File.AppendAllTextAsync(hba, Environment.NewLine + replicationRule + Environment.NewLine, new UTF8Encoding(false), cancellationToken);
        DiagnosticService.Record("postgresql.wal_archiving.configured", new { archiveDirectory, configurationChanged, hbaChanged });
        return configurationChanged || hbaChanged;
    }
    /* وضعیت مرحله D: تنظیمات archive_mode پس از فعال‌سازی با restart کنترل‌شده اعمال می‌شوند. */
    private async Task<int> EnsureServerRunningAsync(CancellationToken cancellationToken, bool restartForWalConfiguration = false)
    {
        var pgCtl = Path.Combine(_binaryDirectory, "pg_ctl.exe");
        var status = await RunProcessAsync(
            pgCtl,
            new[] { "-D", _dataDirectory, "status" },
            TimeSpan.FromSeconds(20),
            allowNonZeroExit: true,
            cancellationToken);

        if (status.ExitCode == 0)
        {
            var runningPort = ReadRunningPort() ?? PreferredPort;
            if (restartForWalConfiguration)
            {
                var restartLogPath = Path.Combine(_dataDirectory, "server-startup.log");
                await RunProcessAsync(pgCtl,
                    new[] { "-D", _dataDirectory, "-l", restartLogPath, "-o", "-p " + runningPort + " -h 127.0.0.1", "-w", "restart" },
                    TimeSpan.FromMinutes(2), false, cancellationToken);
                DiagnosticService.Record("postgresql.wal_archiving.restart.completed", new { port = runningPort });
            }
            return runningPort;
        }

        for (var candidate = PreferredPort; candidate <= MaximumPort; candidate++)
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (!IsPortAvailable(candidate)) continue;

            var startupLogPath = Path.Combine(_dataDirectory, "server-startup.log");
            var start = await RunProcessAsync(
                pgCtl,
                new[]
                {
                    "-D", _dataDirectory,
                    "-l", startupLogPath,
                    "-o", $"-p {candidate} -h 127.0.0.1",
                    "-w", "start"
                },
                TimeSpan.FromMinutes(2),
                allowNonZeroExit: true,
                cancellationToken: cancellationToken,
                captureOutput: false);

            if (start.ExitCode == 0)
                return candidate;

            var retryStatus = await RunProcessAsync(
                pgCtl,
                new[] { "-D", _dataDirectory, "status" },
                TimeSpan.FromSeconds(20),
                allowNonZeroExit: true,
                cancellationToken);
            if (retryStatus.ExitCode == 0)
                return ReadRunningPort() ?? candidate;

            // اگر پورت در فاصله بررسی تا bind توسط سرویس دیگری گرفته شده باشد،
            // فقط پورت بعدی امتحان می‌شود؛ خطاهای دیگر بدون پنهان‌سازی گزارش می‌شوند.
            if (!IsPortAvailable(candidate)) continue;

            var startupLog = File.Exists(startupLogPath) ? File.ReadAllText(startupLogPath) : string.Empty;
            var details = string.Join(Environment.NewLine,
                new[] { start.StandardOutput, start.StandardError, startupLog }.Where(x => !string.IsNullOrWhiteSpace(x)));
            throw new InvalidOperationException(
                "راه‌اندازی PostgreSQL محلی آریا ناموفق بود." + Environment.NewLine + details);
        }

        throw new InvalidOperationException(
            $"هیچ پورت آزادی در بازه {PreferredPort} تا {MaximumPort} برای PostgreSQL محلی آریا پیدا نشد. " +
            "سرویس‌های دیگر را بررسی کنید؛ آریا هیچ پردازشی را متوقف نمی‌کند.");
    }

    private static bool IsPortAvailable(int port)
    {
        using var listener = new TcpListener(IPAddress.Loopback, port);
        try
        {
            listener.Start();
            return true;
        }
        catch (SocketException)
        {
            return false;
        }
        finally
        {
            try { listener.Stop(); }
            catch { }
        }
    }

    private int? ReadRunningPort()
    {
        try
        {
            var pidFile = Path.Combine(_dataDirectory, "postmaster.pid");
            var lines = File.ReadAllLines(pidFile);
            return lines.Length > 3 && int.TryParse(lines[3], out var port)
                ? port
                : null;
        }
        catch
        {
            return null;
        }
    }

    /* وضعیت: تشخیص مالک پورت PostgreSQL با خواندن غیرهمزمان stdout و پایان‌خط صحیح؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
    private static string? DescribePortOwner(int port)
    {
        IPEndPoint[] listeners;
        try
        {
            listeners = IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpListeners();
        }
        catch
        {
            return null;
        }

        if (!listeners.Any(endpoint => endpoint.Port == port))
            return null;

        try
        {
            var netstatPath = Path.Combine(Environment.SystemDirectory, "netstat.exe");
            var start = new ProcessStartInfo(netstatPath, "-ano -p tcp")
            {
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true
            };
            using var process = Process.Start(start);
            if (process is not null)
            {
                // Begin draining stdout before waiting, preventing a full redirected pipe from deadlocking netstat.
                var outputTask = process.StandardOutput.ReadToEndAsync();
                if (process.WaitForExit(3000))
                {
                    var output = outputTask.GetAwaiter().GetResult();
                    foreach (var line in output.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries))
                    {
                        var columns = line.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
                        if (columns.Length < 5 ||
                            !columns[0].Equals("TCP", StringComparison.OrdinalIgnoreCase) ||
                            !columns[1].EndsWith(":" + port, StringComparison.OrdinalIgnoreCase) ||
                            !columns[3].Equals("LISTENING", StringComparison.OrdinalIgnoreCase) ||
                            !int.TryParse(columns[4], out var processId))
                            continue;

                        try
                        {
                            using var owner = Process.GetProcessById(processId);
                            return owner.ProcessName + " (PID " + processId + ")";
                        }
                        catch
                        {
                            return "پردازش با شناسه " + processId;
                        }
                    }
                }
            }
        }
        catch
        {
            // تشخیص نام پردازش اختیاری است؛ وجود listener همچنان باید به خطای روشن منجر شود.
        }

        return "فرایند دیگری (نام پردازش قابل تشخیص نیست)";
    }

    private static async Task EnsureApplicationDatabaseAsync(
        LocalPostgreSqlCredentials credentials, int port, CancellationToken cancellationToken)
    {
        var adminBuilder = new NpgsqlConnectionStringBuilder
        {
            Host = "127.0.0.1",
            Port = port,
            Database = "postgres",
            Username = AdminRole,
            Password = credentials.AdminPassword,
            Pooling = false,
            Timeout = 15
        };

        await using var connection = new NpgsqlConnection(adminBuilder.ConnectionString);
        await connection.OpenAsync(cancellationToken);

        await EnsureRoleAsync(connection, AppRole, credentials.AppPassword, cancellationToken);
        await EnsureRoleAsync(
            connection,
            MigrationRole,
            credentials.MigrationPassword ?? throw new InvalidOperationException("اعتبارنامه نقش مهاجرت PostgreSQL موجود نیست."),
            cancellationToken);

        await using (var databaseExists = new NpgsqlCommand(
            "SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'arya_local');", connection))
        {
            var exists = Convert.ToBoolean(await databaseExists.ExecuteScalarAsync(cancellationToken));
            await using var databaseCommand = new NpgsqlCommand(
                exists
                    ? "ALTER DATABASE arya_local OWNER TO arya_migrator;"
                    : "CREATE DATABASE arya_local OWNER arya_migrator;",
                connection);
            await databaseCommand.ExecuteNonQueryAsync(cancellationToken);
        }

        var migrationBuilder = new NpgsqlConnectionStringBuilder(adminBuilder.ConnectionString)
        {
            Database = DatabaseName
        };
        await using var migrationConnection = new NpgsqlConnection(migrationBuilder.ConnectionString);
        await migrationConnection.OpenAsync(cancellationToken);
        await using var ownership = new NpgsqlCommand(
            """
            REASSIGN OWNED BY arya_app TO arya_migrator;
            ALTER SCHEMA public OWNER TO arya_migrator;
            REVOKE ALL ON DATABASE arya_local FROM PUBLIC;
            GRANT CONNECT, TEMPORARY ON DATABASE arya_local TO arya_app;
            GRANT CONNECT ON DATABASE arya_local TO arya_migrator;
            REVOKE CREATE ON SCHEMA public FROM PUBLIC;
            GRANT USAGE ON SCHEMA public TO arya_app;
            GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO arya_app;
            GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO arya_app;
            ALTER DEFAULT PRIVILEGES FOR ROLE arya_migrator IN SCHEMA public
                GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO arya_app;
            ALTER DEFAULT PRIVILEGES FOR ROLE arya_migrator IN SCHEMA public
                GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO arya_app;
            """,
            migrationConnection);
        await ownership.ExecuteNonQueryAsync(cancellationToken);
    }

    private static async Task EnsureRoleAsync(
        NpgsqlConnection connection,
        string roleName,
        string password,
        CancellationToken cancellationToken)
    {
        if (roleName is not (AppRole or MigrationRole))
            throw new InvalidOperationException("نام نقش PostgreSQL مجاز نیست.");
        var exists = false;
        await using (var roleExists = new NpgsqlCommand(
            "SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = @role_name);", connection))
        {
            roleExists.Parameters.AddWithValue("role_name", roleName);
            exists = Convert.ToBoolean(await roleExists.ExecuteScalarAsync(cancellationToken));
        }

        var passwordLiteral = "'" + password.Replace("'", "''", StringComparison.Ordinal) + "'";
        await using var roleCommand = new NpgsqlCommand(
            exists
                ? $"ALTER ROLE \"{roleName}\" WITH LOGIN PASSWORD {passwordLiteral} NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;"
                : $"CREATE ROLE \"{roleName}\" LOGIN PASSWORD {passwordLiteral} NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;",
            connection);
        await roleCommand.ExecuteNonQueryAsync(cancellationToken);
    }
    }

    private static async Task<ProcessResult> RunProcessAsync(
        string executable,
        IReadOnlyList<string> arguments,
        TimeSpan timeout,
        bool allowNonZeroExit,
        CancellationToken cancellationToken,
        bool captureOutput = true)
    {
        var start = new ProcessStartInfo(executable)
        {
            WorkingDirectory = Path.GetDirectoryName(executable)!,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = captureOutput,
            RedirectStandardError = captureOutput
        };
        foreach (var argument in arguments) start.ArgumentList.Add(argument);

        using var process = new Process { StartInfo = start };
        if (!process.Start())
            throw new InvalidOperationException("اجرای ابزار PostgreSQL ناموفق بود: " + Path.GetFileName(executable));

        var stdoutTask = captureOutput ? process.StandardOutput.ReadToEndAsync(cancellationToken) : null;
        var stderrTask = captureOutput ? process.StandardError.ReadToEndAsync(cancellationToken) : null;
        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeoutCts.CancelAfter(timeout);

        try
        {
            await process.WaitForExitAsync(timeoutCts.Token);
        }
        catch (OperationCanceledException)
        {
            try { if (!process.HasExited) process.Kill(entireProcessTree: true); }
            catch { }
            throw new TimeoutException("اجرای ابزار PostgreSQL از مهلت مجاز عبور کرد: " + Path.GetFileName(executable));
        }

        var stdout = stdoutTask is null ? string.Empty : await stdoutTask;
        var stderr = stderrTask is null ? string.Empty : await stderrTask;
        var result = new ProcessResult(process.ExitCode, stdout, stderr);
        if (!allowNonZeroExit && result.ExitCode != 0)
        {
            var details = string.Join(Environment.NewLine, new[] { stdout, stderr }.Where(x => !string.IsNullOrWhiteSpace(x)));
            throw new InvalidOperationException(
                "ابزار PostgreSQL با کد " + result.ExitCode + " متوقف شد: " + Path.GetFileName(executable) +
                Environment.NewLine + details);
        }
        return result;
    }

    private sealed record ProcessResult(int ExitCode, string StandardOutput, string StandardError);
}
