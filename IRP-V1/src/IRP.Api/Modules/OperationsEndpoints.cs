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

internal static class OperationsEndpoints
{
    internal static void Map(RouteGroupBuilder api)
    {
        api.MapPost("/operations/weight", async (WeightInput input, IrpDb db, ClaimsPrincipal principal) => {
            var device = await db.Devices.Include(x => x.Contractor).SingleOrDefaultAsync(x => x.Code == input.DeviceCode && x.IsActive);
            if (device is null) return Results.BadRequest("دستگاه فعال با این کد یافت نشد.");
            if (device.Contractor is not null && !await ContractorAllowsOperationAsync(db, device.Contractor, input.OperationDate))
                return Results.BadRequest("پیمانکار این دستگاه در تاریخ انتخاب‌شده فعال نیست یا قرارداد او اعتبار ندارد.");
            var cargoInput = NormalizeLoadType(input.CargoType);
            if (string.IsNullOrWhiteSpace(cargoInput)) return Results.BadRequest("نوع بار الزامی است.");
            var canonicalLoadType = await db.LoadTypes.Where(x => x.IsActive && x.Name.ToLower() == cargoInput.ToLower()).Select(x => x.Name).SingleOrDefaultAsync();
            if (canonicalLoadType is null) return Results.BadRequest("نوع بار در فهرست مرجع تعریف نشده یا غیرفعال است.");
            var categoryName = input.BaseCategoryName?.Trim() ?? "";
            var mapping = await db.BaseMappings.Where(x => x.CargoType == canonicalLoadType && x.Pella == (input.Pella ?? "")).OrderByDescending(x => x.UpdatedAtUtc).FirstOrDefaultAsync();
            var mappedCategory = string.IsNullOrWhiteSpace(categoryName) && mapping?.BaseCategoryId is int mappedCategoryId
                ? await db.BaseCategories.Where(x => x.Id == mappedCategoryId && x.IsActive).Select(x => x.Name).FirstOrDefaultAsync() ?? ""
                : categoryName;
            var resolvedBaseName = !string.IsNullOrWhiteSpace(input.BaseName) ? input.BaseName.Trim() : mapping?.BaseName ?? canonicalLoadType;
            if (input.Weight < 0 || input.Services < 0 || (string.IsNullOrWhiteSpace(mappedCategory) && string.IsNullOrWhiteSpace(resolvedBaseName))) return Results.BadRequest("وزن، خدمات یا دسته‌بندی معتبر نیست.");
            if (!string.IsNullOrWhiteSpace(mappedCategory) && !await db.BaseCategories.AnyAsync(x => x.Name == mappedCategory && x.IsActive)) return Results.BadRequest("دسته‌بندی انتخاب‌شده فعال نیست.");
            var rate = await db.Rates.Where(x => x.EffectiveDate <= input.OperationDate && x.RateType == "وزنی" && (x.DeviceCode == input.DeviceCode || x.DeviceCode == "")).OrderByDescending(x => x.EffectiveDate).ThenByDescending(x => x.DeviceCode != "").FirstOrDefaultAsync();
            var unitRate = rate?.Amount ?? 0m;
            var companySettings = await db.CompanySettings.AsNoTracking().SingleAsync(x => x.Id == 1);
            var storedWeight = companySettings.WeightUnit == "kg" ? input.Weight / 1000m : input.Weight;
            var entity = new WeightOperation { OperationDate = input.OperationDate, OperationTime = input.OperationTime, DeviceCode = input.DeviceCode, BaseName = string.IsNullOrWhiteSpace(mappedCategory) ? resolvedBaseName : "", BaseCategoryName = mappedCategory, CargoType = canonicalLoadType, Origin = input.Origin?.Trim() ?? "", Pella = input.Pella?.Trim() ?? "", Destination = input.Destination?.Trim() ?? "", Weight = storedWeight, Services = input.Services, UnitRate = unitRate, Amount = storedWeight * unitRate, SourceReference = input.SourceReference };
            db.WeightOperations.Add(entity); await db.SaveChangesAsync();
            db.OperationAuditEntries.Add(OperationAudit.Create("weight", entity.Id, "create", principal.Identity?.Name,
                null, new { entity.OperationDate, entity.OperationTime, entity.DeviceCode, entity.BaseName, entity.BaseCategoryName, entity.CargoType, entity.Origin, entity.Pella, entity.Destination, entity.Weight, entity.Services, entity.UnitRate, entity.Amount, entity.SourceReference }, entity.CreatedAtUtc));
            await db.SaveChangesAsync(); return Results.Created($"/api/operations/weight/{entity.Id}", entity);
        });

        api.MapPut("/operations/weight/{id:long}", async (long id, WeightInput input, IrpDb db, ClaimsPrincipal principal) => {
            var entity=await db.WeightOperations.SingleOrDefaultAsync(x=>x.Id==id); if(entity is null)return Results.NotFound();
            if (input.Version is null || input.Version.Value != entity.Version) return Results.Conflict("عملیات وزنی توسط کاربر دیگری تغییر کرده است؛ اطلاعات را دوباره بارگیری کنید.");
            var device=await db.Devices.Include(x=>x.Contractor).SingleOrDefaultAsync(x=>x.Code==input.DeviceCode);
            if(device is null)return Results.BadRequest("دستگاه یافت نشد.");
            if(device.Contractor is not null&&!await ContractorAllowsOperationAsync(db,device.Contractor,input.OperationDate))return Results.BadRequest("پیمانکار در تاریخ عملیات مجاز نیست.");
            var before = new { entity.OperationDate, entity.OperationTime, entity.DeviceCode, entity.BaseName, entity.BaseCategoryName, entity.CargoType, entity.Origin, entity.Pella, entity.Destination, entity.Weight, entity.Services, entity.UnitRate, entity.Amount, entity.SourceReference };
            var cargoInput = NormalizeLoadType(input.CargoType);
            if (string.IsNullOrWhiteSpace(cargoInput)) return Results.BadRequest("نوع بار الزامی است.");
            var canonicalLoadType = await db.LoadTypes.Where(x => x.IsActive && x.Name.ToLower() == cargoInput.ToLower()).Select(x => x.Name).SingleOrDefaultAsync();
            if (canonicalLoadType is null) return Results.BadRequest("نوع بار در فهرست مرجع تعریف نشده یا غیرفعال است.");
            var categoryName=input.BaseCategoryName?.Trim()??"";
            var mapping=await db.BaseMappings.Where(x=>x.CargoType==canonicalLoadType&&x.Pella==(input.Pella??"")).OrderByDescending(x=>x.UpdatedAtUtc).FirstOrDefaultAsync();
            var mappedCategory=string.IsNullOrWhiteSpace(categoryName)&&mapping?.BaseCategoryId is int mappedCategoryId?await db.BaseCategories.Where(x=>x.Id==mappedCategoryId&&x.IsActive).Select(x=>x.Name).FirstOrDefaultAsync()??"":categoryName;
            var resolvedBaseName=!string.IsNullOrWhiteSpace(input.BaseName)?input.BaseName.Trim():mapping?.BaseName??input.CargoType?.Trim()??"";
            if(input.Weight<0||input.Services<0||(string.IsNullOrWhiteSpace(mappedCategory)&&string.IsNullOrWhiteSpace(resolvedBaseName)))return Results.BadRequest("اطلاعات عملیات معتبر نیست.");
            if(!string.IsNullOrWhiteSpace(mappedCategory)&&!await db.BaseCategories.AnyAsync(x=>x.Name==mappedCategory&&x.IsActive))return Results.BadRequest("دسته‌بندی انتخاب‌شده فعال نیست.");
            var rate=await db.Rates.Where(x=>x.EffectiveDate<=input.OperationDate&&x.RateType=="وزنی"&&(x.DeviceCode==input.DeviceCode||x.DeviceCode=="")).OrderByDescending(x=>x.EffectiveDate).ThenByDescending(x=>x.DeviceCode!="").FirstOrDefaultAsync();
            var settings=await db.CompanySettings.AsNoTracking().SingleAsync(x=>x.Id==1);
            var weight=settings.WeightUnit=="kg"?input.Weight/1000m:input.Weight;
            entity.OperationDate=input.OperationDate;entity.OperationTime=input.OperationTime;entity.DeviceCode=input.DeviceCode;entity.BaseName=string.IsNullOrWhiteSpace(mappedCategory)?resolvedBaseName:"";entity.BaseCategoryName=mappedCategory;entity.CargoType=canonicalLoadType;entity.Origin=input.Origin?.Trim()??"";entity.Pella=input.Pella?.Trim()??"";entity.Destination=input.Destination?.Trim()??"";entity.Weight=weight;entity.Services=input.Services;entity.UnitRate=rate?.Amount??0m;entity.Amount=weight*entity.UnitRate;entity.SourceReference=input.SourceReference;
            db.OperationAuditEntries.Add(OperationAudit.Create("weight", entity.Id, "update", principal.Identity?.Name, before,
                new { entity.OperationDate, entity.OperationTime, entity.DeviceCode, entity.BaseName, entity.BaseCategoryName, entity.CargoType, entity.Origin, entity.Pella, entity.Destination, entity.Weight, entity.Services, entity.UnitRate, entity.Amount, entity.SourceReference }));
            try { await db.SaveChangesAsync(); } catch (DbUpdateConcurrencyException) { return Results.Conflict("عملیات وزنی هم‌زمان تغییر کرده است؛ اطلاعات را دوباره بارگیری کنید."); }
            return Results.Ok(entity);
        });
        api.MapDelete("/operations/weight/{id:long}", async (long id, uint? version, IrpDb db, ClaimsPrincipal principal) => {
            var entity = await db.WeightOperations.SingleOrDefaultAsync(x => x.Id == id);
            if (entity is null) return Results.NotFound();
            if (version is null || version.Value != entity.Version) return Results.Conflict("نسخه عملیات وزنی تغییر کرده است؛ فهرست را تازه‌سازی کنید.");
            var deletedAt = DateTime.UtcNow;
            entity.IsDeleted = true; entity.DeletedAtUtc = deletedAt; entity.DeletedBy = principal.Identity?.Name;
            db.OperationAuditEntries.Add(OperationAudit.Create("weight", entity.Id, "delete", principal.Identity?.Name,
                new { entity.OperationDate, entity.OperationTime, entity.DeviceCode, entity.BaseName, entity.BaseCategoryName, entity.CargoType, entity.Origin, entity.Pella, entity.Destination, entity.Weight, entity.Services, entity.UnitRate, entity.Amount, entity.SourceReference },
                new { entity.IsDeleted, entity.DeletedAtUtc }));
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateConcurrencyException) { return Results.Conflict("عملیات وزنی هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید."); }
            return Results.NoContent();
        });
        /* وضعیت: دریافت سوابق ساعات کارکرد صفحه‌بندی‌شده است؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
        api.MapGet("/operations/hours", async (DateOnly? from, DateOnly? to, string? deviceCode, string? search, int? take, int? skip, IrpDb db) => {
            var q=db.HourOperations.AsNoTracking();
            if(from is not null)q=q.Where(x=>x.OperationDate>=from);
            if(to is not null)q=q.Where(x=>x.OperationDate<=to);
            if(!string.IsNullOrWhiteSpace(deviceCode))q=q.Where(x=>x.DeviceCode==deviceCode);
            if(!string.IsNullOrWhiteSpace(search)){var pattern="%"+search.Trim()+"%";q=q.Where(x=>EF.Functions.ILike(x.DeviceCode,pattern)||EF.Functions.ILike(x.WorkType??"",pattern)||EF.Functions.ILike(x.Notes??"",pattern));}
            var total=await q.CountAsync();
            var rows=await q.OrderByDescending(x=>x.OperationDate).ThenByDescending(x=>x.Id)
                .Skip(Math.Max(0,skip??0)).Take(Math.Clamp(take??100,1,500)).ToListAsync();
            return Results.Ok(new{total,rows});
        });
        api.MapGet("/operations/hours/{id:long}", async (long id, IrpDb db) => {
            var row=await db.HourOperations.AsNoTracking().SingleOrDefaultAsync(x=>x.Id==id);
            if(row is null)return Results.NotFound();
            return Results.Ok(row);
        });
        api.MapPut("/operations/hours/{id:long}", async (long id, HoursInput input, IrpDb db, ClaimsPrincipal principal) => {
            var entity=await db.HourOperations.SingleOrDefaultAsync(x=>x.Id==id);if(entity is null)return Results.NotFound();
            if (input.Version is null || input.Version.Value != entity.Version) return Results.Conflict("ساعات کارکرد توسط کاربر دیگری تغییر کرده است؛ اطلاعات را دوباره بارگیری کنید.");
            var device=await db.Devices.Include(x=>x.Contractor).SingleOrDefaultAsync(x=>x.Code==input.DeviceCode);
            if(device is null)return Results.BadRequest("دستگاه یافت نشد.");
            if(device.Contractor is not null&&!await ContractorAllowsOperationAsync(db,device.Contractor,input.OperationDate))return Results.BadRequest("پیمانکار در تاریخ عملیات مجاز نیست.");
            if(input.RegularHours<0||input.OvertimeHours<0||input.BreakHours<0)return Results.BadRequest("ساعات و توقف نمی‌توانند منفی باشند.");
            if(input.StartTime.HasValue!=input.EndTime.HasValue)return Results.BadRequest("ساعت شروع و پایان باید هر دو وارد شوند.");
            var totalHours=input.RegularHours+input.OvertimeHours;
            if(input.StartTime.HasValue&&input.EndTime.HasValue){var startSeconds=input.StartTime.Value.Hour*3600+input.StartTime.Value.Minute*60+input.StartTime.Value.Second;var endSeconds=input.EndTime.Value.Hour*3600+input.EndTime.Value.Minute*60+input.EndTime.Value.Second;var spanSeconds=(endSeconds-startSeconds+86400)%86400;var spanHours=spanSeconds/3600m;if(spanSeconds==0||input.BreakHours>spanHours)return Results.BadRequest("بازه زمانی یا مدت توقف معتبر نیست.");totalHours=spanHours-input.BreakHours;}
            var workType=input.WorkType?.Trim()??"";var isOvertime=workType.Contains("اضافه",StringComparison.OrdinalIgnoreCase);
            var before = new { entity.OperationDate, entity.DeviceCode, entity.StartTime, entity.EndTime, entity.BreakHours, entity.WorkType, entity.IsApproved, entity.Notes, entity.RegularHours, entity.OvertimeHours, entity.Amount };
            entity.OperationDate=input.OperationDate;entity.DeviceCode=input.DeviceCode;entity.RegularHours=isOvertime?0:totalHours;entity.OvertimeHours=isOvertime?totalHours:0;entity.StartTime=input.StartTime;entity.EndTime=input.EndTime;entity.BreakHours=input.BreakHours;entity.WorkType=workType;entity.IsApproved=input.IsApproved;entity.Notes=input.Notes?.Trim();
            db.OperationAuditEntries.Add(OperationAudit.Create("hours", entity.Id, "update", principal.Identity?.Name, before,
                new { entity.OperationDate, entity.DeviceCode, entity.StartTime, entity.EndTime, entity.BreakHours, entity.WorkType, entity.IsApproved, entity.Notes, entity.RegularHours, entity.OvertimeHours, entity.Amount }));
            try { await db.SaveChangesAsync(); } catch (DbUpdateConcurrencyException) { return Results.Conflict("ساعات کارکرد هم‌زمان تغییر کرده است؛ اطلاعات را دوباره بارگیری کنید."); }
            return Results.Ok(entity);
        });
        api.MapDelete("/operations/hours/{id:long}", async (long id, uint? version, IrpDb db, ClaimsPrincipal principal) => {
            var entity = await db.HourOperations.SingleOrDefaultAsync(x => x.Id == id);
            if (entity is null) return Results.NotFound();
            if (version is null || version.Value != entity.Version) return Results.Conflict("نسخه ساعات کارکرد تغییر کرده است؛ فهرست را تازه‌سازی کنید.");
            var deletedAt = DateTime.UtcNow;
            entity.IsDeleted = true; entity.DeletedAtUtc = deletedAt; entity.DeletedBy = principal.Identity?.Name;
            db.OperationAuditEntries.Add(OperationAudit.Create("hours", entity.Id, "delete", principal.Identity?.Name,
                new { entity.OperationDate, entity.DeviceCode, entity.StartTime, entity.EndTime, entity.BreakHours, entity.WorkType, entity.IsApproved, entity.Notes, entity.RegularHours, entity.OvertimeHours, entity.Amount },
                new { entity.IsDeleted, entity.DeletedAtUtc }));
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateConcurrencyException) { return Results.Conflict("ساعات کارکرد هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید."); }
            return Results.NoContent();
        });
        /* وضعیت: دریافت گردش سوخت صفحه‌بندی‌شده است؛ محاسبه موجودی همچنان بر پایه تمام گردش‌ها انجام می‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است. */
        api.MapGet("/operations/fuel", async (DateOnly? from, DateOnly? to, string? deviceCode, string? search, int? take, int? skip, IrpDb db) =>
        {
            var deviceFilter = string.IsNullOrWhiteSpace(deviceCode) ? null : deviceCode.Trim();
            var searchFilter = string.IsNullOrWhiteSpace(search) ? null : search.Trim();
            var q=db.FuelOperations.AsNoTracking();
            if(from is not null)q=q.Where(x=>x.OperationDate>=from);
            if(to is not null)q=q.Where(x=>x.OperationDate<=to);
            if(deviceFilter is not null)q=q.Where(x=>x.DeviceCode==deviceFilter);
            if(searchFilter is not null){var pattern="%"+searchFilter+"%";q=q.Where(x=>EF.Functions.ILike(x.DeviceCode,pattern)||EF.Functions.ILike(x.FuelType,pattern));}
            var total=await q.CountAsync();
            var pageSize=Math.Clamp(take??100,1,500);
            var offset=Math.Max(0,skip??0);
            var rows=await db.Database.SqlQuery<FuelBalanceRow>($"""
                WITH filter_params AS (
                    SELECT {deviceFilter}::text AS "DeviceCode",
                           {from}::date AS "FromDate",
                           {to}::date AS "ToDate"
                ),
                movements AS (
                    SELECT "FuelType", "OperationDate", SUM("Quantity") AS "NetChange"
                    FROM "FuelPurchases"
                    GROUP BY "FuelType", "OperationDate"
                    UNION ALL
                    SELECT "FuelType", "OperationDate", -SUM("Consumption") AS "NetChange"
                    FROM "FuelOperations"
                    GROUP BY "FuelType", "OperationDate"
                ),
                daily_net AS (
                    SELECT "FuelType", "OperationDate", SUM("NetChange") AS "NetChange"
                    FROM movements
                    GROUP BY "FuelType", "OperationDate"
                ),
                daily_balances AS (
                    SELECT "FuelType", "OperationDate",
                           SUM("NetChange") OVER (
                               PARTITION BY "FuelType"
                               ORDER BY "OperationDate"
                               ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
                           ) AS "Balance"
                    FROM daily_net
                )
                SELECT f."Id", f."OperationDate", f."DeviceCode", f."FuelType", f."Purchase", f."Consumption",
                       ROUND(COALESCE(b."Balance", 0), 3) AS "Balance"
                FROM "FuelOperations" f
                CROSS JOIN filter_params p
                LEFT JOIN daily_balances b
                  ON b."FuelType" = f."FuelType"
                 AND b."OperationDate" = f."OperationDate"
                WHERE (p."DeviceCode" IS NULL OR f."DeviceCode" = p."DeviceCode")
                  AND (p."FromDate" IS NULL OR f."OperationDate" >= p."FromDate")
                  AND (p."ToDate" IS NULL OR f."OperationDate" <= p."ToDate")
                  AND ({searchFilter}::text IS NULL OR f."DeviceCode" ILIKE '%' || {searchFilter} || '%' OR f."FuelType" ILIKE '%' || {searchFilter} || '%')
                ORDER BY f."OperationDate" DESC, f."Id" DESC
                OFFSET {offset} LIMIT {pageSize}
                """).ToListAsync();
            return Results.Ok(new { total, rows });
        });
        api.MapGet("/operations/fuel/{id:long}", async (long id, IrpDb db) => {
            var row=await db.FuelOperations.AsNoTracking().SingleOrDefaultAsync(x=>x.Id==id);
            if(row is null)return Results.NotFound();
            return Results.Ok(row);
        });

