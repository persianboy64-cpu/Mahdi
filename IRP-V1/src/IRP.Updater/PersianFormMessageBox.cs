// وضعیت: پیام‌های ابزار به‌روزرسانی فقط با سطح WebView2 و کنترل‌های Modern Controls 2 نمایش داده می‌شوند؛ تغییر این بخش نیازمند تأیید است.
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Drawing;
using System.Text.Json;
using System.Windows.Forms;

internal static class PersianFormMessageBox
{
    public static DialogResult Show(
        string message,
        string title,
        MessageBoxButtons buttons,
        MessageBoxIcon icon,
        string? yesButtonText = null,
        string? noButtonText = null)
    {
        using var form = new UpdaterWebDialog(message, title, buttons, icon, yesButtonText, noButtonText);
        return form.ShowDialog();
    }
}

internal sealed class UpdaterWebDialog : Form
{
    private readonly WebView2 _web = new() { Dock = DockStyle.Fill };
    private readonly string _message;
    private readonly MessageBoxButtons _buttons;
    private readonly MessageBoxIcon _icon;
    private readonly string? _yesText;
    private readonly string? _noText;

    public UpdaterWebDialog(string message, string title, MessageBoxButtons buttons, MessageBoxIcon icon,
        string? yesText, string? noText)
    {
        _message = message;
        _buttons = buttons;
        _icon = icon;
        _yesText = yesText;
        _noText = noText;
        Text = title;
        RightToLeft = RightToLeft.Yes;
        RightToLeftLayout = true;
        StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        ShowInTaskbar = false;
        MinimizeBox = false;
        MaximizeBox = false;
        Width = 540;
        Height = 245;
        MinimumSize = new Size(420, 210);
        MaximumSize = new Size(760, 520);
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
                "AryaContractorManagement", "Data", "UpdaterDialogWebView2");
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
            var primary = _buttons is MessageBoxButtons.YesNo or MessageBoxButtons.YesNoCancel ? "Yes"
                : _buttons is MessageBoxButtons.RetryCancel or MessageBoxButtons.AbortRetryIgnore ? "Retry" : "OK";
            var icon = _icon switch
            {
                MessageBoxIcon.Error or MessageBoxIcon.Hand or MessageBoxIcon.Stop => "error",
                MessageBoxIcon.Warning or MessageBoxIcon.Exclamation => "warning",
                MessageBoxIcon.Question => "question",
                _ => "info"
            };
            var query = "?mode=message&message=" + Uri.EscapeDataString(_message)
                + "&buttons=" + Uri.EscapeDataString(string.Join(",", results))
                + "&default=" + Uri.EscapeDataString(primary)
                + "&icon=" + Uri.EscapeDataString(icon)
                + "&yesText=" + Uri.EscapeDataString(_yesText ?? "")
                + "&noText=" + Uri.EscapeDataString(_noText ?? "");
            _web.CoreWebView2.Navigate("https://arya.local/desktop-dialog.html" + query);
        }
        catch (Exception ex)
        {
            try { MessageBox.Show(this, "نمایش پیام در رابط به‌روزرسانی انجام نشد.\\n\\n" + ex.Message, Text, MessageBoxButtons.OK, MessageBoxIcon.Error); } catch { }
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
            if (!root.TryGetProperty("type", out var type) || type.GetString() != "arya-dialog-result") return;
            var resultText = root.TryGetProperty("result", out var result) ? result.GetString() : null;
            DialogResult = Enum.TryParse<DialogResult>(resultText, true, out var parsed) ? parsed : DialogResult.OK;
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
}
