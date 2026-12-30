/* وضعیت: ماژول مستقل endpointهای عمومی، سلامت و احراز هویت؛ قراردادهای HTTP فعلی حفظ شده‌اند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Reflection;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using IRP.Api;

namespace IRP.Api.Modules;

internal static class PublicEndpoints
{
    internal static void Map(WebApplication app)
    {
        app.MapGet("/app-info", () =>
        {
            var assembly = typeof(IrpDb).Assembly;
            var version = assembly.GetName().Version?.ToString(3) ?? "نامشخص";
            var informationalVersion = assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion ?? version;
            return Results.Ok(new
            {
                productName = "سامانه هوشمند مدیریت پیمانکار آریا",
                version,
                informationalVersion,
                platform = "وب و PWA"
            });
        }).AllowAnonymous();

        app.MapGet("/health", () => Results.Ok(new { status = "alive", service = "IRP API" }));
        app.MapGet("/health/ready", async (IrpDb db, CancellationToken cancellationToken) =>
        {
            try
            {
                var connected = await db.Database.CanConnectAsync(cancellationToken);
                return connected
                    ? Results.Ok(new { status = "ready", database = "connected" })
                    : Results.Json(new { status = "not_ready", database = "unavailable" }, statusCode: 503);
            }
            catch
            {
                return Results.Json(new { status = "not_ready", database = "unavailable" }, statusCode: 503);
            }
        });

        app.MapPost("/api/auth/login", async (LoginInput input, IrpDb db, IPasswordHasher<AppUser> hasher, IConfiguration cfg) =>
        {
            if (cfg.GetValue<bool>("IRP_PREVIEW_AUTH_BYPASS")) return Results.StatusCode(StatusCodes.Status403Forbidden);
            if (input is null || string.IsNullOrWhiteSpace(input.Username) || string.IsNullOrEmpty(input.Password))
                return Results.Unauthorized();
            var username = input.Username.Trim();
            var user = await db.Users.AsNoTracking().SingleOrDefaultAsync(x => x.Username == username && x.IsActive);
            if (user is null || hasher.VerifyHashedPassword(user, user.PasswordHash, input.Password) == PasswordVerificationResult.Failed) return Results.Unauthorized();
            var now = DateTime.UtcNow; var expires = now.AddHours(8);
            var claims = new[] { new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()), new Claim(ClaimTypes.Name, user.Username), new Claim(ClaimTypes.Role, user.Role) };
            var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(cfg["Jwt:SigningKey"]!));
            var token = new JwtSecurityToken(cfg["Jwt:Issuer"], cfg["Jwt:Audience"], claims, now, expires, new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
            return Results.Ok(new TokenOutput(new JwtSecurityTokenHandler().WriteToken(token), user.Username, user.Role, expires));
        });

        app.MapGet("/api/auth/preview-status", (IConfiguration cfg) =>
            Results.Ok(new { enabled = cfg.GetValue<bool>("IRP_PREVIEW_AUTH_BYPASS") })
        ).AllowAnonymous();
    }
}
