// وضعیت: پیکربندی DbContext و نگاشت PostgreSQL؛ موجودیت‌ها در Models و به تفکیک حوزه نگهداری می‌شوند. تغییر بعدی نیازمند تأیید مالک پروژه است.
using Microsoft.EntityFrameworkCore;

namespace IRP.Api;

public sealed class IrpDb(DbContextOptions<IrpDb> options) : DbContext(options)
{
    public DbSet<Contractor> Contractors => Set<Contractor>();
    public DbSet<ContractorStatusHistory> ContractorStatusHistories => Set<ContractorStatusHistory>();
    public DbSet<Device> Devices => Set<Device>();
    public DbSet<Rate> Rates => Set<Rate>();
    public DbSet<WeightOperation> WeightOperations => Set<WeightOperation>();
    public DbSet<BaseMapping> BaseMappings => Set<BaseMapping>();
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
        b.Entity<CompanySettings>().HasKey(x => x.Id);
        b.Entity<OperationAuditEntry>().HasIndex(x => new { x.OccurredAtUtc, x.Id });
        b.Entity<OperationAuditEntry>().Property(x => x.EntityType).HasMaxLength(30);
        b.Entity<OperationAuditEntry>().Property(x => x.Action).HasMaxLength(20);
        b.Entity<OperationAuditEntry>().Property(x => x.Username).HasMaxLength(80);
        b.Entity<CompanySettings>().Property(x => x.CompanyName).HasMaxLength(200);
        b.Entity<CompanySettings>().Property(x => x.RetentionPercent).HasPrecision(5, 2);
        b.Entity<Contractor>().HasIndex(x => x.Name).IsUnique();
        b.Entity<AppUser>().HasIndex(x => x.Username).IsUnique();
        b.Entity<Contractor>().Property(x => x.Name).HasMaxLength(200);
        b.Entity<Contractor>().Property(x => x.Address).HasMaxLength(500);
        b.Entity<Contractor>().Property(x => x.Phone).HasMaxLength(40);
        b.Entity<Contractor>().Property(x => x.NationalId).HasMaxLength(20);
        b.Entity<Contractor>().Property(x => x.BankName).HasMaxLength(100);
        b.Entity<Contractor>().Property(x => x.AccountNumber).HasMaxLength(50);
        b.Entity<Contractor>().Property(x => x.Iban).HasMaxLength(34);
        b.Entity<ContractorStatusHistory>().HasIndex(x => new { x.ContractorId, x.EffectiveFrom });
        b.Entity<ContractorStatusHistory>()
            .HasOne<Contractor>()
            .WithMany()
            .HasForeignKey(x => x.ContractorId)
            .IsRequired()
            .OnDelete(DeleteBehavior.Cascade);
        b.Entity<Device>().HasIndex(x => x.Code).IsUnique();
        b.Entity<Device>().HasIndex(x => x.ContractorId);
        b.Entity<Device>().Property(x => x.OwnerName).HasMaxLength(200);
        b.Entity<Device>().Property(x => x.IdentityMode).HasMaxLength(12).HasDefaultValue("name");
        b.Entity<Device>().Property(x => x.LicensePlate).HasMaxLength(40);
        b.Entity<Device>().Property(x => x.LicensePlateNormalized).HasMaxLength(40);
        b.Entity<Device>().HasIndex(x => x.LicensePlateNormalized).IsUnique().HasFilter("\"LicensePlateNormalized\" IS NOT NULL");
        b.Entity<Rate>().HasIndex(x => new { x.EffectiveDate, x.DeviceCode, x.RateType });
        b.Entity<WeightOperation>().HasIndex(x => new { x.OperationDate, x.DeviceCode, x.BaseName });
        b.Entity<BaseMapping>().HasIndex(x => x.MatchKey).IsUnique();
        b.Entity<BaseMapping>()
            .HasOne(x => x.BaseCategory)
            .WithMany()
            .HasForeignKey(x => x.BaseCategoryId)
            .IsRequired(false)
            .OnDelete(DeleteBehavior.Restrict);
        b.Entity<Pella>().HasIndex(x => x.Name).IsUnique();
        b.Entity<Pella>().Property(x => x.Name).HasMaxLength(100);
        b.Entity<BaseCategory>().HasIndex(x => x.Name).IsUnique();
        b.Entity<BaseCategory>().Property(x => x.Name).HasMaxLength(150);
        b.Entity<RawScaleRecord>().HasIndex(x => new { x.OperationDate, x.VehiclePlateNormalized });
        b.Entity<RawScaleRecord>().Property(x => x.Weight).HasPrecision(18, 3);
        b.Entity<HourOperation>().HasIndex(x => new { x.OperationDate, x.DeviceCode });
        b.Entity<FuelOperation>().HasIndex(x => new { x.OperationDate, x.DeviceCode });
        b.Entity<FuelOperation>().Property(x => x.Purchase).HasPrecision(18, 3);
        b.Entity<FuelOperation>().Property(x => x.Consumption).HasPrecision(18, 3);
        b.Entity<FuelOperation>().Property(x => x.FuelType).HasMaxLength(100);
        b.Entity<FuelTypeDefinition>().HasIndex(x => x.Name).IsUnique();
        b.Entity<FuelTypeDefinition>().Property(x => x.Name).HasMaxLength(100);
        b.Entity<FuelPurchase>().Property(x => x.Quantity).HasPrecision(18, 3);
        b.Entity<FuelPurchase>().Property(x => x.UnitPrice).HasPrecision(18, 2);
        b.Entity<FuelPurchase>().Property(x => x.TotalAmount).HasPrecision(18, 2);
        b.Entity<FinancialTransaction>().Property(x => x.Amount).HasPrecision(18, 2);
        b.Entity<FinancialTransaction>().HasIndex(x => new { x.TransactionDate, x.Direction, x.Category });
        b.Entity<WeightOperation>().Property(x => x.Weight).HasPrecision(18, 3);
        b.Entity<WeightOperation>().Property(x => x.UnitRate).HasPrecision(18, 2);
        b.Entity<WeightOperation>().Property(x => x.Amount).HasPrecision(18, 2);
        b.Entity<Rate>().Property(x => x.Amount).HasPrecision(18, 2);
        b.Entity<HourOperation>().Property(x => x.BreakHours).HasPrecision(10, 2);
        b.Entity<HourOperation>().Property(x => x.RegularHours).HasPrecision(10, 2);
        b.Entity<HourOperation>().Property(x => x.OvertimeHours).HasPrecision(10, 2);
        b.Entity<HourOperation>().Property(x => x.Amount).HasPrecision(18, 2);
    }
}