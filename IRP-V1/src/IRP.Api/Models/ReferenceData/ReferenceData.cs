/* وضعیت: مدل مستقل حوزه آریا؛ انتقال از Data.cs بدون تغییر نام، ویژگی یا قرارداد ذخیره‌سازی. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using IRP.Api;

namespace IRP.Api;

public sealed class Pella { public int Id { get; set; } public string Name { get; set; } = ""; public bool IsActive { get; set; } = true; public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow; public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow; }
public sealed class BaseCategory { public int Id { get; set; } public string Name { get; set; } = ""; public bool IsActive { get; set; } = true; public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow; public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow; }
public sealed class BaseMapping : ISoftDeletable { public int Id { get; set; } public uint Version { get; set; } public bool IsDeleted { get; set; } public DateTime? DeletedAtUtc { get; set; } public string? DeletedBy { get; set; } public string CargoType { get; set; } = ""; public string Pella { get; set; } = ""; public string MatchKey { get; set; } = ""; public string BaseName { get; set; } = ""; public int? BaseCategoryId { get; set; } public BaseCategory? BaseCategory { get; set; } public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow; }

public sealed class LoadType { public int Id { get; set; } public string Name { get; set; } = ""; public bool IsActive { get; set; } = true; public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow; }
