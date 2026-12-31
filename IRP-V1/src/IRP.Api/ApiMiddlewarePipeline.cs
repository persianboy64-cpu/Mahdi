// وضعیت مرحله D: مسیرهای verify، restore و PITR از شمار درخواست‌های عادی خارج‌اند تا قفل نگهداری منتظر درخواست بازیابی نماند. تغییر بعدی نیازمند تأیید مالک پروژه است.
using System.Diagnostics;
using System.Security.Claims;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using IRP.Api.Modules;

namespace IRP.Api;

internal static class ApiMiddlewarePipeline
{
    {
    internal static bool IsMaintenanceControlPath(string path) =>
        path.Equals("/api/backup/verify", StringComparison.OrdinalIgnoreCase)
        || path.Equals("/api/backup/verify/release", StringComparison.OrdinalIgnoreCase)
        || path.Equals("/api/backup/restore", StringComparison.OrdinalIgnoreCase)
        || path.Equals("/api/backup/pitr/restore", StringComparison.OrdinalIgnoreCase);

    internal static void UseAryaPipeline(this WebApplication app)
    {
        app.UseResponseCompression();
        app.UseCors();
        app.UseAuthentication();
        var previewAuthBypass = app.Configuration.GetValue<bool>("IRP_PREVIEW_AUTH_BYPASS");
        app.Use(async (context, next) =>
        {
            if (previewAuthBypass && context.Request.Path.StartsWithSegments("/api"))
            {
                var claims = new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, "0"),
                    new Claim(ClaimTypes.Name, "preview-user"),
                    new Claim(ClaimTypes.Role, "Manager")
                };
                context.User = new ClaimsPrincipal(new ClaimsIdentity(claims, "IRP-Preview"));
            }
            await next();
        });
        app.UseAuthorization();
        app.Use(async (context, next) =>
        {
            if (!context.Request.Path.StartsWithSegments("/api"))
            {
                await next();
                return;
            }

            var path = context.Request.Path.Value ?? "";
            var maintenanceControl = IsMaintenanceControlPath(path);
            var trackedRequest = !maintenanceControl;
            if (trackedRequest && !ApiWriteMaintenanceGate.TryEnterRequest())
            {
                context.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
                await context.Response.WriteAsJsonAsync(new { message = "آریا در حال آماده‌سازی یا بازیابی پایگاه‌داده است؛ درخواست‌ها موقتاً متوقف شده‌اند." });
                return;
            }

            try
            {
                var isApiWrite = HttpMethods.IsPost(context.Request.Method) || HttpMethods.IsPut(context.Request.Method) ||
                    HttpMethods.IsPatch(context.Request.Method) || HttpMethods.IsDelete(context.Request.Method);
                if (isApiWrite)
                {
                    var publicLogin = path.Equals("/api/auth/login", StringComparison.OrdinalIgnoreCase);
                    var selfService = path.Equals("/api/auth/change-password", StringComparison.OrdinalIgnoreCase);
                    if (!maintenanceControl && !publicLogin && !selfService)
                    {
                        var role = context.User.FindFirst(ClaimTypes.Role)?.Value ?? "";
                        var adminOnly = path.StartsWith("/api/users", StringComparison.OrdinalIgnoreCase)
                            || path.StartsWith("/api/admin", StringComparison.OrdinalIgnoreCase)
                            || path.StartsWith("/api/settings", StringComparison.OrdinalIgnoreCase);
                        var operatorAllowed = path.StartsWith("/api/operations", StringComparison.OrdinalIgnoreCase)
                            || path.Equals("/api/import/scale-preview-xlsx", StringComparison.OrdinalIgnoreCase);
                        var allowed = string.Equals(role, "Admin", StringComparison.OrdinalIgnoreCase)
                            || (!adminOnly && string.Equals(role, "Manager", StringComparison.OrdinalIgnoreCase))
                            || (!adminOnly && string.Equals(role, "Operator", StringComparison.OrdinalIgnoreCase) && operatorAllowed);
                        if (!allowed)
                        {
                            context.Response.StatusCode = StatusCodes.Status403Forbidden;
                            await context.Response.WriteAsync("سطح دسترسی برای این عملیات کافی نیست.");
                            return;
                        }
                    }
                }

                await next();
            }
            finally
            {
                if (trackedRequest) ApiWriteMaintenanceGate.ExitRequest();
            }
        });
        app.UseDefaultFiles();
        app.UseStaticFiles(new StaticFileOptions
        {
            OnPrepareResponse = context =>
            {
                if (string.Equals(context.File.Name, "index.html", StringComparison.OrdinalIgnoreCase))
                {
                    context.Context.Response.Headers.CacheControl = "no-store, no-cache, must-revalidate";
                    context.Context.Response.Headers.Pragma = "no-cache";
                    context.Context.Response.Headers.Expires = "0";
                }
            }
        });
    }
}


/* وضعیت مرحله D: قفل نوشتن سراسری برای تمام درخواست‌های API میزبان شبکه هنگام تهیه پشتیبان و به‌روزرسانی؛ قفل با انقضای ایمن و مسیر آزادسازی loopback کنترل می‌شود. */
internal static class ApiWriteMaintenanceGate
{
    private static long _lockedUntilUtcTicks;
    private static int _activeRequests;

    internal static bool IsLocked
    {
        get
        {
            var expires = Interlocked.Read(ref _lockedUntilUtcTicks);
            if (expires == 0) return false;
            if (DateTimeOffset.UtcNow.Ticks < expires) return true;
            Interlocked.CompareExchange(ref _lockedUntilUtcTicks, 0, expires);
            return false;
        }
    }

    internal static bool TryEnterRequest()
    {
        if (IsLocked) return false;
        Interlocked.Increment(ref _activeRequests);
        if (!IsLocked) return true;
        Interlocked.Decrement(ref _activeRequests);
        return false;
    }

    internal static void ExitRequest() => Interlocked.Decrement(ref _activeRequests);

    internal static async Task LockAndDrainAsync(CancellationToken cancellationToken)
    {
        if (IsLocked || Interlocked.CompareExchange(
            ref _lockedUntilUtcTicks,
            DateTimeOffset.UtcNow.AddMinutes(180).Ticks,
            0) != 0)
            throw new InvalidOperationException("یک عملیات آماده‌سازی یا به‌روزرسانی دیگر در حال اجرا است.");

        try
        {
            while (Volatile.Read(ref _activeRequests) > 0)
                await Task.Delay(TimeSpan.FromMilliseconds(50), cancellationToken);
        }
        catch
        {
            Unlock();
            throw;
        }
    }

    internal static void Unlock() => Interlocked.Exchange(ref _lockedUntilUtcTicks, 0);
}
