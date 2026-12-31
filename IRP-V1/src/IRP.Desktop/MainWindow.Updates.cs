/* وضعیت مرحله D: پیش از به‌روزرسانی، WebView متوقف و نسخه منطقیِ restore-verified به‌همراه نسخه فیزیکی WAL/PITR تهیه می‌شود؛ مهلت HTTP برای این فرایند ۱۶۰ دقیقه است. تغییر بعدی نیازمند تأیید مالک پروژه است. */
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
        private async Task CheckForUpdatesAsync(bool showNoUpdate, bool automatic = false)
        {
            if (_updateCheckRunning) return;
            _updateCheckRunning = true;
            try
            {
                _status.Text = "در حال بررسی نسخه جدید...";
                using var response = await UpdateHttp.GetAsync(UpdateManifestUrl, HttpCompletionOption.ResponseHeadersRead);
                response.EnsureSuccessStatusCode();
                var manifest = await response.Content.ReadFromJsonAsync<UpdateManifest>();
                if (manifest is null || !Version.TryParse(NormalizeVersion(manifest.Version), out var latest))
                    throw new InvalidDataException("اطلاعات نسخه جدید معتبر نیست.");
                var current = Assembly.GetExecutingAssembly().GetName().Version ?? new Version(1, 0, 0, 0);
                if (latest <= current)
                {
                    _status.Text = "نسخه آریا به‌روز است.";
                    if (showNoUpdate)
                        FormMessageBox.Show(this, "نسخه فعلی برنامه به‌روز است.\nنسخه: " + FormMessageBox.PersianDigits(current.ToString(3)),
                            "بررسی بروزرسانی", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    return;
                }

                var deltaBaseMatches = manifest.GetDeltaFromVersions().Any(version =>
                    Version.TryParse(NormalizeVersion(version), out var supportedBase) && supportedBase == current) ||
                    (Version.TryParse(NormalizeVersion(manifest.DeltaFromVersion), out var legacyBase) && legacyBase == current);
                var useDelta = manifest.IsDelta && deltaBaseMatches;
                var selectedUrl = useDelta
                    ? manifest.DownloadUrl
                    : (!string.IsNullOrWhiteSpace(manifest.FullDownloadUrl) ? manifest.FullDownloadUrl : manifest.DownloadUrl);
                var selectedHash = useDelta
                    ? manifest.Sha256
                    : (!string.IsNullOrWhiteSpace(manifest.FullSha256) ? manifest.FullSha256 : manifest.Sha256);
                var selectedSize = useDelta
                    ? manifest.SizeBytes
                    : (manifest.FullSizeBytes > 0 ? manifest.FullSizeBytes : manifest.SizeBytes);

                if (!Uri.TryCreate(selectedUrl, UriKind.Absolute, out var downloadUri) ||
                    downloadUri.Scheme != Uri.UriSchemeHttps ||
                    downloadUri.Host != "github.com" ||
                    !IsSha256(selectedHash))
                    throw new InvalidDataException("نشانی یا شناسه صحت فایل به‌روزرسانی معتبر نیست.");

                // Reuse a completed download from the shared Updates folder before offering a new transfer.
                var updateDirectory = Path.Combine(_dataDirectory, "Updates");
                var safeVersion = string.Concat(latest.ToString(3).Where(char.IsLetterOrDigit));
                var cachedName = useDelta ? "Arya-Delta-" + safeVersion + ".exe" : "Arya-Setup-" + safeVersion + ".exe";
                var cachedInstaller = Path.Combine(updateDirectory, cachedName);
                var cachedIsValid = false;
                var completedPartial = cachedInstaller + ".download";
                if (!File.Exists(cachedInstaller) && File.Exists(completedPartial))
                {
                    var partialInfo = new FileInfo(completedPartial);
                    if (selectedSize <= 0 || partialInfo.Length == selectedSize)
                    {
                        await using var partialStream = File.OpenRead(completedPartial);
                        var partialHash = Convert.ToHexString(await SHA256.HashDataAsync(partialStream));
                        if (string.Equals(partialHash, selectedHash, StringComparison.OrdinalIgnoreCase))
                            File.Move(completedPartial, cachedInstaller, overwrite: true);
                        else
                        {
                            try { File.Delete(completedPartial); } catch { }
                        }
                    }
                }
                if (File.Exists(cachedInstaller))
                {                var cachedInfo = new FileInfo(cachedInstaller);
                    if (selectedSize <= 0 || cachedInfo.Length == selectedSize)
                    {
                        await using var cachedStream = File.OpenRead(cachedInstaller);
                        var cachedHash = Convert.ToHexString(await SHA256.HashDataAsync(cachedStream));
                        cachedIsValid = string.Equals(cachedHash, selectedHash, StringComparison.OrdinalIgnoreCase);
                    }
                    if (!cachedIsValid)
                    {
                        try { File.Delete(cachedInstaller); } catch { }
                    }
                }

                var notes = string.IsNullOrWhiteSpace(manifest.ReleaseNotes) ? "بهبودها و اصلاحات نسخه جدید." : manifest.ReleaseNotes;
                var updateKind = useDelta ? "به‌روزرسانی کم‌حجم (فقط فایل‌های تغییرکرده)" : "بسته کامل (برای نسخه‌های قدیمی‌تر)";
                var answer = FormMessageBox.Show(this,
                    "نسخه جدید آریا منتشر شده است.\n\nنسخه فعلی: " + FormMessageBox.PersianDigits(current.ToString(3))
                    + "\nنسخه جدید: " + latest.ToString(3)
                    + "\nروش دریافت: " + updateKind
                    + (selectedSize > 0 ? "\nحجم دانلود: " + FormatBytes(selectedSize) : "")
                    + "\n\nتغییرات:\n" + notes
                    + (cachedIsValid
                        ? "\n\nفایل کامل این نسخه قبلاً دریافت شده است؛ صحت آن بررسی و تأیید شد و دانلود مجدد لازم نیست.\n\nاکنون نصب شود؟"
                        : "\n\nفایل‌های لازم در پس‌زمینه دریافت می‌شوند و برنامه هنگام دانلود قابل استفاده است. نصب پس از خروج عادی از برنامه انجام می‌شود.\n\nاکنون دریافت و نصب شود؟"),
                    "به‌روزرسانی آریا", MessageBoxButtons.YesNo, MessageBoxIcon.Information);
                if (answer != DialogResult.Yes)
                {
                    _status.Text = "به‌روزرسانی به زمان دیگری موکول شد.";
                    return;
                }

                await DownloadAndInstallUpdateAsync(downloadUri, selectedHash, selectedSize, automatic, useDelta, latest.ToString(3));
            }
            catch (HttpRequestException)
            {
                _updateProgress.Visible = false;
                _updateDetails.Text = "";
                _status.Text = "بررسی به‌روزرسانی به اتصال اینترنت نیاز دارد.";
                if (showNoUpdate) FormMessageBox.Show(this, "برای بررسی نسخه جدید، اتصال اینترنت را بررسی کنید.",
                    "به‌روزرسانی آریا", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
            catch (TaskCanceledException)
            {
                _updateProgress.Visible = false;
                _updateDetails.Text = "";
                _cancelUpdate.Visible = false;
                _stopUpdate.Visible = false;
                _cancelDownload = null;
                _status.Text = "دانلود به‌روزرسانی لغو شد.";
            }
            catch (Exception ex)
            {
                _updateProgress.Visible = false;
                _updateDetails.Text = "";
                _cancelUpdate.Visible = false;
                _stopUpdate.Visible = false;
                _cancelDownload = null;
                _status.Text = "بررسی به‌روزرسانی ناموفق بود.";
                if (showNoUpdate) FormMessageBox.Show(this, "بررسی به‌روزرسانی انجام نشد.\n\n" + ex.Message,
                    "به‌روزرسانی آریا", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
            finally
            {
                _updateCheckRunning = false;
            }
        }

        private async Task DownloadAndInstallUpdateAsync(Uri downloadUri, string expectedHash, long expectedSize, bool silent, bool useDelta, string version)
        {
            var updateDirectory = Path.Combine(_dataDirectory, "Updates");
            Directory.CreateDirectory(updateDirectory);
            var safeVersion = string.Concat(version.Where(char.IsLetterOrDigit));
            var updateFileName = useDelta ? "Arya-Delta-" + safeVersion + ".exe" : "Arya-Setup-" + safeVersion + ".exe";
            var installerPath = Path.Combine(updateDirectory, updateFileName);
            var partialPath = installerPath + ".download";
            var metadataPath = installerPath + ".json";
            using var downloadCancellation = new CancellationTokenSource();
            _cancelDownload = downloadCancellation.Cancel;
            var cancellationToken = downloadCancellation.Token;
            var updaterStarted = false;
            _cancelUpdate.Visible = true;
            _stopUpdate.Visible = true;
            _updateProgress.Visible = true;
            _updateProgress.Style = ProgressBarStyle.Continuous;
            _updateProgress.Value = 0;
            _updateDetails.Text = "نسخه " + version + " · " + (expectedSize > 0 ? "۰٪ · " + FormatBytes(expectedSize) : "در حال دریافت");
            _status.Text = "در حال دریافت بسته به‌روزرسانی در پس‌زمینه؛ برنامه قابل استفاده است.";

            async Task<bool> IsValidInstallerAsync(string path)
            {
                if (!File.Exists(path)) return false;
                var info = new FileInfo(path);
                if (expectedSize > 0 && info.Length != expectedSize) return false;
                await using var cached = File.OpenRead(path);
                var hash = Convert.ToHexString(await SHA256.HashDataAsync(cached, cancellationToken));
                return string.Equals(hash, expectedHash, StringComparison.OrdinalIgnoreCase);
            }
            try
            {
                // A verified installer is kept on disk and reused; retries never download it again.
                if (!await IsValidInstallerAsync(installerPath))
                {
                    if (File.Exists(installerPath)) File.Delete(installerPath);

                    var resumeAllowed = false;
                    if (File.Exists(metadataPath) && File.Exists(partialPath))
                    {
                        try
                        {
                            using var metadata = JsonDocument.Parse(await File.ReadAllTextAsync(metadataPath, cancellationToken));
                            var root = metadata.RootElement;
                            resumeAllowed =
                                root.GetProperty("url").GetString() == downloadUri.AbsoluteUri &&
                                string.Equals(root.GetProperty("sha256").GetString(), expectedHash, StringComparison.OrdinalIgnoreCase) &&
                                root.GetProperty("sizeBytes").GetInt64() == expectedSize;
                        }
                        catch { resumeAllowed = false; }
                    }

                    if (!resumeAllowed)
                    {
                        if (File.Exists(partialPath)) File.Delete(partialPath);
                        if (File.Exists(metadataPath)) File.Delete(metadataPath);
                        var metadata = JsonSerializer.Serialize(new { url = downloadUri.AbsoluteUri, sha256 = expectedHash, sizeBytes = expectedSize });
                        await File.WriteAllTextAsync(metadataPath, metadata, cancellationToken);
                    }

                    var offset = File.Exists(partialPath) ? new FileInfo(partialPath).Length : 0L;
                    if (expectedSize > 0 && offset > expectedSize)
                    {
                        File.Delete(partialPath);
                        offset = 0;
                    }
                    if (expectedSize > 0 && offset == expectedSize && File.Exists(partialPath))
                    {
                        await using var completedPart = File.OpenRead(partialPath);
                        var completedHash = Convert.ToHexString(await SHA256.HashDataAsync(completedPart, cancellationToken));
                        if (string.Equals(completedHash, expectedHash, StringComparison.OrdinalIgnoreCase))
                        {
                            File.Move(partialPath, installerPath, overwrite: true);
                            try { File.Delete(metadataPath); } catch { }
                        }
                        else
                        {
                            File.Delete(partialPath);
                            offset = 0;
                        }
                    }

                    if (!File.Exists(installerPath))
                    {
                    using var request = new HttpRequestMessage(HttpMethod.Get, downloadUri);
                    if (offset > 0)
                        request.Headers.Range = new System.Net.Http.Headers.RangeHeaderValue(offset, null);

                    using var response = await UpdateHttp.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
                    if (offset > 0 && response.StatusCode == HttpStatusCode.RequestedRangeNotSatisfiable)
                    {
                        response.EnsureSuccessStatusCode();
                    }
                    response.EnsureSuccessStatusCode();

                    var append = offset > 0 &&
                        response.StatusCode == HttpStatusCode.PartialContent &&
                        response.Content.Headers.ContentRange?.From == offset;
                    if (offset > 0 && !append)
                    {
                        // The server ignored Range or returned an unrelated segment: restart safely.
                        offset = 0;
                    }

                    var segmentLength = response.Content.Headers.ContentLength;
                    var total = expectedSize > 0 ? expectedSize :
                        (append && response.Content.Headers.ContentRange?.Length is > 0
                            ? response.Content.Headers.ContentRange.Length
                            : segmentLength);

                    await using var input = await response.Content.ReadAsStreamAsync(cancellationToken);
                    await using var output = new FileStream(
                        partialPath,
                        append ? FileMode.Append : FileMode.Create,
                        FileAccess.Write, FileShare.None, 1024 * 128, useAsync: true);

                    var buffer = new byte[1024 * 128];
                    var downloadClock = Stopwatch.StartNew();
                    long received = offset;
                    while (true)
                    {
                        var count = await input.ReadAsync(buffer.AsMemory(0, buffer.Length), cancellationToken);
                        if (count == 0) break;
                        await output.WriteAsync(buffer.AsMemory(0, count), cancellationToken);
                        received += count;
                        if (total is > 0)
                        {
                            var value = (int)Math.Clamp(received * 1000 / total.Value, 0, 1000);
                            _updateProgress.Value = value;
                            var bytesPerSecond = (received - offset) / Math.Max(1, downloadClock.Elapsed.TotalSeconds);                        var remainingSeconds = bytesPerSecond > 0 ? (total.Value - received) / bytesPerSecond : 0;
                            var remaining = TimeSpan.FromSeconds(Math.Max(0, remainingSeconds));
                            var eta = remaining.TotalHours >= 1 ? remaining.ToString(@"hh\:mm\:ss") : remaining.ToString(@"mm\:ss");
                            var speed = FormatBytes((long)bytesPerSecond) + "/s";
                            _updateDetails.Text = $"{value / 10.0:0.0}% · {FormatBytes(received)} / {FormatBytes(total.Value)} · {speed} · باقی‌مانده {eta}";
                        }
                        else _updateDetails.Text = "نسخه " + version + " · " + FormatBytes(received);
                        _status.Text = "دریافت بسته به‌روزرسانی در پس‌زمینه؛ برنامه قابل استفاده است.";
                    }
                    await output.FlushAsync(cancellationToken);
                    await output.DisposeAsync();

                    var completedLength = new FileInfo(partialPath).Length;
                    if (expectedSize > 0 && completedLength != expectedSize)
                        throw new EndOfStreamException("دانلود هنوز کامل نشده است؛ بخش دریافت‌شده حفظ شد و در تلاش بعدی ادامه پیدا می‌کند.");

                    _updateProgress.Value = 1000;
                    _updateDetails.Text = "۱۰۰٪ · بررسی صحت فایل";
                    await using var downloaded = File.OpenRead(partialPath);
                    var actualHash = Convert.ToHexString(await SHA256.HashDataAsync(downloaded, cancellationToken));
                    if (!string.Equals(actualHash, expectedHash, StringComparison.OrdinalIgnoreCase))
                    {
                        File.Delete(partialPath);
                        throw new InvalidDataException("فایل دریافتی با شناسه صحت انتشار مطابقت ندارد؛ دریافت بعدی از ابتدا انجام می‌شود.");
                    }

                    File.Move(partialPath, installerPath, overwrite: true);
                    try { File.Delete(metadataPath); } catch { }
                    }
                }

                var updaterPath = Path.Combine(AppContext.BaseDirectory, "AryaUpdater.exe");
                if (!File.Exists(updaterPath))
                    throw new FileNotFoundException("ابزار مستقل مدیریت نصب در پوشه برنامه پیدا نشد.", updaterPath);
                if (!await RequestWebViewPreparationAsync())
                    throw new InvalidOperationException("ذخیره عملیات و تهیه پشتیبان قابل بازیابی پیش از به‌روزرسانی کامل نشد.");

                var start = new ProcessStartInfo(updaterPath)
                {
                    UseShellExecute = true,
                    WorkingDirectory = AppContext.BaseDirectory
                };
                start.ArgumentList.Add(Environment.ProcessId.ToString());
                start.ArgumentList.Add(installerPath);
                start.ArgumentList.Add(AppContext.BaseDirectory);
                start.ArgumentList.Add(expectedHash);
                start.ArgumentList.Add("--installer");
                if (silent) start.ArgumentList.Add("--silent");
                if (_lanMode) start.ArgumentList.Add("--lan");
                _ = Process.Start(start) ?? throw new InvalidOperationException("ابزار مستقل به‌روزرسانی اجرا نشد.");
                updaterStarted = true;

                _pendingUpdateReady = true;
                _updateProgress.Visible = false;
                _updateDetails.Text = "نصب‌کننده مستقل نسخه " + version + " اجرا شد";
                _status.Text = "نصب‌کننده مستقل اجرا شد؛ بررسی آمادگی، مهلت پاسخ و بستن ایمن آریا بر عهده نصب‌کننده است.";
                // The updater owns the PREPARE/READY handshake and requests shutdown only
                // after it has accepted READY and is ready to continue installation.
            }
            catch
            {
                if (!updaterStarted && _pendingUpdateReady)
                    CancelWebViewPreparation();
                _updateProgress.Visible = false;
                _updateDetails.Text = File.Exists(partialPath)
                    ? "نسخه " + version + " · دریافت ناقص نگهداری شد"
                    : "";
                throw;
            }
            finally
            {
                _cancelDownload = null;
            }
        }

        private void CancelUpdateDownload()
        {
            _cancelDownload?.Invoke();
            _ = ReleaseBackupMaintenanceLockAsync();
        }

        private async Task ReleaseBackupMaintenanceLockAsync()
        {
            try
            {
                using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(5) };
                using var response = await client.PostAsync(LocalUrl + "/api/backup/verify/release", content: null);
                if (!response.IsSuccessStatusCode)
                    DiagnosticService.Record("update.maintenance-lock.release.failed", new { status = (int)response.StatusCode }, "warning");
            }
            catch (Exception exception)
            {
                DiagnosticService.Record("update.maintenance-lock.release.failed", new { error = exception.Message }, "warning");
            }
        }

        private string RollbackDirectory => Path.Combine(_dataDirectory, "Updates", "PreviousStable");
        private string RollbackVersionPath => Path.Combine(Path.GetDirectoryName(RollbackDirectory)!, "PreviousStable.version");

        private void UpdateRollbackButton()
        {
            _rollbackUpdate.Visible = Directory.Exists(RollbackDirectory) &&
                File.Exists(Path.Combine(RollbackDirectory, "AryaContractorManagement.exe"));
            if (_rollbackUpdate.Visible && File.Exists(RollbackVersionPath))
            {
                var version = File.ReadAllText(RollbackVersionPath).Trim();
                _rollbackUpdate.Text = "بازگشت به نسخه " + version;
            }
        }

        private void CreateRollbackSnapshot()
        {
            var installDirectory = Path.GetFullPath(AppContext.BaseDirectory);
            var parent = Path.GetDirectoryName(RollbackDirectory)!;
            Directory.CreateDirectory(parent);
            var temporary = RollbackDirectory + ".new-" + Guid.NewGuid().ToString("N");
            Directory.CreateDirectory(temporary);
            try
            {
                foreach (var directory in Directory.EnumerateDirectories(installDirectory, "*", SearchOption.AllDirectories))
                {
                    var relative = Path.GetRelativePath(installDirectory, directory);
                    Directory.CreateDirectory(Path.Combine(temporary, relative));
                }
                foreach (var file in Directory.EnumerateFiles(installDirectory, "*", SearchOption.AllDirectories))
                {                var relative = Path.GetRelativePath(installDirectory, file);
                    var destination = Path.Combine(temporary, relative);
                    Directory.CreateDirectory(Path.GetDirectoryName(destination)!);
                    File.Copy(file, destination, overwrite: true);
                }

                var current = Assembly.GetExecutingAssembly().GetName().Version?.ToString(3) ?? "نامشخص";

                var old = RollbackDirectory + ".old";
                if (Directory.Exists(old)) Directory.Delete(old, recursive: true);
                if (Directory.Exists(RollbackDirectory)) Directory.Move(RollbackDirectory, old);
                Directory.Move(temporary, RollbackDirectory);
                File.WriteAllText(RollbackVersionPath, current);
                if (Directory.Exists(old)) Directory.Delete(old, recursive: true);
                PrepareRollbackLauncher();
                UpdateRollbackButton();
            }
            catch
            {
                try { if (Directory.Exists(temporary)) Directory.Delete(temporary, recursive: true); } catch { }
                throw;
            }
        }

        private void PrepareRollbackLauncher()
        {
            var updatesDirectory = Path.GetDirectoryName(RollbackDirectory)!;
            Directory.CreateDirectory(updatesDirectory);
            var scriptPath = Path.Combine(updatesDirectory, "rollback-previous.ps1");
            var script = """
    param([string]$InstallDirectory, [string]$BackupDirectory)
    while (Get-Process -Name 'AryaContractorManagement' -ErrorAction SilentlyContinue) {
        Start-Sleep -Seconds 2
    }
    & "$env:SystemRoot\System32\robocopy.exe" $BackupDirectory $InstallDirectory /MIR /R:3 /W:2
    if ($LASTEXITCODE -le 7) {
        Start-Process (Join-Path $InstallDirectory 'AryaContractorManagement.exe')
    } else {
        Set-Content -Path (Join-Path $BackupDirectory 'rollback-error.txt') -Value "Robocopy exit code: $LASTEXITCODE"
    }
    """;
            File.WriteAllText(scriptPath, script);

            var desktop = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
            if (!string.IsNullOrWhiteSpace(desktop) && Directory.Exists(desktop))
            {
                var launcherPath = Path.Combine(desktop, "بازگشت به نسخه پایدار آریا.vbs");
                var install = AppContext.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);
                var arguments = "-NoProfile -ExecutionPolicy Bypass -File \"" + scriptPath +
                    "\" \"" + install + "\" \"" + RollbackDirectory + "\"";
                var vbs = "Set shell = CreateObject(\"Shell.Application\")\r\n" +
                    "shell.ShellExecute \"powershell.exe\", \"" + arguments.Replace("\"", "\"\"") +
                    "\", \"\", \"runas\", 1\r\n";
                File.WriteAllText(launcherPath, vbs);
            }
        }

        private void RollbackToPreviousVersion()
        {
            if (!Directory.Exists(RollbackDirectory)) return;
            var version = File.Exists(RollbackVersionPath) ? File.ReadAllText(RollbackVersionPath).Trim() : "قبلی";
            var answer = FormMessageBox.Show(this,
                "نسخه فعلی آریا بسته می‌شود و نسخه پایدار " + version + " از نسخه پشتیبان محلی بازگردانی خواهد شد.\\n\\nاطلاعات پایگاه‌داده و داده‌های کاربر حفظ می‌شوند. ادامه می‌دهید؟",
                "بازگشت به نسخه پایدار", MessageBoxButtons.YesNo, MessageBoxIcon.Warning);
            if (answer != DialogResult.Yes) return;

            var scriptPath = Path.Combine(Path.GetDirectoryName(RollbackDirectory)!, "rollback-previous.ps1");
            var start = new ProcessStartInfo("powershell.exe")
            {
                UseShellExecute = true,
                Verb = "runas",
                WorkingDirectory = Path.GetDirectoryName(scriptPath)!
            };
            start.ArgumentList.Add("-NoProfile");
            start.ArgumentList.Add("-ExecutionPolicy");
            start.ArgumentList.Add("Bypass");
            start.ArgumentList.Add("-File");
            start.ArgumentList.Add(scriptPath);
            start.ArgumentList.Add(AppContext.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar));
            start.ArgumentList.Add(RollbackDirectory);
            var rollbackProcess = Process.Start(start);
            if (rollbackProcess is null) throw new InvalidOperationException("ابزار بازگردانی نسخه قبلی اجرا نشد.");
            Close();
        }


        private string UpdatePreferencesPath => Path.Combine(_dataDirectory, "update-preferences.json");

        private UpdatePreferences LoadUpdatePreferences()
        {
            try
            {
                if (File.Exists(UpdatePreferencesPath))
                    return JsonSerializer.Deserialize<UpdatePreferences>(File.ReadAllText(UpdatePreferencesPath)) ?? new UpdatePreferences();
            }
            catch { }
            return new UpdatePreferences();
        }

        private void SaveUpdatePreferences()    {
            Directory.CreateDirectory(_dataDirectory);
            File.WriteAllText(UpdatePreferencesPath, JsonSerializer.Serialize(_updatePreferences, new JsonSerializerOptions { WriteIndented = true }));
            _nextAutomaticCheckAt = DateTime.Now.AddSeconds(5);
        }

        private async Task ListenForUpdatePreparationAsync()
        {
            while (!IsDisposed)
            {
                try
                {
                    await using var pipe = new NamedPipeServerStream(
                        UpdatePreparationPipeName, PipeDirection.InOut, 1,
                        PipeTransmissionMode.Byte, PipeOptions.Asynchronous | PipeOptions.CurrentUserOnly);
                    await pipe.WaitForConnectionAsync();
                    using var reader = new StreamReader(pipe, Encoding.UTF8, leaveOpen: true);
                    using var writer = new StreamWriter(pipe, new UTF8Encoding(false), leaveOpen: true) { AutoFlush = true };
                    var command = await reader.ReadLineAsync().WaitAsync(TimeSpan.FromSeconds(10));
                    if (!string.Equals(command, "PREPARE", StringComparison.Ordinal))
                    {
                        await writer.WriteLineAsync("REJECT: فرمان نامعتبر");
                        continue;
                    }

                    var ready = await RequestWebViewPreparationAsync();
                    await writer.WriteLineAsync(ready ? "READY" : "REJECT: ذخیره‌سازی یا آماده‌سازی کامل نشد");
                    if (ready)
                    {
                        var nextCommand = await reader.ReadLineAsync().WaitAsync(TimeSpan.FromSeconds(75));
                        if (string.Equals(nextCommand, "CLOSE", StringComparison.Ordinal))
                        {
                            if (!IsDisposed && IsHandleCreated)
                                BeginInvoke(new Action(Close));
                        }
                        else
                        {
                            CancelWebViewPreparation();
                        }
                    }
                }
                catch (ObjectDisposedException) { return; }
                catch (InvalidOperationException) when (IsDisposed) { return; }
                catch (Exception ex)
                {
                    DiagnosticService.Record("update.prepare-pipe.error", new { error = ex.Message });
                    await Task.Delay(500);
                }
            }
        }

        private async Task<bool> RequestWebViewPreparationAsync()
        {
            if (_pendingUpdateReady) return true;
            if (InvokeRequired)
            {
                var marshalled = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
                BeginInvoke(new Action(async () =>
                {
                    try { marshalled.TrySetResult(await RequestWebViewPreparationAsync()); }
                    catch (Exception ex) { marshalled.TrySetException(ex); }
                }));
                return await marshalled.Task;
            }
            if (Interlocked.Exchange(ref _updatePreparationRunning, 1) != 0)
                return false;
            var webViewPrepared = false;
            try
            {
                if (_web.CoreWebView2 is null || _web.IsDisposed) return false;
                _updateTimer.Stop();
                _status.Text = "در حال ذخیره و تکمیل عملیات جاری برای به‌روزرسانی...";
                _updatePreparationCompletion = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
                _web.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "arya-prepare-update" }));
                var completed = await _updatePreparationCompletion.Task.WaitAsync(TimeSpan.FromSeconds(55));
                if (!completed)
                {
                    _updateTimer.Start();
                    _status.Text = "آماده‌سازی کامل نشد؛ برنامه باز می‌ماند و نصب آغاز نمی‌شود.";
                    return false;
                }

                webViewPrepared = true;
                _status.Text = "در حال تهیه و آزمون بازیابی نسخه پشتیبان پیش از به‌روزرسانی...";
                using (var backupClient = new HttpClient { Timeout = TimeSpan.FromMinutes(160) })
                using (var backupResponse = await backupClient.PostAsync(LocalUrl + "/api/backup/verify", content: null))
                {
                    if (!backupResponse.IsSuccessStatusCode)
                        throw new InvalidOperationException(
                            "تهیه و آزمون بازیابی نسخه پشتیبان ناموفق بود (HTTP " +
                            (int)backupResponse.StatusCode + "). نصب نسخه جدید آغاز نمی‌شود.");
                }

                _pendingUpdateReady = true;
                _status.Text = "همه عملیات ذخیره‌سازی تکمیل شد؛ آریا آماده بسته‌شدن است.";
                return true;
            }
            catch (Exception ex)
            {
                if (webViewPrepared)
                    CancelWebViewPreparation();
                _updateTimer.Start();
                _status.Text = "آماده‌سازی برای به‌روزرسانی ناموفق بود؛ برنامه باز می‌ماند.";
                DiagnosticService.Record("update.prepare.failed", new { error = ex.Message });
                return false;
            }
            finally
            {
                _updatePreparationCompletion = null;
                Interlocked.Exchange(ref _updatePreparationRunning, 0);
            }
        }

        private void CancelWebViewPreparation()
        {
            if (InvokeRequired)        {
                if (!IsDisposed && IsHandleCreated)
                    BeginInvoke(new Action(CancelWebViewPreparation));
                return;
            }

            try
            {
                if (_web.CoreWebView2 is not null && !_web.IsDisposed)
                    _web.CoreWebView2.PostWebMessageAsJson(
                        JsonSerializer.Serialize(new { type = "arya-cancel-update-preparation" }));
            }
            catch (Exception ex)
            {
                DiagnosticService.Record("update.prepare.cancel.failed", new { error = ex.Message });
            }

            _pendingUpdateReady = false;
            _ = ReleaseBackupMaintenanceLockAsync();
            _updateTimer.Start();
            _status.Text = "درخواست به‌روزرسانی لغو شد؛ آریا باز می‌ماند و قابل استفاده است.";
        }
}
