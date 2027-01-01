/* وضعیت: ماژول مستقل API آریا؛ مسیرها و رفتار فعلی حفظ شده‌اند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using System.IdentityModel.Tokens.Jwt;
using Microsoft.Extensions.Hosting;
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

internal static class ContractorDeviceRateEndpoints
{
    internal static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/contractors", async (IrpDb db) => await db.Contractors.AsNoTracking().OrderBy(x => x.Name).Select(x => new { x.Id, x.Version, x.Name, x.Address, x.Phone, x.NationalId, x.BankName, x.AccountNumber, x.Iban, x.ContractStartDate, x.ContractEndDate, x.IsActive, CanDelete = !db.Devices.Where(d => d.ContractorId == x.Id).Any(d => db.WeightOperations.Any(op => op.DeviceCode == d.Code) || db.HourOperations.Any(op => op.DeviceCode == d.Code)) }).ToListAsync());
        api.MapPost("/contractors", async (ContractorInput input, IrpDb db) => {
            var error = ValidateContractor(input);
            if (error is not null) return Results.BadRequest(error);
            var start = input.ContractStartDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
            var entity = new Contractor { Name = input.Name.Trim(), Address = Clean(input.Address), Phone = Clean(input.Phone), NationalId = Clean(input.NationalId), BankName = Clean(input.BankName), AccountNumber = Clean(input.AccountNumber), Iban = NormalizeIban(input.Iban), ContractStartDate = input.ContractStartDate, ContractEndDate = input.ContractEndDate, IsActive = true };
            db.Contractors.Add(entity);
            try {
                await db.SaveChangesAsync();
                db.ContractorStatusHistories.Add(new ContractorStatusHistory { ContractorId = entity.Id, IsActive = true, EffectiveFrom = start });
                await db.SaveChangesAsync();
            } catch (DbUpdateException) { return Results.Conflict("این پیمانکار قبلاً ثبت شده یا اطلاعات ثبت‌شده نامعتبر است."); }
            return Results.Created($"/api/contractors/{entity.Id}", entity);
        });
        api.MapPut("/contractors/{id:int}", async (int id, ContractorInput input, IrpDb db) => {
            var error = ValidateContractor(input);
            if (error is not null) return Results.BadRequest(error);
            var entity = await db.Contractors.SingleOrDefaultAsync(x => x.Id == id);
            if (entity is null) return Results.NotFound();
            if (input.Version is null || input.Version.Value != entity.Version) return Results.Conflict("اطلاعات پیمانکار توسط کاربر دیگری تغییر کرده است؛ فهرست را تازه‌سازی و دوباره بررسی کنید.");
            entity.Name = input.Name.Trim(); entity.Address = Clean(input.Address); entity.Phone = Clean(input.Phone);
            entity.NationalId = Clean(input.NationalId); entity.BankName = Clean(input.BankName); entity.AccountNumber = Clean(input.AccountNumber);
            entity.Iban = NormalizeIban(input.Iban); entity.ContractStartDate = input.ContractStartDate; entity.ContractEndDate = input.ContractEndDate;
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateConcurrencyException) { return Results.Conflict("اطلاعات پیمانکار هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید."); }
            catch (DbUpdateException) { return Results.Conflict("نام پیمانکار یا اطلاعات ثبت‌شده تکراری/نامعتبر است."); }
            return Results.Ok(entity);
        });
        api.MapPut("/contractors/{id:int}/status", async (int id, ContractorStatusInput input, IrpDb db) => {
            var entity = await db.Contractors.SingleOrDefaultAsync(x => x.Id == id);
            if (entity is null) return Results.NotFound();
            if (input.Version is null || input.Version.Value != entity.Version) return Results.Conflict("وضعیت پیمانکار توسط کاربر دیگری تغییر کرده است؛ فهرست را تازه‌سازی کنید.");
            if (entity.ContractStartDate is DateOnly start && input.EffectiveFrom < start) return Results.BadRequest("تاریخ تغییر وضعیت نمی‌تواند قبل از شروع قرارداد باشد.");
            if (entity.ContractEndDate is DateOnly end && input.EffectiveFrom > end) return Results.BadRequest("تاریخ تغییر وضعیت نمی‌تواند بعد از پایان قرارداد باشد.");
            var sameDay = await db.ContractorStatusHistories.FirstOrDefaultAsync(x => x.ContractorId == id && x.EffectiveFrom == input.EffectiveFrom);
            if (sameDay is null) db.ContractorStatusHistories.Add(new ContractorStatusHistory { ContractorId = id, IsActive = input.IsActive, EffectiveFrom = input.EffectiveFrom });
            else sameDay.IsActive = input.IsActive;
            var today = DateOnly.FromDateTime(DateTime.UtcNow);
            var current = await db.ContractorStatusHistories.Where(x => x.ContractorId == id && x.EffectiveFrom <= today).OrderByDescending(x => x.EffectiveFrom).ThenByDescending(x => x.Id).FirstOrDefaultAsync();
            entity.IsActive = current?.IsActive ?? input.IsActive;
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateConcurrencyException) { return Results.Conflict("وضعیت پیمانکار هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید."); }
            return Results.Ok(new { entity.Id, entity.Version, entity.IsActive, input.EffectiveFrom });
        });
        api.MapGet("/contractors/{id:int}/status-history", async (int id, IrpDb db) => {
            if (!await db.Contractors.AnyAsync(x => x.Id == id)) return Results.NotFound();
            return Results.Ok(await db.ContractorStatusHistories.AsNoTracking().Where(x => x.ContractorId == id).OrderByDescending(x => x.EffectiveFrom).ThenByDescending(x => x.Id).ToListAsync());
        });
        api.MapDelete("/contractors/{id:int}", async (int id, uint? version, IrpDb db, ClaimsPrincipal principal) => {
            var entity = await db.Contractors.SingleOrDefaultAsync(x => x.Id == id);
            if (entity is null) return Results.NotFound();
            if (version is null || version.Value != entity.Version) return Results.Conflict("نسخه پیمانکار تغییر کرده است؛ فهرست را تازه‌سازی کنید.");
            var assignedCodes = await db.Devices.Where(x => x.ContractorId == id).Select(x => x.Code).ToListAsync();
            if (await db.WeightOperations.AnyAsync(x => assignedCodes.Contains(x.DeviceCode)) || await db.HourOperations.AnyAsync(x => assignedCodes.Contains(x.DeviceCode)))
                return Results.Conflict("این پیمانکار از طریق دستگاه‌های متصل سابقه کارکرد دارد؛ ابتدا دستگاه‌ها را بررسی کنید.");
            entity.IsDeleted = true;
            entity.DeletedAtUtc = DateTime.UtcNow;
            entity.DeletedBy = principal.Identity?.Name;
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateConcurrencyException) { return Results.Conflict("پیمانکار هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید."); }
            return Results.NoContent();
        });
        api.MapGet("/devices", async (IrpDb db) => await db.Devices.AsNoTracking().OrderBy(x => x.Code).Select(x => new { x.Id, x.Version, x.Code, x.Name, x.Type, x.WorkRole, x.ContractorId, x.OwnerName, x.IdentityMode, x.LicensePlate, x.LicensePlateNormalized, x.IsActive, CanDelete = !db.WeightOperations.Any(op => op.DeviceCode == x.Code) && !db.HourOperations.Any(op => op.DeviceCode == x.Code), contractor = x.Contractor == null ? null : new { x.Contractor.Name } }).ToListAsync());
        api.MapPost("/devices", async (DeviceInput input, IrpDb db) => {
            var code = input.Code?.Trim();
            var mode = (input.IdentityMode ?? "name").Trim().ToLowerInvariant();
            var plate = input.LicensePlate?.Trim();
            if (string.IsNullOrWhiteSpace(code)) return Results.BadRequest("کد دستگاه الزامی است.");
            if (mode is not ("name" or "plate")) return Results.BadRequest("روش شناسایی دستگاه معتبر نیست.");
            if (mode == "name" && string.IsNullOrWhiteSpace(input.Name)) return Results.BadRequest("نام یا مدل دستگاه الزامی است.");
            if (mode == "plate" && string.IsNullOrWhiteSpace(plate)) return Results.BadRequest("برای روش شناسایی با پلاک، شماره پلاک الزامی است.");
            if (input.ContractorId is int cid && !await db.Contractors.AnyAsync(x => x.Id == cid)) return Results.BadRequest("پیمانکار معتبر نیست.");
            if (input.OwnerName?.Trim().Length > 200) return Results.BadRequest("نام مالک حداکثر ۲۰۰ نویسه باشد.");
            if (input.OwnerName?.Trim().Length > 200) return Results.BadRequest("نام مالک حداکثر ۲۰۰ نویسه باشد.");
            var normalizedPlate = mode == "plate" ? DevicePlateNormalizer.Normalize(plate!) : null;
            if (mode == "plate" && string.IsNullOrWhiteSpace(normalizedPlate)) return Results.BadRequest("شماره پلاک معتبر نیست.");
            if (await db.Devices.AnyAsync(x => x.Code == code)) return Results.Conflict("این کد دستگاه قبلاً ثبت شده است.");
            if (normalizedPlate is not null && await db.Devices.AnyAsync(x => x.LicensePlateNormalized == normalizedPlate))
                return Results.Conflict("این شماره پلاک قبلاً برای دستگاه دیگری ثبت شده است.");
            var entity = new Device {
                Code = code,
                Name = string.IsNullOrWhiteSpace(input.Name) ? plate! : input.Name.Trim(),
                Type = input.Type?.Trim() ?? "",
                WorkRole = input.WorkRole?.Trim() ?? "",
                ContractorId = input.ContractorId,
                OwnerName = string.IsNullOrWhiteSpace(input.OwnerName) ? null : input.OwnerName.Trim(),
                IdentityMode = mode,
                LicensePlate = mode == "plate" ? plate : null,
                LicensePlateNormalized = normalizedPlate
            };
            db.Devices.Add(entity);
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException) { return Results.Conflict("کد دستگاه یا شماره پلاک تکراری است؛ اطلاعات را بررسی کنید."); }
            return Results.Created($"/api/devices/{entity.Id}", entity);
        });
        api.MapPut("/devices/{id:int}", async (int id, DeviceInput input, IrpDb db) => {
            var entity = await db.Devices.SingleOrDefaultAsync(x => x.Id == id);
            if (entity is null) return Results.NotFound();
            if (input.Version is null || input.Version.Value != entity.Version) return Results.Conflict("اطلاعات دستگاه توسط کاربر دیگری تغییر کرده است؛ فهرست را تازه‌سازی کنید.");
            var code = input.Code?.Trim(); var mode = (input.IdentityMode ?? "name").Trim().ToLowerInvariant(); var plate = input.LicensePlate?.Trim();
            if(entity.Code!=code && (await db.WeightOperations.AnyAsync(x=>x.DeviceCode==entity.Code)||await db.HourOperations.AnyAsync(x=>x.DeviceCode==entity.Code)))return Results.Conflict("کد دستگاه دارای سابقه کارکرد است و برای حفظ سوابق قابل تغییر نیست.");
            if (string.IsNullOrWhiteSpace(code) || mode is not ("name" or "plate") || (mode == "name" && string.IsNullOrWhiteSpace(input.Name)) || (mode == "plate" && string.IsNullOrWhiteSpace(plate))) return Results.BadRequest("اطلاعات شناسایی دستگاه کامل نیست.");
            if (input.ContractorId is int cid && !await db.Contractors.AnyAsync(x => x.Id == cid)) return Results.BadRequest("پیمانکار معتبر نیست.");
            var normalized = mode == "plate" ? DevicePlateNormalizer.Normalize(plate!) : null;
            if (await db.Devices.AnyAsync(x => x.Id != id && x.Code == code)) return Results.Conflict("کد دستگاه تکراری است.");
            if (normalized is not null && await db.Devices.AnyAsync(x => x.Id != id && x.LicensePlateNormalized == normalized)) return Results.Conflict("شماره پلاک تکراری است.");
            entity.Code=code; entity.Name=string.IsNullOrWhiteSpace(input.Name)?plate!:input.Name.Trim(); entity.Type=input.Type.Trim(); entity.WorkRole=input.WorkRole.Trim(); entity.ContractorId=input.ContractorId; entity.OwnerName=string.IsNullOrWhiteSpace(input.OwnerName)?null:input.OwnerName.Trim(); entity.IdentityMode=mode; entity.LicensePlate=mode=="plate"?plate:null; entity.LicensePlateNormalized=normalized;
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateConcurrencyException) { return Results.Conflict("اطلاعات دستگاه هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید."); }
            catch(DbUpdateException) { return Results.Conflict("کد یا پلاک تکراری است."); }
            return Results.Ok(entity);
        });
        api.MapPut("/devices/{id:int}/status", async (int id, DeviceStatusInput input, IrpDb db) => {
            var entity=await db.Devices.SingleOrDefaultAsync(x=>x.Id==id); if(entity is null)return Results.NotFound();
            if (input.Version is null || input.Version.Value != entity.Version) return Results.Conflict("وضعیت دستگاه توسط کاربر دیگری تغییر کرده است؛ فهرست را تازه‌سازی کنید.");
            entity.IsActive=input.IsActive;
            try { await db.SaveChangesAsync(); } catch (DbUpdateConcurrencyException) { return Results.Conflict("وضعیت دستگاه هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید."); }
            return Results.Ok(new {entity.Id,entity.Version,entity.IsActive});
        });
        api.MapDelete("/devices/{id:int}", async (int id, uint? version, IrpDb db, ClaimsPrincipal principal) => {
            var entity = await db.Devices.SingleOrDefaultAsync(x => x.Id == id);
            if (entity is null) return Results.NotFound();
            if (version is null || version.Value != entity.Version) return Results.Conflict("نسخه دستگاه تغییر کرده است؛ فهرست را تازه‌سازی کنید.");
            var used = await db.WeightOperations.AnyAsync(x => x.DeviceCode == entity.Code) || await db.HourOperations.AnyAsync(x => x.DeviceCode == entity.Code);
            if (used) return Results.Conflict("این دستگاه سابقه کارکرد دارد؛ ابتدا سوابق آن را بررسی کنید.");
            var deletedAt = DateTime.UtcNow;
            entity.IsDeleted = true;
            entity.DeletedAtUtc = deletedAt;
            entity.DeletedBy = principal.Identity?.Name;
            var assignedRates = await db.Rates.Where(x => x.DeviceCode == entity.Code).ToListAsync();
            foreach (var rate in assignedRates)
            {
                rate.IsDeleted = true;
                rate.DeletedAtUtc = deletedAt;
                rate.DeletedBy = principal.Identity?.Name;
            }
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateConcurrencyException) { return Results.Conflict("دستگاه یا تعرفه مرتبط هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید."); }
            return Results.NoContent();
        });
        api.MapPost("/rates", async (RateInput input, IrpDb db) => {
            if (input.Amount < 0 || string.IsNullOrWhiteSpace(input.RateType)) return Results.BadRequest("نوع تعرفه و مبلغ معتبر الزامی است.");
            var companySettings = await db.CompanySettings.AsNoTracking().SingleAsync(x => x.Id == 1);
            var storedAmount = companySettings.CurrencyUnit == "toman" ? input.Amount * 10m : input.Amount;
            var entity = new Rate { EffectiveDate = input.EffectiveDate, DeviceCode = input.DeviceCode.Trim(), RateType = input.RateType.Trim(), Amount = storedAmount };
            db.Rates.Add(entity); await db.SaveChangesAsync(); return Results.Created($"/api/rates/{entity.Id}", entity);
        });
        api.MapGet("/rates", async (IrpDb db) => await db.Rates.AsNoTracking().OrderByDescending(x => x.EffectiveDate).ToListAsync());
        api.MapPut("/rates/{id:int}", async (int id, RateInput input, IrpDb db) => {
            var entity=await db.Rates.SingleOrDefaultAsync(x=>x.Id==id); if(entity is null)return Results.NotFound();
            if (input.Version is null || input.Version.Value != entity.Version) return Results.Conflict("تعرفه توسط کاربر دیگری تغییر کرده است؛ فهرست را تازه‌سازی کنید.");
            if(input.Amount<0||string.IsNullOrWhiteSpace(input.RateType))return Results.BadRequest("نوع تعرفه و مبلغ معتبر الزامی است.");
            var settings=await db.CompanySettings.AsNoTracking().SingleAsync(x=>x.Id==1);
            entity.EffectiveDate=input.EffectiveDate; entity.DeviceCode=input.DeviceCode.Trim(); entity.RateType=input.RateType.Trim(); entity.Amount=settings.CurrencyUnit=="toman"?input.Amount*10m:input.Amount;
            try { await db.SaveChangesAsync(); } catch (DbUpdateConcurrencyException) { return Results.Conflict("تعرفه هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید."); }
            return Results.Ok(entity);
        });
        api.MapDelete("/rates/{id:int}", async (int id, uint? version, IrpDb db, ClaimsPrincipal principal) => {
            var entity = await db.Rates.SingleOrDefaultAsync(x => x.Id == id);
            if (entity is null) return Results.NotFound();
            if (version is null || version.Value != entity.Version) return Results.Conflict("نسخه تعرفه تغییر کرده است؛ فهرست را تازه‌سازی کنید.");
            var later = entity.DeviceCode == ""
              ? await db.WeightOperations.AnyAsync(x => x.OperationDate >= entity.EffectiveDate) || await db.HourOperations.AnyAsync(x => x.OperationDate >= entity.EffectiveDate)
              : await db.WeightOperations.AnyAsync(x => x.DeviceCode == entity.DeviceCode && x.OperationDate >= entity.EffectiveDate) || await db.HourOperations.AnyAsync(x => x.DeviceCode == entity.DeviceCode && x.OperationDate >= entity.EffectiveDate);
            if (later) return Results.Conflict("این تعرفه ممکن است در محاسبه کارکردهای ثبت‌شده استفاده شده باشد؛ حذف مجاز نیست.");
            entity.IsDeleted = true;
            entity.DeletedAtUtc = DateTime.UtcNow;
            entity.DeletedBy = principal.Identity?.Name;
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateConcurrencyException) { return Results.Conflict("تعرفه هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید."); }
            return Results.NoContent();
        });
    }

}
