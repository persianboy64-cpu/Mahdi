// وضعیت: ارتباط پیام‌ها و نمایش وضعیت پوسته نصب آنلاین آریا؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Reflection;
using System.Security.Cryptography;
using System.Text.Json;
using System.Windows.Forms;

sealed partial class OnlineSetupForm
{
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


}
