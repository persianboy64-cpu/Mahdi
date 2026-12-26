using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using IRP.Api;
#nullable disable
namespace IRP.Api.Migrations;
[DbContext(typeof(IrpDb))]
[Migration("20261225210000_AddLoadPlanningAndFleetMetrics")]
public sealed partial class AddLoadPlanningAndFleetMetrics : Migration
{
 // Existing CargoType values are canonicalized in-place; operational rows are never removed.
 protected override void Up(MigrationBuilder m)
 {
  m.CreateTable(name:"LoadTypes",columns:t=>new { Id=t.Column<int>(type:"integer",nullable:false).Annotation("Npgsql:ValueGenerationStrategy",Npgsql.EntityFrameworkCore.PostgreSQL.Metadata.NpgsqlValueGenerationStrategy.IdentityByDefaultColumn), Name=t.Column<string>(type:"character varying(120)",maxLength:120,nullable:false), IsActive=t.Column<bool>(type:"boolean",nullable:false), CreatedAtUtc=t.Column<DateTime>(type:"timestamp with time zone",nullable:false)},constraints:t=>{t.PrimaryKey("PK_LoadTypes",x=>x.Id);t.UniqueConstraint("AK_LoadTypes_Name",x=>x.Name);});
  m.CreateTable(name:"monthly_load_targets",columns:t=>new { jalali_year=t.Column<int>(type:"integer",nullable:false), jalali_month=t.Column<int>(type:"integer",nullable:false), load_type=t.Column<string>(type:"character varying(120)",maxLength:120,nullable:false), target_tons=t.Column<decimal>(type:"numeric(18,3)",precision:18,scale:3,nullable:false)},constraints:t=>{t.PrimaryKey("PK_monthly_load_targets",x=>new{x.jalali_year,x.jalali_month,x.load_type});t.CheckConstraint("CK_monthly_load_targets_jalali_month","\"jalali_month\" BETWEEN 1 AND 12");t.CheckConstraint("CK_monthly_load_targets_target_tons","\"target_tons\" >= 0");t.ForeignKey("FK_monthly_load_targets_LoadTypes_load_type",x=>x.load_type,"LoadTypes","Name",onDelete:ReferentialAction.Restrict);});
  m.CreateIndex(name:"IX_monthly_load_targets_load_type",table:"monthly_load_targets",column:"load_type");
  m.Sql("""UPDATE "WeightOperations" SET "CargoType"=trim("WorkGroup") WHERE trim(coalesce("CargoType",''))='' AND trim(coalesce("WorkGroup",''))<>''; INSERT INTO "LoadTypes" ("Name","IsActive","CreatedAtUtc") SELECT MIN(value),TRUE,NOW() FROM (SELECT NULLIF(regexp_replace(trim(replace(replace("CargoType",'ي','ی'),'ك','ک')),'[[:space:]]+',' ','g'),'') AS value FROM "WeightOperations" UNION ALL SELECT NULLIF(regexp_replace(trim(replace(replace("CargoType",'ي','ی'),'ك','ک')),'[[:space:]]+',' ','g'),'') FROM "RawScaleRecords" UNION ALL SELECT NULLIF(regexp_replace(trim(replace(replace("CargoType",'ي','ی'),'ك','ک')),'[[:space:]]+',' ','g'),'') FROM "BaseMappings") source WHERE value IS NOT NULL GROUP BY lower(value) ON CONFLICT ("Name") DO NOTHING; UPDATE "WeightOperations" w SET "CargoType"=lt."Name" FROM "LoadTypes" lt WHERE lower(regexp_replace(trim(replace(replace(w."CargoType",'ي','ی'),'ك','ک')),'[[:space:]]+',' ','g'))=lower(lt."Name"); UPDATE "RawScaleRecords" w SET "CargoType"=lt."Name" FROM "LoadTypes" lt WHERE lower(regexp_replace(trim(replace(replace(w."CargoType",'ي','ی'),'ك','ک')),'[[:space:]]+',' ','g'))=lower(lt."Name"); UPDATE "BaseMappings" w SET "CargoType"=lt."Name" FROM "LoadTypes" lt WHERE lower(regexp_replace(trim(replace(replace(w."CargoType",'ي','ی'),'ك','ک')),'[[:space:]]+',' ','g'))=lower(lt."Name");""" );
 }
 protected override void Down(MigrationBuilder m) { m.DropTable("monthly_load_targets"); m.DropTable("LoadTypes"); }
}
