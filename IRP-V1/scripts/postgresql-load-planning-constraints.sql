BEGIN;
INSERT INTO "LoadTypes" ("Name","IsActive","CreatedAtUtc") VALUES ('__CI_CONSTRAINT_LOAD__',TRUE,NOW()) ON CONFLICT ("Name") DO NOTHING;
DO $$ BEGIN
 INSERT INTO "monthly_load_targets" ("jalali_year","jalali_month","load_type","target_tons") VALUES (1599,1,'__CI_CONSTRAINT_LOAD__',1);
 BEGIN INSERT INTO "monthly_load_targets" ("jalali_year","jalali_month","load_type","target_tons") VALUES (1599,1,'__CI_CONSTRAINT_LOAD__',2); RAISE EXCEPTION 'unique constraint missing'; EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN INSERT INTO "monthly_load_targets" ("jalali_year","jalali_month","load_type","target_tons") VALUES (1599,13,'__CI_CONSTRAINT_LOAD__',1); RAISE EXCEPTION 'month constraint missing'; EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN INSERT INTO "monthly_load_targets" ("jalali_year","jalali_month","load_type","target_tons") VALUES (1599,2,'__CI_CONSTRAINT_LOAD__',-1); RAISE EXCEPTION 'nonnegative constraint missing'; EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
ROLLBACK;
