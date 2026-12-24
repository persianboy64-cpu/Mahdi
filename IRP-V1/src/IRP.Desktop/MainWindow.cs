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

}