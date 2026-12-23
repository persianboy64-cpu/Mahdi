// وضعیت: پنجره‌های پیام آریا فقط با سطح WebView2 و کنترل‌های Modern Controls 2 نمایش داده می‌شوند؛ تغییر این بخش نیازمند تأیید است.
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Drawing;
using System.Text.Json;
using System.Windows.Forms;

namespace AryaContractorManagement;

public static partial class FormMessageBox
{
    public static string PersianDigits(string? value)
    {
        if (string.IsNullOrEmpty(value)) return value ?? string.Empty;
        return value.Replace('0', '۰').Replace('1', '۱').Replace('2', '۲').Replace('3', '۳')
            .Replace('4', '۴').Replace('5', '۵').Replace('6', '۶').Replace('7', '۷')
            .Replace('8', '۸').Replace('9', '۹');
    }

    public static DialogResult Show(
        string text,
        string caption = "آریا",
        MessageBoxButtons buttons = MessageBoxButtons.OK,
        MessageBoxIcon icon = MessageBoxIcon.Information)
        => Show(null, text, caption, buttons, icon);

    public static DialogResult Show(
        IWin32Window? owner,
        string text,
        string caption = "آریا",
        MessageBoxButtons buttons = MessageBoxButtons.OK,
        MessageBoxIcon icon = MessageBoxIcon.Information)
    {
        using var dialog = new WebDialogForm(
            PersianDigits(text), PersianDigits(caption ?? "آریا"), buttons, icon);
        return owner is null ? dialog.ShowDialog() : dialog.ShowDialog(owner);
    }
}

internal sealed class WebDialogForm : Form
{
    private readonly WebView2 _web = new() { Dock = DockStyle.Fill };
    private readonly string _message;
    private readonly MessageBoxButtons _buttons;
    private readonly MessageBoxIcon _icon;
    private readonly bool _prompt;
    private readonly string _defaultValue;
    public string InputValue { get; private set; } = "";

    public WebDialogForm(
        string message,
        string caption,
        MessageBoxButtons buttons,
        MessageBoxIcon icon,
        bool prompt = false,
        string defaultValue = "")
    {
        _message = message;
        _buttons = buttons;
        _icon = icon;
        _prompt = prompt;
        _defaultValue = defaultValue;

        Text = caption;
        RightToLeft = RightToLeft.Yes;
        RightToLeftLayout = true;
        StartPosition = FormStartPosition.CenterParent;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        ShowInTaskbar = false;
        MinimizeBox = false;
        MaximizeBox = false;
        Width = prompt ? 520 : 540;
        Height = prompt ? 285 : 245;
        MinimumSize = new Size(420, prompt ? 250 : 210);
        MaximumSize = new Size(760, 520);
        Font = new Font("Segoe UI", 9.5f);
        Controls.Add(_web);
        Load += async (_, _) => await InitializeAsync();
    }

    private async Task InitializeAsync()
    {
        try
        {
            var wwwroot = Path.Combine(AppContext.BaseDirectory, "LocalServer", "wwwroot");
            if (!Directory.Exists(wwwroot))
                throw new DirectoryNotFoundException("فایل‌های رابط آریا پیدا نشدند.");
            var userData = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "AryaContractorManagement", "Data", "DialogWebView2");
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
            _web.CoreWebView2.NavigationCompleted += (_, e) => { if (!e.IsSuccess) { DialogResult = DialogResult.Cancel; Close(); } };
            var results = GetResults(_buttons);
            var primary = GetPrimary(_buttons);
            var icon = _icon switch
            {
                MessageBoxIcon.Error or MessageBoxIcon.Hand or MessageBoxIcon.Stop => "error",
                MessageBoxIcon.Warning or MessageBoxIcon.Exclamation => "warning",
                MessageBoxIcon.Question => "question",
                _ => "info"
            };
            var query = "?mode=" + (_prompt ? "prompt" : "message")
                + "&message=" + Uri.EscapeDataString(_message)
                + "&buttons=" + Uri.EscapeDataString(string.Join(",", results))
                + "&default=" + Uri.EscapeDataString(primary)
                + "&icon=" + Uri.EscapeDataString(icon)
                + "&value=" + Uri.EscapeDataString(_defaultValue);
            _web.CoreWebView2.Navigate("https://arya.local/desktop-dialog.html" + query);
        }
        catch (Exception ex)
        {
            try { MessageBox.Show(this, "نمایش پیام در رابط آریا انجام نشد.\\n\\n" + ex.Message, Text, MessageBoxButtons.OK, MessageBoxIcon.Error); } catch { }
            DialogResult = DialogResult.Cancel;
            Close();
        }
    }

    private void HandleWebMessage(string json)
    {
        try
        {
            using var document = JsonDocument.Parse(json);
            var root = document.RootElement;
            if (!root.TryGetProperty("type", out var type) || type.GetString() != "arya-dialog-result")
                return;
            InputValue = root.TryGetProperty("value", out var value) ? value.GetString() ?? "" : "";
            var resultText = root.TryGetProperty("result", out var result) ? result.GetString() : null;
            DialogResult = Enum.TryParse<DialogResult>(resultText, true, out var parsed)
                ? parsed : DialogResult.OK;
            Close();
        }
        catch
        {
            DialogResult = DialogResult.Cancel;
            Close();
        }
    }

    private static string[] GetResults(MessageBoxButtons buttons) => buttons switch
    {
        MessageBoxButtons.OK => ["OK"],
        MessageBoxButtons.OKCancel => ["OK", "Cancel"],
        MessageBoxButtons.YesNo => ["Yes", "No"],
        MessageBoxButtons.YesNoCancel => ["Yes", "No", "Cancel"],
        MessageBoxButtons.RetryCancel => ["Retry", "Cancel"],
        MessageBoxButtons.AbortRetryIgnore => ["Abort", "Retry", "Ignore"],
        _ => ["OK"]
    };

    private static string GetPrimary(MessageBoxButtons buttons) => buttons switch
    {
        MessageBoxButtons.YesNo or MessageBoxButtons.YesNoCancel => "Yes",
        MessageBoxButtons.RetryCancel or MessageBoxButtons.AbortRetryIgnore => "Retry",
        _ => "OK"
    };
}
