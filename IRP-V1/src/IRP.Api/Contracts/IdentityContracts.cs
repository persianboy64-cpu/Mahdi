// وضعیت: قراردادهای مستقل احراز هویت و مدیریت کاربران؛ امضاهای فعلی بدون تغییر حفظ شده‌اند.
namespace IRP.Api;

public sealed record LoginInput(string Username, string Password);
public sealed record TokenOutput(string AccessToken, string Username, string Role, DateTime ExpiresAtUtc);
public sealed record UserCreateInput(string Username, string Password, string Role);
public sealed record UserUpdateInput(string Username, string Role);
public sealed record UserStatusInput(bool IsActive);
public sealed record UserPasswordInput(string CurrentPassword, string NewPassword);
public sealed record UserResetPasswordInput(string NewPassword);
