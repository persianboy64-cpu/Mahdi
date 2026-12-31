// وضعیت: پیکربندی DbContext و نگاشت PostgreSQL؛ موجودیت‌ها در Models و به تفکیک حوزه نگهداری می‌شوند. تغییر بعدی نیازمند تأیید مالک پروژه است.
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Storage;
using System.Globalization;
using System.Linq.Expressions;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;

namespace IRP.Api;

public sealed class IrpDb(DbContextOptions<IrpDb> options, IHttpContextAccessor? httpContextAccessor = null) : DbContext(options)
{
    public DbSet<Contractor> Contractors => Set<Contractor>();
    public DbSet<ContractorStatusHistory> ContractorStatusHistories => Set<ContractorStatusHistory>();
    public DbSet<Device> Devices => Set<Device>();
    public DbSet<Rate> Rates => Set<Rate>();
    public DbSet<WeightOperation> WeightOperations => Set<WeightOperation>();
    public DbSet<BaseMapping> BaseMappings => Set<BaseMapping>();
    public DbSet<LoadType> LoadTypes => Set<LoadType>();
    public DbSet<MonthlyLoadTarget> MonthlyLoadTargets => Set<MonthlyLoadTarget>();
    public DbSet<Pella> Pellas => Set<Pella>();
    public DbSet<BaseCategory> BaseCategories => Set<BaseCategory>();
    public DbSet<RawScaleRecord> RawScaleRecords => Set<RawScaleRecord>();
    public DbSet<HourOperation> HourOperations => Set<HourOperation>();
    public DbSet<FuelOperation> FuelOperations => Set<FuelOperation>();
    public DbSet<FuelPurchase> FuelPurchases => Set<FuelPurchase>();
    public DbSet<FuelTypeDefinition> FuelTypes => Set<FuelTypeDefinition>();
    public DbSet<FinancialTransaction> FinancialTransactions => Set<FinancialTransaction>();
    public DbSet<AppUser> Users => Set<AppUser>();
    public DbSet<CompanySettings> CompanySettings => Set<CompanySettings>();
    public DbSet<OperationAuditEntry> OperationAuditEntries => Set<OperationAuditEntry>();

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        if (!acceptAllChangesOnSuccess) return base.SaveChanges(false);
        var pending = CapturePendingAudit();
        if (pending.Count == 0) return base.SaveChanges(true);

