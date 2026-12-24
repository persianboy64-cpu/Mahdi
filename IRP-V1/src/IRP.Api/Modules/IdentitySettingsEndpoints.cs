/* وضعیت: ماژول مستقل API آریا؛ مسیرها و رفتار فعلی حفظ شده‌اند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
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
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.Authorization;
using IRP.Api;

namespace IRP.Api.Modules;

using static IRP.Api.Modules.ApiEndpointRules;

internal static class IdentitySettingsEndpoints
{
    internal static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/users", async (IrpDb db) =>
            await db.Users.AsNoTracking().OrderBy(x => x.Username)
                .Select(x => new { x.Id, x.Username, x.Role, x.IsActive }).ToListAsync()
        ).RequireAuthorization("Admin");

        api.MapPost("/users", async (UserCreateInput input, IrpDb db, IPasswordHasher<AppUser> hasher) =>
        {
            var username = input.Username?.Trim();
            var role = input.Role?.Trim();
            if (string.IsNullOrWhiteSpace(username) || username.Length > 80 || username.Any(char.IsWhiteSpace))
                return Results.BadRequest("نام کاربری باید ۱ تا ۸۰ نویسه و بدون فاصله باشد.");
            if (input.Password is null || input.Password.Length < 10)
                return Results.BadRequest("رمز عبور باید حداقل ۱۰ نویسه باشد.");
            if (role is not ("Admin" or "Manager" or "Operator" or "Viewer"))
                return Results.BadRequest("نقش کاربر معتبر نیست.");
            if (await db.Users.AnyAsync(x => x.Username == username))
                return Results.Conflict("این نام کاربری قبلاً ثبت شده است.");
            var user = new AppUser { Username = username, Role = role, IsActive = true };
            user.PasswordHash = hasher.HashPassword(user, input.Password);
            db.Users.Add(user);
            await db.SaveChangesAsync();
            return Results.Created($"/api/users/{user.Id}", new { user.Id, user.Username, user.Role, user.IsActive });
        }).RequireAuthorization("Admin");

        api.MapPut("/users/{id:int}", async (int id, UserUpdateInput input, IrpDb db, ClaimsPrincipal principal) =>
        {
            var user = await db.Users.SingleOrDefaultAsync(x => x.Id == id);
            if (user is null) return Results.NotFound();
            var username = input.Username?.Trim();
            var role = input.Role?.Trim();
            if (string.IsNullOrWhiteSpace(username) || username.Length > 80 || username.Any(char.IsWhiteSpace))
                return Results.BadRequest("نام کاربری باید ۱ تا ۸۰ نویسه و بدون فاصله باشد.");
            if (role is not ("Admin" or "Manager" or "Operator" or "Viewer"))
                return Results.BadRequest("نقش کاربر معتبر نیست.");
            if (await db.Users.AnyAsync(x => x.Id != id && x.Username == username))
                return Results.Conflict("این نام کاربری قبلاً ثبت شده است.");
            if (user.Role == "Admin" && role != "Admin" && user.IsActive &&
                await db.Users.CountAsync(x => x.IsActive && x.Role == "Admin") <= 1)
                return Results.Conflict("حداقل یک مدیر فعال باید در سامانه باقی بماند.");
            user.Username = username;
            user.Role = role;
            await db.SaveChangesAsync();
            return Results.Ok(new { user.Id, user.Username, user.Role, user.IsActive });
        }).RequireAuthorization("Admin");

        api.MapPut("/users/{id:int}/status", async (int id, UserStatusInput input, IrpDb db, ClaimsPrincipal principal) =>
        {
            var user = await db.Users.SingleOrDefaultAsync(x => x.Id == id);
            if (user is null) return Results.NotFound();
            var currentId = int.TryParse(principal.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var parsed) ? parsed : 0;
            if (!input.IsActive && currentId == id)
                return Results.BadRequest("امکان غیرفعال‌کردن حساب کاربری خودتان وجود ندارد.");
            if (!input.IsActive && user.Role == "Admin" &&
                await db.Users.CountAsync(x => x.IsActive && x.Role == "Admin") <= 1)
                return Results.Conflict("حداقل یک مدیر فعال باید در سامانه باقی بماند.");
            user.IsActive = input.IsActive;
            await db.SaveChangesAsync();
            return Results.Ok(new { user.Id, user.Username, user.Role, user.IsActive });
        }).RequireAuthorization("Admin");

        api.MapPost("/users/{id:int}/password", async (int id, UserResetPasswordInput input, IrpDb db, IPasswordHasher<AppUser> hasher) =>
        {
            if (input.NewPassword is null || input.NewPassword.Length < 10)
                return Results.BadRequest("رمز عبور باید حداقل ۱۰ نویسه باشد.");
            var user = await db.Users.SingleOrDefaultAsync(x => x.Id == id);
            if (user is null) return Results.NotFound();
            user.PasswordHash = hasher.HashPassword(user, input.NewPassword);
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).RequireAuthorization("Admin");

        api.MapPost("/auth/change-password", async (UserPasswordInput input, IrpDb db, IPasswordHasher<AppUser> hasher, ClaimsPrincipal principal) =>
        {
            var id = int.TryParse(principal.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var parsed) ? parsed : 0;
            var user = await db.Users.SingleOrDefaultAsync(x => x.Id == id && x.IsActive);
            if (user is null) return Results.Unauthorized();
            if (input.NewPassword is null || input.NewPassword.Length < 10)
                return Results.BadRequest("رمز عبور جدید باید حداقل ۱۰ نویسه باشد.");
            if (hasher.VerifyHashedPassword(user, user.PasswordHash, input.CurrentPassword) == PasswordVerificationResult.Failed)
                return Results.BadRequest("رمز عبور فعلی صحیح نیست.");
            user.PasswordHash = hasher.HashPassword(user, input.NewPassword);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        api.MapGet("/admin/backup", async (IrpDb db) =>
        {
            var backup = new
            {
                format = "arya-json-backup-v1",
                createdAtUtc = DateTime.UtcNow,
                settings = await db.CompanySettings.AsNoTracking().ToListAsync(),
                contractors = await db.Contractors.AsNoTracking().ToListAsync(),
                contractorStatusHistories = await db.ContractorStatusHistories.AsNoTracking().ToListAsync(),
                devices = await db.Devices.AsNoTracking().ToListAsync(),
                rates = await db.Rates.AsNoTracking().ToListAsync(),
                weightOperations = await db.WeightOperations.AsNoTracking().ToListAsync(),
                hourOperations = await db.HourOperations.AsNoTracking().ToListAsync(),
                fuelOperations = await db.FuelOperations.AsNoTracking().ToListAsync(),
                fuelPurchases = await db.FuelPurchases.AsNoTracking().ToListAsync(),
                fuelTypes = await db.FuelTypes.AsNoTracking().ToListAsync(),
                financialTransactions = await db.FinancialTransactions.AsNoTracking().ToListAsync(),
                pellas = await db.Pellas.AsNoTracking().ToListAsync(),
                baseCategories = await db.BaseCategories.AsNoTracking().ToListAsync(),
                baseMappings = await db.BaseMappings.AsNoTracking().ToListAsync(),
                rawScaleRecords = await db.RawScaleRecords.AsNoTracking().ToListAsync(),
                loadTypes = await db.LoadTypes.AsNoTracking().ToListAsync(),
                monthlyLoadTargets = await db.MonthlyLoadTargets.AsNoTracking().ToListAsync(),
                users = await db.Users.AsNoTracking().Select(x => new { x.Id, x.Username, x.Role, x.IsActive }).ToListAsync()
            };
            var bytes = System.Text.Json.JsonSerializer.SerializeToUtf8Bytes(backup, new System.Text.Json.JsonSerializerOptions { WriteIndented = true });
            return Results.File(bytes, "application/json; charset=utf-8", $"Arya-Backup-{DateTime.UtcNow:yyyyMMdd-HHmmss}.json");
        }).RequireAuthorization("Admin");

        api.MapGet("/settings", async (IrpDb db) =>
            await db.CompanySettings.AsNoTracking().SingleAsync(x => x.Id == 1));

        api.MapPut("/settings", async (CompanySettingsInput input, IrpDb db) =>
        {
            if (input.Language is not ("fa" or "en" or "ar"))
                return Results.BadRequest("Invalid language.");
            if (input.CalendarType is not ("jalali" or "gregorian" or "hijri"))
                return Results.BadRequest("Invalid calendar type.");
            if (input.WeightUnit is not ("ton" or "kg" or "custom"))
                return Results.BadRequest("Invalid weight unit.");
            if (input.CurrencyUnit is not ("rial" or "toman"))
                return Results.BadRequest("Invalid currency unit.");
            if (string.IsNullOrWhiteSpace(input.CompanyName) || input.CompanyName.Trim().Length > 200)
                return Results.BadRequest("Company name is required and must be at most 200 characters.");
            if (input.RetentionPercent < 0 || input.RetentionPercent > 100)
                return Results.BadRequest("Retention percent must be between 0 and 100.");

            var settings = await db.CompanySettings.SingleAsync(x => x.Id == 1);
            settings.Language = input.Language;
            settings.CalendarType = input.CalendarType;
            settings.CompanyName = input.CompanyName.Trim();
            settings.WeightUnit = input.WeightUnit;
            settings.CurrencyUnit = input.CurrencyUnit;
            settings.RetentionPercent = input.RetentionPercent;
            settings.UpdatedAtUtc = DateTime.UtcNow;
            await db.SaveChangesAsync();
            return Results.Ok(settings);
        }).RequireAuthorization("Admin");
    }

}
