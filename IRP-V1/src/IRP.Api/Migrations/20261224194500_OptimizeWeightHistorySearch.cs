// وضعیت: ایندکس‌های جست‌وجوی چندستونه سوابق وزن؛ فقط عملکرد جست‌وجو و شمارش را بهبود می‌دهد.
using IRP.Api;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace IRP.Api.Migrations;

[DbContext(typeof(IrpDb))]
[Migration("20261224194500_OptimizeWeightHistorySearch")]
public partial class OptimizeWeightHistorySearch : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("CREATE EXTENSION IF NOT EXISTS pg_trgm;");

        migrationBuilder.Sql("""
            CREATE INDEX IF NOT EXISTS "IX_WeightOperations_DeviceCode_Trgm"
            ON "WeightOperations" USING GIN ("DeviceCode" gin_trgm_ops);
            """);
        migrationBuilder.Sql("""
            CREATE INDEX IF NOT EXISTS "IX_WeightOperations_BaseCategoryName_Trgm"
            ON "WeightOperations" USING GIN ("BaseCategoryName" gin_trgm_ops);
            """);
        migrationBuilder.Sql("""
            CREATE INDEX IF NOT EXISTS "IX_WeightOperations_BaseName_Trgm"
            ON "WeightOperations" USING GIN ("BaseName" gin_trgm_ops);
            """);
        migrationBuilder.Sql("""
            CREATE INDEX IF NOT EXISTS "IX_WeightOperations_WorkGroup_Trgm"
            ON "WeightOperations" USING GIN ("WorkGroup" gin_trgm_ops);
            """);
        migrationBuilder.Sql("""
            CREATE INDEX IF NOT EXISTS "IX_WeightOperations_CargoType_Trgm"
            ON "WeightOperations" USING GIN ("CargoType" gin_trgm_ops);
            """);
        migrationBuilder.Sql("""
            CREATE INDEX IF NOT EXISTS "IX_WeightOperations_Origin_Trgm"
            ON "WeightOperations" USING GIN ("Origin" gin_trgm_ops);
            """);
        migrationBuilder.Sql("""
            CREATE INDEX IF NOT EXISTS "IX_WeightOperations_Pella_Trgm"
            ON "WeightOperations" USING GIN ("Pella" gin_trgm_ops);
            """);
        migrationBuilder.Sql("""
            CREATE INDEX IF NOT EXISTS "IX_WeightOperations_Destination_Trgm"
            ON "WeightOperations" USING GIN ("Destination" gin_trgm_ops);
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""DROP INDEX IF EXISTS "IX_WeightOperations_DeviceCode_Trgm";""");
        migrationBuilder.Sql("""DROP INDEX IF EXISTS "IX_WeightOperations_BaseCategoryName_Trgm";""");
        migrationBuilder.Sql("""DROP INDEX IF EXISTS "IX_WeightOperations_BaseName_Trgm";""");
        migrationBuilder.Sql("""DROP INDEX IF EXISTS "IX_WeightOperations_WorkGroup_Trgm";""");
        migrationBuilder.Sql("""DROP INDEX IF EXISTS "IX_WeightOperations_CargoType_Trgm";""");
        migrationBuilder.Sql("""DROP INDEX IF EXISTS "IX_WeightOperations_Origin_Trgm";""");
        migrationBuilder.Sql("""DROP INDEX IF EXISTS "IX_WeightOperations_Pella_Trgm";""");
        migrationBuilder.Sql("""DROP INDEX IF EXISTS "IX_WeightOperations_Destination_Trgm";""");
    }
}