        using var transaction = Database.IsRelational() && Database.CurrentTransaction is null
            ? Database.BeginTransaction()
            : null;
        var result = base.SaveChanges(true);
        AddAuditEntries(pending);
        base.SaveChanges(true);
        transaction?.Commit();
        return result;
    }

    public override async Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        if (!acceptAllChangesOnSuccess) return await base.SaveChangesAsync(false, cancellationToken);
        var pending = CapturePendingAudit();
        if (pending.Count == 0) return await base.SaveChangesAsync(true, cancellationToken);

        await using var transaction = Database.IsRelational() && Database.CurrentTransaction is null
            ? await Database.BeginTransactionAsync(cancellationToken)
            : null;
        var result = await base.SaveChangesAsync(true, cancellationToken);
        AddAuditEntries(pending);
        await base.SaveChangesAsync(true, cancellationToken);
        if (transaction is not null) await transaction.CommitAsync(cancellationToken);
        return result;
    }

    private List<PendingAudit> CapturePendingAudit()
    {
        return ChangeTracker.Entries()
            .Where(entry => entry.Entity is not OperationAuditEntry &&
                entry.State is EntityState.Added or EntityState.Modified or EntityState.Deleted)
            .Select(entry =>
            {
                var state = entry.State;
                var before = state == EntityState.Added ? null : CaptureValues(entry, original: true);
                var entityId = state == EntityState.Added ? 0 : GetEntityId(entry);
                var wasDeleted = entry.Entity is ISoftDeletable
                    ? entry.Property(nameof(ISoftDeletable.IsDeleted)).OriginalValue as bool?
                    : null;
                var isDeleted = entry.Entity is ISoftDeletable
                    ? entry.Property(nameof(ISoftDeletable.IsDeleted)).CurrentValue as bool?
                    : null;
                return new PendingAudit(entry, state, entry.Metadata.ClrType.Name, entityId, before, wasDeleted, isDeleted);
            })
            .ToList();
    }

    private void AddAuditEntries(IReadOnlyCollection<PendingAudit> pending)
    {
        var principal = httpContextAccessor?.HttpContext?.User;
        var username = principal?.Identity?.Name
            ?? principal?.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? "system";
        var auditEntries = new List<OperationAuditEntry>(pending.Count);
        foreach (var item in pending)
        {
            var action = item.State switch
            {
                EntityState.Added => "create",
                EntityState.Deleted => "delete",
                EntityState.Modified when item.WasDeleted == false && item.IsDeleted == true => "delete",
                EntityState.Modified when item.WasDeleted == true && item.IsDeleted == false => "restore",
                _ => "update"
            };
            var entityId = item.State == EntityState.Added ? GetEntityId(item.Entry) : item.EntityId;
            var after = item.State == EntityState.Deleted ? null : CaptureValues(item.Entry, original: false);
            auditEntries.Add(OperationAudit.Create(item.EntityType, entityId, action, username, item.Before, after));
        }
        OperationAuditEntries.AddRange(auditEntries);
    }

    private static Dictionary<string, object?> CaptureValues(EntityEntry entry, bool original)
    {
        var values = new Dictionary<string, object?>(StringComparer.Ordinal);
        foreach (var property in entry.Properties)
        {
            var name = property.Metadata.Name;
            if (IsSecretProperty(name)) continue;
            var value = original ? property.OriginalValue : property.CurrentValue;
            values[name] = IsPersonalProperty(name) && value is not null ? "[REDACTED]" : value;
        }
        return values;
    }

    private static bool IsSecretProperty(string name)
        => name.Contains("password", StringComparison.OrdinalIgnoreCase)
            || name.Contains("secret", StringComparison.OrdinalIgnoreCase)
            || name.Contains("token", StringComparison.OrdinalIgnoreCase)
            || name.Contains("connection", StringComparison.OrdinalIgnoreCase)
            || name.Contains("credential", StringComparison.OrdinalIgnoreCase)
            || name.Contains("signingkey", StringComparison.OrdinalIgnoreCase)
            || name.Contains("encryptionkey", StringComparison.OrdinalIgnoreCase);

    private static bool IsPersonalProperty(string name)
        => name.Contains("nationalid", StringComparison.OrdinalIgnoreCase)
            || name.Contains("accountnumber", StringComparison.OrdinalIgnoreCase)
            || name.Equals("Iban", StringComparison.OrdinalIgnoreCase)
            || name.Contains("phonenumber", StringComparison.OrdinalIgnoreCase);

    private static long GetEntityId(EntityEntry entry)
    {
        var key = entry.Metadata.FindPrimaryKey();
        if (key is null) return 0;
        var values = key.Properties.Select(property => entry.Property(property.Name).CurrentValue).ToArray();
        if (values.Length == 1 && long.TryParse(Convert.ToString(values[0], CultureInfo.InvariantCulture), NumberStyles.Integer, CultureInfo.InvariantCulture, out var numericId))
            return numericId;
        var stableKey = string.Join("|", values.Select(value => Convert.ToString(value, CultureInfo.InvariantCulture) ?? ""));
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(stableKey));
        return BitConverter.ToInt64(hash, 0) & long.MaxValue;
    }

    private sealed record PendingAudit(
        EntityEntry Entry,
        EntityState State,
        string EntityType,
        long EntityId,
        Dictionary<string, object?>? Before,
        bool? WasDeleted,
        bool? IsDeleted);

    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b);
        b.ApplyConfigurationsFromAssembly(typeof(IrpDb).Assembly);
        foreach (var entityType in b.Model.GetEntityTypes().Where(x => typeof(ISoftDeletable).IsAssignableFrom(x.ClrType)))
        {
            var parameter = Expression.Parameter(entityType.ClrType, "entity");
            var isDeleted = Expression.Property(parameter, nameof(ISoftDeletable.IsDeleted));
            var filter = Expression.Lambda(Expression.Not(isDeleted), parameter);
            var entity = b.Entity(entityType.ClrType);
            entity.HasQueryFilter(filter);
            entity.Property(nameof(ISoftDeletable.IsDeleted)).HasDefaultValue(false);
            entity.Property(nameof(ISoftDeletable.DeletedBy)).HasMaxLength(256);
        }
    }
}
