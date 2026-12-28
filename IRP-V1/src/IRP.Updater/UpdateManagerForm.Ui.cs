// وضعیت: رابط کاربری و ارتباط WebView2 ماژول به‌روزرسان آریا؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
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


internal sealed partial class UpdateManagerForm
{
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


}
