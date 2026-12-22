using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace IRP.Api.Migrations
{
    /// <inheritdoc />
    public partial class PostgreSqlModelUpdate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<decimal>(
                name: "Weight",
                table: "RawScaleRecords",
                type: "numeric(18,3)",
                precision: 18,
                scale: 3,
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "numeric");

            migrationBuilder.AlterColumn<decimal>(
                name: "BreakHours",
                table: "HourOperations",
                type: "numeric(10,2)",
                precision: 10,
                scale: 2,
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "numeric");

            migrationBuilder.AlterColumn<decimal>(
                name: "RetentionPercent",
                table: "CompanySettings",
                type: "numeric(5,2)",
                precision: 5,
                scale: 2,
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "numeric");

            migrationBuilder.CreateIndex(
                name: "IX_BaseMappings_BaseCategoryId",
                table: "BaseMappings",
                column: "BaseCategoryId");

            migrationBuilder.AddForeignKey(
                name: "FK_BaseMappings_BaseCategories_BaseCategoryId",
                table: "BaseMappings",
                column: "BaseCategoryId",
                principalTable: "BaseCategories",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_BaseMappings_BaseCategories_BaseCategoryId",
                table: "BaseMappings");

            migrationBuilder.DropIndex(
                name: "IX_BaseMappings_BaseCategoryId",
                table: "BaseMappings");

            migrationBuilder.AlterColumn<decimal>(
                name: "Weight",
                table: "RawScaleRecords",
                type: "numeric",
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "numeric(18,3)",
                oldPrecision: 18,
                oldScale: 3);

            migrationBuilder.AlterColumn<decimal>(
                name: "BreakHours",
                table: "HourOperations",
                type: "numeric",
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "numeric(10,2)",
                oldPrecision: 10,
                oldScale: 2);

            migrationBuilder.AlterColumn<decimal>(
                name: "RetentionPercent",
                table: "CompanySettings",
                type: "numeric",
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "numeric(5,2)",
                oldPrecision: 5,
                oldScale: 2);
        }
    }
}
