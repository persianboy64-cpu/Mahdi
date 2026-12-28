// وضعیت: بررسی نسخه، دریافت بسته و اجرای نصب به‌روزرسان؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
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
    private async Task CheckUpdatesAsync()
    {
        if (_busy) return;
        if (!IsValidInstallDirectory(_installPath.Text))
        {
            PersianFormMessageBox.Show("ابتدا پوشه نصب آریا را انتخاب کنید.", Text, MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }
        SetBusy(true, "در حال دریافت اطلاعات آخرین نسخه...");
        ResetSelection();
        try
        {
            using var response = await Http.GetAsync(ManifestUrl, HttpCompletionOption.ResponseHeadersRead);
            response.EnsureSuccessStatusCode();
            _manifest = await response.Content.ReadFromJsonAsync<UpdateManifest>()
                ?? throw new InvalidDataException("اطلاعات نسخه جدید قابل خواندن نیست.");
            if (!Version.TryParse(NormalizeVersion(_manifest.Version), out var latest))
                throw new InvalidDataException("شماره نسخه منتشرشده معتبر نیست.");
            var current = CurrentVersion;
            _latest.Text = "آخرین نسخه منتشرشده: " + PersianDigits(latest.ToString(3));
            if (latest <= current)
            {
                _status.Text = "این نصب از آخرین نسخه جدیدتر یا هم‌نسخه است.";
                PersianFormMessageBox.Show("نسخه نصب‌شده به‌روز است.", Text, MessageBoxButtons.OK, MessageBoxIcon.Information);
                return;
            }

            var baseMatches = _manifest.GetDeltaFromVersions().Any(x =>
                Version.TryParse(NormalizeVersion(x), out var baseVersion) && baseVersion == current) ||
                (Version.TryParse(NormalizeVersion(_manifest.DeltaFromVersion), out var legacy) && legacy == current);
            _isDelta = _manifest.IsDelta && baseMatches;
            _selectedUrl = _isDelta ? _manifest.DownloadUrl :
                (!string.IsNullOrWhiteSpace(_manifest.FullDownloadUrl) ? _manifest.FullDownloadUrl : _manifest.DownloadUrl);
            _selectedHash = _isDelta ? _manifest.Sha256 :
                (!string.IsNullOrWhiteSpace(_manifest.FullSha256) ? _manifest.FullSha256 : _manifest.Sha256);
            _selectedSize = _isDelta ? _manifest.SizeBytes :
                (_manifest.FullSizeBytes > 0 ? _manifest.FullSizeBytes : _manifest.SizeBytes);
            if (!Uri.TryCreate(_selectedUrl, UriKind.Absolute, out var uri) ||
                uri.Scheme != Uri.UriSchemeHttps || uri.Host != "github.com" ||
                !IsSha256(_selectedHash))
                throw new InvalidDataException("نشانی یا شناسه صحت بسته به‌روزرسانی معتبر نیست.");

            Directory.CreateDirectory(_cacheDirectory);
            var safeVersion = string.Concat(_manifest.Version.Where(char.IsLetterOrDigit));
            var fileName = (_isDelta ? "Arya-Delta-" : "Arya-Setup-") + safeVersion + ".exe";
            _selectedFile = Path.Combine(_cacheDirectory, fileName);
            if (!await IsCachedFileValidAsync(_selectedFile))
            {
                // A crash may happen after the last byte is written but before the
                // temporary download is renamed. Verify and promote that complete file.
                var completedPartial = _selectedFile + ".download";
                if (File.Exists(completedPartial))
                {
                    var partialInfo = new FileInfo(completedPartial);
                    var partialMatchesSize = _selectedSize <= 0 || partialInfo.Length == _selectedSize;
                    if (partialMatchesSize)
                    {
                        await using var partialStream = File.OpenRead(completedPartial);
                        var partialHash = Convert.ToHexString(await SHA256.HashDataAsync(partialStream));
                        if (string.Equals(partialHash, _selectedHash, StringComparison.OrdinalIgnoreCase))
                            File.Move(completedPartial, _selectedFile, true);
                        else
                            try { File.Delete(completedPartial); } catch { }
                    }
                    else
                        try { File.Delete(completedPartial); } catch { }
                }
            }
            if (await IsCachedFileValidAsync(_selectedFile))
            {
                _status.Text = "فایل کامل این نسخه از قبل دریافت شده و صحت آن تأیید شد؛ آماده نصب است.";
                _install.Enabled = true;
                _download.Enabled = false;
            }
            else
            {
                _status.Text = (_isDelta ? "بسته کم‌حجم تغییرات" : "نصاب کامل") +
                    " آماده دریافت است. حجم: " + FormatBytes(_selectedSize);
                _download.Enabled = true;
            }
        }
        catch (Exception ex)
        {
            _status.Text = "بررسی نسخه ناموفق بود.";
            PersianFormMessageBox.Show("بررسی به‌روزرسانی انجام نشد.\\n\\n" + ex.Message, Text,
                MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        finally { SetBusy(false); }
    }

    private async Task DownloadAsync()
    {
        if (_busy || string.IsNullOrWhiteSpace(_selectedFile)) return;
        SetBusy(true, "در حال دریافت بسته به‌روزرسانی...");
        _progress.Value = 0;
        try
        {
            if (await IsCachedFileValidAsync(_selectedFile))
            {
                _status.Text = "فایل کامل قبلی پیدا شد و صحت آن تأیید شد؛ دانلود مجدد لازم نیست.";
            }
            else
            {
                var partial = _selectedFile + ".download";
                try { if (File.Exists(partial)) File.Delete(partial); } catch { }
                using var response = await Http.GetAsync(_selectedUrl, HttpCompletionOption.ResponseHeadersRead);
                response.EnsureSuccessStatusCode();
                var total = _selectedSize > 0 ? _selectedSize : response.Content.Headers.ContentLength ?? 0;
                await using var input = await response.Content.ReadAsStreamAsync();
                await using var output = new FileStream(partial, FileMode.Create, FileAccess.Write, FileShare.None, 131072, true);
                var buffer = new byte[131072];
                long received = 0;
                while (true)
                {
                    var count = await input.ReadAsync(buffer);
                    if (count == 0) break;
                    await output.WriteAsync(buffer.AsMemory(0, count));
                    received += count;
                    if (total > 0) _progress.Value = (int)Math.Clamp(received * 1000 / total, 0, 1000);
                    _status.Text = "دریافت‌شده: " + FormatBytes(received) +
                        (total > 0 ? " از " + FormatBytes(total) : "");
                }
                await output.FlushAsync();
                if (_selectedSize > 0 && new FileInfo(partial).Length != _selectedSize)
                    throw new EndOfStreamException("حجم فایل دریافتی کامل نیست؛ فایل ناقص برای نصب پذیرفته نشد.");
                await using var stream = File.OpenRead(partial);
                var hash = Convert.ToHexString(await SHA256.HashDataAsync(stream));
                if (!string.Equals(hash, _selectedHash, StringComparison.OrdinalIgnoreCase))
                    throw new InvalidDataException("صحت فایل دریافتی تأیید نشد؛ نصب انجام نمی‌شود.");
                File.Move(partial, _selectedFile, true);
            }
            _progress.Value = 1000;
            _status.Text = "دریافت و بررسی صحت فایل کامل شد؛ آماده اجرا است.";
            _install.Enabled = true;
            _download.Enabled = false;
        }
        catch (Exception ex)
        {
            _status.Text = "دریافت کامل نشد؛ اجرای فایل ناقص مجاز نیست.";
            PersianFormMessageBox.Show("دریافت به‌روزرسانی کامل نشد.\\n\\n" + ex.Message, Text,
                MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        finally { SetBusy(false); }
    }

    private async Task<bool> IsCachedFileValidAsync(string path)
    {
        if (!File.Exists(path)) return false;
        var info = new FileInfo(path);
        if (_selectedSize > 0 && info.Length != _selectedSize) return false;
        await using var stream = File.OpenRead(path);
        var hash = Convert.ToHexString(await SHA256.HashDataAsync(stream));
        return string.Equals(hash, _selectedHash, StringComparison.OrdinalIgnoreCase);
    }

    private async Task StartInstallationAsync()
    {
        if (_busy || !File.Exists(_selectedFile) || !IsValidInstallDirectory(_installPath.Text)) return;
        try
        {
            var start = new ProcessStartInfo(Environment.ProcessPath!)
            {
                UseShellExecute = true,
                WorkingDirectory = AppContext.BaseDirectory
            };
            start.ArgumentList.Add("0");
            start.ArgumentList.Add(_selectedFile);
            start.ArgumentList.Add(Path.GetFullPath(_installPath.Text));
            start.ArgumentList.Add(_selectedHash);
            start.ArgumentList.Add("--installer");
            _install.Enabled = false;
            _status.Text = "نصب‌کننده مستقل در حال اجراست؛ بررسی آمادگی، مهلت پاسخ و در صورت نیاز توقف اجباری را خود نصب‌کننده مدیریت می‌کند.";
            _ = Process.Start(start) ?? throw new InvalidOperationException("فرایند نصب به‌روزرسانی اجرا نشد.");
            Close();
        }
        catch (Exception ex)
        {
            _install.Enabled = File.Exists(_selectedFile);
            _status.Text = "آماده‌سازی یا اجرای نصب انجام نشد؛ آریا بسته نمی‌شود.";
            PersianFormMessageBox.Show("اجرای نصب‌کننده ناموفق بود.\n\n" + ex.Message, Text,
                MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }


}
