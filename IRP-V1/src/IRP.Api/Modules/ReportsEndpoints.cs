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

internal static class ReportsEndpoints
{
    internal static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/operations/history", async (DateTime? fromUtc, DateTime? toUtc, string? entityType, string? action, string? search, int? take, int? skip, IrpDb db) =>
        {
            var q = db.OperationAuditEntries.AsNoTracking();
            if (fromUtc is not null) q = q.Where(x => x.OccurredAtUtc >= fromUtc);
            if (toUtc is not null) q = q.Where(x => x.OccurredAtUtc <= toUtc);
            if (!string.IsNullOrWhiteSpace(entityType)) q = q.Where(x => x.EntityType == entityType);
            if (!string.IsNullOrWhiteSpace(action)) q = q.Where(x => x.Action == action);
            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim();
                q = q.Where(x => x.Username.Contains(term) || x.BeforeJson!.Contains(term) || x.AfterJson!.Contains(term));
            }
            var total = await q.CountAsync();
            var rows = await q.OrderByDescending(x => x.OccurredAtUtc).ThenByDescending(x => x.Id)
                .Skip(Math.Max(0, skip ?? 0)).Take(Math.Clamp(take ?? 200, 1, 1000))
                .Select(x => new { x.Id, x.EntityType, x.EntityId, x.Action, x.Username, x.OccurredAtUtc, x.BeforeJson, x.AfterJson })
                .ToListAsync();
            return Results.Ok(new { total, rows });
        });

        /* وضعیت: دریافت سوابق وزنی صفحه‌بندی‌شده است؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
        api.MapGet("/operations/weight", async (DateOnly? from, DateOnly? to, string? deviceCode, string? search, int? take, int? skip, IrpDb db) => {
            var q = db.WeightOperations.AsNoTracking();
            if (from is not null) q = q.Where(x => x.OperationDate >= from);
            if (to is not null) q = q.Where(x => x.OperationDate <= to);
            if (!string.IsNullOrWhiteSpace(deviceCode)) q = q.Where(x => x.DeviceCode == deviceCode);
            // جست‌وجوی چندستونه و CountAsync با ایندکس‌های GIN/pg_trgm مهاجرت
            // OptimizeWeightHistorySearch پشتیبانی می‌شوند؛ قرارداد خروجی total/rows ثابت است.
            if (!string.IsNullOrWhiteSpace(search)) {
                var pattern = "%" + search.Trim() + "%";
                q = q.Where(x => EF.Functions.ILike(x.DeviceCode, pattern) || EF.Functions.ILike(x.BaseCategoryName ?? "", pattern) ||
                    EF.Functions.ILike(x.BaseName ?? "", pattern) || EF.Functions.ILike(x.WorkGroup ?? "", pattern) ||
                    EF.Functions.ILike(x.CargoType ?? "", pattern) || EF.Functions.ILike(x.Origin ?? "", pattern) ||
                    EF.Functions.ILike(x.Pella ?? "", pattern) || EF.Functions.ILike(x.Destination ?? "", pattern));
            }
            var total = await q.CountAsync();
            var rows = await q.OrderByDescending(x => x.OperationDate).ThenByDescending(x => x.Id)
                .Skip(Math.Max(0, skip ?? 0)).Take(Math.Clamp(take ?? 100, 1, 500)).ToListAsync();
            return Results.Ok(new { total, rows });
        });
        api.MapGet("/operations/weight/{id:long}", async (long id, IrpDb db) => {
            var row = await db.WeightOperations.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id);
            if (row is null) return Results.NotFound();
            return Results.Ok(row);
        });
        api.MapPost("/operations/hours", async (HoursInput input, IrpDb db, ClaimsPrincipal principal) => {
            var device = await db.Devices.Include(x => x.Contractor).SingleOrDefaultAsync(x => x.Code == input.DeviceCode && x.IsActive);
            if (device is null) return Results.BadRequest("دستگاه فعال یافت نشد.");
            if (device.Contractor is not null && !await ContractorAllowsOperationAsync(db, device.Contractor, input.OperationDate))
                return Results.BadRequest("پیمانکار این دستگاه در تاریخ انتخاب‌شده فعال نیست یا قرارداد او اعتبار ندارد.");
            if (input.RegularHours < 0 || input.OvertimeHours < 0 || input.BreakHours < 0) return Results.BadRequest("ساعات و توقف نمی‌توانند منفی باشند.");
            if (input.StartTime.HasValue != input.EndTime.HasValue) return Results.BadRequest("ساعت شروع و پایان باید هر دو وارد شوند.");
            var totalHours=input.RegularHours+input.OvertimeHours;
            if(input.StartTime.HasValue&&input.EndTime.HasValue){var startSeconds=input.StartTime.Value.Hour*3600+input.StartTime.Value.Minute*60+input.StartTime.Value.Second;var endSeconds=input.EndTime.Value.Hour*3600+input.EndTime.Value.Minute*60+input.EndTime.Value.Second;var spanSeconds=(endSeconds-startSeconds+86400)%86400;var spanHours=spanSeconds/3600m;if(spanSeconds==0||input.BreakHours>spanHours)return Results.BadRequest("بازه زمانی یا مدت توقف معتبر نیست.");totalHours=spanHours-input.BreakHours;}
            var workType=input.WorkType?.Trim()??"";var isOvertime=workType.Contains("اضافه",StringComparison.OrdinalIgnoreCase);
            var entity = new HourOperation { OperationDate = input.OperationDate, DeviceCode = input.DeviceCode, RegularHours = isOvertime?0:totalHours, OvertimeHours = isOvertime?totalHours:0, StartTime = input.StartTime, EndTime = input.EndTime, BreakHours = input.BreakHours, WorkType = workType, IsApproved = input.IsApproved, Notes = input.Notes?.Trim() };
            db.HourOperations.Add(entity); await db.SaveChangesAsync();
            db.OperationAuditEntries.Add(OperationAudit.Create("hours", entity.Id, "create", principal.Identity?.Name, null,
                new { entity.OperationDate, entity.DeviceCode, entity.StartTime, entity.EndTime, entity.BreakHours, entity.WorkType, entity.IsApproved, entity.Notes, entity.RegularHours, entity.OvertimeHours, entity.Amount }, entity.CreatedAtUtc));
            await db.SaveChangesAsync(); return Results.Created($"/api/operations/hours/{entity.Id}", entity);
        });
        api.MapGet("/reports/contractor-monthly", async (DateOnly? from, DateOnly? to, IrpDb db) =>
            Results.Ok(await BuildContractorReportAsync(db, from, to)));

        api.MapGet("/reports/contractor-monthly-xlsx", async (DateOnly? from, DateOnly? to, IrpDb db) =>
        {
            var rows = await BuildContractorReportAsync(db, from, to);
            using var book = new XLWorkbook();
            var ws = book.Worksheets.Add("گزارش پیمانکاران");
            var headers = new[] { "پیمانکار", "کد ملی", "وزن", "خدمات", "ساعات موظفی", "اضافه‌کاری", "مبلغ وزنی", "مبلغ ساعتی", "ناخالص", "کسور حسن انجام کار", "خالص پرداختی", "خرید سوخت", "مصرف سوخت" };
            for (var i = 0; i < headers.Length; i++) ws.Cell(1, i + 1).Value = headers[i];
            var rowIndex = 2;
            foreach (var row in rows)
            {
                ws.Cell(rowIndex, 1).Value = row.ContractorName;
                ws.Cell(rowIndex, 2).Value = row.NationalId ?? "";
                ws.Cell(rowIndex, 3).Value = (double)row.Weight;
                ws.Cell(rowIndex, 4).Value = row.Services;
                ws.Cell(rowIndex, 5).Value = (double)row.RegularHours;
                ws.Cell(rowIndex, 6).Value = (double)row.OvertimeHours;
                ws.Cell(rowIndex, 7).Value = (double)row.WeightAmount;
                ws.Cell(rowIndex, 8).Value = (double)row.HoursAmount;
                ws.Cell(rowIndex, 9).Value = (double)row.GrossAmount;
                ws.Cell(rowIndex, 10).Value = (double)row.RetentionAmount;
                ws.Cell(rowIndex, 11).Value = (double)row.NetAmount;
                ws.Cell(rowIndex, 12).Value = (double)row.FuelPurchase;
                ws.Cell(rowIndex, 13).Value = (double)row.FuelConsumption;
                rowIndex++;
            }
            ws.Row(1).Style.Font.Bold = true;
            ws.SheetView.FreezeRows(1);
            ws.Columns().AdjustToContents();
            using var stream = new MemoryStream();
            book.SaveAs(stream);
            return Results.File(stream.ToArray(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Arya-Contractor-Monthly-Report.xlsx");
        });

        api.MapGet("/reports/base-categories", async (DateOnly? from, DateOnly? to, IrpDb db) => { var q=db.WeightOperations.AsNoTracking();if(from is not null)q=q.Where(x=>x.OperationDate>=from);if(to is not null)q=q.Where(x=>x.OperationDate<=to);return await q.GroupBy(x=>x.BaseCategoryName).Select(g=>new {Category=g.Key,Weight=g.Sum(x=>x.Weight),Services=g.Sum(x=>x.Services),Amount=g.Sum(x=>x.Amount),Rows=g.Count()}).OrderByDescending(x=>x.Weight).ToListAsync(); });
        api.MapGet("/reports/daily", async (IrpDb db) => {
            return await db.WeightOperations.AsNoTracking()
                .GroupBy(x => x.OperationDate)
                .Select(g => new { Date = g.Key, Weight = g.Sum(x => x.Weight), Services = g.Sum(x => x.Services) })
                .OrderByDescending(x => x.Date).Take(30).OrderBy(x => x.Date).ToListAsync();
        });
        api.MapGet("/reports/summary", async (DateOnly? from, DateOnly? to, IrpDb db) => {
            var w = db.WeightOperations.AsNoTracking(); var h = db.HourOperations.AsNoTracking();
            if (from is not null) { w = w.Where(x => x.OperationDate >= from); h = h.Where(x => x.OperationDate >= from); }
            if (to is not null) { w = w.Where(x => x.OperationDate <= to); h = h.Where(x => x.OperationDate <= to); }
            var weights = await w.GroupBy(_ => 1).Select(g => new { Weight = g.Sum(x => x.Weight), Services = g.Sum(x => x.Services), Amount = g.Sum(x => x.Amount), Rows = g.Count() }).SingleOrDefaultAsync();
            var hours = await h.GroupBy(_ => 1).Select(g => new { Regular = g.Sum(x => x.RegularHours), Overtime = g.Sum(x => x.OvertimeHours), Amount = g.Sum(x => x.Amount) }).SingleOrDefaultAsync();
            var gross = (weights?.Amount ?? 0m) + (hours?.Amount ?? 0m);
            var settings = await db.CompanySettings.AsNoTracking().SingleAsync(x => x.Id == 1);
            var retention = decimal.Round(gross * settings.RetentionPercent / 100m, 2);
            return Results.Ok(new { Weight = weights?.Weight ?? 0m, Services = weights?.Services ?? 0, WeightRows = weights?.Rows ?? 0, RegularHours = hours?.Regular ?? 0m, OvertimeHours = hours?.Overtime ?? 0m, GrossAmount = gross, RetentionPercent = settings.RetentionPercent, RetentionAmount = retention, Retention10Percent = retention, NetAmount = gross - retention, CurrencyUnit = settings.CurrencyUnit, WeightUnit = settings.WeightUnit, AmountScope = "مبالغ این گزارش فعلاً فقط شامل عملیات وزنی است؛ محاسبه مبلغ ساعتی هنوز تکمیل نشده است." });
        });

        api.MapGet("/reports/dashboard", async (DateOnly? from, DateOnly? to, string? deviceCode, string? baseCategoryName, string? pella, IrpDb db) => {
         var w=db.WeightOperations.AsNoTracking();if(from is not null)w=w.Where(x=>x.OperationDate>=from);if(to is not null)w=w.Where(x=>x.OperationDate<=to);if(!string.IsNullOrWhiteSpace(deviceCode))w=w.Where(x=>x.DeviceCode==deviceCode);if(!string.IsNullOrWhiteSpace(baseCategoryName))w=w.Where(x=>x.BaseCategoryName==baseCategoryName);
         if(!string.IsNullOrWhiteSpace(pella))
         {
             // Apply optional date filters only when values exist. Embedding nullable
             // parameter checks inside the EF predicate leaves PostgreSQL unable to infer
             // the type of a NULL parameter (SQLSTATE 42P18).
             var rawScaleQuery = db.RawScaleRecords.AsNoTracking().Where(x => x.Pella == pella);
             if (from is not null) rawScaleQuery = rawScaleQuery.Where(x => x.OperationDate >= from.Value);
             if (to is not null) rawScaleQuery = rawScaleQuery.Where(x => x.OperationDate <= to.Value);
             var mapped = await rawScaleQuery.Select(x => x.BaseCategoryName).Distinct().ToListAsync();
             w = mapped.Count == 0 ? w.Where(_ => false) : w.Where(x => mapped.Contains(x.BaseCategoryName));
         }
         var totals=await w.GroupBy(_=>1).Select(g=>new{Weight=g.Sum(x=>x.Weight),Services=g.Sum(x=>x.Services),Amount=g.Sum(x=>x.Amount),Rows=g.Count()}).SingleOrDefaultAsync();
         var daily=await w.GroupBy(x=>x.OperationDate).Select(g=>new{Date=g.Key,Weight=g.Sum(x=>x.Weight),Services=g.Sum(x=>x.Services)}).OrderBy(x=>x.Date).ToListAsync();
         var bases=await w.GroupBy(x=>x.BaseCategoryName).Select(g=>new{Category=g.Key,Weight=g.Sum(x=>x.Weight),Services=g.Sum(x=>x.Services)}).OrderByDescending(x=>x.Weight).ToListAsync();
         var deviceRows=await w.GroupBy(x=>x.DeviceCode).Select(g=>new{Code=g.Key,Weight=g.Sum(x=>x.Weight),Services=g.Sum(x=>x.Services)}).OrderByDescending(x=>x.Weight).Take(8).ToListAsync();
         var deviceNames=await db.Devices.AsNoTracking().ToDictionaryAsync(x=>x.Code,x=>x.Name);var deviceData=deviceRows.Select(x=>new{x.Code,Name=deviceNames.GetValueOrDefault(x.Code,x.Code),x.Weight,x.Services}).ToList();
         var h=db.HourOperations.AsNoTracking();var f=db.FuelOperations.AsNoTracking();if(from is not null){h=h.Where(x=>x.OperationDate>=from);f=f.Where(x=>x.OperationDate>=from);}if(to is not null){h=h.Where(x=>x.OperationDate<=to);f=f.Where(x=>x.OperationDate<=to);}if(!string.IsNullOrWhiteSpace(deviceCode)){h=h.Where(x=>x.DeviceCode==deviceCode);f=f.Where(x=>x.DeviceCode==deviceCode);}
         var hours=await h.GroupBy(_=>1).Select(g=>new{Regular=g.Sum(x=>x.RegularHours),Overtime=g.Sum(x=>x.OvertimeHours),Amount=g.Sum(x=>x.Amount)}).SingleOrDefaultAsync();var fuel=await f.GroupBy(_=>1).Select(g=>new{Purchase=g.Sum(x=>x.Purchase),Consumption=g.Sum(x=>x.Consumption)}).SingleOrDefaultAsync();
         var contractors=await(from op in w join d in db.Devices.AsNoTracking() on op.DeviceCode equals d.Code join c in db.Contractors.AsNoTracking() on d.ContractorId equals (int?)c.Id group new{op,c} by c.Name into g select new{Name=g.Key,Weight=g.Sum(x=>x.op.Weight),Services=g.Sum(x=>x.op.Services)}).OrderByDescending(x=>x.Weight).Take(8).ToListAsync();
         var settings=await db.CompanySettings.AsNoTracking().SingleAsync(x=>x.Id==1);var gross=(totals?.Amount??0m)+(hours?.Amount??0m);var retention=decimal.Round(gross*settings.RetentionPercent/100m,2);
         return Results.Ok(new{Weight=totals?.Weight??0m,Services=totals?.Services??0,OperationRows=totals?.Rows??0,RegularHours=hours?.Regular??0m,OvertimeHours=hours?.Overtime??0m,GrossAmount=gross,RetentionAmount=retention,NetAmount=gross-retention,FuelPurchase=fuel?.Purchase??0m,FuelConsumption=fuel?.Consumption??0m,ActiveDevices=await db.Devices.AsNoTracking().CountAsync(x=>x.IsActive),ActiveContractors=await db.Contractors.AsNoTracking().CountAsync(x=>x.IsActive),Daily=daily,Bases=bases,Devices=deviceData,Contractors=contractors});
        });
    }
    private static async Task<List<ContractorReportRow>> BuildContractorReportAsync(IrpDb db, DateOnly? from, DateOnly? to)
    {
        var contractors = await db.Contractors.AsNoTracking().OrderBy(x => x.Name).ToListAsync();
        var weightsQuery = from operation in db.WeightOperations.AsNoTracking()
                           join device in db.Devices.AsNoTracking() on operation.DeviceCode equals device.Code
                           where device.ContractorId != null
                           select new { operation, device.ContractorId };
        if (from is not null) weightsQuery = weightsQuery.Where(x => x.operation.OperationDate >= from);
        if (to is not null) weightsQuery = weightsQuery.Where(x => x.operation.OperationDate <= to);
        var weights = await weightsQuery.GroupBy(x => x.ContractorId!.Value)
            .Select(g => new { Id = g.Key, Weight = g.Sum(x => x.operation.Weight), Services = g.Sum(x => x.operation.Services), Amount = g.Sum(x => x.operation.Amount) })
            .ToDictionaryAsync(x => x.Id);

        var hoursQuery = from operation in db.HourOperations.AsNoTracking()
                         join device in db.Devices.AsNoTracking() on operation.DeviceCode equals device.Code
                         where device.ContractorId != null
                         select new { operation, device.ContractorId };
        if (from is not null) hoursQuery = hoursQuery.Where(x => x.operation.OperationDate >= from);
        if (to is not null) hoursQuery = hoursQuery.Where(x => x.operation.OperationDate <= to);
        var hours = await hoursQuery.GroupBy(x => x.ContractorId!.Value)
            .Select(g => new { Id = g.Key, Regular = g.Sum(x => x.operation.RegularHours), Overtime = g.Sum(x => x.operation.OvertimeHours), Amount = g.Sum(x => x.operation.Amount) })
            .ToDictionaryAsync(x => x.Id);

        var fuelQuery = from operation in db.FuelOperations.AsNoTracking()
                        join device in db.Devices.AsNoTracking() on operation.DeviceCode equals device.Code
                        where device.ContractorId != null
                        select new { operation, device.ContractorId };
        if (from is not null) fuelQuery = fuelQuery.Where(x => x.operation.OperationDate >= from);
        if (to is not null) fuelQuery = fuelQuery.Where(x => x.operation.OperationDate <= to);
        var fuels = await fuelQuery.GroupBy(x => x.ContractorId!.Value)
            .Select(g => new { Id = g.Key, Purchase = g.Sum(x => x.operation.Purchase), Consumption = g.Sum(x => x.operation.Consumption) })
            .ToDictionaryAsync(x => x.Id);

        var retentionPercent = await db.CompanySettings.AsNoTracking().Where(x => x.Id == 1).Select(x => x.RetentionPercent).SingleAsync();
        return contractors.Select(contractor =>
        {
            weights.TryGetValue(contractor.Id, out var w);
            hours.TryGetValue(contractor.Id, out var h);
            fuels.TryGetValue(contractor.Id, out var f);
            var weightAmount = w?.Amount ?? 0m;
            var hoursAmount = h?.Amount ?? 0m;
            var gross = weightAmount + hoursAmount;
            var retention = decimal.Round(gross * retentionPercent / 100m, 2);
            return new ContractorReportRow(
                contractor.Id, contractor.Name, contractor.NationalId,
                w?.Weight ?? 0m, w?.Services ?? 0,
                h?.Regular ?? 0m, h?.Overtime ?? 0m,
                weightAmount, hoursAmount, gross, retention, gross - retention,
                f?.Purchase ?? 0m, f?.Consumption ?? 0m);
        }).Where(x => x.Weight != 0 || x.Services != 0 || x.RegularHours != 0 || x.OvertimeHours != 0 || x.FuelPurchase != 0 || x.FuelConsumption != 0)
          .ToList();
    }
}
