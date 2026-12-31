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

internal static class ReferenceDataEndpoints
{
    internal static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/pellas", async (IrpDb db) => await db.Pellas.AsNoTracking().OrderBy(x=>x.Name).ToListAsync());
        api.MapPost("/pellas", async (PellaInput input, IrpDb db) => {
            var name = input.Name?.Trim();
            if (string.IsNullOrWhiteSpace(name) || name.Length > 100) return Results.BadRequest("نام پله الزامی است.");
            // Serialize concurrent creates by normalized name inside the provider's retryable transaction.
            var strategy = db.Database.CreateExecutionStrategy();
            return await strategy.ExecuteAsync(async () => {
                await using var transaction = await db.Database.BeginTransactionAsync();
                if (db.Database.ProviderName?.Contains("Npgsql", StringComparison.OrdinalIgnoreCase) == true) {
                    var lockKey = name.ToUpperInvariant();
                    await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({lockKey})::bigint)");
                }
                if (await db.Pellas.AnyAsync(x => x.Name.ToUpper() == name.ToUpper()))
                    return (IResult)Results.Conflict("این پله قبلاً ثبت شده است.");
                var x = new Pella { Name = name };
                db.Pellas.Add(x);
                try {
                    await db.SaveChangesAsync();
                    await transaction.CommitAsync();
                } catch (DbUpdateException) {
                    return (IResult)Results.Conflict("این پله قبلاً ثبت شده است.");
                }
                return (IResult)Results.Created($"/api/pellas/{x.Id}", x);
            });
        });

        api.MapPut("/pellas/{id:int}", async (int id, PellaInput input, IrpDb db) => { var x=await db.Pellas.FindAsync(id);if(x is null)return Results.NotFound();var name=input.Name?.Trim();if(string.IsNullOrWhiteSpace(name)||name.Length>100)return Results.BadRequest("نام پله معتبر نیست.");if(await db.Pellas.AnyAsync(y=>y.Id!=id&&y.Name.ToUpper()==name.ToUpper()))return Results.Conflict("این پله قبلاً ثبت شده است.");var oldName=x.Name;
            var linkedMappings=await db.BaseMappings.Where(m=>m.Pella==oldName).ToListAsync();
            foreach(var mapping in linkedMappings){var newKey=ScaleMatchKey(mapping.CargoType,name);if(await db.BaseMappings.AnyAsync(m=>m.Id!=mapping.Id&&m.MatchKey==newKey))return Results.Conflict("تغییر نام پله باعث تداخل در نگاشت نوع بار و پله می‌شود.");mapping.Pella=name;mapping.MatchKey=newKey;mapping.UpdatedAtUtc=DateTime.UtcNow;}
            x.Name=name;x.UpdatedAtUtc=DateTime.UtcNow;try{await db.SaveChangesAsync();}catch(DbUpdateException){return Results.Conflict("این پله یا نگاشت مرتبط با آن با اطلاعات دیگری تداخل دارد.");}return Results.Ok(x); });
        api.MapPut("/pellas/{id:int}/status", async (int id, DeviceStatusInput input, IrpDb db) => { var x=await db.Pellas.FindAsync(id);if(x is null)return Results.NotFound();x.IsActive=input.IsActive;x.UpdatedAtUtc=DateTime.UtcNow;await db.SaveChangesAsync();return Results.Ok(x); });
        api.MapGet("/base-categories", async (IrpDb db) => await db.BaseCategories.AsNoTracking().OrderBy(x=>x.Name).ToListAsync());
        api.MapPost("/base-categories", async (BaseCategoryInput input, IrpDb db) => { var name=input.Name?.Trim();if(string.IsNullOrWhiteSpace(name)||name.Length>150)return Results.BadRequest("نام دسته‌بندی الزامی است.");if(await db.BaseCategories.AnyAsync(x=>x.Name.ToUpper()==name.ToUpper()))return Results.Conflict("این دسته‌بندی قبلاً ثبت شده است.");var x=new BaseCategory{Name=name};db.BaseCategories.Add(x);try{await db.SaveChangesAsync();}catch(DbUpdateException){return Results.Conflict("این دسته‌بندی قبلاً ثبت شده است.");}return Results.Created($"/api/base-categories/{x.Id}",x); });
        api.MapPut("/base-categories/{id:int}", async (int id, BaseCategoryInput input, IrpDb db) => { var x=await db.BaseCategories.FindAsync(id);if(x is null)return Results.NotFound();var name=input.Name?.Trim();if(string.IsNullOrWhiteSpace(name)||name.Length>150)return Results.BadRequest("نام دسته‌بندی معتبر نیست.");if(await db.BaseCategories.AnyAsync(y=>y.Id!=id&&y.Name.ToUpper()==name.ToUpper()))return Results.Conflict("این دسته‌بندی قبلاً ثبت شده است.");x.Name=name;x.UpdatedAtUtc=DateTime.UtcNow;try{await db.SaveChangesAsync();}catch(DbUpdateException){return Results.Conflict("این دسته‌بندی قبلاً ثبت شده است.");}return Results.Ok(x); });
        api.MapPut("/base-categories/{id:int}/status", async (int id, DeviceStatusInput input, IrpDb db) => { var x=await db.BaseCategories.FindAsync(id);if(x is null)return Results.NotFound();x.IsActive=input.IsActive;x.UpdatedAtUtc=DateTime.UtcNow;await db.SaveChangesAsync();return Results.Ok(x); });
        api.MapGet("/base-mappings", async (IrpDb db) => await db.BaseMappings.AsNoTracking().OrderBy(x=>x.CargoType).ThenBy(x=>x.Pella).Select(x=>new {x.Id,x.Version,x.CargoType,x.Pella,x.MatchKey,x.BaseName,x.BaseCategoryId,IsAssigned=!string.IsNullOrWhiteSpace(x.BaseName)&&x.BaseCategoryId!=null,BaseCategoryName=db.BaseCategories.Where(c=>c.Id==x.BaseCategoryId).Select(c=>c.Name).FirstOrDefault()}).ToListAsync());
        api.MapPost("/base-mappings/discover", async (BaseMappingDiscoverInput input, IrpDb db) => {
            var items=(input.Items??[]).Where(x=>!string.IsNullOrWhiteSpace(x.CargoType)&&!string.IsNullOrWhiteSpace(x.Pella))
                .Select(x=>new {Cargo=x.CargoType.Trim(),Pella=x.Pella.Trim()})
                .DistinctBy(x=>ScaleMatchKey(x.Cargo,x.Pella)).ToList();
            var keys=items.Select(x=>ScaleMatchKey(x.Cargo,x.Pella)).ToArray();
            var existing=await db.BaseMappings.AsNoTracking().Where(x=>keys.Contains(x.MatchKey)).Select(x=>x.MatchKey).ToListAsync();
            var known=existing.ToHashSet(StringComparer.Ordinal);
            var added=items.Where(x=>!known.Contains(ScaleMatchKey(x.Cargo,x.Pella)))
                .Select(x=>new BaseMapping{CargoType=x.Cargo,Pella=x.Pella,MatchKey=ScaleMatchKey(x.Cargo,x.Pella),BaseName="",BaseCategoryId=null}).ToList();
            if(added.Count>0){db.BaseMappings.AddRange(added);await db.SaveChangesAsync();}
            return Results.Ok(new {discovered=added.Count});
        });
        api.MapPost("/base-mappings", async (BaseMappingInput input, IrpDb db) => {
            if(string.IsNullOrWhiteSpace(input.CargoType)||string.IsNullOrWhiteSpace(input.Pella)||string.IsNullOrWhiteSpace(input.BaseName))return Results.BadRequest("نوع بار، پله و نام مبنا الزامی است.");
            if(input.BaseCategoryId is null||!await db.BaseCategories.AnyAsync(x=>x.Id==input.BaseCategoryId&&x.IsActive))return Results.BadRequest("انتخاب دسته‌بندی فعال الزامی است.");
            if(!await db.Pellas.AnyAsync(x=>x.Name==input.Pella.Trim()&&x.IsActive))return Results.BadRequest("پله انتخاب‌شده فعال نیست.");
            var key = ScaleMatchKey(input.CargoType, input.Pella);
            var entity = await db.BaseMappings.SingleOrDefaultAsync(x => x.MatchKey == key);
            if (entity is null)
            {
                entity = new BaseMapping { CargoType = input.CargoType.Trim(), Pella = input.Pella.Trim(), MatchKey = key, BaseName = input.BaseName.Trim(), BaseCategoryId = input.BaseCategoryId };
                db.BaseMappings.Add(entity);
            }
            else
            {
                if (input.Version is null || input.Version.Value != entity.Version)
                    return Results.Conflict("نسخه نگاشت مبنا تغییر کرده است؛ فهرست را تازه‌سازی کنید.");
                entity.CargoType = input.CargoType.Trim(); entity.Pella = input.Pella.Trim(); entity.BaseName = input.BaseName.Trim();
                entity.BaseCategoryId = input.BaseCategoryId; entity.UpdatedAtUtc = DateTime.UtcNow;
            }
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateConcurrencyException) { return Results.Conflict("نگاشت مبنا هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید."); }
            return Results.Ok(entity);
        });
        api.MapDelete("/base-mappings/{id:int}", async (int id, uint? version, IrpDb db, ClaimsPrincipal principal) =>
        {
            var x = await db.BaseMappings.SingleOrDefaultAsync(m => m.Id == id);
            if (x is null) return Results.NotFound();
            if (version is null || version.Value != x.Version) return Results.Conflict("نسخه نگاشت مبنا تغییر کرده است؛ فهرست را تازه‌سازی کنید.");
            x.IsDeleted = true; x.DeletedAtUtc = DateTime.UtcNow; x.DeletedBy = principal.Identity?.Name;
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateConcurrencyException) { return Results.Conflict("نگاشت مبنا هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید."); }
            return Results.NoContent();
        });
    }

}
