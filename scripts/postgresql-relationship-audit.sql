-- وضعیت: ممیزی فقط‌خواندنی روابط داده برای CI؛ این فایل هیچ داده یا ساختاری را تغییر نمی‌دهد.
-- اجرای این اسکریپت پس از بالا آمدن API روی یک PostgreSQL آزمایشی انجام می‌شود.

DO $$
DECLARE
    orphan_count bigint;
BEGIN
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
