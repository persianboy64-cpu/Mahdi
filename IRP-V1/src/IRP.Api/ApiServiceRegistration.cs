// وضعیت مرحله E: ثبت هویت Audit و محدودسازی نرخ تلاش ورود (۱۰ درخواست در دقیقه برای هر IP) در سمت سرور؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;

namespace IRP.Api;

internal static class ApiServiceRegistration
{
    internal static void AddAryaServices(this WebApplicationBuilder builder)
    {
        builder.Services.AddHttpContextAccessor();
        builder.Services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.AddPolicy("login", httpContext => RateLimitPartition.GetFixedWindowLimiter(
                partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                factory: _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = 10,
                    Window = TimeSpan.FromMinutes(1),
                    QueueLimit = 0,
                    AutoReplenishment = true
                }));
        });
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
        builder.Services.AddHostedService<PostgreSqlScheduledBackupService>();
    }
}
