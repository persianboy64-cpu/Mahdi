// وضعیت مرحله E: جدول کلیدهای idempotency و پاسخ درخواست؛ Down عمداً forward-only است تا سوابق حذف نشوند.
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace IRP.Api.Migrations;

public sealed partial class AddIdempotencyRecords : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "IdempotencyRecords",
            columns: table => new
            {
                Id = table.Column<long>(type: "bigint", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                UserName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                Key = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                Method = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                Path = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: false),
                RequestHash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                StatusCode = table.Column<int>(type: "integer", nullable: false),
                ResponseJson = table.Column<string>(type: "text", nullable: true),
                ContentType = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: true),
                CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_IdempotencyRecords", x => x.Id));

        migrationBuilder.CreateIndex(
            name: "IX_IdempotencyRecords_UserName_Key",
            table: "IdempotencyRecords",
            columns: new[] { "UserName", "Key" },
            unique: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Forward-only: retain idempotency history.
    }
}
