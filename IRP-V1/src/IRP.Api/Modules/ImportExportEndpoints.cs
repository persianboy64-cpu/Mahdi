/* وضعیت مرحله D: endpointهای backup/restore و PITR فقط برای Admin و loopback فعال‌اند؛ پیش از بازیابی نقطه‌ای نسخه ایمنی گرفته و درخواست‌های شبکه تخلیه می‌شوند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using System.IdentityModel.Tokens.Jwt;
using System.Net;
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

internal static class ImportExportEndpoints
{
    internal static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/backup/list", (HttpContext context, IEnumerable<IHostedService> hostedServices) =>
        {
            if (!IPAddress.IsLoopback(context.Connection.RemoteIpAddress)) return Results.Forbid();
            var backupService = hostedServices.OfType<PostgreSqlScheduledBackupService>().FirstOrDefault();
            if (backupService is null) return Results.Problem(title: "سرویس پشتیبان‌گیری در دسترس نیست.", statusCode: StatusCodes.Status503ServiceUnavailable);
            return Results.Ok(backupService.ListCompletedBackups());
        }).RequireAuthorization(policy => policy.RequireRole("Admin"));

        api.MapGet("/backup/pitr/list", (HttpContext context, IEnumerable<IHostedService> hostedServices) =>
        {
            if (!IPAddress.IsLoopback(context.Connection.RemoteIpAddress)) return Results.Forbid();
            var backupService = hostedServices.OfType<PostgreSqlScheduledBackupService>().FirstOrDefault();
            if (backupService is null) return Results.Problem(title: "سرویس پشتیبان‌گیری در دسترس نیست.", statusCode: StatusCodes.Status503ServiceUnavailable);
            return Results.Ok(backupService.ListPhysicalBaseBackups());
        }).RequireAuthorization(policy => policy.RequireRole("Admin"));

        api.MapPost("/backup/pitr/restore", async Task<IResult> (
            HttpContext context,
            BackupPitrRestoreRequest request,
            IEnumerable<IHostedService> hostedServices,
            ILogger<PostgreSqlScheduledBackupService> logger,
            CancellationToken cancellationToken) =>
        {
            if (!IPAddress.IsLoopback(context.Connection.RemoteIpAddress)) return Results.Forbid();
            var backupService = hostedServices.OfType<PostgreSqlScheduledBackupService>().FirstOrDefault();
            if (backupService is null) return Results.Problem(title: "سرویس پشتیبان‌گیری در دسترس نیست.", statusCode: StatusCodes.Status503ServiceUnavailable);
            if (request.TargetTimeUtc == default) return Results.BadRequest("زمان هدف بازیابی معتبر نیست.");
            try { await ApiWriteMaintenanceGate.LockAndDrainAsync(cancellationToken); }
            catch (InvalidOperationException) { return Results.Conflict("یک عملیات آماده‌سازی یا بازیابی دیگر در حال اجرا است."); }
            try
            {
                var safetyBackup = await backupService.RestorePointInTimeWithSafetyBackupAsync(request.BaseBackupDirectoryName, request.TargetTimeUtc, cancellationToken);
                return Results.Ok(new { restored = true, safetyBackup = Path.GetFileName(safetyBackup), baseBackup = request.BaseBackupDirectoryName, targetTimeUtc = request.TargetTimeUtc });
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested) { throw; }
            catch (Exception exception)
            {
                logger.LogError(exception, "Point-in-time PostgreSQL restore failed; the pre-restore safety backup was preserved.");
                return Results.Problem(title: "بازیابی نقطه‌ای انجام نشد. نسخه پشتیبان ایمنی پیش از عملیات حفظ شده است.", statusCode: StatusCodes.Status503ServiceUnavailable);
            }
            finally { ApiWriteMaintenanceGate.Unlock(); }
        }).RequireAuthorization(policy => policy.RequireRole("Admin"));

        api.MapPost("/backup/restore", async Task<IResult> (
            HttpContext context,
            BackupRestoreRequest request,
            IEnumerable<IHostedService> hostedServices,
            ILogger<PostgreSqlScheduledBackupService> logger,
            CancellationToken cancellationToken) =>
        {
            if (!IPAddress.IsLoopback(context.Connection.RemoteIpAddress)) return Results.Forbid();
            var backupService = hostedServices.OfType<PostgreSqlScheduledBackupService>().FirstOrDefault();
            if (backupService is null) return Results.Problem(title: "سرویس پشتیبان‌گیری در دسترس نیست.", statusCode: StatusCodes.Status503ServiceUnavailable);

            try
            {
                await ApiWriteMaintenanceGate.LockAndDrainAsync(cancellationToken);
            }
            catch (InvalidOperationException)
            {
                return Results.Conflict("یک عملیات آماده‌سازی یا بازیابی دیگر در حال اجرا است.");
            }

            try
            {
                var safetyBackup = await backupService.CreateBackupAsync(cancellationToken);
                await backupService.RestoreBackupAsync(request.FileName, cancellationToken);
                return Results.Ok(new { restored = true, safetyBackup = Path.GetFileName(safetyBackup), restoredFile = request.FileName });
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                ApiWriteMaintenanceGate.Unlock();
                throw;
            }
            catch (Exception exception)
            {
                ApiWriteMaintenanceGate.Unlock();
                logger.LogError(exception, "Database restore failed; the pre-restore safety backup was preserved.");
                return Results.Problem(title: "بازیابی انجام نشد. نسخه پشتیبان ایمنی پیش از بازیابی حفظ شده است.", statusCode: StatusCodes.Status503ServiceUnavailable);
            }
            finally
            {
                ApiWriteMaintenanceGate.Unlock();
            }
        }).RequireAuthorization(policy => policy.RequireRole("Admin"));

        api.MapPost("/backup/verify", async Task<IResult> (
            HttpContext context,
            IEnumerable<IHostedService> hostedServices,
            ILogger<PostgreSqlScheduledBackupService> logger,
            CancellationToken cancellationToken) =>
        {
            if (!IPAddress.IsLoopback(context.Connection.RemoteIpAddress))
                return Results.Forbid();

            var backupService = hostedServices.OfType<PostgreSqlScheduledBackupService>().FirstOrDefault();
            if (backupService is null)
                return Results.Problem(
                    title: "سرویس پشتیبان‌گیری در دسترس نیست.",
                    statusCode: StatusCodes.Status503ServiceUnavailable);

            try
            {
                await ApiWriteMaintenanceGate.LockAndDrainAsync(cancellationToken);
            }
            catch (InvalidOperationException)
            {
                return Results.Conflict("یک عملیات آماده‌سازی یا به‌روزرسانی دیگر در حال اجرا است.");
            }

            try
            {
                var backupPath = await backupService.CreateBackupAsync(cancellationToken);
                var backup = new FileInfo(backupPath);
                return Results.Ok(new { verified = true, maintenanceLocked = true, fileName = backup.Name, sizeBytes = backup.Length });
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                ApiWriteMaintenanceGate.Unlock();
                throw;
            }
            catch (Exception exception)
            {
                ApiWriteMaintenanceGate.Unlock();
                logger.LogError(exception, "Pre-update PostgreSQL backup and restore verification failed.");
                return Results.Problem(
                    title: "تهیه و بازیابی آزمایشی نسخه پشتیبان ناموفق بود؛ به‌روزرسانی متوقف شد.",
                    statusCode: StatusCodes.Status503ServiceUnavailable);
            }
        }).AllowAnonymous();

        api.MapPost("/backup/verify/release", (HttpContext context) =>
        {
            if (!IPAddress.IsLoopback(context.Connection.RemoteIpAddress)) return Results.Forbid();
            ApiWriteMaintenanceGate.Unlock();
            return Results.Ok(new { released = true });
        }).AllowAnonymous();

        api.MapPost("/import/scale-preview-xlsx", async (
            HttpRequest request,
            IrpDb db,
            IEnumerable<IHostedService> hostedServices,
            CancellationToken cancellationToken) =>
        {
            if (!request.HasFormContentType) return Results.BadRequest("فرمت ارسال فایل معتبر نیست.");
            var form = await request.ReadFormAsync();
            var file = form.Files.GetFile("file");
            if (file is null || file.Length == 0) return Results.BadRequest("فایل خالی است.");
            if (file.Length > 20 * 1024 * 1024) return Results.BadRequest("حداکثر اندازه فایل ۲۰ مگابایت است.");
            using var stream = file.OpenReadStream();
            using var book = new XLWorkbook(stream);
            var ws = book.Worksheets.FirstOrDefault();
            if (ws is null) return Results.BadRequest("کاربرگ یافت نشد.");
            var headerCells = ws.Row(1).CellsUsed()
                .Select(x => new { Key = ScaleHeaderKey(x.GetString()), Column = x.Address.ColumnNumber })
                .Where(x => !string.IsNullOrWhiteSpace(x.Key))
                .ToList();
            var duplicateHeaders = headerCells
                .GroupBy(x => x.Key, StringComparer.Ordinal)
                .Where(group => group.Count() > 1)
                .Select(group => group.Key)
                .ToArray();
            if (duplicateHeaders.Length > 0)
                return Results.BadRequest(new
                {
                    message = "در سطر عنوان فایل، نام بعضی ستون‌ها تکراری است. عنوان ستون‌ها را یکتا کنید.",
                    duplicateHeaders
                });
            if (headerCells.Count == 0)
                return Results.BadRequest("عنوان ستون‌ها در سطر اول فایل پیدا نشد.");
            var header = headerCells.ToDictionary(x => x.Key, x => x.Column, StringComparer.Ordinal);
            var aliases = new Dictionary<string, string[]>(StringComparer.Ordinal)
            {
                ["نوع بار"] = ["نوع بار"], ["وزن"] = ["وزن"], ["ساعت"] = ["ساعت"],
                ["تاریخ"] = ["تاریخ"], ["پلاک"] = ["پلاک", "پلاک خودرو"],
                ["پله"] = ["پله"], ["بارگیری"] = ["بارگیری", "دستگاه بارگیری", "دستگاه بارکننده"]
            };
            int? Col(string key) => aliases[key].Select(ScaleHeaderKey).Where(header.ContainsKey).Select(x => (int?)header[x]).FirstOrDefault();
            var required = new[] { "نوع بار", "وزن", "ساعت", "تاریخ", "پلاک" };
            var missing = required.Where(x => Col(x) is null).ToArray();
            if (missing.Length > 0) return Results.BadRequest(new { message = "ستون‌های الزامی فایل موجود نیست.", missing });
            var activeLoadTypes = await db.LoadTypes.AsNoTracking().Where(x => x.IsActive).ToDictionaryAsync(x => x.Name, StringComparer.OrdinalIgnoreCase);
            var maps = await db.BaseMappings.AsNoTracking().ToDictionaryAsync(x => x.MatchKey, x => x);
            var activePellas = await db.Pellas.AsNoTracking().Where(x=>x.IsActive).Select(x=>x.Name).ToListAsync();
            var activeDevices = await db.Devices.AsNoTracking().Where(x => x.IsActive).ToListAsync();
            var activeLoaders = activeDevices.Where(x=>string.Equals(x.WorkRole?.Trim(),"بارکننده",StringComparison.Ordinal)).ToList();
            var plates = activeDevices.Where(x => string.Equals(x.WorkRole?.Trim(),"بارگیرنده",StringComparison.Ordinal) && !string.IsNullOrWhiteSpace(x.LicensePlateNormalized))
                .GroupBy(x => x.LicensePlateNormalized!).ToDictionary(x => x.Key, x => x.First().Code);
            var rows = new List<object>();
            var newlyDiscovered = new Dictionary<string, BaseMapping>(StringComparer.Ordinal);
            var last = ws.LastRowUsed()?.RowNumber() ?? 1;
            var ready = 0;
            for (var r = 2; r <= last; r++)
            {
                var cargo = ApiEndpointRules.NormalizeLoadType(ws.Cell(r, Col("نوع بار")!.Value).GetString());
                var dateCell = ws.Cell(r, Col("تاریخ")!.Value);
                var timeCell = ws.Cell(r, Col("ساعت")!.Value);
                var plate = ws.Cell(r, Col("پلاک")!.Value).GetString().Trim();
                var pella = Col("پله") is int pc ? ws.Cell(r, pc).GetString().Trim() : "";
                var loader = Col("بارگیری") is int lc ? ws.Cell(r, lc).GetString().Trim() : "";
                decimal weight = 0; DateOnly date = default; TimeOnly time = default;
                var errors = new List<string>();
                if (string.IsNullOrWhiteSpace(cargo)) errors.Add("نوع بار خالی است.");
                else if (!activeLoadTypes.ContainsKey(cargo)) errors.Add("نوع بار در فهرست انواع بار فعال ثبت نشده است.");
                else cargo = activeLoadTypes[cargo].Name;
                if (dateCell.TryGetValue<DateTime>(out var dt)) date = DateOnly.FromDateTime(dt);
                else if (!DateOnly.TryParse(dateCell.GetString().Trim(), out date)) errors.Add("تاریخ نامعتبر یا خالی است.");
                if (timeCell.TryGetValue<DateTime>(out var tm)) time = TimeOnly.FromDateTime(tm);
                else if (!TimeOnly.TryParse(timeCell.GetString().Trim(), out time)) errors.Add("ساعت نامعتبر یا خالی است.");
                if (!ws.Cell(r, Col("وزن")!.Value).TryGetValue<decimal>(out weight) || weight <= 0) errors.Add("وزن باید بزرگ‌تر از صفر باشد.");
                if (string.IsNullOrWhiteSpace(plate)) errors.Add("پلاک خالی است.");
                var carrier = plates.GetValueOrDefault(DevicePlateNormalizer.Normalize(plate)) ?? "";
                if (!string.IsNullOrWhiteSpace(plate) && string.IsNullOrWhiteSpace(carrier)) errors.Add("پلاک در دستگاه‌ها ثبت نشده است.");
                var loaderDevice = activeLoaders.FirstOrDefault(x => x.Code == loader || x.Name == loader);
                if (!string.IsNullOrWhiteSpace(loader) && loaderDevice is null) errors.Add("دستگاه بارگیری باید فعال و دارای نقش بارکننده باشد.");
                if (loaderDevice is not null) loader = loaderDevice.Code;
                if (string.IsNullOrWhiteSpace(pella)) errors.Add("انتخاب پله برای تعیین مبنا الزامی است.");
                else if (!activePellas.Contains(pella,StringComparer.Ordinal)) errors.Add("پله انتخاب‌شده در فهرست پله‌های فعال وجود ندارد؛ پله را اصلاح کنید.");
                var mapping = string.IsNullOrWhiteSpace(pella) ? null : maps.GetValueOrDefault(ScaleMatchKey(cargo, pella));
                var baseName = mapping?.BaseName ?? "";
                if (!string.IsNullOrWhiteSpace(pella) && activePellas.Contains(pella,StringComparer.Ordinal) && mapping is null)
                {
                    errors.Add($"کلید مبنا تعریف نشده است: نوع بار «{cargo}» + پله «{pella}». آن را در بخش مبنا دسته‌بندی کنید یا مقدار پله را اصلاح کنید.");
                    var key=ScaleMatchKey(cargo,pella);
                    if(!newlyDiscovered.ContainsKey(key))
                        newlyDiscovered[key]=new BaseMapping{CargoType=cargo,Pella=pella,MatchKey=key,BaseName="",BaseCategoryId=null};
                }
                if (mapping is not null && (string.IsNullOrWhiteSpace(mapping.BaseName) || mapping.BaseCategoryId is null || !await db.BaseCategories.AnyAsync(c=>c.Id==mapping.BaseCategoryId&&c.IsActive)))
                    errors.Add("این کلید مبنا هنوز به نام مبنا و دسته‌بندی فعال اختصاص داده نشده است.");
                if (errors.Count == 0) ready++;
                rows.Add(new { row = r, service = r - 1, cargoType = cargo, weight, operationTime = time.ToString("HH:mm:ss"),
                    operationDate = date == default ? "" : date.ToString("yyyy-MM-dd"), vehiclePlate = plate, pella,
                    loadingDeviceCode = loader, baseName, carrierDeviceCode = carrier, errors, canImport = errors.Count == 0 });
            }
            if(newlyDiscovered.Count>0)
            {
                var discoveredKeys=newlyDiscovered.Keys.ToArray();
                var existingKeys=await db.BaseMappings.AsNoTracking().Where(x=>discoveredKeys.Contains(x.MatchKey)).Select(x=>x.MatchKey).ToListAsync();
                var existingSet=existingKeys.ToHashSet(StringComparer.Ordinal);
                var additions=newlyDiscovered.Where(x=>!existingSet.Contains(x.Key)).Select(x=>x.Value).ToList();
                if (additions.Count > 0)
                {
                    await CreateVerifiedBackupBeforeWriteAsync(hostedServices, cancellationToken);
                    db.BaseMappings.AddRange(additions);
                    await db.SaveChangesAsync();
                }
            }
            return Results.Ok(new { total = rows.Count, ready, rows,
                devices = activeLoaders.Select(x => new { code = x.Code, name = x.Name, workRole = x.WorkRole, type = x.Type }), pellas = activePellas });
        }).DisableAntiforgery();

        api.MapPost("/import/scale-finalize", async (
            ScaleImportFinalizeInput input,
            IrpDb db,
            IEnumerable<IHostedService> hostedServices,
            CancellationToken cancellationToken) =>
        {
            if (input.Rows is null || input.Rows.Count == 0) return Results.BadRequest("ردیفی برای ثبت وجود ندارد.");
            if (input.Rows.Count > 10000) return Results.BadRequest("حداکثر ۱۰ هزار ردیف در هر بار قابل ثبت است.");
            var settings = await db.CompanySettings.AsNoTracking().SingleAsync(x => x.Id == 1);
            var activeLoadTypes = await db.LoadTypes.AsNoTracking().Where(x => x.IsActive).ToDictionaryAsync(x => x.Name, StringComparer.OrdinalIgnoreCase);
            var maps = await db.BaseMappings.AsNoTracking().ToDictionaryAsync(x => x.MatchKey, x => x);
            var activePellas = await db.Pellas.AsNoTracking().Where(x=>x.IsActive).Select(x=>x.Name).ToListAsync();
            var carrierCodes = input.Rows.Select(x => x.CarrierDeviceCode).Where(x => !string.IsNullOrWhiteSpace(x)).Distinct().ToArray();
            var loaderCodes = input.Rows.Select(x => x.LoadingDeviceCode).Where(x => !string.IsNullOrWhiteSpace(x)).Distinct().ToArray();
            var devices = await db.Devices.Include(x => x.Contractor).Where(x => x.IsActive && (carrierCodes.Contains(x.Code) || loaderCodes.Contains(x.Code))).ToDictionaryAsync(x => x.Code);
            var raw = new List<RawScaleRecord>();
            foreach (var row in input.Rows)
            {
                if (string.IsNullOrWhiteSpace(row.CargoType) || string.IsNullOrWhiteSpace(row.VehiclePlate) || row.Weight <= 0)
                    return Results.BadRequest("نوع بار، وزن و پلاک برای تمام ردیف‌ها الزامی است.");
                if (!activeLoadTypes.TryGetValue(ApiEndpointRules.NormalizeLoadType(row.CargoType), out var canonicalLoadType))
                    return Results.BadRequest($"نوع بار «{row.CargoType}» ثبت نشده یا غیرفعال است.");
                if (row.OperationDate == default || row.OperationTime == default)
                    return Results.BadRequest("تاریخ و ساعت برای تمام ردیف‌ها الزامی است.");
                if (!devices.TryGetValue(row.CarrierDeviceCode, out var carrier)) return Results.BadRequest($"دستگاه متناظر با پلاک {row.VehiclePlate} فعال نیست.");
                if (!string.Equals(carrier.WorkRole?.Trim(),"بارگیرنده",StringComparison.Ordinal)) return Results.BadRequest($"دستگاه {carrier.Code} نقش بارگیرنده ندارد.");
                if (carrier.LicensePlateNormalized != DevicePlateNormalizer.Normalize(row.VehiclePlate)) return Results.BadRequest($"پلاک {row.VehiclePlate} با دستگاه تطبیق ندارد.");
                if (!string.IsNullOrWhiteSpace(row.LoadingDeviceCode) && (!devices.TryGetValue(row.LoadingDeviceCode,out var loader) || !string.Equals(loader.WorkRole?.Trim(),"بارکننده",StringComparison.Ordinal))) return Results.BadRequest($"دستگاه بارگیری {row.LoadingDeviceCode} باید فعال و دارای نقش بارکننده باشد.");
                if (carrier.Contractor is not null && !await ContractorAllowsOperationAsync(db, carrier.Contractor, row.OperationDate))
                    return Results.BadRequest($"پیمانکار دستگاه {carrier.Code} در تاریخ عملیات مجاز نیست.");
                if (string.IsNullOrWhiteSpace(row.Pella)) return Results.BadRequest($"برای نوع بار {row.CargoType} انتخاب پله الزامی است؛ ثبت انجام نشد.");
                if (!activePellas.Contains(row.Pella.Trim(),StringComparer.Ordinal)) return Results.BadRequest($"پله {row.Pella} ثبت نشده یا غیرفعال است؛ مقدار پله را اصلاح کنید.");
                var mapping = maps.GetValueOrDefault(ScaleMatchKey(row.CargoType, row.Pella));
                if (mapping is null) return Results.BadRequest($"خطای ثبت: کلید مبنا برای نوع بار «{row.CargoType}» و پله «{row.Pella}» وجود ندارد. ابتدا آن را در بخش مبنا دسته‌بندی کنید یا پله را اصلاح کنید.");
                if (string.IsNullOrWhiteSpace(mapping.BaseName) || mapping.BaseCategoryId is null || !await db.BaseCategories.AnyAsync(c=>c.Id==mapping.BaseCategoryId&&c.IsActive))
                    return Results.BadRequest($"خطای ثبت: کلید مبنای نوع بار «{row.CargoType}» و پله «{row.Pella}» هنوز به مبنا و دسته‌بندی فعال اختصاص نیافته است.");
                var baseName = mapping.BaseName;
                var baseCategoryName = mapping is null ? "" : await db.BaseCategories.Where(c=>c.Id==mapping.BaseCategoryId).Select(c=>c.Name).FirstOrDefaultAsync() ?? "";
                raw.Add(new RawScaleRecord
                {
                    ServiceNumber = row.ServiceNumber, CargoType = canonicalLoadType.Name, OperationDate = row.OperationDate,
                    OperationTime = row.OperationTime, Weight = row.Weight, VehiclePlate = row.VehiclePlate.Trim(),
                    VehiclePlateNormalized = DevicePlateNormalizer.Normalize(row.VehiclePlate), Pella = row.Pella?.Trim() ?? "",
                    BaseName = baseName, BaseCategoryName = baseCategoryName, CarrierDeviceCode = carrier.Code, LoadingDeviceCode = row.LoadingDeviceCode?.Trim() ?? ""
                });
            }
            var grouped = raw.Select(x => new {
                x.OperationDate, DeviceCode = x.CarrierDeviceCode, x.CargoType, x.BaseName, x.BaseCategoryName, x.LoadingDeviceCode,
                Weight = settings.WeightUnit == "kg" ? x.Weight / 1000m : x.Weight
            }).GroupBy(x => new { x.OperationDate, x.DeviceCode, x.CargoType, x.BaseName, x.BaseCategoryName, x.LoadingDeviceCode });
            var operations = new List<WeightOperation>();
            foreach (var group in grouped)
            {
                var rate = await db.Rates.Where(x => x.EffectiveDate <= group.Key.OperationDate && x.RateType == "وزنی" &&
                    (x.DeviceCode == group.Key.DeviceCode || x.DeviceCode == ""))
                    .OrderByDescending(x => x.EffectiveDate).ThenByDescending(x => x.DeviceCode != "").FirstOrDefaultAsync();
                var totalWeight = group.Sum(x => x.Weight);
                operations.Add(new WeightOperation {
                    OperationDate = group.Key.OperationDate, DeviceCode = group.Key.DeviceCode, LoadingDeviceCode = group.Key.LoadingDeviceCode,
                    CargoType = group.Key.CargoType, BaseName = group.Key.BaseName, BaseCategoryName = group.Key.BaseCategoryName, Weight = totalWeight, Services = group.Count(),
                    UnitRate = rate?.Amount ?? 0m, Amount = totalWeight * (rate?.Amount ?? 0m), SourceReference = "SCALE_IMPORT"
                });
            }
            await CreateVerifiedBackupBeforeWriteAsync(hostedServices, cancellationToken);
            db.RawScaleRecords.AddRange(raw);
            db.WeightOperations.AddRange(operations);
            // EF Core SaveChanges wraps both sets in one atomic transaction and remains compatible with Npgsql retry execution strategy.
            await db.SaveChangesAsync();
            return Results.Ok(new { imported = raw.Count, totalWeight = raw.Sum(x => x.Weight), totalServices = raw.Count, summaries = operations.Count });
        }).DisableAntiforgery();
        api.MapGet("/import/weight-template-xlsx",()=>{using var book=new XLWorkbook();var ws=book.Worksheets.Add("اطلاعات باسکول");var headers=new[]{"نوع بار","وزن","ساعت","تاریخ","پلاک","پله","بارگیری"};for(int i=0;i<headers.Length;i++)ws.Cell(1,i+1).Value=headers[i];ws.Cell(2,1).Value="کلینکر";ws.Cell(2,2).Value=0;ws.Cell(2,3).Value="08:30:00";ws.Cell(2,4).Value="2026-12-08";ws.Cell(2,5).Value="12 ب 345 ایران 67";ws.Columns().AdjustToContents();using var ms=new MemoryStream();book.SaveAs(ms);return Results.File(ms.ToArray(),"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","IRP-Scale-Import-Template.xlsx");});
        api.MapGet("/export/weight-xlsx", async (DateOnly? from, DateOnly? to, IrpDb db) => {
            var q = db.WeightOperations.AsNoTracking();
            if (from is not null) q = q.Where(x => x.OperationDate >= from);
            if (to is not null) q = q.Where(x => x.OperationDate <= to);
            var rows = await q.OrderBy(x => x.OperationDate).ToListAsync();
            var settings = await db.CompanySettings.AsNoTracking().SingleAsync(x => x.Id == 1);
            using var book = new XLWorkbook(); var ws = book.Worksheets.Add("عملیات وزنی");
            var headers = new[] { "تاریخ", "کد دستگاه", "مبنا", "دسته‌بندی مبنا", "وزن", "خدمات", "نرخ", "مبلغ" };
            for (var i=0;i<headers.Length;i++) ws.Cell(1,i+1).Value = headers[i];
            for (var i=0;i<rows.Count;i++) { var x=rows[i]; ws.Cell(i+2,1).Value=x.OperationDate.ToString("yyyy-MM-dd"); ws.Cell(i+2,2).Value=x.DeviceCode; ws.Cell(i+2,3).Value=x.BaseName; ws.Cell(i+2,4).Value=x.BaseCategoryName; ws.Cell(i+2,5).Value=settings.WeightUnit == "kg" ? x.Weight * 1000m : x.Weight; ws.Cell(i+2,6).Value=x.Services; ws.Cell(i+2,7).Value=settings.CurrencyUnit == "toman" ? x.UnitRate / 10m : x.UnitRate; ws.Cell(i+2,8).Value=settings.CurrencyUnit == "toman" ? x.Amount / 10m : x.Amount; }
            ws.Columns().AdjustToContents(); using var ms = new MemoryStream(); book.SaveAs(ms);
            return Results.File(ms.ToArray(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "IRP-Weight-Operations.xlsx");
        });
    }

    private static async Task CreateVerifiedBackupBeforeWriteAsync(
        IEnumerable<IHostedService> hostedServices,
        CancellationToken cancellationToken)
    {
        var backupService = hostedServices.OfType<PostgreSqlScheduledBackupService>().FirstOrDefault()
            ?? throw new InvalidOperationException("ثبت داده متوقف شد؛ سرویس پشتیبان‌گیری در دسترس نیست.");
        await PostgreSqlScheduledBackupService.CreateVerifiedBackupBeforeDestructiveWriteAsync(
            hostedServices, cancellationToken);
    }
}


internal sealed record BackupRestoreRequest(string FileName);
internal sealed record BackupPitrRestoreRequest(string BaseBackupDirectoryName, DateTimeOffset TargetTimeUtc);
