// وضعیت: تشخیص و انتخاب مسیر نصب آریا؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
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
    private void DetectInstallDirectory()
    {
        var candidates = new List<string>();
        foreach (var hive in new[] { Registry.LocalMachine, Registry.CurrentUser })
        {
            try
            {
                using var root = hive.OpenSubKey(@"SoftwareAryaContractorManagement");
                var path = root?.GetValue("InstallLocation") as string;
                if (!string.IsNullOrWhiteSpace(path)) candidates.Add(path);
            }
            catch { }
            foreach (var view in new[] { RegistryView.Registry64, RegistryView.Registry32 })
            {
                try
                {
                    using var viewRoot = RegistryKey.OpenBaseKey(hive == Registry.LocalMachine ? RegistryHive.LocalMachine : RegistryHive.CurrentUser, view);
                    using var uninstall = viewRoot.OpenSubKey(@"SoftwareMicrosoftWindowsCurrentVersionUninstall");
                    if (uninstall is null) continue;
                    foreach (var name in uninstall.GetSubKeyNames())
                    {
                        using var item = uninstall.OpenSubKey(name);
                        var display = item?.GetValue("DisplayName") as string;
                        if (display?.Contains("Arya", StringComparison.OrdinalIgnoreCase) != true) continue;
                        var location = item?.GetValue("InstallLocation") as string;
                        if (!string.IsNullOrWhiteSpace(location)) candidates.Add(location);
                    }
                }
                catch { }
            }
        }
        var found = candidates.FirstOrDefault(IsValidInstallDirectory);
        if (!string.IsNullOrWhiteSpace(found)) _installPath.Text = Path.GetFullPath(found);
        RefreshCurrentVersion();
    }

    private static bool IsValidInstallDirectory(string path) =>
        File.Exists(Path.Combine(path, "AryaContractorManagement.exe")) &&
        File.Exists(Path.Combine(path, "LocalServer", "IRP.Api.exe"));

    private void BrowseInstallDirectory()
    {
        using var picker = new FolderBrowserDialog
        {
            Description = "پوشه‌ای را انتخاب کنید که فایل اصلی آریا در آن نصب شده است.",
            UseDescriptionForTitle = true,
            ShowNewFolderButton = false,
            SelectedPath = Directory.Exists(_installPath.Text) ? _installPath.Text : ""
        };
        if (picker.ShowDialog(this) != DialogResult.OK) return;
        if (!IsValidInstallDirectory(picker.SelectedPath))
        {
            PersianFormMessageBox.Show("پوشه انتخاب‌شده، مسیر نصب معتبر آریا نیست.", Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }
        _installPath.Text = Path.GetFullPath(picker.SelectedPath);
        RefreshCurrentVersion();
        ResetSelection();
    }

    private void RefreshCurrentVersion()
    {
        var version = CurrentVersion;
        _current.Text = version.Major == 0 && version.Minor == 0
            ? "نسخه نصب‌شده: شناسایی نشد"
            : "نسخه نصب‌شده: " + PersianDigits(version.ToString(3));
        if (string.IsNullOrWhiteSpace(_installPath.Text))
            _status.Text = "پوشه نصب آریا شناسایی نشد؛ آن را انتخاب کنید.";
    }


}
