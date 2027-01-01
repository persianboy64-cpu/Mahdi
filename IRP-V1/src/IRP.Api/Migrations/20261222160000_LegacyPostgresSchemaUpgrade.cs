// وضعیت مرحله D: ارتقای schema قدیمی در خط مهاجرت EF نسخه‌بندی شده است؛ Down عمداً تغییری اعمال نمی‌کند تا داده‌های تولیدی حذف نشوند.
using IRP.Api;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace IRP.Api.Migrations;

[DbContext(typeof(IrpDb))]
[Migration("20261222160000_LegacyPostgresSchemaUpgrade")]
public sealed class LegacyPostgresSchemaUpgradeMigration : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(LegacyPostgresSchemaUpgrade.Sql);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Forward-only migration: reversing schema changes could destroy legacy data.
    }
}
