// وضعیت: توابع کمکی چرخه نصب آنلاین آریا؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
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
