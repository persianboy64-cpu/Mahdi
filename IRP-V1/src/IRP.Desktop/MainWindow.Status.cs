/* وضعیت: بخش وضعیت و نوار اطلاعات از میزبان ویندوز آریا؛ انتقال به فایل partial بدون تغییر رفتار. تغییر بعدی نیازمند تأیید مالک پروژه است. */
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

public sealed partial class MainWindow
{
        private void UpdateDesktopStatusBar()
        {
            if (_web.IsDisposed || _web.CoreWebView2 is null) return;
            var payload = JsonSerializer.Serialize(new
            {
                type = "arya-desktop-status",
                status = _status.Text,
                details = _updateDetails.Text,
                progress = _updateProgress.Value,
                progressVisible = _updateProgress.Visible,
                cancelVisible = _cancelUpdate.Visible,
                stopVisible = _stopUpdate.Visible,
                rollbackVisible = _rollbackUpdate.Visible,
                rollbackText = string.IsNullOrWhiteSpace(_rollbackUpdate.Text) ? "بازگشت به نسخه پایدار قبلی" : _rollbackUpdate.Text,
                diagnosticsVisible = _diagnosticsButton.Visible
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
            private bool _visible;
            private string _text = "";
            public UiButton(Action changed, bool visible) { _changed = changed; _visible = visible; }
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

}
