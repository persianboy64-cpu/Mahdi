-- وضعیت: ممیزی فقط‌خواندنی روابط داده برای CI؛ این فایل هیچ داده یا ساختاری را تغییر نمی‌دهد.
-- اجرای این اسکریپت پس از بالا آمدن API روی یک PostgreSQL آزمایشی انجام می‌شود.

DO $$
DECLARE
    orphan_count bigint;
    foreign_key_exists boolean;
BEGIN
    SELECT EXISTS (
        SELECT 1
          FROM pg_constraint fk
          JOIN pg_class source_table ON source_table.oid = fk.conrelid
          JOIN pg_class target_table ON target_table.oid = fk.confrelid
         WHERE fk.contype = 'f'
           AND source_table.relname = 'ContractorStatusHistories'
           AND target_table.relname = 'Contractors'
           AND pg_get_constraintdef(fk.oid) LIKE '%FOREIGN KEY ("ContractorId")%'
    )
    INTO foreign_key_exists;

    IF NOT foreign_key_exists THEN
        RAISE EXCEPTION 'Required foreign key ContractorStatusHistories.ContractorId -> Contractors.Id is missing';
    END IF;
    IF to_regclass('"Contractors"') IS NULL
       OR to_regclass('"ContractorStatusHistories"') IS NULL
       OR to_regclass('"BaseMappings"') IS NULL
       OR to_regclass('"BaseCategories"') IS NULL THEN
        RAISE EXCEPTION 'Required tables for relationship audit are missing';
    END IF;

    SELECT count(*)
      INTO orphan_count
      FROM "ContractorStatusHistories" h
      LEFT JOIN "Contractors" c ON c."Id" = h."ContractorId"
     WHERE c."Id" IS NULL;

    IF orphan_count > 0 THEN
        RAISE EXCEPTION 'ContractorStatusHistories contains % orphan ContractorId values', orphan_count;
    END IF;

    SELECT count(*)
      INTO orphan_count
      FROM "BaseMappings" m
      LEFT JOIN "BaseCategories" c ON c."Id" = m."BaseCategoryId"
     WHERE m."BaseCategoryId" IS NOT NULL
       AND c."Id" IS NULL;

    IF orphan_count > 0 THEN
        RAISE EXCEPTION 'BaseMappings contains % orphan BaseCategoryId values', orphan_count;
    END IF;
END
$$;

SELECT 'relationship-orphan-audit-passed' AS result;
