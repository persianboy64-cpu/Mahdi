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

internal sealed partial class UpdateManagerForm : Form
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


}