// وضعیت: تشخیص و پذیرش ایمن پایگاه PostgreSQL قدیمی در EF Core؛ تغییر این بخش نیازمند تأیید است.
using System.Data;
using System.Data.Common;
using Microsoft.EntityFrameworkCore;

namespace IRP.Api;

public static class PostgreSqlMigrationBootstrap
{
    public const string InitialMigrationId = "20261222155518_InitialPostgresSchema";

    public static async Task<bool> IsLegacySchemaAsync(IrpDb db, CancellationToken cancellationToken = default)
    {
        var connection = db.Database.GetDbConnection();
        var openedHere = connection.State != ConnectionState.Open;
        if (openedHere) await connection.OpenAsync(cancellationToken);

        try
        {
            var anyApplicationTable = await ScalarBooleanAsync(connection, """
                SELECT EXISTS (
                    SELECT 1
                    FROM information_schema.tables
                    WHERE table_schema = 'public'
                      AND table_type = 'BASE TABLE'
                      AND table_name IN (
                        'BaseCategories','BaseMappings','CompanySettings','Contractors',
                        'ContractorStatusHistories','Devices','FinancialTransactions',
                        'FuelOperations','FuelPurchases','FuelTypes','HourOperations',
                        'OperationAuditEntries','Pellas','Rates','RawScaleRecords',
                        'Users','WeightOperations'
                      )
                );
                """, cancellationToken);

            var coreTableCount = await ScalarInt64Async(connection, """
                SELECT count(*)
                FROM information_schema.tables
                WHERE table_schema = 'public'
                  AND table_type = 'BASE TABLE'
                  AND table_name IN (
                    'Contractors','Devices','WeightOperations','HourOperations','FuelOperations','Users'
                  );
                """, cancellationToken);

            var historyExists = await ScalarBooleanAsync(connection,
                """SELECT to_regclass('public."__EFMigrationsHistory"') IS NOT NULL;""",
                cancellationToken);

            if (historyExists)
            {
                var historyCount = await ScalarInt64Async(connection,
                    """SELECT count(*) FROM "__EFMigrationsHistory";""",
                    cancellationToken);
                var baselineApplied = await ScalarBooleanAsync(connection,
                    $"""SELECT EXISTS (SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '{InitialMigrationId}');""",
                    cancellationToken);

                if (baselineApplied) return false;
                if (historyCount > 0)
                    throw new InvalidOperationException(
                        "پایگاه PostgreSQL دارای تاریخچه Migration ناشناخته است و پذیرش خودکار آن ایمن نیست.");
            }

            if (coreTableCount == 6) return true;
            if (anyApplicationTable)
                throw new InvalidOperationException(
                    "ساختار PostgreSQL ناقص است؛ به‌دلیل وجود جداول ناقص، Migration خودکار متوقف شد.");

            return false;
        }
        finally
        {
            if (openedHere) await connection.CloseAsync();
        }
    }

    public static async Task AdoptInitialMigrationAsync(IrpDb db, CancellationToken cancellationToken = default)
    {
        var connection = db.Database.GetDbConnection();
        var openedHere = connection.State != ConnectionState.Open;
        if (openedHere) await connection.OpenAsync(cancellationToken);

        try
        {
            var coreTableCount = await ScalarInt64Async(connection, """
                SELECT count(*)
                FROM information_schema.tables
                WHERE table_schema = 'public'
                  AND table_type = 'BASE TABLE'
                  AND table_name IN (
                    'Contractors','Devices','WeightOperations','HourOperations','FuelOperations','Users'
                  );
                """, cancellationToken);

            if (coreTableCount != 6)
                throw new InvalidOperationException(
                    $"پذیرش خط پایه Schema قدیمی متوقف شد؛ ۶ جدول اصلی لازم است اما {coreTableCount} جدول پیدا شد.");

            var contractorHistoryExists = await ScalarBooleanAsync(connection,
                """SELECT to_regclass('public."ContractorStatusHistories"') IS NOT NULL;""",
                cancellationToken);
            if (contractorHistoryExists)
            {
                await EnsureForeignKeyAsync(
                    connection,
                    "ContractorStatusHistories",
                    "Contractors",
                    "ContractorId",
                    "FK_ContractorStatusHistories_Contractors_ContractorId",
                    "CASCADE",
                    cancellationToken);
            }

            await EnsureForeignKeyAsync(
                connection,
                "Devices",
                "Contractors",
                "ContractorId",
                "FK_Devices_Contractors_ContractorId",
                "NO ACTION",
                cancellationToken);

            await ExecuteAsync(connection, """
                CREATE TABLE IF NOT EXISTS "__EFMigrationsHistory" (
                    "MigrationId" character varying(150) NOT NULL,
                    "ProductVersion" character varying(32) NOT NULL,
                    CONSTRAINT "PK___EFMigrationsHistory" PRIMARY KEY ("MigrationId")
                );
                """, cancellationToken);

            await ExecuteAsync(connection, $"""
                INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
                VALUES ('{InitialMigrationId}', '10.0.0')
                ON CONFLICT ("MigrationId") DO NOTHING;
                """, cancellationToken);
        }
        finally
        {
            if (openedHere) await connection.CloseAsync();
        }
    }

