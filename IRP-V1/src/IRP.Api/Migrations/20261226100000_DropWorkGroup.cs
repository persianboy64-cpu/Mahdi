using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using IRP.Api;
#nullable disable
namespace IRP.Api.Migrations;
[DbContext(typeof(IrpDb))]
[Migration("20261226100000_DropWorkGroup")]
public sealed class DropWorkGroup : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            DO $$
            DECLARE affected_rows bigint;
            BEGIN
                SELECT COUNT(*) INTO affected_rows
                FROM "WeightOperations"
                WHERE NULLIF(BTRIM(COALESCE("WorkGroup", '')), '') IS NOT NULL;
                RAISE NOTICE 'DropWorkGroup: non-empty WorkGroup values removed: %', affected_rows;
            END $$;
            ALTER TABLE "WeightOperations" DROP COLUMN IF EXISTS "WorkGroup";
            """);
    }
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(name: "WorkGroup", table: "WeightOperations", type: "text", nullable: false, defaultValue: "");
    }
}
