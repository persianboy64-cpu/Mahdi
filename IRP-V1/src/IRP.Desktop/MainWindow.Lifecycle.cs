/* وضعیت: بخش چرخه‌عمر سرویس محلی و زمان‌بندی از میزبان ویندوز آریا؛ انتقال به فایل partial بدون تغییر رفتار. تغییر بعدی نیازمند تأیید مالک پروژه است. */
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
        private async Task RunScheduledUpdateCheckAsync()
        {
            if (_updateCheckRunning || _pendingUpdateReady || !_updatePreferences.Enabled) return;
            var now = DateTime.Now;
            if (now < _nextAutomaticCheckAt || !IsWithinUpdateWindow(now)) return;
            _nextAutomaticCheckAt = now.AddMinutes(Math.Clamp(_updatePreferences.IntervalMinutes, 15, 360));
            await CheckForUpdatesAsync(showNoUpdate: false, automatic: true);
        }

        private bool IsWithinUpdateWindow(DateTime now)
        {
            if (!TimeOnly.TryParse(_updatePreferences.StartTime, out var start) ||
                !TimeOnly.TryParse(_updatePreferences.EndTime, out var end)) return false;
            var current = TimeOnly.FromDateTime(now);
            if (start == end) return true;        return start < end ? current >= start && current <= end : current >= start || current <= end;
        }

        private sealed class UpdatePreferences
        {
            public bool Enabled { get; set; } = true;
            public string StartTime { get; set; } = "02:00";
            public string EndTime { get; set; } = "05:00";
            public int IntervalMinutes { get; set; } = 60;
        }

        private static string NormalizeVersion(string value)
        {
            var normalized = value ?? string.Empty;
            var parts = normalized.Split('.');
            return parts.Length == 3 ? normalized + ".0" : normalized;
        }

        private static bool IsSha256(string value) =>
            value is { Length: 64 } && value.All(Uri.IsHexDigit);

        private static string FormatBytes(long bytes)
        {
            string[] units = ["B", "KB", "MB", "GB"];
            double size = bytes;
            var unit = 0;
            while (size >= 1024 && unit < units.Length - 1) { size /= 1024; unit++; }
            return size.ToString("0.0") + " " + units[unit];
        }

        private static List<string> GetLanAddresses()
        {
            return NetworkInterface.GetAllNetworkInterfaces()
                .Where(n => n.OperationalStatus == OperationalStatus.Up && n.NetworkInterfaceType != NetworkInterfaceType.Loopback)
                .SelectMany(n => n.GetIPProperties().UnicastAddresses)
                .Where(a => a.Address.AddressFamily == System.Net.Sockets.AddressFamily.InterNetwork && !IPAddress.IsLoopback(a.Address))
                .Select(a => a.Address.ToString()).Distinct().ToList();
        }

        private async Task EnsureWebView2RuntimeAsync()
        {
            try
            {
                if (!string.IsNullOrWhiteSpace(CoreWebView2Environment.GetAvailableBrowserVersionString()))
                    return;
            }
            catch (WebView2RuntimeNotFoundException)
            {
            }

            var installerPath = Path.Combine(
                AppContext.BaseDirectory, "Prerequisites", "MicrosoftEdgeWebView2RuntimeInstallerX64.exe");
            if (!File.Exists(installerPath))
                throw new FileNotFoundException(
                    "WebView2 Runtime روی ویندوز نصب نیست و فایل نصب آن نیز در بسته آریا وجود ندارد.",
                    installerPath);

            _status.Text = "در حال نصب پیش‌نیاز نمایش رابط آریا (WebView2)...";
            using var installer = Process.Start(new ProcessStartInfo
            {
                FileName = installerPath,
                Arguments = "/silent /install",
                UseShellExecute = true,
                WorkingDirectory = Path.GetDirectoryName(installerPath)!
            }) ?? throw new InvalidOperationException("نصب‌کننده WebView2 اجرا نشد.");

            await installer.WaitForExitAsync();

            try
            {
                if (!string.IsNullOrWhiteSpace(CoreWebView2Environment.GetAvailableBrowserVersionString()))
                    return;
            }
            catch (WebView2RuntimeNotFoundException)
            {
            }

            throw new InvalidOperationException(
                "نصب WebView2 Runtime کامل نشد. اتصال اینترنت را بررسی کنید و برنامه را دوباره اجرا کنید. کد خروج نصب‌کننده: "
                + installer.ExitCode);
        }

        private async Task WaitForServerAsync()
        {
            using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(2) };
            for (var attempt = 0; attempt < 60; attempt++)
            {
                if (_server is null || _server.HasExited)
                    throw new InvalidOperationException("سرویس محلی متوقف شد. فایل‌های بسته نصب را دوباره استخراج کنید.");
                try
                {
                    using var response = await client.GetAsync(LocalUrl + "/health");
                    if (response.IsSuccessStatusCode) return;
                }
                catch (HttpRequestException) { }
                catch (TaskCanceledException) { }
                await Task.Delay(500);
            }
            throw new TimeoutException("سرویس محلی در زمان مقرر آماده نشد.");
        }
        private async Task StopLocalServerAsync()
        {
            var server = _server;
            try
            {
                if (server is not null)
                {
                    if (!server.HasExited)
                    {
                        server.Kill(entireProcessTree: true);
                        if (!server.WaitForExit(15000))
                            DiagnosticService.Record("local-server.shutdown.timeout",
                                new { pid = server.Id, timeoutMs = 15000 }, "error");
                    }

                    DiagnosticService.Record("local-server.shutdown.completed",
                        new { pid = server.Id, exitCode = SafeExitCode(server) });
                }
            }
            catch (Exception ex)
            {
                DiagnosticService.Record("local-server.shutdown.error",
                    new { error = ex.ToString() }, "error");
            }
            finally
            {
                server?.Dispose();
                _server = null;
            }

            try
            {
                await _postgres.StopAsync();
                DiagnosticService.Record("postgresql.local.shutdown.completed",
                    new { dataDirectory = _postgres.DataDirectory });
            }
            catch (Exception ex)
            {
                DiagnosticService.Exception("postgresql.local.shutdown", ex);
            }
        }
}
