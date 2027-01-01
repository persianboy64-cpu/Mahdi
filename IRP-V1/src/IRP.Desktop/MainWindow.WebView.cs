/* وضعیت: پل WebView2 میزبان ویندوز؛ انتخاب و ذخیره مسیر پشتیبان ثانویه با اعتبارسنجی دسترسی و تنظیمات قابل بازخوانی زنده. تغییر بعدی نیازمند تأیید مالک پروژه است. */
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
                else if (type == "arya-get-backup-preferences")
                {
                    SendBackupPreferencesToWebView();
                }
                else if (type == "arya-browse-backup-folder")
                {
                    BrowseBackupFolder();
                }
                else if (type == "arya-save-backup-settings")
                {
                    SaveBackupSettings(root);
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
                _status.Text = "عملیات تنظیمات ناموفق بود: " + ex.Message;
                SendBackupSettingsResult(false, ex.Message);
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


        private string BackupSettingsPath => Path.Combine(_dataDirectory, "backup-settings.json");

        private string ReadSecondaryBackupDirectory()
        {
            try
            {
                if (!File.Exists(BackupSettingsPath)) return string.Empty;
                using var document = JsonDocument.Parse(File.ReadAllText(BackupSettingsPath));
                return document.RootElement.GetProperty("Arya").GetProperty("Backup")
                    .GetProperty("SecondaryDirectory").GetString() ?? string.Empty;
            }
            catch { return string.Empty; }
        }

        private void SendBackupPreferencesToWebView()
        {
            if (_web.CoreWebView2 is null) return;
            _web.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new
            {
                type = "arya-backup-preferences",
                secondaryDirectory = ReadSecondaryBackupDirectory(),
                primaryDirectory = Path.Combine(_dataDirectory, "Backups")
            }));
        }

        private void BrowseBackupFolder()
        {
            using var dialog = new FolderBrowserDialog
            {
                Description = "پوشه مقصد کپی ثانویه پشتیبان‌گیری را انتخاب کنید.",
                UseDescriptionForTitle = true,
                ShowNewFolderButton = true,
                SelectedPath = ReadSecondaryBackupDirectory()
            };
            if (dialog.ShowDialog(this) != DialogResult.OK || _web.CoreWebView2 is null) return;
            _web.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new
            {
                type = "arya-backup-folder-selected",
                path = dialog.SelectedPath
            }));
        }

        private void SaveBackupSettings(JsonElement root)
        {
            var directory = root.TryGetProperty("secondaryDirectory", out var value)
                ? value.GetString()?.Trim() ?? string.Empty
                : string.Empty;

            if (!string.IsNullOrWhiteSpace(directory))
            {
                if (!(directory.StartsWith(@"\\", StringComparison.Ordinal)
                    || directory.StartsWith("//", StringComparison.Ordinal)))
                    throw new InvalidOperationException("مسیر کپی ثانویه باید UNC باشد؛ مانند \\\\Server\\Share\\AryaBackups.");

                if (!Path.IsPathFullyQualified(directory))
                    throw new InvalidOperationException("مسیر UNC واردشده معتبر نیست.");

                directory = Path.GetFullPath(directory);
                Directory.CreateDirectory(directory);
                var probePath = Path.Combine(directory, ".arya-write-test-" + Guid.NewGuid().ToString("N"));
                using (new FileStream(probePath, FileMode.CreateNew, FileAccess.Write, FileShare.None)) { }
                File.Delete(probePath);
            }

            Directory.CreateDirectory(_dataDirectory);
            var json = JsonSerializer.Serialize(new
            {
                Arya = new { Backup = new { SecondaryDirectory = directory } }
            }, new JsonSerializerOptions { WriteIndented = true });
            var temporaryPath = BackupSettingsPath + ".partial";
            File.WriteAllText(temporaryPath, json, new UTF8Encoding(false));
            File.Move(temporaryPath, BackupSettingsPath, overwrite: true);

            _status.Text = string.IsNullOrWhiteSpace(directory)
                ? "کپی ثانویه پشتیبان‌گیری غیرفعال شد؛ نسخه اصلی همچنان ذخیره می‌شود."
                : "مسیر کپی ثانویه پشتیبان‌گیری ذخیره شد و دسترسی نوشتن تأیید شد.";
            SendBackupPreferencesToWebView();
            SendBackupSettingsResult(true, _status.Text);
        }

        private void SendBackupSettingsResult(bool success, string message)
        {
            if (_web.CoreWebView2 is null) return;
            _web.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new
            {
                type = "arya-backup-settings-result",
                success,
                message
            }));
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
