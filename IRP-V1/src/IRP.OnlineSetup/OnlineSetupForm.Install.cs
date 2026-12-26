// وضعیت: دریافت، اعتبارسنجی و نصب بسته آنلاین آریا؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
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
    private async Task InstallLatestAsync()
    {
        var root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AryaContractorManagement", "OnlineSetup");
        Directory.CreateDirectory(root);
        var installerPath = Path.Combine(root, "Arya-Setup-Windows-x64.exe");
        try
        {
            using var client = new HttpClient(new HttpClientHandler { AutomaticDecompression = DecompressionMethods.All })
            {
                Timeout = TimeSpan.FromMinutes(15)
            };
            client.DefaultRequestHeaders.UserAgent.ParseAdd("Arya-Online-Setup/1.0");
            SetStatus("در حال دریافت اطلاعات آخرین نسخه...");
            using var manifestResponse = await client.GetAsync(ManifestUrl, HttpCompletionOption.ResponseHeadersRead, _cts.Token);
            manifestResponse.EnsureSuccessStatusCode();
            var manifest = await manifestResponse.Content.ReadFromJsonAsync<UpdateManifest>(cancellationToken: _cts.Token)
                ?? throw new InvalidDataException("فایل اطلاعات نسخه خالی یا نامعتبر است.");

            if (string.IsNullOrWhiteSpace(manifest.Version) ||
                string.IsNullOrWhiteSpace(manifest.FullDownloadUrl) ||
                manifest.FullSizeBytes <= 0 ||
                manifest.FullSizeBytes > 1024L * 1024 * 1024 ||
                manifest.FullSha256.Length != 64 || !manifest.FullSha256.All(Uri.IsHexDigit))
                throw new InvalidDataException("اطلاعات فایل نصب در فهرست انتشار معتبر نیست.");

            if (!Uri.TryCreate(manifest.FullDownloadUrl, UriKind.Absolute, out var downloadUri) ||
                downloadUri.Scheme != Uri.UriSchemeHttps ||
                !string.Equals(downloadUri.Host, "github.com", StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("نشانی دریافت فایل نصب معتبر یا امن نیست.");

            SetStatus("در حال دریافت نسخه " + manifest.Version + "...");
            _progressVisible = true;
            _progressValue = 0;
            UpdateUi();

            using var response = await client.GetAsync(downloadUri, HttpCompletionOption.ResponseHeadersRead, _cts.Token);
            response.EnsureSuccessStatusCode();
            var total = response.Content.Headers.ContentLength ?? manifest.FullSizeBytes;
            await using (var input = await response.Content.ReadAsStreamAsync(_cts.Token))
            await using (var output = new FileStream(installerPath, FileMode.Create, FileAccess.Write, FileShare.None, 128 * 1024, true))
            {
                var buffer = new byte[128 * 1024];
                long received = 0;
                int count;
                while ((count = await input.ReadAsync(buffer, _cts.Token)) > 0)
                {
                    await output.WriteAsync(buffer.AsMemory(0, count), _cts.Token);
                    received += count;
                    if (total > 0)
                    {
                        _progressValue = (int)Math.Clamp(received * 1000 / total, 0, 1000);
                        SetStatus("دریافت نسخه " + manifest.Version + " — " + FormatBytes(received) + " از " + FormatBytes(total));
                        UpdateUi();
                    }
                }
            }

            SetStatus("در حال بررسی صحت فایل نصب...");
            await using (var file = File.OpenRead(installerPath))
            {
                var hash = Convert.ToHexString(await SHA256.HashDataAsync(file, _cts.Token));
                if (!string.Equals(hash, manifest.FullSha256, StringComparison.OrdinalIgnoreCase))
                    throw new InvalidDataException("تأیید صحت فایل نصب ناموفق بود؛ فایل اجرا نخواهد شد.");
            }

            SetStatus("دریافت و بررسی کامل شد؛ نصب‌کننده ویندوز اجرا می‌شود...");
            _finished = true;
            _buttonText = "بستن";
            _progressVisible = true;
            _progressValue = 1000;
            UpdateUi();
            _ = Process.Start(new ProcessStartInfo(installerPath) { UseShellExecute = true })
                ?? throw new InvalidOperationException("اجرای نصب‌کننده ویندوز آغاز نشد.");
        }
        catch (OperationCanceledException)
        {
            TryDelete(installerPath);
            SetStatus("عملیات نصب لغو شد.");
            Finish();
        }
        catch (Exception ex)
        {
            TryDelete(installerPath);
            SetStatus("نصب آنلاین انجام نشد:\\r\\n" + ex.Message);
            _progressVisible = false;
            _progressValue = 0;
            Finish();
        }
    }


}
