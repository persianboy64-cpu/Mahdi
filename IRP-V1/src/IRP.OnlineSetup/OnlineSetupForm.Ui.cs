// وضعیت: آماده‌سازی رابط WebView2 با دارایی‌های مستقل Arya؛ وابستگی به Modern Controls حذف شده است. تغییر بعدی نیازمند تأیید مالک پروژه است.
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
    private async Task InitializeUiAsync()
    {
        try
        {
            var assets = ExtractUiAssets();
            await EnsureWebView2RuntimeAsync(assets);
            var userData = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "AryaContractorManagement", "OnlineSetup", "WebView2");
            Directory.CreateDirectory(userData);
            var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: userData);
            await _web.EnsureCoreWebView2Async(environment);
            _web.CoreWebView2.Settings.IsStatusBarEnabled = false;
            _web.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
            _web.CoreWebView2.Settings.IsZoomControlEnabled = false;
            _web.CoreWebView2.Settings.AreDevToolsEnabled = false;
            _web.CoreWebView2.SetVirtualHostNameToFolderMapping(
                "arya.local", assets, CoreWebView2HostResourceAccessKind.DenyCors);
            _web.CoreWebView2.WebMessageReceived += (_, e) => HandleWebMessage(e.WebMessageAsJson);
            _web.CoreWebView2.NavigationCompleted += (_, e) =>
            {
                if (!e.IsSuccess)
                {
                    SetStatus("بارگذاری رابط نصب آنلاین ناموفق بود.");
                    Finish();
                    return;
                }
                _uiReady = true;
                UpdateUi();
                _ = InstallLatestAsync();
            };
            _web.CoreWebView2.Navigate("https://arya.local/online-setup.html");
        }
        catch (Exception ex)
        {
            try { MessageBox.Show(this, "راه‌اندازی رابط نصب آنلاین انجام نشد.\\n\\n" + ex.Message,
                "نصب آنلاین آریا", MessageBoxButtons.OK, MessageBoxIcon.Error); } catch { }
            Close();
        }
    }

    private static string ExtractUiAssets()
    {
        var root = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "AryaContractorManagement", "OnlineSetup", "WebAssets");
        Directory.CreateDirectory(root);
        var assembly = Assembly.GetExecutingAssembly();
        var resources = new[]
        {
            ("AryaOnlineSetup.online-setup.html", "online-setup.html"),
            ("AryaOnlineSetup.arya-online-setup.css", "arya-online-setup.css"),
            ("AryaOnlineSetup.arya-online-setup.js", "arya-online-setup.js")
        };
        foreach (var (resourceName, fileName) in resources)
        {
            using var source = assembly.GetManifestResourceStream(resourceName)
                ?? throw new FileNotFoundException("دارایی رابط نصب آنلاین پیدا نشد: " + resourceName);
            using var target = File.Create(Path.Combine(root, fileName));
            source.CopyTo(target);
        }
        var cssDirectory = Path.Combine(root, "css");
        var jsDirectory = Path.Combine(root, "js");
        Directory.CreateDirectory(cssDirectory);
        Directory.CreateDirectory(jsDirectory);
        File.Move(Path.Combine(root, "arya-online-setup.css"),
            Path.Combine(cssDirectory, "arya-online-setup.css"), overwrite: true);
        File.Move(Path.Combine(root, "arya-online-setup.js"),
            Path.Combine(jsDirectory, "arya-online-setup.js"), overwrite: true);
        return root;
    }

    private static async Task EnsureWebView2RuntimeAsync(string assetDirectory)
    {
        try
        {
            if (!string.IsNullOrWhiteSpace(CoreWebView2Environment.GetAvailableBrowserVersionString()))
                return;
        }
        catch (WebView2RuntimeNotFoundException) { }

        var installerPath = Path.Combine(assetDirectory, "MicrosoftEdgeWebView2RuntimeInstallerX64.exe");
        using (var client = new HttpClient { Timeout = TimeSpan.FromMinutes(5) })
        using (var response = await client.GetAsync(WebViewRuntimeUrl, HttpCompletionOption.ResponseHeadersRead))
        {
            response.EnsureSuccessStatusCode();
            await using var input = await response.Content.ReadAsStreamAsync();
            await using var output = new FileStream(installerPath, FileMode.Create, FileAccess.Write, FileShare.None);
            await input.CopyToAsync(output);
        }

        using var installer = Process.Start(new ProcessStartInfo
        {
            FileName = installerPath,
            Arguments = "/silent /install",
            UseShellExecute = true,
            WorkingDirectory = assetDirectory
        }) ?? throw new InvalidOperationException("نصب پیش‌نیاز نمایش رابط آغاز نشد.");
        await installer.WaitForExitAsync();
        try { File.Delete(installerPath); } catch { }
        try
        {
            if (!string.IsNullOrWhiteSpace(CoreWebView2Environment.GetAvailableBrowserVersionString()))
                return;
        }
        catch (WebView2RuntimeNotFoundException) { }
        throw new InvalidOperationException("پیش‌نیاز WebView2 نصب نشد. کد خروج: " + installer.ExitCode);
    }


}
