// وضعیت: ارائه‌دهنده عملیاتی پایگاه‌داده فقط PostgreSQL است؛ پشتیبانی اجرایی SQLite حذف شده است. تغییر بعدی این بخش نیازمند تأیید است.
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using System.Diagnostics;
using System.Reflection;
using System.Collections.Concurrent;
using System.Text.Json;
using ClosedXML.Excel;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using IRP.Api;
using IRP.Api.Modules;

var builder = WebApplication.CreateBuilder(args);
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
var app = builder.Build();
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
await using (var scope = app.Services.CreateAsyncScope()) {
    var db = scope.ServiceProvider.GetRequiredService<IrpDb>();
    var legacyPostgresSchema = await PostgreSqlMigrationBootstrap.IsLegacySchemaAsync(db);
    if (legacyPostgresSchema)
        await db.Database.EnsureCreatedAsync();
    else
        await db.Database.MigrateAsync();
    await db.Database.ExecuteSqlRawAsync("CREATE UNIQUE INDEX IF NOT EXISTS \"IX_Users_Username\" ON \"Users\" (\"Username\");");
    if (legacyPostgresSchema)
    {
    await db.Database.ExecuteSqlRawAsync("""
        ALTER TABLE "Devices" ADD COLUMN IF NOT EXISTS "OwnerName" character varying(200) NULL;
        CREATE INDEX IF NOT EXISTS "IX_Devices_ContractorId" ON "Devices" ("ContractorId");
        ALTER TABLE "Devices" ADD COLUMN IF NOT EXISTS "IdentityMode" character varying(12) NOT NULL DEFAULT 'name';
        ALTER TABLE "Devices" ADD COLUMN IF NOT EXISTS "LicensePlate" character varying(40) NULL;
        ALTER TABLE "Devices" ADD COLUMN IF NOT EXISTS "LicensePlateNormalized" character varying(40) NULL;
        CREATE UNIQUE INDEX IF NOT EXISTS "IX_Devices_LicensePlateNormalized" ON "Devices" ("LicensePlateNormalized") WHERE "LicensePlateNormalized" IS NOT NULL;
        ALTER TABLE "Contractors" ADD COLUMN IF NOT EXISTS "Address" character varying(500) NULL;
        ALTER TABLE "Contractors" ADD COLUMN IF NOT EXISTS "Phone" character varying(40) NULL;
        ALTER TABLE "Contractors" ADD COLUMN IF NOT EXISTS "NationalId" character varying(20) NULL;
        ALTER TABLE "Contractors" ADD COLUMN IF NOT EXISTS "BankName" character varying(100) NULL;
        ALTER TABLE "Contractors" ADD COLUMN IF NOT EXISTS "AccountNumber" character varying(50) NULL;
        ALTER TABLE "Contractors" ADD COLUMN IF NOT EXISTS "Iban" character varying(34) NULL;
        ALTER TABLE "Contractors" ADD COLUMN IF NOT EXISTS "ContractStartDate" date NULL;
        ALTER TABLE "Contractors" ADD COLUMN IF NOT EXISTS "ContractEndDate" date NULL;
        CREATE TABLE IF NOT EXISTS "ContractorStatusHistories" (
            "Id" bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            "ContractorId" integer NOT NULL REFERENCES "Contractors"("Id") ON DELETE CASCADE,
            "IsActive" boolean NOT NULL,
            "EffectiveFrom" date NOT NULL,
            "CreatedAtUtc" timestamp with time zone NOT NULL
        );
        CREATE INDEX IF NOT EXISTS "IX_ContractorStatusHistories_ContractorId_EffectiveFrom" ON "ContractorStatusHistories" ("ContractorId", "EffectiveFrom" DESC);
        INSERT INTO "ContractorStatusHistories" ("ContractorId", "IsActive", "EffectiveFrom", "CreatedAtUtc")
        SELECT c."Id", FALSE, CURRENT_DATE, NOW()
        FROM "Contractors" c
        WHERE c."IsActive" = FALSE
          AND NOT EXISTS (SELECT 1 FROM "ContractorStatusHistories" h WHERE h."ContractorId" = c."Id");
        """);
    await db.Database.ExecuteSqlRawAsync("""
        ALTER TABLE "WeightOperations" ADD COLUMN IF NOT EXISTS "LoadingDeviceCode" character varying(100) NOT NULL DEFAULT '';
        CREATE TABLE IF NOT EXISTS "BaseMappings" ("Id" integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, "CargoType" character varying(200) NOT NULL, "Pella" character varying(100) NOT NULL, "MatchKey" character varying(500) NOT NULL, "BaseName" character varying(200) NOT NULL, "UpdatedAtUtc" timestamp with time zone NOT NULL);
        CREATE UNIQUE INDEX IF NOT EXISTS "IX_BaseMappings_MatchKey" ON "BaseMappings" ("MatchKey");
        CREATE TABLE IF NOT EXISTS "RawScaleRecords" ("Id" bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, "ServiceNumber" integer NOT NULL DEFAULT 0, "CargoType" character varying(200) NOT NULL, "OperationDate" date NOT NULL, "OperationTime" time without time zone NOT NULL, "Weight" numeric(18,3) NOT NULL, "VehiclePlate" character varying(40) NOT NULL, "VehiclePlateNormalized" character varying(40) NOT NULL, "Pella" character varying(100) NOT NULL, "BaseName" character varying(200) NOT NULL, "CarrierDeviceCode" character varying(100) NOT NULL, "LoadingDeviceCode" character varying(100) NOT NULL, "CreatedAtUtc" timestamp with time zone NOT NULL);
        ALTER TABLE "RawScaleRecords" ADD COLUMN IF NOT EXISTS "ServiceNumber" integer NOT NULL DEFAULT 0;
        CREATE INDEX IF NOT EXISTS "IX_RawScaleRecords_OperationDate_VehiclePlateNormalized" ON "RawScaleRecords" ("OperationDate","VehiclePlateNormalized");
        """);
    await db.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS "Pellas" ("Id" integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, "Name" character varying(100) NOT NULL, "IsActive" boolean NOT NULL DEFAULT TRUE, "CreatedAtUtc" timestamp with time zone NOT NULL, "UpdatedAtUtc" timestamp with time zone NOT NULL);
        CREATE UNIQUE INDEX IF NOT EXISTS "IX_Pellas_Name" ON "Pellas" ("Name");
        CREATE TABLE IF NOT EXISTS "BaseCategories" ("Id" integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, "Name" character varying(150) NOT NULL, "IsActive" boolean NOT NULL DEFAULT TRUE, "CreatedAtUtc" timestamp with time zone NOT NULL, "UpdatedAtUtc" timestamp with time zone NOT NULL);
        CREATE UNIQUE INDEX IF NOT EXISTS "IX_BaseCategories_Name" ON "BaseCategories" ("Name");
        ALTER TABLE "BaseMappings" ADD COLUMN IF NOT EXISTS "BaseCategoryId" integer NULL;
        ALTER TABLE "RawScaleRecords" ADD COLUMN IF NOT EXISTS "BaseCategoryName" character varying(150) NOT NULL DEFAULT '';
        ALTER TABLE "WeightOperations" ADD COLUMN IF NOT EXISTS "BaseCategoryName" character varying(150) NOT NULL DEFAULT '';
        """);
    await db.Database.ExecuteSqlRawAsync("CREATE TABLE IF NOT EXISTS \"CompanySettings\" (\"Id\" integer PRIMARY KEY, \"Language\" character varying(8) NOT NULL, \"CalendarType\" character varying(16) NOT NULL, \"CompanyName\" character varying(200) NOT NULL, \"WeightUnit\" character varying(16) NOT NULL, \"CurrencyUnit\" character varying(16) NOT NULL, \"RetentionPercent\" numeric(5,2) NOT NULL, \"UpdatedAtUtc\" timestamp with time zone NOT NULL);");
    await db.Database.ExecuteSqlRawAsync("""
        ALTER TABLE "WeightOperations" ADD COLUMN IF NOT EXISTS "OperationTime" time without time zone NULL;
        ALTER TABLE "WeightOperations" ADD COLUMN IF NOT EXISTS "CargoType" character varying(200) NOT NULL DEFAULT '';
        ALTER TABLE "WeightOperations" ADD COLUMN IF NOT EXISTS "Origin" character varying(200) NOT NULL DEFAULT '';
        ALTER TABLE "WeightOperations" ADD COLUMN IF NOT EXISTS "Pella" character varying(100) NOT NULL DEFAULT '';
        ALTER TABLE "WeightOperations" ADD COLUMN IF NOT EXISTS "Destination" character varying(200) NOT NULL DEFAULT '';
        ALTER TABLE "HourOperations" ADD COLUMN IF NOT EXISTS "StartTime" time without time zone NULL;
        ALTER TABLE "HourOperations" ADD COLUMN IF NOT EXISTS "EndTime" time without time zone NULL;
        ALTER TABLE "HourOperations" ADD COLUMN IF NOT EXISTS "BreakHours" numeric(10,2) NOT NULL DEFAULT 0;
        ALTER TABLE "HourOperations" ADD COLUMN IF NOT EXISTS "WorkType" character varying(100) NOT NULL DEFAULT '';
        ALTER TABLE "HourOperations" ADD COLUMN IF NOT EXISTS "IsApproved" boolean NOT NULL DEFAULT FALSE;
        ALTER TABLE "HourOperations" ADD COLUMN IF NOT EXISTS "Notes" text NULL;
        ALTER TABLE "FuelOperations" ADD COLUMN IF NOT EXISTS "FuelType" character varying(100) NOT NULL DEFAULT 'سوخت دولتی از شرکت نفت';
                CREATE TABLE IF NOT EXISTS "FuelTypes" (
            "Id" integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            "Name" character varying(100) NOT NULL,
            "IsActive" boolean NOT NULL DEFAULT TRUE,
            "CreatedAtUtc" timestamp with time zone NOT NULL
        );
        CREATE UNIQUE INDEX IF NOT EXISTS "IX_FuelTypes_Name" ON "FuelTypes" ("Name");
        CREATE TABLE IF NOT EXISTS "FuelPurchases" (
            "Id" bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            "OperationDate" date NOT NULL,
            "FuelType" character varying(100) NOT NULL,
            "Quantity" numeric(18,3) NOT NULL,
            "UnitPrice" numeric(18,2) NOT NULL DEFAULT 0,
            "TotalAmount" numeric(18,2) NOT NULL DEFAULT 0,
            "Supplier" character varying(200) NULL,
            "InvoiceNumber" character varying(100) NULL,
            "Notes" text NULL,
            "CreatedAtUtc" timestamp with time zone NOT NULL
        );
        CREATE INDEX IF NOT EXISTS "IX_FuelPurchases_OperationDate_FuelType" ON "FuelPurchases" ("OperationDate","FuelType");
        INSERT INTO "FuelPurchases" ("OperationDate","FuelType","Quantity","UnitPrice","TotalAmount","Supplier","InvoiceNumber","Notes","CreatedAtUtc")
        SELECT f."OperationDate",f."FuelType",f."Purchase",0,0,'سوابق قبلی',NULL,'مهاجرت خودکار خریدهای قدیمی',f."CreatedAtUtc"
        FROM "FuelOperations" f
        WHERE f."Purchase">0 AND NOT EXISTS (
            SELECT 1 FROM "FuelPurchases" p
            WHERE p."CreatedAtUtc"=f."CreatedAtUtc" AND p."OperationDate"=f."OperationDate"
              AND p."Quantity"=f."Purchase" AND p."Notes"='مهاجرت خودکار خریدهای قدیمی'
        );
        CREATE TABLE IF NOT EXISTS "FinancialTransactions" (
            "Id" bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            "TransactionDate" date NOT NULL,
            "Direction" character varying(20) NOT NULL,
            "Category" character varying(100) NOT NULL,
            "Amount" numeric(18,2) NOT NULL,
            "Party" character varying(200) NULL,
            "Account" character varying(100) NULL,
            "Reference" character varying(100) NULL,
            "Description" text NULL,
            "CreatedAtUtc" timestamp with time zone NOT NULL
        );
        CREATE INDEX IF NOT EXISTS "IX_FinancialTransactions_TransactionDate_Direction_Category" ON "FinancialTransactions" ("TransactionDate","Direction","Category");
        """);
    await db.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS "FuelOperations" (
            "Id" bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            "OperationDate" date NOT NULL,
            "DeviceCode" character varying(100) NOT NULL,
            "Purchase" numeric(18,3) NOT NULL DEFAULT 0,
            "Consumption" numeric(18,3) NOT NULL DEFAULT 0,
            "CreatedAtUtc" timestamp with time zone NOT NULL
        );
        """);
    await db.Database.ExecuteSqlRawAsync("""
        CREATE INDEX IF NOT EXISTS "IX_FuelOperations_OperationDate_DeviceCode"
        ON "FuelOperations" ("OperationDate", "DeviceCode");
        CREATE TABLE IF NOT EXISTS "OperationAuditEntries" (
            "Id" bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            "EntityType" character varying(30) NOT NULL,
            "EntityId" bigint NOT NULL,
            "Action" character varying(20) NOT NULL,
            "Username" character varying(80) NOT NULL DEFAULT 'system',
            "OccurredAtUtc" timestamp with time zone NOT NULL,
            "BeforeJson" text NULL,
            "AfterJson" text NULL
        );
        CREATE INDEX IF NOT EXISTS "IX_OperationAuditEntries_OccurredAtUtc_Id"
            ON "OperationAuditEntries" ("OccurredAtUtc", "Id");
        """);
    }
    if (legacyPostgresSchema)
    {
        await PostgreSqlMigrationBootstrap.AdoptInitialMigrationAsync(db);
        // Apply every migration newer than the adopted legacy baseline.
        await db.Database.MigrateAsync();
    }

    if (!await db.CompanySettings.AnyAsync())
    {
        db.CompanySettings.Add(new CompanySettings());
        await db.SaveChangesAsync();
    }
    if (!await db.FuelTypes.AnyAsync())
    {
        db.FuelTypes.AddRange(
            new FuelTypeDefinition { Name = "سوخت دولتی از شرکت نفت" },
            new FuelTypeDefinition { Name = "سوخت دولتی از جایگاه خاص" },
            new FuelTypeDefinition { Name = "سوخت آزاد" });
        await db.SaveChangesAsync();
    }
    var username = app.Configuration["IRP_ADMIN_USERNAME"];
    var password = app.Configuration["IRP_ADMIN_PASSWORD"];
    if (!string.IsNullOrWhiteSpace(username) && !string.IsNullOrWhiteSpace(password) && !await db.Users.AnyAsync()) {
        var user = new AppUser { Username = username.Trim(), Role = "Admin" };
        user.PasswordHash = scope.ServiceProvider.GetRequiredService<IPasswordHasher<AppUser>>().HashPassword(user, password);
        db.Users.Add(user); await db.SaveChangesAsync();
    }
    if (!await db.OperationAuditEntries.AnyAsync())
    {
        var legacyEvents = new List<OperationAuditEntry>();
        foreach (var x in await db.WeightOperations.AsNoTracking().ToListAsync())
            legacyEvents.Add(OperationAudit.Create("weight", x.Id, "legacy", "system", null,
                new { x.OperationDate, x.DeviceCode, x.BaseName, x.BaseCategoryName, x.WorkGroup, x.Weight, x.Services, x.UnitRate, x.Amount, x.SourceReference }, x.CreatedAtUtc));
        foreach (var x in await db.HourOperations.AsNoTracking().ToListAsync())
            legacyEvents.Add(OperationAudit.Create("hours", x.Id, "legacy", "system", null,
                new { x.OperationDate, x.DeviceCode, x.RegularHours, x.OvertimeHours, x.Amount }, x.CreatedAtUtc));
        foreach (var x in await db.FuelOperations.AsNoTracking().ToListAsync())
            legacyEvents.Add(OperationAudit.Create("fuel", x.Id, "legacy", "system", null,
                new { x.OperationDate, x.DeviceCode, x.Purchase, x.Consumption }, x.CreatedAtUtc));
        if (legacyEvents.Count > 0)
        {
            db.OperationAuditEntries.AddRange(legacyEvents);
            await db.SaveChangesAsync();
        }
    }
}