    private static async Task EnsureForeignKeyAsync(
        DbConnection connection,
        string sourceTable,
        string targetTable,
        string column,
        string constraintName,
        string deleteAction,
        CancellationToken cancellationToken)
    {
        await using var check = connection.CreateCommand();
        check.CommandText = """
            SELECT EXISTS (
                SELECT 1
                FROM pg_constraint fk
                WHERE fk.contype = 'f'
                  AND fk.conrelid = to_regclass(@source_table)
                  AND fk.confrelid = to_regclass(@target_table)
                  AND pg_get_constraintdef(fk.oid) LIKE @column_pattern
            );
            """;
        AddParameter(check, "@source_table", $"public.\"{sourceTable}\"");
        AddParameter(check, "@target_table", $"public.\"{targetTable}\"");
        AddParameter(check, "@column_pattern", $"%FOREIGN KEY (\"{column}\")%");
        var exists = Convert.ToBoolean(await check.ExecuteScalarAsync(cancellationToken));
        if (exists) return;

        await using var orphanCheck = connection.CreateCommand();
        orphanCheck.CommandText = $"""
            SELECT count(*)
            FROM "{sourceTable}" source
            LEFT JOIN "{targetTable}" target ON target."Id" = source."{column}"
            WHERE source."{column}" IS NOT NULL AND target."Id" IS NULL;
            """;
        var orphanCount = Convert.ToInt64(await orphanCheck.ExecuteScalarAsync(cancellationToken));
        if (orphanCount > 0)
            throw new InvalidOperationException(
                $"پذیرش Migration پایه متوقف شد؛ جدول {sourceTable} دارای {orphanCount} شناسه یتیم در ستون {column} است.");

        await using var addConstraint = connection.CreateCommand();
        addConstraint.CommandText = $"""
            ALTER TABLE "{sourceTable}"
            ADD CONSTRAINT "{constraintName}"
            FOREIGN KEY ("{column}") REFERENCES "{targetTable}" ("Id")
            ON DELETE {deleteAction};
            """;
        await addConstraint.ExecuteNonQueryAsync(cancellationToken);
    }

    private static async Task<bool> ScalarBooleanAsync(
        DbConnection connection, string sql, CancellationToken cancellationToken)
    {
        await using var command = connection.CreateCommand();
        command.CommandText = sql;
        return Convert.ToBoolean(await command.ExecuteScalarAsync(cancellationToken));
    }

    private static async Task<long> ScalarInt64Async(
        DbConnection connection, string sql, CancellationToken cancellationToken)
    {
        await using var command = connection.CreateCommand();
        command.CommandText = sql;
        return Convert.ToInt64(await command.ExecuteScalarAsync(cancellationToken));
    }

    private static async Task ExecuteAsync(
        DbConnection connection, string sql, CancellationToken cancellationToken)
    {
        await using var command = connection.CreateCommand();
        command.CommandText = sql;
        await command.ExecuteNonQueryAsync(cancellationToken);
    }

    private static void AddParameter(DbCommand command, string name, object value)
    {
        var parameter = command.CreateParameter();
        parameter.ParameterName = name;
        parameter.Value = value;
        command.Parameters.Add(parameter);
    }
}
