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

internal static class FuelEndpoints
{
    internal static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/fuel/types", async (IrpDb db) => await db.FuelTypes.AsNoTracking().Where(x=>x.IsActive).OrderBy(x=>x.Name).ToListAsync());
        api.MapPost("/fuel/types", async (FuelTypeInput input, IrpDb db) =>
        {
            var name=input.Name?.Trim()??"";if(string.IsNullOrWhiteSpace(name)||name.Length>100)return Results.BadRequest("نام نوع سوخت معتبر نیست.");
            if(await db.FuelTypes.AnyAsync(x=>x.Name.ToUpper()==name.ToUpper()))return Results.Conflict("این نوع سوخت قبلاً تعریف شده است.");
            var entity=new FuelTypeDefinition{Name=name};db.FuelTypes.Add(entity);await db.SaveChangesAsync();return Results.Created($"/api/fuel/types/{entity.Id}",entity);
        }).RequireAuthorization("ManagerOrAdmin");
        api.MapPut("/fuel/types/{id:int}", async (int id, FuelTypeInput input, IrpDb db) =>
        {
            var entity=await db.FuelTypes.FindAsync(id);if(entity is null)return Results.NotFound();var name=input.Name?.Trim()??"";
            if(string.IsNullOrWhiteSpace(name)||name.Length>100)return Results.BadRequest("نام نوع سوخت معتبر نیست.");
            if(await db.FuelTypes.AnyAsync(x=>x.Id!=id&&x.Name.ToUpper()==name.ToUpper()))return Results.Conflict("این نوع سوخت قبلاً تعریف شده است.");
            entity.Name=name;await db.SaveChangesAsync();return Results.Ok(entity);
        }).RequireAuthorization("ManagerOrAdmin");
        /* وضعیت: API مدیریت کامل انواع سوخت؛ حذف در UI به‌صورت غیرفعال‌سازی امن انجام می‌شود. */
        api.MapGet("/fuel/types/manage", async (IrpDb db) => await db.FuelTypes.AsNoTracking().OrderBy(x=>x.Name).ToListAsync()).RequireAuthorization("ManagerOrAdmin");
        api.MapPut("/fuel/types/{id:int}/status", async (int id, DeviceStatusInput input, IrpDb db) =>
        {
            var entity=await db.FuelTypes.FindAsync(id);
            if(entity is null)return Results.NotFound();
            entity.IsActive=input.IsActive;
            await db.SaveChangesAsync();
            return Results.Ok(entity);
        }).RequireAuthorization("ManagerOrAdmin");
        /* وضعیت: فهرست خریدهای سوخت صفحه‌بندی‌شده است؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
        api.MapGet("/fuel/purchases", async (DateOnly? from, DateOnly? to, int? take, int? skip, IrpDb db) =>
        {
            var q=db.FuelPurchases.AsNoTracking();
            if(from is not null)q=q.Where(x=>x.OperationDate>=from);
            if(to is not null)q=q.Where(x=>x.OperationDate<=to);
            var total=await q.CountAsync();
            var rows=await q.OrderByDescending(x=>x.OperationDate).ThenByDescending(x=>x.Id)
                .Skip(Math.Max(0,skip??0)).Take(Math.Clamp(take??100,1,500)).ToListAsync();
            return Results.Ok(new{total,rows});
        });
        api.MapPost("/fuel/purchases", async (FuelPurchaseInput input, IrpDb db, ClaimsPrincipal principal) =>
        {
            var type=input.FuelType?.Trim()??"";if(string.IsNullOrWhiteSpace(type)||input.Quantity<=0||input.UnitPrice<0)return Results.BadRequest("نوع سوخت، مقدار مثبت و قیمت معتبر الزامی است.");
            if(!await db.FuelTypes.AnyAsync(x=>x.Name==type&&x.IsActive))return Results.BadRequest("نوع سوخت تعریف‌شده یا فعال نیست.");
            var entity=new FuelPurchase{OperationDate=input.OperationDate,FuelType=type,Quantity=input.Quantity,UnitPrice=input.UnitPrice,TotalAmount=input.Quantity*input.UnitPrice,Supplier=input.Supplier?.Trim(),InvoiceNumber=input.InvoiceNumber?.Trim(),Notes=input.Notes?.Trim()};
            db.FuelPurchases.Add(entity);await db.SaveChangesAsync();
            db.FinancialTransactions.Add(new FinancialTransaction{TransactionDate=input.OperationDate,Direction="expense",Category="سوخت",Amount=entity.TotalAmount,Party=entity.Supplier,Account="صندوق",Reference="FUELPURCHASE:"+entity.Id,Description="خرید سوخت مخزن - "+entity.FuelType+" - "+(entity.InvoiceNumber??"")});
            db.OperationAuditEntries.Add(OperationAudit.Create("fuel-purchase",entity.Id,"create",principal.Identity?.Name,null,entity,entity.CreatedAtUtc));await db.SaveChangesAsync();return Results.Created($"/api/fuel/purchases/{entity.Id}",entity);
        });
        api.MapDelete("/fuel/purchases/{id:long}", async (long id, uint? version, IrpDb db, ClaimsPrincipal principal) =>
        {
            var entity = await db.FuelPurchases.SingleOrDefaultAsync(x => x.Id == id);
            if (entity is null) return Results.NotFound();
            if (version is null || version.Value != entity.Version) return Results.Conflict("نسخه خرید سوخت تغییر کرده است؛ فهرست را تازه‌سازی کنید.");
            var remainingPurchases = await db.FuelPurchases.Where(x => x.FuelType == entity.FuelType && x.Id != id).SumAsync(x => (decimal?)x.Quantity) ?? 0m;
            var totalConsumption = await db.FuelOperations.Where(x => x.FuelType == entity.FuelType).SumAsync(x => (decimal?)x.Consumption) ?? 0m;
            if (remainingPurchases < totalConsumption) return Results.BadRequest("این خرید در تأمین مصرف ثبت‌شده استفاده شده و حذف آن موجودی مخزن را منفی می‌کند.");
            var linked = await db.FinancialTransactions.Where(x => x.Direction == "expense" && x.Category == "سوخت" && x.TransactionDate == entity.OperationDate && x.Reference == "FUELPURCHASE:" + entity.Id).ToListAsync();
            var deletedAt = DateTime.UtcNow;
            entity.IsDeleted = true; entity.DeletedAtUtc = deletedAt; entity.DeletedBy = principal.Identity?.Name;
            foreach (var transaction in linked)
            {
                transaction.IsDeleted = true;
                transaction.DeletedAtUtc = deletedAt;
                transaction.DeletedBy = principal.Identity?.Name;
            }
            db.OperationAuditEntries.Add(OperationAudit.Create("fuel-purchase", entity.Id, "delete", principal.Identity?.Name, entity,
                new { entity.IsDeleted, entity.DeletedAtUtc }));
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateConcurrencyException) { return Results.Conflict("خرید سوخت یا تراکنش مالی مرتبط هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید."); }
            return Results.NoContent();
        });
        api.MapGet("/fuel/inventory", async (IrpDb db) =>
        {
            var purchases=await db.FuelPurchases.AsNoTracking().GroupBy(x=>x.FuelType).Select(g=>new{fuelType=g.Key,purchased=g.Sum(x=>x.Quantity)}).ToListAsync();
            var consumed=await db.FuelOperations.AsNoTracking().GroupBy(x=>x.FuelType).Select(g=>new{fuelType=g.Key,consumed=g.Sum(x=>x.Consumption)}).ToListAsync();
            var types=await db.FuelTypes.AsNoTracking().Where(x=>x.IsActive).Select(x=>x.Name).ToListAsync();
            return Results.Ok(types.Select(type=>new{fuelType=type,purchased=purchases.Where(x=>x.fuelType==type).Select(x=>x.purchased).FirstOrDefault(),consumed=consumed.Where(x=>x.fuelType==type).Select(x=>x.consumed).FirstOrDefault(),balance=purchases.Where(x=>x.fuelType==type).Select(x=>x.purchased).FirstOrDefault()-consumed.Where(x=>x.fuelType==type).Select(x=>x.consumed).FirstOrDefault()}).Append(new{fuelType="مجموع مخزن",purchased=purchases.Sum(x=>x.purchased),consumed=consumed.Sum(x=>x.consumed),balance=purchases.Sum(x=>x.purchased)-consumed.Sum(x=>x.consumed)}));
        });
    }

}
