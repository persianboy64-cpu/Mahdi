// وضعیت مرحله E: فهرست حذف‌شده‌ها و بازیابی کنترل‌شده با بررسی نسخه و محدودیت‌های یکتا؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace IRP.Api.Modules;

internal static class SoftDeleteEndpoints
{
    internal static void Map(RouteGroupBuilder api)
    {
        var group = api.MapGroup("/soft-delete").RequireAuthorization("ManagerOrAdmin");

        group.MapGet("/", async (IrpDb db) =>
        {
            var items = new List<SoftDeletedItem>();
            items.AddRange(await db.Contractors.IgnoreQueryFilters().Where(x => x.IsDeleted)
                .Select(x => new SoftDeletedItem("contractor", x.Id, x.Name, x.DeletedAtUtc, x.DeletedBy, x.Version)).ToListAsync());
            items.AddRange(await db.Devices.IgnoreQueryFilters().Where(x => x.IsDeleted)
                .Select(x => new SoftDeletedItem("device", x.Id, x.Code + " — " + x.Name, x.DeletedAtUtc, x.DeletedBy, x.Version)).ToListAsync());
            items.AddRange(await db.Rates.IgnoreQueryFilters().Where(x => x.IsDeleted)
                .Select(x => new SoftDeletedItem("rate", x.Id, x.DeviceCode + " — " + x.RateType, x.DeletedAtUtc, x.DeletedBy, x.Version)).ToListAsync());
            items.AddRange(await db.WeightOperations.IgnoreQueryFilters().Where(x => x.IsDeleted)
                .Select(x => new SoftDeletedItem("weight", x.Id, x.DeviceCode + " — " + x.CargoType, x.DeletedAtUtc, x.DeletedBy, x.Version)).ToListAsync());
            items.AddRange(await db.HourOperations.IgnoreQueryFilters().Where(x => x.IsDeleted)
                .Select(x => new SoftDeletedItem("hours", x.Id, x.DeviceCode + " — " + x.WorkType, x.DeletedAtUtc, x.DeletedBy, x.Version)).ToListAsync());
            items.AddRange(await db.FuelOperations.IgnoreQueryFilters().Where(x => x.IsDeleted)
                .Select(x => new SoftDeletedItem("fuel", x.Id, x.DeviceCode + " — " + x.FuelType, x.DeletedAtUtc, x.DeletedBy, x.Version)).ToListAsync());
            items.AddRange(await db.FuelPurchases.IgnoreQueryFilters().Where(x => x.IsDeleted)
                .Select(x => new SoftDeletedItem("fuel-purchase", x.Id, x.FuelType + " — " + (x.InvoiceNumber ?? ""), x.DeletedAtUtc, x.DeletedBy, x.Version)).ToListAsync());
            var financeRows = await db.FinancialTransactions.IgnoreQueryFilters().Where(x => x.IsDeleted).ToListAsync();
            items.AddRange(financeRows.Select(x => new SoftDeletedItem("finance", x.Id, x.Category + " — " + x.Amount, x.DeletedAtUtc, x.DeletedBy, x.Version)));
            items.AddRange(await db.BaseMappings.IgnoreQueryFilters().Where(x => x.IsDeleted)
                .Select(x => new SoftDeletedItem("base-mapping", x.Id, x.CargoType + " — " + x.Pella, x.DeletedAtUtc, x.DeletedBy, x.Version)).ToListAsync());
            return Results.Ok(items.OrderByDescending(x => x.DeletedAtUtc).ToList());
        });

        group.MapPost("/{entity}/{id:long}/restore", async (string entity, long id, uint? version, IrpDb db) =>
        {
            if (version is null) return Results.Conflict("نسخه رکورد برای بازیابی الزامی است؛ فهرست حذف‌شده‌ها را تازه‌سازی کنید.");
            var key = entity.Trim().ToLowerInvariant();
            try
            {
                switch (key)
                {
                    case "contractor":
                    {
                        var row = await db.Contractors.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.Id == id);
                        if (row is null || !row.IsDeleted) return Results.NotFound();
                        if (row.Version != version) return Results.Conflict("رکورد پیمانکار تغییر کرده است؛ فهرست حذف‌شده‌ها را تازه‌سازی کنید.");
                        if (await db.Contractors.IgnoreQueryFilters().AnyAsync(x => x.Id != id && !x.IsDeleted && x.Name == row.Name))
                            return Results.Conflict("پیمانکار دیگری با همین نام فعال است؛ ابتدا نام تکراری را بررسی کنید.");
                        Restore(row); await db.SaveChangesAsync(); return Results.Ok(row);
                    }
                    case "device":
                    {
                        var row = await db.Devices.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.Id == id);
                        if (row is null || !row.IsDeleted) return Results.NotFound();
                        if (row.Version != version) return Results.Conflict("رکورد دستگاه تغییر کرده است؛ فهرست حذف‌شده‌ها را تازه‌سازی کنید.");
                        if (await db.Devices.IgnoreQueryFilters().AnyAsync(x => x.Id != id && !x.IsDeleted && (x.Code == row.Code || (row.LicensePlateNormalized != null && x.LicensePlateNormalized == row.LicensePlateNormalized))))
                            return Results.Conflict("کد یا پلاک این دستگاه اکنون به دستگاه فعال دیگری اختصاص دارد.");
                        var deletedAt = row.DeletedAtUtc;
                        Restore(row);
                        var relatedRates = await db.Rates.IgnoreQueryFilters()
                            .Where(x => x.IsDeleted && x.DeviceCode == row.Code && x.DeletedAtUtc == deletedAt).ToListAsync();
                        foreach (var rate in relatedRates) Restore(rate);
                        await db.SaveChangesAsync(); return Results.Ok(row);
                    }
                    case "rate":
                    {
                        var row = await db.Rates.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.Id == id);
                        if (row is null || !row.IsDeleted) return Results.NotFound();
                        if (row.Version != version) return Results.Conflict("تعرفه تغییر کرده است؛ فهرست حذف‌شده‌ها را تازه‌سازی کنید.");
                        if (!string.IsNullOrWhiteSpace(row.DeviceCode) && !await db.Devices.AnyAsync(x => x.Code == row.DeviceCode))
                            return Results.Conflict("برای بازیابی این تعرفه، ابتدا دستگاه مرتبط را بازیابی کنید.");
                        Restore(row); await db.SaveChangesAsync(); return Results.Ok(row);
                    }
                    case "weight":
                    {
                        var row = await db.WeightOperations.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.Id == id);
                        if (row is null || !row.IsDeleted) return Results.NotFound();
                        if (row.Version != version) return Results.Conflict("عملیات وزنی تغییر کرده است؛ فهرست حذف‌شده‌ها را تازه‌سازی کنید.");
                        Restore(row); await db.SaveChangesAsync(); return Results.Ok(row);
                    }
                    case "hours":
                    {
                        var row = await db.HourOperations.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.Id == id);
                        if (row is null || !row.IsDeleted) return Results.NotFound();
                        if (row.Version != version) return Results.Conflict("ساعات کارکرد تغییر کرده است؛ فهرست حذف‌شده‌ها را تازه‌سازی کنید.");
                        Restore(row); await db.SaveChangesAsync(); return Results.Ok(row);
                    }
                    case "fuel":
                    {
                        var row = await db.FuelOperations.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.Id == id);
                        if (row is null || !row.IsDeleted) return Results.NotFound();
                        if (row.Version != version) return Results.Conflict("گردش سوخت تغییر کرده است؛ فهرست حذف‌شده‌ها را تازه‌سازی کنید.");
                        Restore(row); await db.SaveChangesAsync(); return Results.Ok(row);
                    }
                    case "fuel-purchase":
                    {
                        var row = await db.FuelPurchases.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.Id == id);
                        if (row is null || !row.IsDeleted) return Results.NotFound();
                        if (row.Version != version) return Results.Conflict("خرید سوخت تغییر کرده است؛ فهرست حذف‌شده‌ها را تازه‌سازی کنید.");
                        var deletedAt = row.DeletedAtUtc;
                        Restore(row);
                        var reference = "FUELPURCHASE:" + row.Id;
                        var linked = await db.FinancialTransactions.IgnoreQueryFilters()
                            .Where(x => x.IsDeleted && x.Reference == reference && x.DeletedAtUtc == deletedAt).ToListAsync();
                        foreach (var transaction in linked) Restore(transaction);
                        await db.SaveChangesAsync(); return Results.Ok(row);
                    }
                    case "finance":
                    {
                        var row = await db.FinancialTransactions.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.Id == id);
                        if (row is null || !row.IsDeleted) return Results.NotFound();
                        if (row.Version != version) return Results.Conflict("تراکنش مالی تغییر کرده است؛ فهرست حذف‌شده‌ها را تازه‌سازی کنید.");
                        Restore(row); await db.SaveChangesAsync(); return Results.Ok(row);
                    }
                    case "base-mapping":
                    {
                        var row = await db.BaseMappings.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.Id == id);
                        if (row is null || !row.IsDeleted) return Results.NotFound();
                        if (row.Version != version) return Results.Conflict("نگاشت مبنا تغییر کرده است؛ فهرست حذف‌شده‌ها را تازه‌سازی کنید.");
                        if (await db.BaseMappings.IgnoreQueryFilters().AnyAsync(x => x.Id != id && !x.IsDeleted && x.MatchKey == row.MatchKey))
                            return Results.Conflict("نگاشت فعال دیگری با همین کلید وجود دارد.");
                        Restore(row); await db.SaveChangesAsync(); return Results.Ok(row);
                    }
                    default:
                        return Results.BadRequest("نوع رکورد برای بازیابی معتبر نیست.");
                }
            }
            catch (DbUpdateConcurrencyException)
            {
                return Results.Conflict("رکورد هم‌زمان تغییر کرده است؛ فهرست حذف‌شده‌ها را تازه‌سازی کنید.");
            }
            catch (DbUpdateException)
            {
                return Results.Conflict("بازیابی به‌دلیل تداخل اطلاعات یا محدودیت پایگاه داده انجام نشد.");
            }
        });
    }

    private static void Restore(ISoftDeletable row)
    {
        row.IsDeleted = false;
        row.DeletedAtUtc = null;
        row.DeletedBy = null;
    }

    private sealed record SoftDeletedItem(string Entity, long Id, string Label, DateTime? DeletedAtUtc, string? DeletedBy, uint Version);
}
