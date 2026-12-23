// وضعیت: نشانی دریافت بروزرسانی آریا از مخزن مستقل Mahdi؛ تغییر این بخش نیازمند تأیید است.
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Diagnostics;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using System.Windows.Forms;
using System.IO.Pipes;
using System.Text;

internal sealed class UpdateManagerForm : Form
{
    private const string ManifestUrl = "https://github.com/persianboy64-cpu/Mahdi/releases/latest/download/arya-update.json";
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromMinutes(30) };
    private readonly WebView2 _web = new() { Dock = DockStyle.Fill };
    private readonly UiText _installPath;
    private readonly UiText _current;
    private readonly UiText _latest;
    private readonly UiText _status;
    private readonly UiProgress _progress;
    private readonly UiButton _check;
    private readonly UiButton _download;
    private readonly UiButton _install;
    private readonly UiButton _browse;
    private readonly UiButton _close;
    private bool _uiReady;
    private readonly string _cacheDirectory = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "AryaContractorManagement", "Data", "Updates");
    private UpdateManifest? _manifest;
    private string _selectedUrl = "";
    private string _selectedHash = "";
    private long _selectedSize;
    private string _selectedFile = "";
    private bool _isDelta;
    private bool _busy;

    public UpdateManagerForm()
    {
        _installPath = new UiText("", UpdateUi);
        _current = new UiText("نسخه نصب‌شده: در حال شناسایی...", UpdateUi);
        _latest = new UiText("نسخه جدید: هنوز بررسی نشده است.", UpdateUi);
        _status = new UiText("برای دریافت آخرین نسخه، بررسی به‌روزرسانی را انتخاب کنید.", UpdateUi);
        _progress = new UiProgress(UpdateUi);
        _check = new UiButton(UpdateUi, enabled: true);
        _download = new UiButton(UpdateUi, enabled: false);
        _install = new UiButton(UpdateUi, enabled: false);
        _browse = new UiButton(UpdateUi, enabled: true);
        _close = new UiButton(UpdateUi, enabled: true);

        Text = "مدیریت مستقل به‌روزرسانی آریا";
        Width = 760;
        Height = 470;
        MinimumSize = new Size(620, 400);
        StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.Sizable;
        RightToLeft = RightToLeft.Yes;
        RightToLeftLayout = true;
        Font = new Font("Segoe UI", 9.5f);
        Icon = SystemIcons.Application;
        Controls.Add(_web);
        Load += async (_, _) => await InitializeUiAsync();
    }

    private async Task InitializeUiAsync()
    {
        try
        {
            var wwwroot = Path.Combine(AppContext.BaseDirectory, "LocalServer", "wwwroot");
            if (!Directory.Exists(wwwroot))
                throw new DirectoryNotFoundException("فایل‌های رابط به‌روزرسانی در بسته نصب پیدا نشدند.");
            var userData = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "AryaContractorManagement", "Data", "UpdaterWebView2");
            Directory.CreateDirectory(userData);
            var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: userData);
            await _web.EnsureCoreWebView2Async(environment);
            _web.CoreWebView2.Settings.IsStatusBarEnabled = false;
            _web.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
            _web.CoreWebView2.Settings.IsZoomControlEnabled = false;
            _web.CoreWebView2.Settings.AreDevToolsEnabled = false;
            _web.CoreWebView2.SetVirtualHostNameToFolderMapping(
                "arya.local", wwwroot, CoreWebView2HostResourceAccessKind.DenyCors);
            _web.CoreWebView2.WebMessageReceived += (_, e) => HandleWebMessage(e.WebMessageAsJson);
            _web.CoreWebView2.NavigationCompleted += (_, e) =>
            {
                if (!e.IsSuccess)
                {
                    _status.Text = "بارگذاری رابط به‌روزرسانی ناموفق بود.";
                    return;
                }
                _uiReady = true;
                UpdateUi();
                DetectInstallDirectory();
            };
            _web.CoreWebView2.Navigate("https://arya.local/update-manager.html");
        }
        catch (Exception ex)
        {
            PersianFormMessageBox.Show("راه‌اندازی رابط به‌روزرسانی انجام نشد.\\n\\n" + ex.Message,
                Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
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
                case "check":
                    _ = CheckUpdatesAsync();
                    break;
                case "download":
                    _ = DownloadAsync();
                    break;
                case "install":
                    _ = StartInstallationAsync();
                    break;
                case "browse":
                    BrowseInstallDirectory();
                    break;
                case "close":
                    Close();
                    break;
            }
        }
        catch (Exception ex)
        {
            _status.Text = "دریافت فرمان رابط به‌روزرسانی ناموفق بود: " + ex.Message;
        }
    }

    private void UpdateUi()
    {
        if (!_uiReady || _web.IsDisposed || _web.CoreWebView2 is null) return;
        var payload = JsonSerializer.Serialize(new
        {
            type = "arya-updater-state",
            installPath = _installPath.Text,
            current = _current.Text,
            latest = _latest.Text,
            status = _status.Text,
            details = _progress.Visible ? (_progress.Value >= 1000 ? "۱۰۰٪" : "") : "",
            progress = _progress.Value,
            progressVisible = _progress.Visible,
            checkEnabled = _check.Enabled,
            downloadEnabled = _download.Enabled,
            installEnabled = _install.Enabled,
            browseEnabled = _browse.Enabled,
            closeDisabled = !_close.Enabled
        });
        _web.CoreWebView2.PostWebMessageAsJson(payload);
    }

    private sealed class UiText
    {
        private readonly Action _changed;
        private string _text;
        public UiText(string value, Action changed) { _text = value; _changed = changed; }
        public string Text { get => _text; set { if (_text == value) return; _text = value ?? ""; _changed(); } }
    }

    private sealed class UiButton
    {
        private readonly Action _changed;
        private bool _enabled;
        private bool _visible = true;
        private string _text = "";
        public UiButton(Action changed, bool enabled) { _changed = changed; _enabled = enabled; }
        public bool Enabled { get => _enabled; set { if (_enabled == value) return; _enabled = value; _changed(); } }
        public bool Visible { get => _visible; set { if (_visible == value) return; _visible = value; _changed(); } }
        public string Text { get => _text; set { if (_text == value) return; _text = value ?? ""; _changed(); } }
    }

    private sealed class UiProgress
    {
        private readonly Action _changed;
        private int _value;
        private bool _visible;
        private ProgressBarStyle _style;
        public UiProgress(Action changed) { _changed = changed; }
        public int Value { get => _value; set { var next = Math.Clamp(value, 0, 1000); if (_value == next) return; _value = next; _changed(); } }
        public bool Visible { get => _visible; set { if (_visible == value) return; _visible = value; _changed(); } }
        public ProgressBarStyle Style { get => _style; set { if (_style == value) return; _style = value; _changed(); } }
    }

    private Version CurrentVersion
    {
        get
        {
            var executable = Path.Combine(_installPath.Text, "AryaContractorManagement.exe");
            if (File.Exists(executable))
            {
                var version = System.Reflection.AssemblyName.GetAssemblyName(executable).Version;
                if (version is not null) return version;
            }
            return new Version(0, 0, 0, 0);
        }
    }

    private void DetectInstallDirectory()
    {
        var candidates = new List<string>();
        foreach (var hive in new[] { Registry.LocalMachine, Registry.CurrentUser })
        {
            try
            {
                using var root = hive.OpenSubKey(@"SoftwareAryaContractorManagement");
                var path = root?.GetValue("InstallLocation") as string;
                if (!string.IsNullOrWhiteSpace(path)) candidates.Add(path);
            }
            catch { }
            foreach (var view in new[] { RegistryView.Registry64, RegistryView.Registry32 })
            {
                try
                {
                    using var viewRoot = RegistryKey.OpenBaseKey(hive == Registry.LocalMachine ? RegistryHive.LocalMachine : RegistryHive.CurrentUser, view);
                    using var uninstall = viewRoot.OpenSubKey(@"SoftwareMicrosoftWindowsCurrentVersionUninstall");
                    if (uninstall is null) continue;
                    foreach (var name in uninstall.GetSubKeyNames())
                    {
                        using var item = uninstall.OpenSubKey(name);
                        var display = item?.GetValue("DisplayName") as string;
                        if (display?.Contains("Arya", StringComparison.OrdinalIgnoreCase) != true) continue;
                        var location = item?.GetValue("InstallLocation") as string;
                        if (!string.IsNullOrWhiteSpace(location)) candidates.Add(location);
                    }
                }
                catch { }
            }
        }
        var found = candidates.FirstOrDefault(IsValidInstallDirectory);
        if (!string.IsNullOrWhiteSpace(found)) _installPath.Text = Path.GetFullPath(found);
        RefreshCurrentVersion();
    }

    private static bool IsValidInstallDirectory(string path) =>
        File.Exists(Path.Combine(path, "AryaContractorManagement.exe")) &&
        File.Exists(Path.Combine(path, "LocalServer", "IRP.Api.exe"));

    private void BrowseInstallDirectory()
    {
        using var picker = new FolderBrowserDialog
        {
            Description = "پوشه‌ای را انتخاب کنید که فایل اصلی آریا در آن نصب شده است.",
            UseDescriptionForTitle = true,
            ShowNewFolderButton = false,
            SelectedPath = Directory.Exists(_installPath.Text) ? _installPath.Text : ""
        };
        if (picker.ShowDialog(this) != DialogResult.OK) return;
        if (!IsValidInstallDirectory(picker.SelectedPath))
        {
            PersianFormMessageBox.Show("پوشه انتخاب‌شده، مسیر نصب معتبر آریا نیست.", Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }
        _installPath.Text = Path.GetFullPath(picker.SelectedPath);
        RefreshCurrentVersion();
        ResetSelection();
    }

    private void RefreshCurrentVersion()
    {
        var version = CurrentVersion;
        _current.Text = version.Major == 0 && version.Minor == 0
            ? "نسخه نصب‌شده: شناسایی نشد"
            : "نسخه نصب‌شده: " + PersianDigits(version.ToString(3));
        if (string.IsNullOrWhiteSpace(_installPath.Text))
            _status.Text = "پوشه نصب آریا شناسایی نشد؛ آن را انتخاب کنید.";
    }

    private async Task CheckUpdatesAsync()
    {
        if (_busy) return;
        if (!IsValidInstallDirectory(_installPath.Text))
        {
            PersianFormMessageBox.Show("ابتدا پوشه نصب آریا را انتخاب کنید.", Text, MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }
        SetBusy(true, "در حال دریافت اطلاعات آخرین نسخه...");
        ResetSelection();
        try
        {
            using var response = await Http.GetAsync(ManifestUrl, HttpCompletionOption.ResponseHeadersRead);
            response.EnsureSuccessStatusCode();
            _manifest = await response.Content.ReadFromJsonAsync<UpdateManifest>()
                ?? throw new InvalidDataException("اطلاعات نسخه جدید قابل خواندن نیست.");
            if (!Version.TryParse(NormalizeVersion(_manifest.Version), out var latest))
                throw new InvalidDataException("شماره نسخه منتشرشده معتبر نیست.");
            var current = CurrentVersion;
            _latest.Text = "آخرین نسخه منتشرشده: " + PersianDigits(latest.ToString(3));
            if (latest <= current)
            {
                _status.Text = "این نصب از آخرین نسخه جدیدتر یا هم‌نسخه است.";
                PersianFormMessageBox.Show("نسخه نصب‌شده به‌روز است.", Text, MessageBoxButtons.OK, MessageBoxIcon.Information);
                return;
            }

            var baseMatches = _manifest.GetDeltaFromVersions().Any(x =>
                Version.TryParse(NormalizeVersion(x), out var baseVersion) && baseVersion == current) ||
                (Version.TryParse(NormalizeVersion(_manifest.DeltaFromVersion), out var legacy) && legacy == current);
            _isDelta = _manifest.IsDelta && baseMatches;
            _selectedUrl = _isDelta ? _manifest.DownloadUrl :
                (!string.IsNullOrWhiteSpace(_manifest.FullDownloadUrl) ? _manifest.FullDownloadUrl : _manifest.DownloadUrl);
            _selectedHash = _isDelta ? _manifest.Sha256 :
                (!string.IsNullOrWhiteSpace(_manifest.FullSha256) ? _manifest.FullSha256 : _manifest.Sha256);
            _selectedSize = _isDelta ? _manifest.SizeBytes :
                (_manifest.FullSizeBytes > 0 ? _manifest.FullSizeBytes : _manifest.SizeBytes);
            if (!Uri.TryCreate(_selectedUrl, UriKind.Absolute, out var uri) ||
                uri.Scheme != Uri.UriSchemeHttps || uri.Host != "github.com" ||
                !IsSha256(_selectedHash))
                throw new InvalidDataException("نشانی یا شناسه صحت بسته به‌روزرسانی معتبر نیست.");

            Directory.CreateDirectory(_cacheDirectory);
            var safeVersion = string.Concat(_manifest.Version.Where(char.IsLetterOrDigit));
            var fileName = (_isDelta ? "Arya-Delta-" : "Arya-Setup-") + safeVersion + ".exe";
            _selectedFile = Path.Combine(_cacheDirectory, fileName);
            if (!await IsCachedFileValidAsync(_selectedFile))
            {
                // A crash may happen after the last byte is written but before the
                // temporary download is renamed. Verify and promote that complete file.
                var completedPartial = _selectedFile + ".download";
                if (File.Exists(completedPartial))
                {
                    var partialInfo = new FileInfo(completedPartial);
                    var partialMatchesSize = _selectedSize <= 0 || partialInfo.Length == _selectedSize;
                    if (partialMatchesSize)
                    {
                        await using var partialStream = File.OpenRead(completedPartial);
                        var partialHash = Convert.ToHexString(await SHA256.HashDataAsync(partialStream));
                        if (string.Equals(partialHash, _selectedHash, StringComparison.OrdinalIgnoreCase))
                            File.Move(completedPartial, _selectedFile, true);
                        else
                            try { File.Delete(completedPartial); } catch { }
                    }
                    else
                        try { File.Delete(completedPartial); } catch { }
                }
            }
            if (await IsCachedFileValidAsync(_selectedFile))
            {
                _status.Text = "فایل کامل این نسخه از قبل دریافت شده و صحت آن تأیید شد؛ آماده نصب است.";
                _install.Enabled = true;
                _download.Enabled = false;
            }
            else
            {
                _status.Text = (_isDelta ? "بسته کم‌حجم تغییرات" : "نصاب کامل") +
                    " آماده دریافت است. حجم: " + FormatBytes(_selectedSize);
                _download.Enabled = true;
            }
        }
        catch (Exception ex)
        {
            _status.Text = "بررسی نسخه ناموفق بود.";
            PersianFormMessageBox.Show("بررسی به‌روزرسانی انجام نشد.\\n\\n" + ex.Message, Text,
                MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        finally { SetBusy(false); }
    }

    private async Task DownloadAsync()
    {
        if (_busy || string.IsNullOrWhiteSpace(_selectedFile)) return;
        SetBusy(true, "در حال دریافت بسته به‌روزرسانی...");
        _progress.Value = 0;
        try
        {
            if (await IsCachedFileValidAsync(_selectedFile))
            {
                _status.Text = "فایل کامل قبلی پیدا شد و صحت آن تأیید شد؛ دانلود مجدد لازم نیست.";
            }
            else
            {
                var partial = _selectedFile + ".download";
                try { if (File.Exists(partial)) File.Delete(partial); } catch { }
                using var response = await Http.GetAsync(_selectedUrl, HttpCompletionOption.ResponseHeadersRead);
                response.EnsureSuccessStatusCode();
                var total = _selectedSize > 0 ? _selectedSize : response.Content.Headers.ContentLength ?? 0;
                await using var input = await response.Content.ReadAsStreamAsync();
                await using var output = new FileStream(partial, FileMode.Create, FileAccess.Write, FileShare.None, 131072, true);
                var buffer = new byte[131072];
                long received = 0;
                while (true)
                {
                    var count = await input.ReadAsync(buffer);
                    if (count == 0) break;
                    await output.WriteAsync(buffer.AsMemory(0, count));
                    received += count;
                    if (total > 0) _progress.Value = (int)Math.Clamp(received * 1000 / total, 0, 1000);
                    _status.Text = "دریافت‌شده: " + FormatBytes(received) +
                        (total > 0 ? " از " + FormatBytes(total) : "");
                }
                await output.FlushAsync();
                if (_selectedSize > 0 && new FileInfo(partial).Length != _selectedSize)
                    throw new EndOfStreamException("حجم فایل دریافتی کامل نیست؛ فایل ناقص برای نصب پذیرفته نشد.");
                await using var stream = File.OpenRead(partial);
                var hash = Convert.ToHexString(await SHA256.HashDataAsync(stream));
                if (!string.Equals(hash, _selectedHash, StringComparison.OrdinalIgnoreCase))
                    throw new InvalidDataException("صحت فایل دریافتی تأیید نشد؛ نصب انجام نمی‌شود.");
                File.Move(partial, _selectedFile, true);
            }
            _progress.Value = 1000;
            _status.Text = "دریافت و بررسی صحت فایل کامل شد؛ آماده اجرا است.";
            _install.Enabled = true;
            _download.Enabled = false;
        }
        catch (Exception ex)
        {
            _status.Text = "دریافت کامل نشد؛ اجرای فایل ناقص مجاز نیست.";
            PersianFormMessageBox.Show("دریافت به‌روزرسانی کامل نشد.\\n\\n" + ex.Message, Text,
                MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        finally { SetBusy(false); }
    }

    private async Task<bool> IsCachedFileValidAsync(string path)
    {
        if (!File.Exists(path)) return false;
        var info = new FileInfo(path);
        if (_selectedSize > 0 && info.Length != _selectedSize) return false;
        await using var stream = File.OpenRead(path);
        var hash = Convert.ToHexString(await SHA256.HashDataAsync(stream));
        return string.Equals(hash, _selectedHash, StringComparison.OrdinalIgnoreCase);
    }

    private async Task StartInstallationAsync()
    {
        if (_busy || !File.Exists(_selectedFile) || !IsValidInstallDirectory(_installPath.Text)) return;
        try
        {
            var start = new ProcessStartInfo(Environment.ProcessPath!)
            {
                UseShellExecute = true,
                WorkingDirectory = AppContext.BaseDirectory
            };
            start.ArgumentList.Add("0");
            start.ArgumentList.Add(_selectedFile);
            start.ArgumentList.Add(Path.GetFullPath(_installPath.Text));
            start.ArgumentList.Add(_selectedHash);
            start.ArgumentList.Add("--installer");
            _install.Enabled = false;
            _status.Text = "نصب‌کننده مستقل در حال اجراست؛ بررسی آمادگی، مهلت پاسخ و در صورت نیاز توقف اجباری را خود نصب‌کننده مدیریت می‌کند.";
            _ = Process.Start(start) ?? throw new InvalidOperationException("فرایند نصب به‌روزرسانی اجرا نشد.");
            Close();
        }
        catch (Exception ex)
        {
            _install.Enabled = File.Exists(_selectedFile);
            _status.Text = "آماده‌سازی یا اجرای نصب انجام نشد؛ آریا بسته نمی‌شود.";
            PersianFormMessageBox.Show("اجرای نصب‌کننده ناموفق بود.\n\n" + ex.Message, Text,
                MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    private void ResetSelection()
    {
        _manifest = null;
        _selectedUrl = _selectedHash = _selectedFile = "";
        _selectedSize = 0;
        _download.Enabled = false;
        _install.Enabled = false;
    }

    private void SetBusy(bool busy, string? message = null)
    {
        _busy = busy;
        _check.Enabled = !busy;
        _browse.Enabled = !busy;
        if (message is not null) _status.Text = message;
        UseWaitCursor = busy;
    }

    private static string NormalizeVersion(string value)
    {
        var parts = (value ?? "").Split('.');
        return parts.Length == 3 ? value + ".0" : value;
    }

    private static bool IsSha256(string value) => value is { Length: 64 } && value.All(Uri.IsHexDigit);

    private static string PersianDigits(string value)
    {
        const string western = "0123456789";
        const string persian = "۰۱۲۳۴۵۶۷۸۹";
        return string.Create(value.Length, value, (buffer, source) =>
        {
            for (var i = 0; i < source.Length; i++)
            {
                var index = western.IndexOf(source[i]);
                buffer[i] = index >= 0 ? persian[index] : source[i];
            }
        });
    }

    private static string FormatBytes(long bytes)
    {
        string[] units = ["بایت", "کیلوبایت", "مگابایت", "گیگابایت"];
        double size = bytes;
        var unit = 0;
        while (size >= 1024 && unit < units.Length - 1) { size /= 1024; unit++; }
        return PersianDigits(size.ToString("0.0")) + " " + units[unit];
    }

    private sealed class UpdateManifest
    {
        public string Version { get; set; } = "";
        public string DownloadUrl { get; set; } = "";
        public string Sha256 { get; set; } = "";
        public long SizeBytes { get; set; }
        public bool IsDelta { get; set; }
        public string DeltaFromVersion { get; set; } = "";
        public JsonElement DeltaFromVersions { get; set; }
        public string FullDownloadUrl { get; set; } = "";
        public string FullSha256 { get; set; } = "";
        public long FullSizeBytes { get; set; }

        public IReadOnlyList<string> GetDeltaFromVersions()
        {
            if (DeltaFromVersions.ValueKind == JsonValueKind.String)
            {
                var value = DeltaFromVersions.GetString();
                return string.IsNullOrWhiteSpace(value) ? [] : [value];
            }
            if (DeltaFromVersions.ValueKind == JsonValueKind.Array)
                return DeltaFromVersions.EnumerateArray()
                    .Where(x => x.ValueKind == JsonValueKind.String)
                    .Select(x => x.GetString()!)
                    .Where(x => !string.IsNullOrWhiteSpace(x)).ToArray();
            return [];
        }
    }
}
