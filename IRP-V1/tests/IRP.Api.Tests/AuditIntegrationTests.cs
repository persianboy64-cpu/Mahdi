// وضعیت مرحله E: آزمون ثبت خودکار Audit برای ایجاد، ویرایش، حذف نرم و بازیابی با پالایش داده‌های حساس؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
using IRP.Api;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using Xunit;

namespace IRP.Api.Tests;

public sealed class AuditIntegrationTests
{
    [Fact]
    public async Task SaveChanges_AuditsCreateUpdateDeleteAndRestore_WithoutPersistingPrivateValues()
    {
        var connectionString = Environment.GetEnvironmentVariable("ARYA_BACKUP_INTEGRATION_CONNECTION");
        if (string.IsNullOrWhiteSpace(connectionString)) return;

        var options = new DbContextOptionsBuilder<IrpDb>().UseNpgsql(connectionString).Options;
        var suffix = Guid.NewGuid().ToString("N");
        var originalName = "Audit test " + suffix;
        var updatedName = originalName + " updated";
        const string privatePhone = "09120000000";
        const string privateNationalId = "0012345678";
        const string privateAccount = "123456789012";
        const string privateIban = "IR000000000000000000000000";

        int contractorId;
        try
        {
            var accessor = new HttpContextAccessor
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim(ClaimTypes.Name, "audit-test-user") }, "test"))
                }
            };
            await using (var db = new IrpDb(options, accessor))
            {
                var contractor = new Contractor
                {
                    Name = originalName,
                    Phone = privatePhone,
                    NationalId = privateNationalId,
                    AccountNumber = privateAccount,
                    Iban = privateIban
                };
                db.Contractors.Add(contractor);
                await db.SaveChangesAsync();
                contractorId = contractor.Id;

                contractor.Name = updatedName;
                await db.SaveChangesAsync();

                contractor.IsDeleted = true;
                contractor.DeletedAtUtc = DateTime.UtcNow;
                contractor.DeletedBy = "audit-test";
                await db.SaveChangesAsync();

                contractor.IsDeleted = false;
                contractor.DeletedAtUtc = null;
                contractor.DeletedBy = null;
                await db.SaveChangesAsync();
            }

            await using (var verify = new IrpDb(options))
            {
                var audits = await verify.OperationAuditEntries
                    .Where(x => x.EntityType == nameof(Contractor) && x.EntityId == contractorId)
                    .OrderBy(x => x.Id).ToListAsync();
                Assert.Equal(new[] { "create", "update", "delete", "restore" }, audits.Select(x => x.Action).ToArray());
                Assert.Contains(originalName, audits.Single(x => x.Action == "update").BeforeJson);
                Assert.Contains(updatedName, audits.Single(x => x.Action == "update").AfterJson);
                var createdJson = audits.Single(x => x.Action == "create").AfterJson ?? "";
                Assert.Contains("[REDACTED]", createdJson);
                Assert.DoesNotContain(privatePhone, createdJson);
                Assert.DoesNotContain(privateNationalId, createdJson);
                Assert.DoesNotContain(privateAccount, createdJson);
                Assert.DoesNotContain(privateIban, createdJson);
                Assert.All(audits, x => Assert.Equal("audit-test-user", x.Username));
            }
        }
        finally
        {
            await using var cleanup = new IrpDb(options);
            var row = await cleanup.Contractors.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.Name == originalName || x.Name == updatedName);
            if (row is not null)
            {
                var id = row.Id;
                cleanup.Contractors.Remove(row);
                await cleanup.SaveChangesAsync();
                var auditRows = await cleanup.OperationAuditEntries
                    .Where(x => x.EntityType == nameof(Contractor) && x.EntityId == id).ToListAsync();
                cleanup.OperationAuditEntries.RemoveRange(auditRows);
                await cleanup.SaveChangesAsync();
            }
        }
    }

    [Fact]
    public async Task SaveChanges_RollsBackEntityWhenAuditInsertFails()
    {
        var connectionString = Environment.GetEnvironmentVariable("ARYA_BACKUP_INTEGRATION_CONNECTION");
        if (string.IsNullOrWhiteSpace(connectionString)) return;

        var options = new DbContextOptionsBuilder<IrpDb>().UseNpgsql(connectionString).Options;
        var suffix = Guid.NewGuid().ToString("N");
        var functionName = "fail_arya_audit_" + suffix;
        var triggerName = "trg_fail_arya_audit_" + suffix;
        var contractorName = "Audit atomicity " + suffix;

        await using (var setup = new IrpDb(options))
        {
            await setup.Database.ExecuteSqlRawAsync($$"""
                CREATE FUNCTION "{{functionName}}"() RETURNS trigger
                LANGUAGE plpgsql AS $$
                BEGIN
                    IF NEW."Username" = 'audit-atomicity-test' THEN
                        RAISE EXCEPTION 'intentional audit failure for atomicity test';
                    END IF;
                    RETURN NEW;
                END;
                $$;
                CREATE TRIGGER "{{triggerName}}"
                BEFORE INSERT ON "OperationAuditEntries"
                FOR EACH ROW EXECUTE FUNCTION "{{functionName}}"();
                """);
        }

        try
        {
            var accessor = new HttpContextAccessor
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity(
                        new[] { new Claim(ClaimTypes.Name, "audit-atomicity-test") }, "test"))
                }
            };
            await using var db = new IrpDb(options, accessor);
            db.Contractors.Add(new Contractor
            {
                Name = contractorName,
                ContractStartDate = new DateOnly(2026, 1, 1)
            });
            await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
        }
        finally
        {
            await using var cleanup = new IrpDb(options);
            await cleanup.Database.ExecuteSqlRawAsync($$"""
                DROP TRIGGER IF EXISTS "{{triggerName}}" ON "OperationAuditEntries";
                DROP FUNCTION IF EXISTS "{{functionName}}"();
                """);
        }

        await using var verify = new IrpDb(options);
        Assert.False(await verify.Contractors.IgnoreQueryFilters().AnyAsync(x => x.Name == contractorName),
            "The entity must roll back when its audit insert fails.");
    }
}
