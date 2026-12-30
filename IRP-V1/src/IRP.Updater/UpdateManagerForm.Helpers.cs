// وضعیت: توابع کمکی و وضعیت انتخاب بسته به‌روزرسان؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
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