// وضعیت: اطلاعات نسخه وب و PWA به‌صورت عمومی و فقط‌خواندنی ارائه می‌شود.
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
app.MapPost("/api/auth/login", async (LoginInput input, IrpDb db, IPasswordHasher<AppUser> hasher, IConfiguration cfg) => {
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

AryaApiModules.MapAll(app);

app.MapPost("/diagnostics/ingest", (DiagnosticIngestBatch batch, HttpContext context, ILogger<Program> logger) =>
{
    var remote = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    if (!DiagnosticIngestLimiter.TryAcquire(remote))
        return Results.StatusCode(StatusCodes.Status429TooManyRequests);
    if (batch.Events is null || batch.Events.Count is < 1 or > 50 ||
        string.IsNullOrWhiteSpace(batch.SessionId) || batch.SessionId.Length > 80 ||
        string.IsNullOrWhiteSpace(batch.Version) || batch.Version.Length > 40)
        return Results.BadRequest(new { message = "Invalid diagnostic batch." });

    var safeEvents = new List<object>(batch.Events.Count);
    foreach (var item in batch.Events)
    {
        if (string.IsNullOrWhiteSpace(item.EventName) || item.EventName.Length > 120 ||
            item.Level is not ("info" or "warning" or "error" or "critical"))
            continue;
        var safeDetails = DiagnosticPayloadSanitizer.Sanitize(item.Details);
        safeEvents.Add(new
        {
            atUtc = item.AtUtc,
            eventName = item.EventName,
            level = item.Level,
            details = safeDetails
        });
    }
    if (safeEvents.Count == 0) return Results.BadRequest(new { message = "No valid diagnostic events." });

    var payload = JsonSerializer.Serialize(new
    {
        source = "arya-desktop",
        sessionId = batch.SessionId,
        version = batch.Version,
        receivedAtUtc = DateTimeOffset.UtcNow,
        events = safeEvents
    });
    logger.LogWarning("ARYA_CLIENT_DIAGNOSTICS {DiagnosticPayload}", payload);
    return Results.Accepted(value: new { accepted = safeEvents.Count });
}).WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(262144));

// اجرای یک‌باره داده‌ساز فقط با متغیر محیطی صریح و نشانگر پایگاه‌داده کنترل می‌شود.
await AryaTestDataSeeder.RunIfEnabledAsync(app.Services, app.Configuration);

app.Run();

public partial class Program { }

public sealed record CompanySettingsInput(string Language, string CalendarType, string CompanyName, string WeightUnit, string CurrencyUnit, decimal RetentionPercent);


internal sealed record IrpRequestSample(
    DateTimeOffset AtUtc, string RequestId, string Method, string Path,
    int StatusCode, long ElapsedMs);

internal static class IrpDiagnostics
{
    private const int Capacity = 1000;
    private static readonly System.Collections.Concurrent.ConcurrentQueue<IrpRequestSample> Samples = new();
    private static long TotalRequests;
    private static long FailedRequests;
    private static long SlowRequests;

    public static void Record(IrpRequestSample sample)
    {
        Samples.Enqueue(sample);
        Interlocked.Increment(ref TotalRequests);
        if (sample.StatusCode >= 400) Interlocked.Increment(ref FailedRequests);
        if (sample.ElapsedMs >= 1000) Interlocked.Increment(ref SlowRequests);
        while (Samples.Count > Capacity) Samples.TryDequeue(out _);
    }

    public static IReadOnlyList<IrpRequestSample> Recent(int take) =>
        Samples.ToArray().Reverse().Take(take).ToArray();

    public static object Snapshot() => new
    {
        totalRequests = Interlocked.Read(ref TotalRequests),
        failedRequests = Interlocked.Read(ref FailedRequests),
        slowRequestsOver1s = Interlocked.Read(ref SlowRequests),
        retainedSamples = Samples.Count,
        capacity = Capacity
    };
}


public sealed record DiagnosticIngestBatch(string SessionId, string Version, List<DiagnosticIngestEvent>? Events);
public sealed record DiagnosticIngestEvent(DateTimeOffset AtUtc, string EventName, string Level, JsonElement? Details);

internal static class DiagnosticIngestLimiter
{
    private static readonly ConcurrentDictionary<string, (DateTime WindowStart, int Count)> Windows = new();
    public static bool TryAcquire(string key)
    {
        var now = DateTime.UtcNow;
        while (true)
        {
            var current = Windows.GetOrAdd(key, _ => (now, 0));
            var next = now - current.WindowStart >= TimeSpan.FromMinutes(1)
                ? (now, 1)
                : (current.WindowStart, current.Count + 1);
            if (next.Item2 > 30) return false;
            if (Windows.TryUpdate(key, next, current)) return true;
        }
    }
}

internal static class DiagnosticPayloadSanitizer
{
    private static readonly HashSet<string> Blocked = new(StringComparer.OrdinalIgnoreCase)
    {
        "password", "token", "secret", "authorization", "cookie", "email", "phone", "mobile",
        "iban", "account", "nationalId", "address", "form", "value", "message", "inner", "url", "uri", "requestBody", "responseBody"
    };

    public static object? Sanitize(JsonElement? element)
    {
        if (element is null) return null;
        try { return Clean(element.Value, 0); } catch { return "[omitted]"; }
    }

    private static object? Clean(JsonElement value, int depth)
    {
        if (depth > 6) return "[depth-limit]";
        switch (value.ValueKind)
        {
            case JsonValueKind.Object:
                var obj = new Dictionary<string, object?>();
                foreach (var p in value.EnumerateObject())
                    obj[p.Name] = Blocked.Contains(p.Name) ? "[redacted]" : Clean(p.Value, depth + 1);
                return obj;
            case JsonValueKind.Array:
                return value.EnumerateArray().Take(30).Select(x => Clean(x, depth + 1)).ToArray();
            case JsonValueKind.String:
                var text = value.GetString() ?? "";
                text = System.Text.RegularExpressions.Regex.Replace(text, @"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", "[email]", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                text = System.Text.RegularExpressions.Regex.Replace(text, @"(?i)(password|token|secret|authorization)\s*[:=]\s*[^\s,;]+", "$1=[redacted]");
                text = System.Text.RegularExpressions.Regex.Replace(text, @"(?i)(C:\\Users\\)[^\\]+", "$1[user]");
                return text.Length > 1200 ? text[..1200] : text;
            case JsonValueKind.Number: return value.GetDouble();
            case JsonValueKind.True: return true;
            case JsonValueKind.False: return false;
            default: return null;
        }
    }
}
