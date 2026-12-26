// وضعیت: مهاجرت مستقل ایندکس‌های گردش سوخت برای محاسبه سریع موجودی تجمعی؛ فقط ایندکس اضافه می‌کند.
using IRP.Api;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace IRP.Api.Migrations;

[DbContext(typeof(IrpDb))]
[Migration("20261224160000_OptimizeFuelBalanceIndexes")]
public partial class OptimizeFuelBalanceIndexes : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateIndex(
            name: "IX_FuelOperations_FuelType_OperationDate",
            table: "FuelOperations",
            columns: new[] { "FuelType", "OperationDate" });

        migrationBuilder.CreateIndex(
            name: "IX_FuelPurchases_FuelType_OperationDate",
            table: "FuelPurchases",
            columns: new[] { "FuelType", "OperationDate" });
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropIndex(
            name: "IX_FuelOperations_FuelType_OperationDate",
            table: "FuelOperations");

        migrationBuilder.DropIndex(
            name: "IX_FuelPurchases_FuelType_OperationDate",
            table: "FuelPurchases");
    }
}
