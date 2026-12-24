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

sealed partial class OnlineSetupForm : Form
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


}