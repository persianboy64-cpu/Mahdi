// وضعیت مرحله E: ثبت نسخه‌بندی توکن‌های هم‌زمانی PostgreSQL؛ xmin ستون سیستمی موجود است و هیچ ستون فیزیکی ایجاد/حذف نمی‌شود.
using IRP.Api;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace IRP.Api.Migrations;

[DbContext(typeof(IrpDb))]
[Migration("20261231190000_AddOptimisticConcurrencyTokens")]
public sealed partial class AddOptimisticConcurrencyTokens : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // PostgreSQL already maintains xmin for every row; this migration records the EF model change only.
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Forward-only: the xmin system column is owned by PostgreSQL and must never be dropped.
    }
}
