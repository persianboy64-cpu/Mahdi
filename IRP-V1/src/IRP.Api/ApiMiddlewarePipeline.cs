// وضعیت: زنجیره مستقل middlewareهای API آریا؛ ترتیب اجرای درخواست‌ها در این ماژول نگهداری می‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است.
using System.Diagnostics;
using System.Security.Claims;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using IRP.Api.Modules;

namespace IRP.Api;

internal static class ApiMiddlewarePipeline
{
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
            var requestId = Guid.NewGuid().ToString("N");
            context.Response.Headers["X-Request-ID"] = requestId;
            var logger = context.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("IRP.Requests");
            var timer = Stopwatch.StartNew();
            try
            {
                await next();
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Unhandled request {Method} {Path}; RequestId={RequestId}",
                    context.Request.Method, context.Request.Path, requestId);
                if (context.Response.HasStarted) throw;
                context.Response.Clear();
                var transientDatabaseFailure = ex.GetBaseException() is Npgsql.NpgsqlException
                    or TimeoutException or IOException;
                context.Response.StatusCode = transientDatabaseFailure
                    ? StatusCodes.Status503ServiceUnavailable
                    : StatusCodes.Status500InternalServerError;
                context.Response.ContentType = "application/json; charset=utf-8";
                await context.Response.WriteAsJsonAsync(new
                {
                    message = transientDatabaseFailure
                        ? "ارتباط با پایگاه داده موقتاً برقرار نیست. چند لحظه دیگر دوباره تلاش کنید."
                        : "خطای داخلی رخ داده است. شناسه پیگیری را برای پشتیبانی ارسال کنید.",
                    requestId
                });
            }
            finally
            {
                timer.Stop();
                if (context.Request.Path.StartsWithSegments("/api"))
                {
                    var level = timer.ElapsedMilliseconds >= 1500 || context.Response.StatusCode >= 500
                        ? LogLevel.Warning : LogLevel.Information;
                    logger.Log(level, "API {Method} {Path} returned {StatusCode} in {ElapsedMs}ms; RequestId={RequestId}",
                        context.Request.Method, context.Request.Path, context.Response.StatusCode,
                        timer.ElapsedMilliseconds, requestId);
                    IrpDiagnostics.Record(new IrpRequestSample(
                        DateTimeOffset.UtcNow, requestId, context.Request.Method,
                        context.Request.Path.Value ?? "/", context.Response.StatusCode,
                        timer.ElapsedMilliseconds));
                }
            }
        });
        app.Use(async (context, next) =>
        {
            var isApiWrite = context.Request.Path.StartsWithSegments("/api") &&
                (HttpMethods.IsPost(context.Request.Method) || HttpMethods.IsPut(context.Request.Method) ||
                 HttpMethods.IsPatch(context.Request.Method) || HttpMethods.IsDelete(context.Request.Method));
            if (isApiWrite)
            {
                var path = context.Request.Path.Value ?? "";
                var maintenanceControl = path.Equals("/api/backup/verify", StringComparison.OrdinalIgnoreCase)
                    || path.Equals("/api/backup/verify/release", StringComparison.OrdinalIgnoreCase);
                var publicAuthWrite = path.Equals("/api/auth/login", StringComparison.OrdinalIgnoreCase)
                    || path.Equals("/api/auth/change-password", StringComparison.OrdinalIgnoreCase);
                var trackedWrite = !maintenanceControl && !publicAuthWrite;
                if (trackedWrite && !ApiWriteMaintenanceGate.TryEnterWrite())
                {
                    context.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
                    await context.Response.WriteAsJsonAsync(new { message = "به‌روزرسانی آریا در حال آماده‌سازی است؛ نوشتن اطلاعات موقتاً متوقف شده است." });
                    return;
                }

                try
                {
                var publicLogin = path.Equals("/api/auth/login", StringComparison.OrdinalIgnoreCase);
                var selfService = path.Equals("/api/auth/change-password", StringComparison.OrdinalIgnoreCase);
                if (!publicLogin && !selfService)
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
                    if (trackedWrite) ApiWriteMaintenanceGate.ExitWrite();
                }
            }
            else
            {
                await next();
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
    private static int _activeWrites;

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

    internal static bool TryEnterWrite()
    {
        if (IsLocked) return false;
        Interlocked.Increment(ref _activeWrites);
        if (!IsLocked) return true;
        Interlocked.Decrement(ref _activeWrites);
        return false;
    }

    internal static void ExitWrite() => Interlocked.Decrement(ref _activeWrites);

    internal static async Task LockAndDrainAsync(CancellationToken cancellationToken)
    {
        if (IsLocked || Interlocked.CompareExchange(
            ref _lockedUntilUtcTicks,
            DateTimeOffset.UtcNow.AddMinutes(90).Ticks,
            0) != 0)
            throw new InvalidOperationException("یک عملیات آماده‌سازی یا به‌روزرسانی دیگر در حال اجرا است.");

        try
        {
            while (Volatile.Read(ref _activeWrites) > 0)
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
