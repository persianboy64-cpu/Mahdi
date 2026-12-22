// وضعیت: کارخانه طراحی‌زمان EF Core صرفاً برای تولید Migrationهای PostgreSQL؛ تغییر این فایل نیازمند تأیید است.
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace IRP.Api;

public sealed class IrpDbDesignTimeFactory : IDesignTimeDbContextFactory<IrpDb>
{
    public IrpDb CreateDbContext(string[] args)
    {
        const string designTimeConnection =
            "Host=localhost;Database=arya_design_time;Username=postgres;Password=design_time_only";

        var options = new DbContextOptionsBuilder<IrpDb>()
            .UseNpgsql(designTimeConnection)
            .Options;

        return new IrpDb(options);
    }
}
