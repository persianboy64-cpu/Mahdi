/* وضعیت: بخش عیب‌یابی و تشخیص از میزبان ویندوز آریا؛ انتقال به فایل partial بدون تغییر رفتار. تغییر بعدی نیازمند تأیید مالک پروژه است. */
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
        private void ShowDiagnostics()
        {
            try
            {
                var consentChoice = FormMessageBox.Show(this,
                    "وضعیت ارسال گزارش فنی به سرور: " + (DiagnosticService.CloudEnabled ? "فعال" : "غیرفعال") +
                    "\n\nYes: فعال‌کردن ارسال ابری\nNo: غیرفعال‌کردن ارسال ابری\nCancel: ادامه به مرکز گزارش‌ها",
                    "تنظیم حریم خصوصی خطایابی", MessageBoxButtons.YesNoCancel, MessageBoxIcon.Information);
                if (consentChoice == DialogResult.Yes || consentChoice == DialogResult.No)
                {
                    DiagnosticService.SaveCloudConsent(consentChoice == DialogResult.Yes);
                    FormMessageBox.Show(this, consentChoice == DialogResult.Yes
                        ? "ارسال گزارش‌های فنی فعال شد."
                        : "ارسال ابری غیرفعال شد؛ گزارش محلی همچنان ثبت می‌شود.",
                        "مرکز خطایابی آریا", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    return;
                }

                var cloudStatus = DiagnosticService.GetCloudStatus();
                var lastSuccessfulSend = DateTimeOffset.TryParse(cloudStatus.LastSuccessfulSendUtc, out var sentAt)
                    ? sentAt.ToLocalTime().ToString("yyyy/MM/dd HH:mm:ss")
                    : "هنوز ارسال موفقی ثبت نشده است";
                var lastError = string.IsNullOrWhiteSpace(cloudStatus.LastError)
                    ? "خطای ثبت‌شده‌ای وجود ندارد"
                    : cloudStatus.LastError;
                var choice = FormMessageBox.Show(this,
                    "گزارش محلی در این مسیر ذخیره می‌شود:\n" + DiagnosticService.DirectoryPath +
                    "\n\nوضعیت ارسال ابری: " + (cloudStatus.Enabled ? "فعال" : "غیرفعال") +
                    "\nنسخه برنامه: " + cloudStatus.AppVersion +
                    "\nآخرین ارسال موفق: " + lastSuccessfulSend +
                    "\nآخرین خطای ارسال: " + lastError +
                    "\nگزارش‌های در صف ارسال: " + cloudStatus.QueuedEvents +
                    "\n\nYes: ساخت بسته گزارش قابل تحلیل\nNo: بازکردن پوشه گزارش‌ها\nCancel: بستن",
                    "مرکز خطایابی آریا", MessageBoxButtons.YesNoCancel, MessageBoxIcon.Information);
                if (choice == DialogResult.Yes)
                {
                    var bundle = DiagnosticService.CreateBundle();
                    Process.Start(new ProcessStartInfo("explorer.exe", "/select,\"" + bundle + "\"") { UseShellExecute = true });
                }
                else if (choice == DialogResult.No)
                    Process.Start(new ProcessStartInfo(DiagnosticService.DirectoryPath) { UseShellExecute = true });
                DiagnosticService.Record("diagnostics.center.opened", new { action = choice.ToString(), cloudEnabled = DiagnosticService.CloudEnabled });
            }
            catch (Exception ex) { DiagnosticService.Exception("diagnostics.center", ex); }
        }

        private static int? SafeExitCode(Process? process)
        {
            try { return process is { HasExited: true } ? process.ExitCode : null; } catch { return null; }
        }

        private const string DiagnosticScript = """
        (() => {
          const send = (name, details = {}) => {
            try { chrome.webview.postMessage({ type: 'arya-diagnostic', name, details }); } catch {}
          };
          send('document.ready', { path: location.pathname });
          window.addEventListener('error', e => send('javascript.error', {
            message: String(e.message || 'unknown').slice(0, 800),
            source: e.filename ? e.filename.split('/').pop() : '',
            line: e.lineno || 0,
            column: e.colno || 0,
            stack: String(e.error && e.error.stack || '').slice(0, 1600)
          }));
          window.addEventListener('unhandledrejection', e => {
            const reason = e.reason;
            send('javascript.unhandled-rejection', {
              type: String(reason && reason.name || typeof reason).slice(0, 100),
              reason: String(reason && (reason.message || reason) || 'unknown').slice(0, 800),
              stack: String(reason && reason.stack || '').slice(0, 1600)
            });
          });
          document.addEventListener('click', e => {
            const el = e.target && e.target.closest ? e.target.closest('button,a,[role="button"],input[type="submit"]') : null;
            if (!el) return;
            send('ui.action', {
              tag: String(el.tagName || '').toLowerCase(),          id: String(el.id || '').slice(0, 80),
              role: String(el.getAttribute('role') || '').slice(0, 40),
              action: String(el.getAttribute('data-action') || el.getAttribute('aria-label') || '').slice(0, 100),
              path: location.pathname
            });
          }, true);
          document.addEventListener('submit', e => {
            const form = e.target;
            send('ui.form.submit', {
              formId: String(form && form.id || '').slice(0, 80),
              submitterId: String(e.submitter && e.submitter.id || '').slice(0, 80),
              path: location.pathname
            });
          }, true);
          document.addEventListener('change', e => {
            const el = e.target;
            if (!el || !el.matches || !el.matches('input,select,textarea')) return;
            send('ui.field.change', {
              fieldId: String(el.id || '').slice(0, 80),
              fieldType: String(el.type || el.tagName || '').toLowerCase().slice(0, 30),
              path: location.pathname
            });
          }, true);
          document.addEventListener('visibilitychange', () => send('window.visibility', { state: document.visibilityState, path: location.pathname }));
          const originalFetch = window.fetch;
          window.fetch = async function(...args) {
            const input = args[0];
            const raw = typeof input === 'string' ? input : input && input.url || '';
            let path = 'unknown';
            try { path = new URL(raw, location.href).pathname; } catch {}
            const method = String((args[1] && args[1].method) || (input && input.method) || 'GET').toUpperCase();
            const started = performance.now();
            try {
              const response = await originalFetch.apply(this, args);
              send('http.fetch', { method, path, status: response.status, elapsedMs: Math.round(performance.now() - started) });
              return response;
            } catch (error) {
              send('http.fetch.error', { method, path, elapsedMs: Math.round(performance.now() - started), message: String(error && error.message || error).slice(0, 250) });
              throw error;
            }
          };
        })();
        """;

        private sealed class UpdateManifest
        {
            public string Version { get; set; } = "";
            public string DownloadUrl { get; set; } = "";
            public string Sha256 { get; set; } = "";
            public string ReleaseNotes { get; set; } = "";
            public long SizeBytes { get; set; }
            public bool IsDelta { get; set; }
            public string DeltaFromVersion { get; set; } = "";
            public JsonElement DeltaFromVersions { get; set; }

            public IReadOnlyList<string> GetDeltaFromVersions()
            {
                if (DeltaFromVersions.ValueKind == JsonValueKind.String)
                {
                    var single = DeltaFromVersions.GetString();
                    return string.IsNullOrWhiteSpace(single) ? [] : [single];
                }
                if (DeltaFromVersions.ValueKind == JsonValueKind.Array)
                    return DeltaFromVersions.EnumerateArray()
                        .Where(item => item.ValueKind == JsonValueKind.String)
                        .Select(item => item.GetString()!)
                        .Where(value => !string.IsNullOrWhiteSpace(value))
                        .ToArray();
                return [];
            }
            public string FullDownloadUrl { get; set; } = "";
            public string FullSha256 { get; set; } = "";
            public long FullSizeBytes { get; set; }
        }
}
