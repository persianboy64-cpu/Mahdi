// وضعیت: مدیر PostgreSQL محلی آریا؛ فقط اجرای pg_ctl -w start خروجی را capture نمی‌کند تا EOF فرایند فرزند مانع startup نشود؛ سایر فرمان‌ها خروجی را capture می‌کنند. تغییر بعدی این بخش نیازمند تأیید مالک پروژه است.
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
    private const string DatabaseName = "arya_local";

    private readonly string _binaryDirectory = Path.Combine(AppContext.BaseDirectory, "PostgreSQL", "pgsql", "bin");
    private readonly string _dataDirectory = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "AryaContractorManagement", "PostgreSQLData");
    private readonly string _credentialsPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "AryaContractorManagement", "Data", "postgres.credentials");

    private LocalCredentials? _credentials;

    public string DataDirectory => _dataDirectory;

    public async Task<string> StartAsync(CancellationToken cancellationToken = default)
    {
        EnsureBinariesExist();
        Directory.CreateDirectory(_dataDirectory);
        Directory.CreateDirectory(Path.GetDirectoryName(_credentialsPath)!);

        _credentials = LoadOrCreateCredentials();

        var clusterInitialization = Stopwatch.StartNew();
        DiagnosticService.Record("postgresql.cluster.initialize.begin");
        await EnsureClusterInitializedAsync(_credentials, cancellationToken);
        DiagnosticService.Record("postgresql.cluster.initialize.completed",
            new { elapsedMs = clusterInitialization.ElapsedMilliseconds });

        var serverStartup = Stopwatch.StartNew();
        DiagnosticService.Record("postgresql.server.start.begin");
        _port = await EnsureServerRunningAsync(cancellationToken);
        DiagnosticService.Record("postgresql.server.start.completed",
            new { elapsedMs = serverStartup.ElapsedMilliseconds, port = _port });

        var databaseSetup = Stopwatch.StartNew();
        DiagnosticService.Record("postgresql.database.setup.begin");
        await EnsureApplicationDatabaseAsync(_credentials, _port, cancellationToken);
        DiagnosticService.Record("postgresql.database.setup.completed",
            new { elapsedMs = databaseSetup.ElapsedMilliseconds, port = _port });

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

    private LocalCredentials LoadOrCreateCredentials()
    {
        if (File.Exists(_credentialsPath))
        {
            var protectedBytes = File.ReadAllBytes(_credentialsPath);
            var clearBytes = ProtectedData.Unprotect(protectedBytes, null, DataProtectionScope.CurrentUser);
            return JsonSerializer.Deserialize<LocalCredentials>(clearBytes)
                ?? throw new InvalidDataException("فایل امن اعتبارنامه PostgreSQL قابل خواندن نیست.");
        }

        var credentials = new LocalCredentials(
            Convert.ToHexString(RandomNumberGenerator.GetBytes(32)),
            Convert.ToHexString(RandomNumberGenerator.GetBytes(32)));
        var bytes = JsonSerializer.SerializeToUtf8Bytes(credentials);
        var protectedData = ProtectedData.Protect(bytes, null, DataProtectionScope.CurrentUser);
        File.WriteAllBytes(_credentialsPath, protectedData);
        File.SetAttributes(_credentialsPath, File.GetAttributes(_credentialsPath) | FileAttributes.Hidden);
        return credentials;
    }

    private async Task EnsureClusterInitializedAsync(
        LocalCredentials credentials, CancellationToken cancellationToken)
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
    private async Task<int> EnsureServerRunningAsync(CancellationToken cancellationToken)
    {
        var pgCtl = Path.Combine(_binaryDirectory, "pg_ctl.exe");
        var statusTimer = Stopwatch.StartNew();
        DiagnosticService.Record("postgresql.server.pg_ctl.status.begin");
        var status = await RunProcessAsync(
            pgCtl,
            new[] { "-D", _dataDirectory, "status" },
            TimeSpan.FromSeconds(20),
            allowNonZeroExit: true,
            cancellationToken);
        DiagnosticService.Record("postgresql.server.pg_ctl.status.completed",
            new { exitCode = status.ExitCode, elapsedMs = statusTimer.ElapsedMilliseconds });

        if (status.ExitCode == 0)
            return ReadRunningPort() ?? PreferredPort;

        for (var candidate = PreferredPort; candidate <= MaximumPort; candidate++)
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (!IsPortAvailable(candidate)) continue;

            var startTimer = Stopwatch.StartNew();
            DiagnosticService.Record("postgresql.server.pg_ctl.start.begin", new { port = candidate });
            var start = await RunProcessAsync(
                pgCtl,
                new[]
                {
                    "-D", _dataDirectory,
                    "-l", Path.Combine(_dataDirectory, "server-startup.log"),
                    "-o", $"-p {candidate} -h 127.0.0.1",
                    "-w", "start"
                },
                TimeSpan.FromMinutes(2),
                allowNonZeroExit: true,
                cancellationToken,
                captureOutput: false);
            DiagnosticService.Record("postgresql.server.pg_ctl.start.completed",
                new { port = candidate, exitCode = start.ExitCode, elapsedMs = startTimer.ElapsedMilliseconds });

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

            var details = string.Join(Environment.NewLine,
                new[] { start.StandardOutput, start.StandardError }.Where(x => !string.IsNullOrWhiteSpace(x)));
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
        LocalCredentials credentials, int port, CancellationToken cancellationToken)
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

        await using (var roleExists = new NpgsqlCommand(
            "SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'arya_app');", connection))
        {
            var exists = Convert.ToBoolean(await roleExists.ExecuteScalarAsync(cancellationToken));
            var passwordLiteral = "'" + credentials.AppPassword.Replace("'", "''", StringComparison.Ordinal) + "'";
            await using var roleCommand = new NpgsqlCommand(
                exists
                    ? $"ALTER ROLE arya_app WITH LOGIN PASSWORD {passwordLiteral};"
                    : $"CREATE ROLE arya_app LOGIN PASSWORD {passwordLiteral};",
                connection);
            await roleCommand.ExecuteNonQueryAsync(cancellationToken);
        }

        await using (var databaseExists = new NpgsqlCommand(
            "SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'arya_local');", connection))
        {
            var exists = Convert.ToBoolean(await databaseExists.ExecuteScalarAsync(cancellationToken));
            await using var databaseCommand = new NpgsqlCommand(
                exists
                    ? "ALTER DATABASE arya_local OWNER TO arya_app;"
                    : "CREATE DATABASE arya_local OWNER arya_app;",
                connection);
            await databaseCommand.ExecuteNonQueryAsync(cancellationToken);
        }

        var appBuilder = new NpgsqlConnectionStringBuilder(adminBuilder.ConnectionString)
        {
            Database = DatabaseName
        };
        await using var appConnection = new NpgsqlConnection(appBuilder.ConnectionString);
        await appConnection.OpenAsync(cancellationToken);
        await using var grant = new NpgsqlCommand(
            "GRANT ALL ON SCHEMA public TO arya_app; ALTER SCHEMA public OWNER TO arya_app;",
            appConnection);
        await grant.ExecuteNonQueryAsync(cancellationToken);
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

        var isPgCtl = Path.GetFileName(executable).Equals("pg_ctl.exe", StringComparison.OrdinalIgnoreCase);
        var stdoutTask = captureOutput
            ? process.StandardOutput.ReadToEndAsync(cancellationToken)
            : Task.FromResult(string.Empty);
        var stderrTask = captureOutput
            ? process.StandardError.ReadToEndAsync(cancellationToken)
            : Task.FromResult(string.Empty);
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

        if (isPgCtl)
            DiagnosticService.Record("postgresql.server.pg_ctl.process.exited",
                new { exitCode = process.ExitCode, stdoutReadCompleted = stdoutTask.IsCompleted, stderrReadCompleted = stderrTask.IsCompleted });

        var stdout = await stdoutTask;
        var stderr = await stderrTask;
        if (isPgCtl)
            DiagnosticService.Record("postgresql.server.pg_ctl.output-drain.completed",
                new { stdoutLength = stdout.Length, stderrLength = stderr.Length });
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

    private sealed record LocalCredentials(string AdminPassword, string AppPassword);
    private sealed record ProcessResult(int ExitCode, string StandardOutput, string StandardError);
}
