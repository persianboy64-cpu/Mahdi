// وضعیت مرحله E: افزودن ستون‌های حذف نرم و فهرست یکتاهای فعال؛ حذف داده‌ای انجام نمی‌شود و Down عمداً forward-only است.
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace IRP.Api.Migrations;

public sealed partial class AddSoftDeleteSupport : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        AddSoftDeleteColumns(migrationBuilder, "Contractors");
        AddSoftDeleteColumns(migrationBuilder, "Devices");
        AddSoftDeleteColumns(migrationBuilder, "Rates");
        AddSoftDeleteColumns(migrationBuilder, "WeightOperations");
        AddSoftDeleteColumns(migrationBuilder, "HourOperations");
        AddSoftDeleteColumns(migrationBuilder, "FuelOperations");
        AddSoftDeleteColumns(migrationBuilder, "FuelPurchases");
        AddSoftDeleteColumns(migrationBuilder, "FinancialTransactions");
        AddSoftDeleteColumns(migrationBuilder, "BaseMappings");

        migrationBuilder.DropIndex(name: "IX_Contractors_Name", table: "Contractors");
        migrationBuilder.CreateIndex(name: "IX_Contractors_Name", table: "Contractors", column: "Name", unique: true, filter: "\"IsDeleted\" = false");

        migrationBuilder.DropIndex(name: "IX_Devices_Code", table: "Devices");
        migrationBuilder.CreateIndex(name: "IX_Devices_Code", table: "Devices", column: "Code", unique: true, filter: "\"IsDeleted\" = false");
        migrationBuilder.DropIndex(name: "IX_Devices_LicensePlateNormalized", table: "Devices");
        migrationBuilder.CreateIndex(name: "IX_Devices_LicensePlateNormalized", table: "Devices", column: "LicensePlateNormalized", unique: true, filter: "\"LicensePlateNormalized\" IS NOT NULL AND \"IsDeleted\" = false");

        migrationBuilder.DropIndex(name: "IX_BaseMappings_MatchKey", table: "BaseMappings");
        migrationBuilder.CreateIndex(name: "IX_BaseMappings_MatchKey", table: "BaseMappings", column: "MatchKey", unique: true, filter: "\"IsDeleted\" = false");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Forward-only: retain deleted records and the filtered unique indexes; no data or schema is removed.
    }

    private static void AddSoftDeleteColumns(MigrationBuilder migrationBuilder, string table)
    {
        migrationBuilder.AddColumn<bool>(
            name: "IsDeleted", table: table, type: "boolean", nullable: false, defaultValue: false);
        migrationBuilder.AddColumn<DateTime>(
            name: "DeletedAtUtc", table: table, type: "timestamp with time zone", nullable: true);
        migrationBuilder.AddColumn<string>(
            name: "DeletedBy", table: table, type: "character varying(256)", maxLength: 256, nullable: true);
    }
}