        api.MapPost("/operations/fuel", async (FuelInput input, IrpDb db, ClaimsPrincipal principal) =>
        {
            if (input.Consumption <= 0 || input.Purchase < 0)
                return Results.BadRequest("مقدار مصرف باید بیشتر از صفر باشد.");
            var fuelType=input.FuelType?.Trim()??"";
            if(!await db.FuelTypes.AnyAsync(x=>x.Name==fuelType&&x.IsActive))return Results.BadRequest("نوع سوخت تعریف‌شده یا فعال نیست.");
            var stockIn=await db.FuelPurchases.Where(x=>x.FuelType==fuelType).SumAsync(x=>(decimal?)x.Quantity)??0m;
            var stockOut=await db.FuelOperations.Where(x=>x.FuelType==fuelType).SumAsync(x=>(decimal?)x.Consumption)??0m;
            if(stockIn-stockOut<input.Consumption)return Results.BadRequest("موجودی این نوع سوخت در مخزن کافی نیست.");
            var device = await db.Devices.Include(x => x.Contractor).SingleOrDefaultAsync(x => x.Code == input.DeviceCode);
            if (device is null) return Results.BadRequest("دستگاه انتخاب‌شده یافت نشد.");
            if (device.Contractor is not null && !await ContractorAllowsOperationAsync(db, device.Contractor, input.OperationDate))
                return Results.BadRequest("پیمانکار در تاریخ عملیات مجاز نیست.");
            var entity = new FuelOperation { OperationDate = input.OperationDate, DeviceCode = device.Code, Purchase = 0m, Consumption = input.Consumption, FuelType = input.FuelType?.Trim() ?? "سوخت دولتی از شرکت نفت" };
            db.FuelOperations.Add(entity);
            await db.SaveChangesAsync();
            db.OperationAuditEntries.Add(OperationAudit.Create("fuel", entity.Id, "create", principal.Identity?.Name, null,
                new { entity.OperationDate, entity.DeviceCode, entity.FuelType, entity.Purchase, entity.Consumption }, entity.CreatedAtUtc));
            await db.SaveChangesAsync();
            return Results.Created($"/api/operations/fuel/{entity.Id}", entity);
        });
        api.MapPut("/operations/fuel/{id:long}", async (long id, FuelInput input, IrpDb db, ClaimsPrincipal principal) =>
        {
            var entity = await db.FuelOperations.SingleOrDefaultAsync(x => x.Id == id);
            if (entity is null) return Results.NotFound();
            if (input.Version is null || input.Version.Value != entity.Version) return Results.Conflict("گردش سوخت توسط کاربر دیگری تغییر کرده است؛ اطلاعات را دوباره بارگیری کنید.");
            if (input.Consumption <= 0 || input.Purchase < 0)
                return Results.BadRequest("مقدار مصرف باید بیشتر از صفر باشد.");
            var fuelType=input.FuelType?.Trim()??"";
            if(!await db.FuelTypes.AnyAsync(x=>x.Name==fuelType&&x.IsActive))return Results.BadRequest("نوع سوخت تعریف‌شده یا فعال نیست.");
            var stockIn=await db.FuelPurchases.Where(x=>x.FuelType==fuelType).SumAsync(x=>(decimal?)x.Quantity)??0m;
            var stockOut=await db.FuelOperations.Where(x=>x.FuelType==fuelType&&x.Id!=id).SumAsync(x=>(decimal?)x.Consumption)??0m;
            if(stockIn-stockOut<input.Consumption)return Results.BadRequest("موجودی این نوع سوخت در مخزن کافی نیست.");
            var device = await db.Devices.Include(x => x.Contractor).SingleOrDefaultAsync(x => x.Code == input.DeviceCode);
            if (device is null) return Results.BadRequest("دستگاه انتخاب‌شده یافت نشد.");
            if (device.Contractor is not null && !await ContractorAllowsOperationAsync(db, device.Contractor, input.OperationDate))
                return Results.BadRequest("پیمانکار در تاریخ عملیات مجاز نیست.");
            var before = new { entity.OperationDate, entity.DeviceCode, entity.FuelType, entity.Purchase, entity.Consumption };
            entity.OperationDate = input.OperationDate; entity.DeviceCode = device.Code;
            entity.Purchase = 0m; entity.Consumption = input.Consumption; entity.FuelType = input.FuelType?.Trim() ?? "سوخت دولتی از شرکت نفت";
            db.OperationAuditEntries.Add(OperationAudit.Create("fuel", entity.Id, "update", principal.Identity?.Name, before,
                new { entity.OperationDate, entity.DeviceCode, entity.FuelType, entity.Purchase, entity.Consumption }));
            try { await db.SaveChangesAsync(); } catch (DbUpdateConcurrencyException) { return Results.Conflict("گردش سوخت هم‌زمان تغییر کرده است؛ اطلاعات را دوباره بارگیری کنید."); }
            return Results.Ok(entity);
        });
        api.MapDelete("/operations/fuel/{id:long}", async (long id, uint? version, IrpDb db, ClaimsPrincipal principal) =>
        {
            var entity = await db.FuelOperations.SingleOrDefaultAsync(x => x.Id == id);
            if (entity is null) return Results.NotFound();
            if (version is null || version.Value != entity.Version) return Results.Conflict("نسخه گردش سوخت تغییر کرده است؛ فهرست را تازه‌سازی کنید.");
            var deletedAt = DateTime.UtcNow;
            entity.IsDeleted = true; entity.DeletedAtUtc = deletedAt; entity.DeletedBy = principal.Identity?.Name;
            db.OperationAuditEntries.Add(OperationAudit.Create("fuel", entity.Id, "delete", principal.Identity?.Name,
                new { entity.OperationDate, entity.DeviceCode, entity.FuelType, entity.Purchase, entity.Consumption },
                new { entity.IsDeleted, entity.DeletedAtUtc }));
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateConcurrencyException) { return Results.Conflict("گردش سوخت هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید."); }
            return Results.NoContent();
        });
    }

}
