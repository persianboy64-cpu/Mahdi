# TASK: Harden the Arya contractor-management app (data safety first), in gated phases

You are a senior .NET / PostgreSQL engineer working in repo `persianboy64-cpu/Mahdi`.
Reply to the user in Persian. Keep code identifiers in English.

## 1. Context
Stack: .NET 10, ASP.NET Core API (`IRP-V1/src/IRP.Api`), PostgreSQL (only operational DB), web/PWA UI (`IRP.Api/wwwroot`), WinForms + WebView2 desktop (`IRP.Desktop`, runs a local API and local PostgreSQL via `PostgreSqlLocalManager.cs`), `IRP.Updater`, `IRP.OnlineSetup`. 50+ concurrent users expected.

Findings from a static read of branch `feat/kashi-base` on 2026-12-29 (nothing was built or run). VERIFY each one before acting; report any that are wrong or outdated:
- F1 `IRP.Desktop/MainWindow.Startup.cs` sets `IRP_PREVIEW_AUTH_BYPASS=true` and a literal default admin password; LAN mode binds `http://0.0.0.0:5187`.
- F2 No login lockout or rate limiting found.
- F3 No optimistic concurrency tokens found.
- F4 Deletes are hard deletes; no automatic database backup (`pg_dump`) found.
- F5 `IRP.Api/AryaTestDataSeeder.cs` contains `ExecuteDeleteAsync` over data tables, enabled by config `ARYA_TEST_DATA_SEED_ON_START`.
- F6 `IRP.Api/LegacyPostgresSchemaUpgrade.cs` alters schema outside normal migrations.
- F7 Audit entries exist for operations (`OperationAuditEntries`), not evidently for all entities.
- F8 Only one C# test file found (`JalaliMonthRangeTests.cs`); several browser e2e scripts exist.
- F9 Several generations of UI control libraries and very large CSS override layers coexist.

## 2. Hard rules
1. DO NOT re-enable login and DO NOT change `IRP_PREVIEW_AUTH_BYPASS` behavior. The owner disabled login on purpose until the stable release. You may prepare inactive groundwork and must list "re-enable auth" in a release checklist.
2. Because of rule 1, LAN mode currently gives unauthenticated Manager access to anyone who can reach port 5187. In Phase 0, state this once and propose (do not implement without approval) a non-login safeguard, e.g. LAN mode off by default or a firewall IP allow-list.
3. Never run anything destructive against a real database. All experiments use a disposable copy.
4. No schema change before Phase 1 (backup + verified restore) is complete and approved.
5. No force-push, history rewrite, branch deletion, or direct commit to `main` or `feat/kashi-base`. Note that pushes may auto-deploy (`render.yaml`, `autoDeployTrigger: commit`); check this first.
6. One branch and one PR per phase. After each phase STOP and wait for the owner's approval.
7. Do not change UI appearance or finalized modules except where a phase requires it (conflict dialog, backup/restore screen, save status).
8. Keep the Kashi code in the repo; the owner chose to include it.
9. Never claim a build or test passed unless you ran it; paste the command and result. Say clearly what you could not run.

## 3. Phases (priority order)

### Phase 0 — Baseline (no code changes)
- Confirm the authoritative branch with the owner (`main` is far behind `feat/kashi-base`).
- Build and run all existing tests; record the baseline.
- Map: all tables, all write and delete paths, data directory locations, install/update/uninstall flow, PostgreSQL version and settings, every place that can delete or overwrite data.
- Deliver a findings table (confirmed / wrong), a risk ranking, and target RPO/RTO for the owner to approve.

### Phase 1 — Backup and restore (highest priority)
- Automatic `pg_dump -Fc` backups: scheduled, on app start/exit, and before any update, migration, import, bulk delete or restore.
- Continuous WAL archiving with point-in-time recovery.
- Retention (e.g. hourly/daily/weekly), checksums, free-disk checks.
- Copy to a second physical location chosen by the owner; warn persistently if none is configured or the last good backup is stale.
- Encrypt off-machine copies; design a recovery key that survives loss of the machine.
- A backup counts only after an automated test restore into a temporary database passes row-count and integrity checks.
- Restore UI: takes a safety backup first, restores into a new database, validates, then switches.
- Verify `fsync`, `synchronous_commit`, `full_page_writes` are on; enable data checksums safely.

### Phase 2 — Updates that cannot lose data
- Data, WAL, backups and config live outside the install directory; updater, installer and uninstaller never delete them.
- Update sequence: preflight → stop writes → verified backup (abort on failure) → stop services cleanly → install → migrate → health and data checks → resume.
- Migrations: transactional, forward-only, expand/contract; block drop/truncate/lossy type changes unless explicitly approved. Fold F6 into versioned migrations.
- Rollback must handle binary AND schema compatibility. Restoring a pre-update backup must never silently discard writes made after it.
- PostgreSQL major upgrades: tested `pg_upgrade` or dump/restore, old cluster kept until verified.
- F5: the seeder must be impossible to run on a real database (excluded from production builds, plus a hard guard).
- Test: kill process / power-off simulation at every update step; upgrade from older released versions with sample data.

### Phase 3 — Write integrity
- Optimistic concurrency (e.g. PostgreSQL `xmin`) on every editable entity; return 409; UI shows both versions and never silently overwrites.
- Soft delete + recycle bin + restore; block deletion of referenced records.
- Append-only audit (who, when, before, after) for every entity, written in the same transaction.
- Transactions for multi-step writes and imports; idempotency keys so retries never duplicate.
- DB constraints (FK, unique, check); exact decimal types for money and weight.
- Instant save: the UI shows "saved" only after server commit; keep unsaved input as a local draft/outbox that survives crash, refresh, update and network loss.

### Phase 4 — Security (except login, see rule 1)
- Remove literal passwords and secrets; generate per install; protect with Windows DPAPI.
- Local PostgreSQL: random password, least-privilege app role, localhost only.
- Rate limiting and lockout on the server login used by web deployments.
- Ensure the bypass flag can never be active on a hosted deployment.
- Input validation, safe import parsing, CORS and security headers, dependency audit.

### Phase 5 — Tests and CI
- Integration tests on real PostgreSQL: CRUD, permissions middleware, concurrency (50+ parallel users), idempotency, migrations from older versions, backup → restore, interrupted writes and updates.
- CI blocks merge on failure.

### Phase 6 — Maintainability (only after 1–5)
- Propose a plan to converge on one control library and remove dead code and `!important` layers, with visual regression checks.
- List leftover root-level WPF prototype files and stale branches; delete only with approval.

## 4. Report format after each phase
1. What changed (files, reason)
2. Evidence (commands, test results)
3. What was not verified
4. Remaining data-loss risks
5. How to roll back
6. Question: approve next phase?

Start with Phase 0 only.