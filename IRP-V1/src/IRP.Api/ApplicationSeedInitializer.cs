// وضعیت: داده‌های اولیه و انتقال audit قدیمی آریا؛ مقداردهی اولیه مستقل از مهاجرت schema نگهداری می‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است.
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace IRP.Api;

internal static class ApplicationSeedInitializer
{
    internal static async Task SeedAsync(IrpDb db, IServiceProvider services, IConfiguration configuration)
    {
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
    }
}
