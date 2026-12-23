// وضعیت: پوسته نصب آنلاین فقط با WebView2 و Modern Controls 2 نمایش داده می‌شود؛ منطق دریافت و تأیید بسته حفظ شده است. تغییر این بخش نیازمند تأیید است.
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Reflection;
using System.Security.Cryptography;
using System.Text.Json;
using System.Windows.Forms;

ApplicationConfiguration.Initialize();
Application.Run(new OnlineSetupForm());

sealed class OnlineSetupForm : Form
{
    private const string ManifestUrl = "https://github.com/persianboy64-cpu/Mahdi/releases/latest/download/arya-update.json";
    private const string WebViewRuntimeUrl = "https://go.microsoft.com/fwlink/p/?LinkId=2124703";
    private readonly WebView2 _web = new() { Dock = DockStyle.Fill };
    private readonly CancellationTokenSource _cts = new();
    private bool _uiReady;
    private bool _finished;
    private bool _progressVisible;
    private int _progressValue;
    private string _statusText = "در حال بررسی آخرین نسخه آریا...";
    private string _buttonText = "لغو";

    public OnlineSetupForm()
    {
        Text = "نصب آنلاین آریا";
        Width = 520;
        Height = 250;
        MinimumSize = new Size(460, 220);
        MaximumSize = new Size(760, 420);
        StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        MinimizeBox = false;
        RightToLeft = RightToLeft.Yes;
        Controls.Add(_web);
        Load += async (_, _) => await InitializeUiAsync();
        FormClosing += (_, e) =>
        {
            if (!_finished && !_cts.IsCancellationRequested)
            {
                _cts.Cancel();
                e.Cancel = true;
            }
        };
        FormClosed += (_, _) => _cts.Dispose();
    }

