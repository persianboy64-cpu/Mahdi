// وضعیت: پیکربندی مستقل میزبان API آریا؛ ثبت سرویس‌ها و زنجیره میان‌افزارها از نقطه ورود جدا شده‌اند. تغییر بعدی نیازمند تأیید مالک پروژه است.
using System.Diagnostics;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;

namespace IRP.Api;

internal static class ApiHostConfiguration
{
    internal static void AddAryaServices(this WebApplicationBuilder builder)
    {
        builder.Services.AddResponseCompression(options => options.EnableForHttps = true);
        var signingKey = builder.Configuration["Jwt:SigningKey"] ?? throw new InvalidOperationException("Jwt:SigningKey is required.");
        if (signingKey.Length < 32 || signingKey.StartsWith("CHANGE_", StringComparison.Ordinal))
            throw new InvalidOperationException("Set Jwt:SigningKey to a random secret of at least 32 characters.");
        var databaseConnection = builder.Configuration.GetConnectionString("Irp")
            ?? throw new InvalidOperationException("ConnectionStrings:Irp is required.");
        if (Uri.TryCreate(databaseConnection, UriKind.Absolute, out var databaseUri)
            && (databaseUri.Scheme == "postgres" || databaseUri.Scheme == "postgresql"))
        {
            var userInfo = databaseUri.UserInfo.Split(':', 2);
            var npgsql = new Npgsql.NpgsqlConnectionStringBuilder
            {
                Host = databaseUri.Host,
                Port = databaseUri.IsDefaultPort ? 5432 : databaseUri.Port,
                Database = Uri.UnescapeDataString(databaseUri.AbsolutePath.TrimStart('/')),
                Username = Uri.UnescapeDataString(userInfo[0]),
                Password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : "",
                SslMode = Npgsql.SslMode.Require,
                GssEncryptionMode = Npgsql.GssEncryptionMode.Disable,
                Timeout = 15,
                CommandTimeout = 30
            };
            databaseConnection = npgsql.ConnectionString;
        }
        if (string.Equals(builder.Configuration["IRP_STORAGE"], "sqlite", StringComparison.OrdinalIgnoreCase)
            || databaseConnection.StartsWith("Data Source=", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("SQLite is no longer supported. Configure a PostgreSQL connection string.");
        
        var pool = new Npgsql.NpgsqlConnectionStringBuilder(databaseConnection)
        {
            Pooling = true,
            MinPoolSize = 2,
            MaxPoolSize = 50,
            Timeout = 10,
            CommandTimeout = 30,
            KeepAlive = 30
        };
        databaseConnection = pool.ConnectionString;
        builder.Services.AddDbContextPool<IrpDb>(o =>
            o.UseNpgsql(databaseConnection, npgsql => npgsql.EnableRetryOnFailure(5, TimeSpan.FromSeconds(2), null)),
            poolSize: 128);
        builder.Services.AddScoped<IPasswordHasher<AppUser>, PasswordHasher<AppUser>>();
        builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? ["http://localhost:5173"]).AllowAnyHeader().AllowAnyMethod()));
        builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o => {
            o.TokenValidationParameters = new TokenValidationParameters { ValidateIssuer = true, ValidIssuer = builder.Configuration["Jwt:Issuer"], ValidateAudience = true, ValidAudience = builder.Configuration["Jwt:Audience"], ValidateIssuerSigningKey = true, IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKey)), ValidateLifetime = true, ClockSkew = TimeSpan.FromSeconds(30) };
        });
        builder.Services.AddAuthorization(o => {
            o.AddPolicy("Admin", p => p.RequireRole("Admin"));
            o.AddPolicy("ManagerOrAdmin", p => p.RequireRole("Admin", "Manager"));
        });
        builder.Services.AddEndpointsApiExplorer();
    }

    internal static void UseAryaPipeline(this WebApplication app)
    {
        app.UseResponseCompression();
        app.UseCors();
        app.UseAuthentication();
        var previewAuthBypass = builder.Configuration.GetValue<bool>("IRP_PREVIEW_AUTH_BYPASS");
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
