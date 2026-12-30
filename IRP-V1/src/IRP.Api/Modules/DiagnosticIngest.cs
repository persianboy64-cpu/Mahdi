/* وضعیت: قراردادها و حفاظت داده‌های تشخیصی در ماژول مستقل؛ محدودیت نرخ و پاک‌سازی داده حفظ شده است. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using System.Collections.Concurrent;
using System.Text.Json;

namespace IRP.Api.Modules;

public sealed record DiagnosticIngestBatch(string SessionId, string Version, List<DiagnosticIngestEvent>? Events);
public sealed record DiagnosticIngestEvent(DateTimeOffset AtUtc, string EventName, string Level, JsonElement? Details);

internal static class DiagnosticIngestLimiter
{
    private static readonly ConcurrentDictionary<string, (DateTime WindowStart, int Count)> Windows = new();
    public static bool TryAcquire(string key)
    {
        var now = DateTime.UtcNow;
        while (true)
        {
            var current = Windows.GetOrAdd(key, _ => (now, 0));
            var next = now - current.WindowStart >= TimeSpan.FromMinutes(1)
                ? (now, 1)
                : (current.WindowStart, current.Count + 1);
            if (next.Item2 > 30) return false;
            if (Windows.TryUpdate(key, next, current)) return true;
        }
    }
}

internal static class DiagnosticPayloadSanitizer
{
    private static readonly HashSet<string> Blocked = new(StringComparer.OrdinalIgnoreCase)
    {
        "password", "token", "secret", "authorization", "cookie", "email", "phone", "mobile",
        "iban", "account", "nationalId", "address", "form", "value", "message", "inner", "url", "uri", "requestBody", "responseBody"
    };

    public static object? Sanitize(JsonElement? element)
    {
        if (element is null) return null;
        try { return Clean(element.Value, 0); } catch { return "[omitted]"; }
    }

    private static object? Clean(JsonElement value, int depth)
    {
        if (depth > 6) return "[depth-limit]";
        switch (value.ValueKind)
        {
            case JsonValueKind.Object:
                var obj = new Dictionary<string, object?>();
                foreach (var p in value.EnumerateObject())
                    obj[p.Name] = Blocked.Contains(p.Name) ? "[redacted]" : Clean(p.Value, depth + 1);
                return obj;
            case JsonValueKind.Array:
                return value.EnumerateArray().Take(30).Select(x => Clean(x, depth + 1)).ToArray();
            case JsonValueKind.String:
                var text = value.GetString() ?? "";
                text = System.Text.RegularExpressions.Regex.Replace(text, @"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", "[email]", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                text = System.Text.RegularExpressions.Regex.Replace(text, @"(?i)(password|token|secret|authorization)\s*[:=]\s*[^\s,;]+", "$1=[redacted]");
                text = System.Text.RegularExpressions.Regex.Replace(text, @"(?i)(C:\\Users\\)[^\\]+", "$1[user]");
                return text.Length > 1200 ? text[..1200] : text;
            case JsonValueKind.Number: return value.GetDouble();
            case JsonValueKind.True: return true;
            case JsonValueKind.False: return false;
            default: return null;
        }
    }
}
