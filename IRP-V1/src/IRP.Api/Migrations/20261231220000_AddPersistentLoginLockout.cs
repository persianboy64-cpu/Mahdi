// وضعیت مرحله E: افزودن وضعیت قفل ورود پایدار به کاربران؛ داده‌های قبلی با شمارنده صفر حفظ می‌شوند.
using IRP.Api;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace IRP.Api.Migrations;

[DbContext(typeof(IrpDb))]
[Migration("20261231220000_AddPersistentLoginLockout")]
public sealed class AddPersistentLoginLockout : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<int>(
            name: "FailedLoginAttempts",
            table: "Users",
            type: "integer",
            nullable: false,
            defaultValue: 0);

        migrationBuilder.AddColumn<DateTime>(
            name: "LockoutUntilUtc",
            table: "Users",
            type: "timestamp with time zone",
            nullable: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Forward-only: retain login protection columns.
    }
}
