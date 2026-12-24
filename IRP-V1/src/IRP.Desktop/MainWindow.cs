// وضعیت: میزبان اصلی پنجره آریا؛ مسئول هماهنگی راه‌اندازی و نمایش است. منطق به‌روزرسان، WebView، چرخه‌عمر و عیب‌یابی در فایل‌های partial مستقل نگهداری می‌شوند.
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Diagnostics;
using System.IO.Compression;
using System.Net;
using System.Net.NetworkInformation;
using System.Reflection;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text;
using System.IO.Pipes;

namespace AryaContractorManagement;

public sealed partial class MainWindow : Form
{
    private readonly WebView2 _web = new() { Dock = DockStyle.Fill };
    // وضعیت: وضعیت و فرمان‌های پوسته ویندوز فقط از نوار HTML مبتنی بر Modern Controls 2 عبور می‌کنند؛ تغییر این بخش نیازمند تأیید است.
    private readonly UiText _status;
    private readonly UiText _updateDetails;
    private readonly UiButton _cancelUpdate;
    private readonly UiButton _stopUpdate;
    private readonly UiButton _rollbackUpdate;
    private readonly UiButton _diagnosticsButton;
    private readonly UiProgress _updateProgress;
    private Action? _cancelDownload;
    private readonly System.Windows.Forms.Timer _updateTimer = new() { Interval = 30000 };
    private UpdatePreferences _updatePreferences = new();
    private DateTime _nextAutomaticCheckAt = DateTime.MinValue;
    private bool _pendingUpdateReady;
    private TaskCompletionSource<bool>? _updatePreparationCompletion;
    private int _updatePreparationRunning;
    private const string UpdatePreparationPipeName = "Arya.Update.Prepare";
    private readonly string _dataDirectory = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "AryaContractorManagement", "Data");
    private Process? _server;
    private readonly PostgreSqlLocalManager _postgres = new();
    private bool _updateCheckRunning;
    private int _webRecoveryAttempts;
    private const string LocalUrl = "http://127.0.0.1:5187";
    private const string UpdateManifestUrl = "https://github.com/persianboy64-cpu/Mahdi/releases/latest/download/arya-update.json";
    private static readonly HttpClient UpdateHttp = new() { Timeout = TimeSpan.FromMinutes(30) };
    private readonly bool _lanMode = Environment.GetCommandLineArgs().Any(x => string.Equals(x, "--lan", StringComparison.OrdinalIgnoreCase));

    public MainWindow()
    {
        _status = new UiText("در حال راه‌اندازی نسخه آفلاین آریا...", UpdateDesktopStatusBar);
        _updateDetails = new UiText("", UpdateDesktopStatusBar);
        _cancelUpdate = new UiButton(UpdateDesktopStatusBar, visible: false);
        _stopUpdate = new UiButton(UpdateDesktopStatusBar, visible: false);
        _rollbackUpdate = new UiButton(UpdateDesktopStatusBar, visible: false);
        _diagnosticsButton = new UiButton(UpdateDesktopStatusBar, visible: true);
        _updateProgress = new UiProgress(UpdateDesktopStatusBar);

        Text = "سامانه هوشمند مدیریت پیمانکار آریا";
        WindowState = FormWindowState.Maximized;
        MinimumSize = new Size(1024, 700);
        StartPosition = FormStartPosition.CenterScreen;
        RightToLeft = RightToLeft.Yes;
        BackColor = Color.FromArgb(16, 28, 51);
        Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath) ?? SystemIcons.Application;

        Controls.Add(_web);
        _updateTimer.Tick += async (_, _) => await RunScheduledUpdateCheckAsync();
        Load += async (_, _) => { DiagnosticService.Record("window.load"); await InitializeOfflineAsync(); };
        FormClosed += async (_, _) => { _updateTimer.Stop(); await StopLocalServerAsync(); };
        _ = ListenForUpdatePreparationAsync();
    }

    private async Task InitializeOfflineAsync()
    {
        try
        {
            DiagnosticService.Record("startup.begin", new { baseDirectory = AppContext.BaseDirectory, lanMode = _lanMode });
            Directory.CreateDirectory(_dataDirectory);
            UpdateRollbackButton();
            if (Directory.Exists(RollbackDirectory)) PrepareRollbackLauncher();
            _updatePreferences = LoadUpdatePreferences();
            _nextAutomaticCheckAt = DateTime.Now.AddSeconds(15);
            var serverDirectory = Path.Combine(AppContext.BaseDirectory, "LocalServer");
            var serverExe = Path.Combine(serverDirectory, "IRP.Api.exe");
            if (!File.Exists(serverExe))
                throw new FileNotFoundException("فایل سرویس محلی در بسته نصب پیدا نشد.", serverExe);

            _status.Text = "در حال راه‌اندازی PostgreSQL محلی آریا...";
            var postgresConnectionString = await _postgres.StartAsync();
            DiagnosticService.Record("postgresql.local.ready", new { dataDirectory = _postgres.DataDirectory, lanMode = _lanMode });
            var start = new ProcessStartInfo(serverExe)
            {
                WorkingDirectory = serverDirectory,
                UseShellExecute = false,
                CreateNoWindow = true,                WindowStyle = ProcessWindowStyle.Hidden,
                RedirectStandardOutput = true,
                RedirectStandardError = true
            };
            start.Environment["ASPNETCORE_URLS"] = _lanMode ? "http://0.0.0.0:5187" : LocalUrl;
            start.Environment["ASPNETCORE_ENVIRONMENT"] = "Production";
            start.Environment["IRP_STORAGE"] = "postgresql";
            // Keep authentication disabled in the pre-release desktop build; the final release will restore it.
            start.Environment["IRP_PREVIEW_AUTH_BYPASS"] = "true";
            start.Environment["ConnectionStrings__Irp"] = postgresConnectionString;
            start.Environment["Jwt__Issuer"] = "Arya.Local";
            start.Environment["Jwt__Audience"] = "Arya.Desktop";
            start.Environment["Jwt__SigningKey"] = Convert.ToHexString(RandomNumberGenerator.GetBytes(48));
            start.Environment["IRP_ADMIN_USERNAME"] = "admin";
            start.Environment["IRP_ADMIN_PASSWORD"] = "Arya@12345";
            start.Environment["Cors__Origins__0"] = LocalUrl;

            _server = Process.Start(start) ?? throw new InvalidOperationException("سرویس محلی اجرا نشد.");
            _server.OutputDataReceived += (_, e) => CaptureLocalServerLog(e.Data, "stdout");
            _server.ErrorDataReceived += (_, e) => CaptureLocalServerLog(e.Data, "stderr");
            _server.BeginOutputReadLine();
            _server.BeginErrorReadLine();
            DiagnosticService.Record("local-server.started", new { processId = _server.Id });
            _status.Text = "در حال آماده‌سازی پایگاه‌داده محلی...";
            await WaitForServerAsync();

            await EnsureWebView2RuntimeAsync();

            var userData = Path.Combine(_dataDirectory, "WebView2");
            Directory.CreateDirectory(userData);
            var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: userData);
            await _web.EnsureCoreWebView2Async(environment);
            _web.CoreWebView2.Settings.IsStatusBarEnabled = false;
            _web.CoreWebView2.Settings.AreDefaultContextMenusEnabled = true;
            _web.CoreWebView2.Settings.IsZoomControlEnabled = true;
            _web.CoreWebView2.Settings.AreDevToolsEnabled = false;
            _web.CoreWebView2.ScriptDialogOpening += (_, e) =>
            {
                const string caption = "سامانه آریا";
                if (e.Kind == CoreWebView2ScriptDialogKind.Alert)
                {
                    FormMessageBox.Show(this, e.Message, caption, MessageBoxButtons.OK, MessageBoxIcon.Information);
                    e.Accept();
                }
                else if (e.Kind == CoreWebView2ScriptDialogKind.Confirm)
                {
                    if (FormMessageBox.Show(this, e.Message, caption, MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.Yes)
                        e.Accept();
                }
                else if (e.Kind == CoreWebView2ScriptDialogKind.Prompt)
                {
                    if (FormMessageBox.Prompt(this, e.Message, caption, e.DefaultText, out var value))
                    {
                        e.ResultText = value;
                        e.Accept();
                    }
                }
            };
            await _web.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync(DiagnosticScript);
            DiagnosticService.Record("webview.initialized", new { runtime = _web.CoreWebView2.Environment.BrowserVersionString });
            _web.CoreWebView2.WebMessageReceived += (_, e) => HandleWebMessage(e.WebMessageAsJson);
            _web.CoreWebView2.NavigationStarting += (_, e) =>
            {
                DiagnosticService.Record("webview.navigation.start", new { uri = new Uri(e.Uri).GetLeftPart(UriPartial.Path) });
                if (Uri.TryCreate(e.Uri, UriKind.Absolute, out var uri) &&
                    (uri.Scheme == Uri.UriSchemeMailto || uri.Scheme == "tel"))
                {
                    e.Cancel = true;
                    Process.Start(new ProcessStartInfo(e.Uri) { UseShellExecute = true });
                }
                else if (uri is not null && uri.Host != "127.0.0.1" && uri.Host != "localhost")
                {
                    e.Cancel = true;
                }
            };
            _web.CoreWebView2.NavigationCompleted += (_, e) =>
            {
                DiagnosticService.Record("webview.navigation.completed", new { success = e.IsSuccess, webError = e.WebErrorStatus.ToString() }, e.IsSuccess ? "info" : "error");
                if (!e.IsSuccess && _webRecoveryAttempts < 1)
                {
                    _webRecoveryAttempts++;
                    DiagnosticService.Record("recovery.webview.reload", new { attempt = _webRecoveryAttempts }, "warning");
                    BeginInvoke(new Action(() => _web.CoreWebView2?.Reload()));
                }
                else if (e.IsSuccess) _webRecoveryAttempts = 0;
                _status.Text = e.IsSuccess
                    ? (_lanMode ? "میزبان شبکه آریا فعال است | PostgreSQL محلی" : "نسخه آفلاین فعال است | PostgreSQL محلی")
                    : "بارگذاری رابط آریا ناموفق بود.";
                if (e.IsSuccess) UpdateDesktopStatusBar();
                if (e.IsSuccess) SendUpdatePreferencesToWebView();
                if (e.IsSuccess) SendApplicationInfoToWebView();
            };
            _web.Source = new Uri(LocalUrl);
            DiagnosticService.Record("startup.completed", new { localUrl = LocalUrl });
            _updateTimer.Start();

            if (_lanMode)
            {
                var addresses = GetLanAddresses();
                var message = addresses.Count == 0
                    ? "نشانی IPv4 شبکه پیدا نشد."
                    : string.Join(Environment.NewLine, addresses.Select(x => "http://" + x + ":5187"));                BeginInvoke(new Action(() => FormMessageBox.Show(this,
                    "میزبان شبکه آریا فعال شد. دستگاه‌های متصل به همین شبکه می‌توانند از نشانی زیر وارد شوند.\n\n"
                    + message + "\n\nپورت 5187 باید در فایروال مجاز باشد.",
                    "حالت شبکه محلی", MessageBoxButtons.OK, MessageBoxIcon.Information)));
            }

            // Scheduled silent checks run only inside the time window chosen in Settings.
        }
        catch (Exception ex)
        {
            DiagnosticService.Exception("startup", ex);
            try { await _postgres.StopAsync(); }
            catch (Exception stopError) { DiagnosticService.Exception("postgresql.startup.cleanup", stopError); }
            _status.Text = "راه‌اندازی نسخه آفلاین ناموفق بود.";
            FormMessageBox.Show(
                "برنامه نتوانست سرویس و پایگاه‌داده محلی را راه‌اندازی کند.\n\n" + ex.Message,
                "سامانه آریا", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    private static void CaptureLocalServerLog(string? line, string stream)
    {
        if (string.IsNullOrWhiteSpace(line)) return;
        var severity = line.StartsWith("fail:", StringComparison.OrdinalIgnoreCase) ||
                       line.Contains("Unhandled exception", StringComparison.OrdinalIgnoreCase)
            ? "error"
            : line.StartsWith("warn:", StringComparison.OrdinalIgnoreCase) ? "warning" : "info";
        var category = System.Text.RegularExpressions.Regex.Match(line, @"^(?:fail|warn|info|dbug):\s+([^\[]+)", System.Text.RegularExpressions.RegexOptions.IgnoreCase).Groups[1].Value.Trim();
        var exceptionMatch = System.Text.RegularExpressions.Regex.Match(line, @"\b([A-Za-z_][A-Za-z0-9_.]*(?:Exception|Error))\s*:?\s*(.*)$");
        var exceptionType = exceptionMatch.Groups[1].Value;
        var exceptionMessage = DiagnosticCloudUploader.SanitizeText(exceptionMatch.Groups[2].Value, 800);
        if (severity == "error" || severity == "warning" || !string.IsNullOrWhiteSpace(exceptionType))
            DiagnosticService.Record("local-server.log", new { stream, severity, category, exceptionType, message = exceptionMessage },
                severity == "error" || !string.IsNullOrWhiteSpace(exceptionType) ? "error" : "warning");
    }
}
