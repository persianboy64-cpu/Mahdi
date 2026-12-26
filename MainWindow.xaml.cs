// وضعیت: میزبان مستقل WPF/WebView2 برای اجرای کتابخانه ModernControls؛ تغییر بعدی فقط با تأیید مالک پروژه.
using System;
using System.IO;
using System.Text.Json;
using System.Windows;
using Microsoft.Web.WebView2.Core;

namespace ModernControlsWpf
{
    public partial class MainWindow : Window
    {
        private const string Origin = "https://app.local/";

        // رشته‌ی اتصال خودتان را اینجا بگذارید
        private const string Cs = "Server=.;Database=TestDb;Integrated Security=true;TrustServerCertificate=true";
        private readonly SqlItemStore _store = new SqlItemStore(Cs);

        public MainWindow()
        {
            InitializeComponent();
            Loaded += async (s, e) =>
            {
                try
                {
                    await Web.EnsureCoreWebView2Async();
                    var core = Web.CoreWebView2;
                    core.SetVirtualHostNameToFolderMapping("app.local",
                        Path.Combine(AppContext.BaseDirectory, "wwwroot"),
                        CoreWebView2HostResourceAccessKind.DenyCors);
                    core.NavigationStarting += (o, a) => a.Cancel = !(a.Uri.StartsWith(Origin) || a.Uri.StartsWith("blob:" + Origin) || a.Uri.StartsWith("data:image/png"));
                    core.WebMessageReceived += OnMessage;
                    core.Navigate(Origin + "demo.html");
                }
                catch (Exception ex) { MessageBox.Show(ex.Message); }
            };
        }

        // پل بین جاوااسکریپت و C#
        private async void OnMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            if (!e.Source.StartsWith(Origin)) return;
            long id = 0;
            object reply;
            try
            {
                using var doc = JsonDocument.Parse(e.WebMessageAsJson);
                var root = doc.RootElement;
                id = root.GetProperty("id").GetInt64();
                var args = root.GetProperty("args");
                object data = null;
                switch (root.GetProperty("action").GetString())
                {
                    case "search":
                        data = await _store.SearchAsync(args.GetProperty("filter").GetString());
                        break;
                    case "add":
                        data = await _store.AddAsync(args.GetProperty("name").GetString());
                        break;
                    case "update":
                        await _store.UpdateAsync(args.GetProperty("id").GetInt32(), args.GetProperty("name").GetString());
                        break;
                    case "delete":
                        await _store.DeleteAsync(args.GetProperty("id").GetInt32());
                        break;
                    case "chartList":
                        data = ChartData.Queries.Keys;
                        break;
                    case "chart":
                        data = await ChartData.LoadAsync(Cs, args.GetProperty("name").GetString());
                        break;
                    case "submit":
                        // مقادیر فرم اینجا می‌رسد؛ ذخیره‌ی خودتان را اینجا بنویسید
                        MessageBox.Show(args.ToString(), "مقادیر دریافتی");
                        break;
                    default:
                        throw new InvalidOperationException("درخواست ناشناخته");
                }
                reply = new { id, ok = true, data };
            }
            catch (Exception ex) { reply = new { id, ok = false, error = ex.Message }; }

            Web.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(reply,
                new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase }));
        }
    }
}
