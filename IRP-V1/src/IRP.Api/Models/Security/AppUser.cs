/* وضعیت مرحله E: مدل کاربر با شمارنده و زمان قفل ورود پایدار در PostgreSQL؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
using IRP.Api;

namespace IRP.Api;

public sealed class AppUser { public int Id { get; set; } public string Username { get; set; } = ""; public string PasswordHash { get; set; } = ""; public string Role { get; set; } = "Operator"; public bool IsActive { get; set; } = true; public int FailedLoginAttempts { get; set; } public DateTime? LockoutUntilUtc { get; set; } }