    private async Task InitializeUiAsync()
    {
        try
        {
            var assets = ExtractUiAssets();
            await EnsureWebView2RuntimeAsync(assets);
            var userData = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "AryaContractorManagement", "OnlineSetup", "WebView2");
            Directory.CreateDirectory(userData);
            var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: userData);
            await _web.EnsureCoreWebView2Async(environment);
            _web.CoreWebView2.Settings.IsStatusBarEnabled = false;
            _web.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
            _web.CoreWebView2.Settings.IsZoomControlEnabled = false;
            _web.CoreWebView2.Settings.AreDevToolsEnabled = false;
            _web.CoreWebView2.SetVirtualHostNameToFolderMapping(
                "arya.local", assets, CoreWebView2HostResourceAccessKind.DenyCors);
            _web.CoreWebView2.WebMessageReceived += (_, e) => HandleWebMessage(e.WebMessageAsJson);
            _web.CoreWebView2.NavigationCompleted += (_, e) =>
            {
                if (!e.IsSuccess)
                {
                    SetStatus("بارگذاری رابط نصب آنلاین ناموفق بود.");
                    Finish();
                    return;
                }
                _uiReady = true;
                UpdateUi();
                _ = InstallLatestAsync();
            };
            _web.CoreWebView2.Navigate("https://arya.local/online-setup.html");
        }
        catch (Exception ex)
        {
            try { MessageBox.Show(this, "راه‌اندازی رابط نصب آنلاین انجام نشد.\\n\\n" + ex.Message,
                "نصب آنلاین آریا", MessageBoxButtons.OK, MessageBoxIcon.Error); } catch { }
            Close();
        }
    }

    private static string ExtractUiAssets()
    {
        var root = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "AryaContractorManagement", "OnlineSetup", "WebAssets");
        Directory.CreateDirectory(root);
        var assembly = Assembly.GetExecutingAssembly();
        var resources = new[]
        {
            ("AryaOnlineSetup.online-setup.html", "online-setup.html"),
            ("AryaOnlineSetup.modern-controls-v2.css", "modern-controls-v2.css"),
            ("AryaOnlineSetup.modern-controls-v2.js", "modern-controls-v2.js")
        };
        foreach (var (resourceName, fileName) in resources)
        {
            using var source = assembly.GetManifestResourceStream(resourceName)
                ?? throw new FileNotFoundException("دارایی رابط نصب آنلاین پیدا نشد: " + resourceName);
            using var target = File.Create(Path.Combine(root, fileName));
            source.CopyTo(target);
        }
        var cssDirectory = Path.Combine(root, "css");
        var jsDirectory = Path.Combine(root, "js");
        Directory.CreateDirectory(cssDirectory);
        Directory.CreateDirectory(jsDirectory);
        File.Move(Path.Combine(root, "modern-controls-v2.css"),
            Path.Combine(cssDirectory, "modern-controls-v2.css"), overwrite: true);
        File.Move(Path.Combine(root, "modern-controls-v2.js"),
            Path.Combine(jsDirectory, "modern-controls-v2.js"), overwrite: true);
        return root;
    }

    private static async Task EnsureWebView2RuntimeAsync(string assetDirectory)
    {
        try
        {
            if (!string.IsNullOrWhiteSpace(CoreWebView2Environment.GetAvailableBrowserVersionString()))
                return;
        }
        catch (WebView2RuntimeNotFoundException) { }

        var installerPath = Path.Combine(assetDirectory, "MicrosoftEdgeWebView2RuntimeInstallerX64.exe");
        using (var client = new HttpClient { Timeout = TimeSpan.FromMinutes(5) })
        using (var response = await client.GetAsync(WebViewRuntimeUrl, HttpCompletionOption.ResponseHeadersRead))
        {
            response.EnsureSuccessStatusCode();
            await using var input = await response.Content.ReadAsStreamAsync();
            await using var output = new FileStream(installerPath, FileMode.Create, FileAccess.Write, FileShare.None);
            await input.CopyToAsync(output);
        }

        using var installer = Process.Start(new ProcessStartInfo
        {
            FileName = installerPath,
            Arguments = "/silent /install",
            UseShellExecute = true,
            WorkingDirectory = assetDirectory
        }) ?? throw new InvalidOperationException("نصب پیش‌نیاز نمایش رابط آغاز نشد.");
        await installer.WaitForExitAsync();
        try { File.Delete(installerPath); } catch { }
        try
        {
            if (!string.IsNullOrWhiteSpace(CoreWebView2Environment.GetAvailableBrowserVersionString()))
                return;
        }
        catch (WebView2RuntimeNotFoundException) { }
        throw new InvalidOperationException("پیش‌نیاز WebView2 نصب نشد. کد خروج: " + installer.ExitCode);
    }

    private void HandleWebMessage(string json)
    {
        try
        {
            using var document = JsonDocument.Parse(json);
            var root = document.RootElement;
            if (!root.TryGetProperty("action", out var actionElement)) return;
            switch (actionElement.GetString())
            {
                case "ready":
                    UpdateUi();
                    break;
                case "cancel":
                    if (!_finished) _cts.Cancel();
                    else Close();
                    break;
                case "close":
                    if (_finished) Close();
                    else _cts.Cancel();
                    break;
            }
        }
        catch (Exception ex)
        {
            SetStatus("فرمان رابط نصب آنلاین نامعتبر بود: " + ex.Message);
        }
    }

    private void UpdateUi()
    {
        if (!_uiReady || _web.IsDisposed || _web.CoreWebView2 is null) return;
        _web.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new
        {
            type = "arya-online-setup-state",
            status = _statusText,
            progress = _progressValue,
            progressVisible = _progressVisible,
            buttonText = _buttonText,
            finished = _finished
        }));
    }

    private async Task InstallLatestAsync()
    {
        var root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AryaContractorManagement", "OnlineSetup");
        Directory.CreateDirectory(root);
        var installerPath = Path.Combine(root, "Arya-Setup-Windows-x64.exe");
        try
        {
            using var client = new HttpClient(new HttpClientHandler { AutomaticDecompression = DecompressionMethods.All })
            {
                Timeout = TimeSpan.FromMinutes(15)
            };
            client.DefaultRequestHeaders.UserAgent.ParseAdd("Arya-Online-Setup/1.0");
            SetStatus("در حال دریافت اطلاعات آخرین نسخه...");
            using var manifestResponse = await client.GetAsync(ManifestUrl, HttpCompletionOption.ResponseHeadersRead, _cts.Token);
            manifestResponse.EnsureSuccessStatusCode();
            var manifest = await manifestResponse.Content.ReadFromJsonAsync<UpdateManifest>(cancellationToken: _cts.Token)
                ?? throw new InvalidDataException("فایل اطلاعات نسخه خالی یا نامعتبر است.");

            if (string.IsNullOrWhiteSpace(manifest.Version) ||
                string.IsNullOrWhiteSpace(manifest.FullDownloadUrl) ||
                manifest.FullSizeBytes <= 0 ||
                manifest.FullSizeBytes > 1024L * 1024 * 1024 ||
                manifest.FullSha256.Length != 64 || !manifest.FullSha256.All(Uri.IsHexDigit))
                throw new InvalidDataException("اطلاعات فایل نصب در فهرست انتشار معتبر نیست.");

            if (!Uri.TryCreate(manifest.FullDownloadUrl, UriKind.Absolute, out var downloadUri) ||
                downloadUri.Scheme != Uri.UriSchemeHttps ||
                !string.Equals(downloadUri.Host, "github.com", StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("نشانی دریافت فایل نصب معتبر یا امن نیست.");

            SetStatus("در حال دریافت نسخه " + manifest.Version + "...");
            _progressVisible = true;
            _progressValue = 0;
            UpdateUi();

            using var response = await client.GetAsync(downloadUri, HttpCompletionOption.ResponseHeadersRead, _cts.Token);
            response.EnsureSuccessStatusCode();
            var total = response.Content.Headers.ContentLength ?? manifest.FullSizeBytes;
            await using (var input = await response.Content.ReadAsStreamAsync(_cts.Token))
            await using (var output = new FileStream(installerPath, FileMode.Create, FileAccess.Write, FileShare.None, 128 * 1024, true))
            {
                var buffer = new byte[128 * 1024];
                long received = 0;
                int count;
                while ((count = await input.ReadAsync(buffer, _cts.Token)) > 0)
                {
                    await output.WriteAsync(buffer.AsMemory(0, count), _cts.Token);
                    received += count;
                    if (total > 0)
                    {
                        _progressValue = (int)Math.Clamp(received * 1000 / total, 0, 1000);
                        SetStatus("دریافت نسخه " + manifest.Version + " — " + FormatBytes(received) + " از " + FormatBytes(total));
                        UpdateUi();
                    }
                }
            }

            SetStatus("در حال بررسی صحت فایل نصب...");
            await using (var file = File.OpenRead(installerPath))
            {
                var hash = Convert.ToHexString(await SHA256.HashDataAsync(file, _cts.Token));
                if (!string.Equals(hash, manifest.FullSha256, StringComparison.OrdinalIgnoreCase))
                    throw new InvalidDataException("تأیید صحت فایل نصب ناموفق بود؛ فایل اجرا نخواهد شد.");
            }

            SetStatus("دریافت و بررسی کامل شد؛ نصب‌کننده ویندوز اجرا می‌شود...");
            _finished = true;
            _buttonText = "بستن";
            _progressVisible = true;
            _progressValue = 1000;
            UpdateUi();
            _ = Process.Start(new ProcessStartInfo(installerPath) { UseShellExecute = true })
                ?? throw new InvalidOperationException("اجرای نصب‌کننده ویندوز آغاز نشد.");
        }
        catch (OperationCanceledException)
        {
            TryDelete(installerPath);
            SetStatus("عملیات نصب لغو شد.");
            Finish();
        }
        catch (Exception ex)
        {
            TryDelete(installerPath);
            SetStatus("نصب آنلاین انجام نشد:\\r\\n" + ex.Message);
            _progressVisible = false;
            _progressValue = 0;
            Finish();
        }
    }

    private void SetStatus(string value)
    {
        if (IsDisposed) return;
        _statusText = value;
        UpdateUi();
    }

    private void Finish()
    {
        _finished = true;
        _buttonText = "بستن";
        UpdateUi();
    }

    private static void TryDelete(string path) { try { if (File.Exists(path)) File.Delete(path); } catch { } }
    private static string FormatBytes(long bytes)
    {
        string[] units = ["B", "KB", "MB", "GB"];
        double value = bytes;
        var unit = 0;
        while (value >= 1024 && unit < units.Length - 1) { value /= 1024; unit++; }
        return value.ToString("0.0") + " " + units[unit];
    }

    private sealed class UpdateManifest
    {
        public string Version { get; set; } = "";
        public string FullDownloadUrl { get; set; } = "";
        public string FullSha256 { get; set; } = "";
        public long FullSizeBytes { get; set; }
    }
}
