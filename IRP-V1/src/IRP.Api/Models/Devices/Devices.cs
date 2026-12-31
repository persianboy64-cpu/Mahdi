/* وضعیت: مدل مستقل حوزه آریا؛ انتقال از Data.cs بدون تغییر نام، ویژگی یا قرارداد ذخیره‌سازی. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using IRP.Api;

namespace IRP.Api;

public sealed class Device : ISoftDeletable { public int Id { get; set; } public uint Version { get; set; } public bool IsDeleted { get; set; } public DateTime? DeletedAtUtc { get; set; } public string? DeletedBy { get; set; } public string Code { get; set; } = ""; public string Name { get; set; } = ""; public string Type { get; set; } = ""; public string WorkRole { get; set; } = ""; public int? ContractorId { get; set; } public Contractor? Contractor { get; set; } public string? OwnerName { get; set; } public string IdentityMode { get; set; } = "name"; public string? LicensePlate { get; set; } public string? LicensePlateNormalized { get; set; } public bool IsActive { get; set; } = true; }
public sealed class Rate : ISoftDeletable { public int Id { get; set; } public uint Version { get; set; } public bool IsDeleted { get; set; } public DateTime? DeletedAtUtc { get; set; } public string? DeletedBy { get; set; } public DateOnly EffectiveDate { get; set; } public string DeviceCode { get; set; } = ""; public string RateType { get; set; } = "وزنی"; public decimal Amount { get; set; } }

public static class DevicePlateNormalizer
{
    public static string Normalize(string value)
    {
        var builder = new System.Text.StringBuilder(value.Length);
        foreach (var ch in value.Trim())
        {
            var digit = ch switch
            {
                >= '\u06F0' and <= '\u06F9' => (char)('0' + ch - '\u06F0'),
                >= '\u0660' and <= '\u0669' => (char)('0' + ch - '\u0660'),
                _ => ch
            };
            if (char.IsLetterOrDigit(digit)) builder.Append(char.ToUpperInvariant(digit));
        }
        return builder.ToString();
    }
}
