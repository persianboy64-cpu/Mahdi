// وضعیت: پیکربندی DbContext و نگاشت PostgreSQL؛ موجودیت‌ها در Models و به تفکیک حوزه نگهداری می‌شوند. تغییر بعدی نیازمند تأیید مالک پروژه است.
using Microsoft.EntityFrameworkCore;
using System.Linq.Expressions;

namespace IRP.Api;

public sealed class IrpDb(DbContextOptions<IrpDb> options) : DbContext(options)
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
