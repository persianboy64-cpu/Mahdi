/* وضعیت: بخش ارتباط WebView2 از میزبان ویندوز آریا؛ انتقال به فایل partial بدون تغییر رفتار. تغییر بعدی نیازمند تأیید مالک پروژه است. */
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
        private void HandleWebMessage(string json)
        {
            try
            {
                using var document = JsonDocument.Parse(json);
                var root = document.RootElement;
                if (!root.TryGetProperty("type", out var typeElement)) return;
                var type = typeElement.GetString();
                if (type == "arya-desktop-action")
                {
                    var action = root.TryGetProperty("action", out var actionElement) ? actionElement.GetString() : "";
                    if (action == "cancelUpdate" || action == "stopUpdate") CancelUpdateDownload();
                    else if (action == "rollback") RollbackToPreviousVersion();
                    else if (action == "diagnostics") ShowDiagnostics();
                }
                else if (type == "arya-diagnostic")
                {
                    var name = root.TryGetProperty("name", out var eventName) ? eventName.GetString() : "unknown";
                    var details = root.TryGetProperty("details", out var eventDetails) ? eventDetails.Clone() : default;
                    var level = string.Equals(name, "javascript.error", StringComparison.OrdinalIgnoreCase)
                        || string.Equals(name, "javascript.unhandled-rejection", StringComparison.OrdinalIgnoreCase)
                        || string.Equals(name, "http.fetch.error", StringComparison.OrdinalIgnoreCase)
                        ? "error" : "info";
                    if (details.ValueKind == JsonValueKind.Object
                        && details.TryGetProperty("status", out var status)
                        && status.TryGetInt32(out var statusCode))
                        level = statusCode >= 500 ? "error" : statusCode >= 400 ? "warning" : level;
                    DiagnosticService.Record("web." + (name ?? "unknown"), details.ValueKind == JsonValueKind.Undefined ? null : details, level);
                }
                else if (type == "arya-get-application-info")
                {
                    SendApplicationInfoToWebView();
                }
                else if (type == "arya-update-settings")
                {
                    _updatePreferences.Enabled = root.TryGetProperty("enabled", out var enabled) && enabled.GetBoolean();
                    _updatePreferences.StartTime = root.TryGetProperty("startTime", out var start) ? start.GetString() ?? "02:00" : "02:00";
                    _updatePreferences.EndTime = root.TryGetProperty("endTime", out var end) ? end.GetString() ?? "05:00" : "05:00";
                    _updatePreferences.IntervalMinutes = root.TryGetProperty("intervalMinutes", out var interval) ? Math.Clamp(interval.GetInt32(), 15, 360) : 60;
                    SaveUpdatePreferences();
                    _status.Text = _updatePreferences.Enabled ? "زمان‌بندی به‌روزرسانی خودکار ذخیره شد." : "به‌روزرسانی خودکار غیرفعال است.";
                }
                else if (type == "arya-check-updates")
                {
                    _ = CheckForUpdatesAsync(showNoUpdate: true, automatic: false);
                }
                else if (type == "arya-update-ready")
                {
                    var ok = root.TryGetProperty("ok", out var ready) && ready.GetBoolean();
                    _updatePreparationCompletion?.TrySetResult(ok);
                    if (!ok && root.TryGetProperty("error", out var error))
                        _status.Text = "آماده‌سازی برای به‌روزرسانی ناموفق بود: " + error.GetString();
                }
            }
            catch (Exception ex)
            {
                _status.Text = "ذخیره تنظیمات به‌روزرسانی ناموفق بود: " + ex.Message;
            }
        }

        /* وضعیت: نسخه واقعی فایل اجرایی ویندوز به رابط مشترک آریا ارسال می‌شود؛ این مقدار از نسخه ثابت وب حدس زده نمی‌شود. */
        private void SendApplicationInfoToWebView()
        {
            if (_web.CoreWebView2 is null) return;
            var assembly = Assembly.GetExecutingAssembly();
            var version = assembly.GetName().Version?.ToString(3) ?? "نامشخص";
            var build = FileVersionInfo.GetVersionInfo(Application.ExecutablePath).ProductVersion ?? version;
            var payload = JsonSerializer.Serialize(new
            {
                type = "arya-application-info",
                version,
                build,
                platform = _lanMode ? "ویندوز — میزبان شبکه محلی" : "ویندوز — نسخه آفلاین",
                shellVersion = "پوسته محلی همراه بسته نصب"
            });
            _web.CoreWebView2.PostWebMessageAsJson(payload);
        }

        private void SendUpdatePreferencesToWebView()
        {
            if (_web.CoreWebView2 is null) return;
            var payload = JsonSerializer.Serialize(new
            {
                type = "arya-update-preferences",
                enabled = _updatePreferences.Enabled,
                startTime = _updatePreferences.StartTime,
                endTime = _updatePreferences.EndTime,
                intervalMinutes = _updatePreferences.IntervalMinutes
            });
            _web.CoreWebView2.PostWebMessageAsJson(payload);
        }
}
