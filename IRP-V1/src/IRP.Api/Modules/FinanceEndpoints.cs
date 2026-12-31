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

internal static class FinanceEndpoints
{
    internal static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/finance/transactions", async (DateOnly? from, DateOnly? to, IrpDb db) =>
        {
            var q=db.FinancialTransactions.AsNoTracking();if(from is not null)q=q.Where(x=>x.TransactionDate>=from);if(to is not null)q=q.Where(x=>x.TransactionDate<=to);
            return await q.OrderByDescending(x=>x.TransactionDate).ThenByDescending(x=>x.Id).ToListAsync();
        });
        api.MapPost("/finance/transactions", async (FinancialTransactionInput input, IrpDb db, ClaimsPrincipal principal) =>
        {
            var direction=input.Direction?.Trim().ToLowerInvariant()??"";if(direction!="income"&&direction!="expense")return Results.BadRequest("نوع تراکنش معتبر نیست.");
            if(string.IsNullOrWhiteSpace(input.Category)||input.Amount<=0)return Results.BadRequest("دسته‌بندی و مبلغ مثبت الزامی است.");
            var entity=new FinancialTransaction{TransactionDate=input.TransactionDate,Direction=direction,Category=input.Category.Trim(),Amount=input.Amount,Party=input.Party?.Trim(),Account=string.IsNullOrWhiteSpace(input.Account)?"صندوق":input.Account.Trim(),Reference=input.Reference?.Trim(),Description=input.Description?.Trim()};
            db.FinancialTransactions.Add(entity);await db.SaveChangesAsync();db.OperationAuditEntries.Add(OperationAudit.Create("finance",entity.Id,"create",principal.Identity?.Name,null,entity,entity.CreatedAtUtc));await db.SaveChangesAsync();return Results.Created($"/api/finance/transactions/{entity.Id}",entity);
        });
        api.MapDelete("/finance/transactions/{id:long}", async (long id, uint? version, IrpDb db, ClaimsPrincipal principal) =>
        {
            var entity = await db.FinancialTransactions.SingleOrDefaultAsync(x => x.Id == id);
            if (entity is null) return Results.NotFound();
            if (version is null || version.Value != entity.Version) return Results.Conflict("نسخه تراکنش مالی تغییر کرده است؛ فهرست را تازه‌سازی کنید.");
            entity.IsDeleted = true; entity.DeletedAtUtc = DateTime.UtcNow; entity.DeletedBy = principal.Identity?.Name;
            db.OperationAuditEntries.Add(OperationAudit.Create("finance", entity.Id, "delete", principal.Identity?.Name, entity,
                new { entity.IsDeleted, entity.DeletedAtUtc }));
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateConcurrencyException) { return Results.Conflict("تراکنش مالی هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید."); }
            return Results.NoContent();
        });
        api.MapGet("/finance/journal", async (DateOnly? from, DateOnly? to, IrpDb db) =>
        {
            var q=db.FinancialTransactions.AsNoTracking();if(from is not null)q=q.Where(x=>x.TransactionDate>=from);if(to is not null)q=q.Where(x=>x.TransactionDate<=to);
            var rows=await q.OrderBy(x=>x.TransactionDate).ThenBy(x=>x.Id).ToListAsync();
            return Results.Ok(rows.SelectMany(x=>new[]{
                new{date=x.TransactionDate,reference=x.Reference,party=x.Party,account=x.Direction=="income"?(x.Account??"صندوق"):x.Category,debit=x.Direction=="income"?x.Amount:0m,credit=x.Direction=="income"?0m:x.Amount,description=x.Description},
                new{date=x.TransactionDate,reference=x.Reference,party=x.Party,account=x.Direction=="income"?x.Category:(x.Account??"صندوق"),debit=x.Direction=="income"?0m:x.Amount,credit=x.Direction=="income"?x.Amount:0m,description=x.Description}
            }));
        });
        api.MapGet("/finance/trial-balance", async (IrpDb db) =>
        {
            var rows=await db.FinancialTransactions.AsNoTracking().ToListAsync();
            var lines=rows.SelectMany(x=>new[]{
                new{account=x.Direction=="income"?(x.Account??"صندوق"):x.Category,debit=x.Direction=="income"?x.Amount:0m,credit=x.Direction=="income"?0m:x.Amount},
                new{account=x.Direction=="income"?x.Category:(x.Account??"صندوق"),debit=x.Direction=="income"?0m:x.Amount,credit=x.Direction=="income"?x.Amount:0m}
            });
            return Results.Ok(lines.GroupBy(x=>x.account).Select(g=>new{account=g.Key,debit=g.Sum(x=>x.debit),credit=g.Sum(x=>x.credit),balance=g.Sum(x=>x.debit)-g.Sum(x=>x.credit)}).OrderBy(x=>x.account));
        });
        api.MapGet("/finance/summary", async (IrpDb db) =>
        {
            var rows=await db.FinancialTransactions.AsNoTracking().ToListAsync();var income=rows.Where(x=>x.Direction=="income").Sum(x=>x.Amount);var expense=rows.Where(x=>x.Direction=="expense").Sum(x=>x.Amount);
            return Results.Ok(new{income,expense,balance=income-expense,count=rows.Count});
        });
    }

}
