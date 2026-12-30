/* وضعیت: مدل مستقل حوزه آریا؛ انتقال از Data.cs بدون تغییر نام، ویژگی یا قرارداد ذخیره‌سازی. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using IRP.Api;

namespace IRP.Api;

public sealed class OperationAuditEntry
{
    public long Id { get; set; }
    public string EntityType { get; set; } = "";
    public long EntityId { get; set; }
    public string Action { get; set; } = "";
    public string Username { get; set; } = "";
    public DateTime OccurredAtUtc { get; set; } = DateTime.UtcNow;
    public string? BeforeJson { get; set; }
    public string? AfterJson { get; set; }
}

public static class OperationAudit
{
    public static OperationAuditEntry Create(string entityType, long entityId, string action, string? username, object? before, object? after, DateTime? occurredAtUtc = null)
        => new()
        {
            EntityType = entityType,
            EntityId = entityId,
            Action = action,
            Username = string.IsNullOrWhiteSpace(username) ? "system" : username.Trim(),
            OccurredAtUtc = occurredAtUtc ?? DateTime.UtcNow,
            BeforeJson = before is null ? null : System.Text.Json.JsonSerializer.Serialize(before, new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web)),
            AfterJson = after is null ? null : System.Text.Json.JsonSerializer.Serialize(after, new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web))
        };
}
