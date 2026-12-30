# MISSION: Fix all known problems of the Arya app in one continuous run

You are a senior .NET 10 / PostgreSQL / web-components engineer with write access to `persianboy64-cpu/Mahdi`.
Talk to the owner in Persian. Work through ALL workstreams in order without pausing for confirmation, except at the STOP points in section 2.

## 1. Facts observed on 2026-12-30 (re-verify each; report any that changed)
- Windows releases are published ONLY from `main` (`.github/workflows/arya-windows.yml`, job `publish-versioned-release`). `feat/kashi-base` holds newer code.
- `main` downloads Kashi at build time, pinned to `Sepantapouya/Kashi@37fc47f9` (2.44.0). `feat/kashi-base` vendors the same commit in `third_party/kashi`. Upstream latest was 2.46.0.
- `main` lacks the style-scoping fixes (around commit `295e719e` on `feat/kashi-base`) in `wwwroot/css/arya-app.css` and `arya-app-overrides.css`; app form styles leak into Kashi internals (double boxes in dropdowns, broken calendar).
- Those CSS files changed without bumping `?v=` or `CACHE_NAME` (`arya-shell-v150`); the service worker is cache-first, so installed apps can keep old files.
- Even with the fixes: the calendar header truncates the year, the selected day is squeezed, and an untouched date field already shows the "required" error.
- UI controls: `wwwroot/arya/*` wraps Kashi. The owner also says customized copies of Kashi code exist in a separate module: locate it; if not found, ask (do not guess).
- Desktop sets `IRP_PREVIEW_AUTH_BYPASS=true` and a literal default admin password; LAN mode binds `0.0.0.0:5187`.
- No optimistic concurrency, no automatic DB backup, no login lockout found; hard deletes; `AryaTestDataSeeder.cs` can delete all data tables; `LegacyPostgresSchemaUpgrade.cs` changes schema outside migrations; very little server-side testing.

## 2. Hard rules
1. Login is disabled ON PURPOSE until the stable release. Do NOT re-enable it or change the bypass. Note once that LAN mode is therefore open to the whole network, and keep LAN off by default only if the owner agrees.
2. Data safety beats speed. Never run destructive operations on real data. No schema change until backup + automated test restore work.
3. Work on branch `fix/all-issues` created from the authoritative branch (compare `main` and `feat/kashi-base`; combine without losing either side). No force-push, history rewrite or branch deletion.
4. STOP and ask before: merging or pushing to `main` (this publishes a release), deleting files or branches, any irreversible data step.
5. Never claim something passed unless you ran it. Show command and result. List what you could not run.
6. Never edit files inside `third_party/kashi`; customizations live outside it.

## 3. Workstreams (execute in this order; commit separately)

### A. Control display (urgent)
- Port the style-scoping fixes; audit ALL global selectors (input, select, button, textarea) so none reach Kashi internals, including popups appended outside `.arya-kashi-scope`.
- Fix calendar header truncation and selected-day squeeze; show validation only after interaction or submit.
- Replace text-glyph icons (▦ ◷) with minimal SVG icons matching the controls; clock button on the right.
- Bump every changed asset's `?v=` and `CACHE_NAME`; make versioning automatic (content hash) so this cannot recur.

### B. Required control behavior (keep what already works)
- Date: `1` → day 1 of current Persian month/year; `1/1` → month 1 day 1 of current year (month/day). Separate month and year selection as grids, not dropdown lists.
- Time: `1` → 01:00:00, `1.1` → 01:01:00, `1.1.1` → 01:01:01; picker suited to touch or mouse.
- Dropdown/listbox: `+` and `×` inside the control; inline edit/delete in the list, saved through the API to PostgreSQL; icons only when the action is allowed; list opens only when the control is active.

### C. Kashi updates that reach releases
- One source of truth for the Kashi version, used by every build (including `main`).
- Scheduled workflow on the default branch: detect a new `@kashi-ui/elements@*` tag → update → build → run tests → open a PR. Never auto-merge. Fail if vendored source has local changes.
- Customized copies: manifest (local file, upstream path, base commit) + three-way `git merge-file`; on conflict leave the local file untouched and report it in the PR.

### D. Data protection
- `pg_dump` backups: scheduled, and before every update, migration, import or bulk delete; retention; second physical location; encrypted off-machine copies; WAL archiving / point-in-time recovery.
- A backup counts only after an automated restore into a temporary database passes checks. Add a restore screen that takes a safety backup first.
- Update flow: stop writes → verified backup (abort on failure) → install → migrate → verify. Data lives outside the install folder; uninstall keeps it. Migrations are forward-only and non-destructive.
- Make the test seeder impossible to run on real data; move legacy schema upgrade into versioned migrations.

### E. Write integrity and security (except desktop login)
- Concurrency token on editable entities with 409 and a conflict dialog; soft delete with restore; audit for all entities; transactions; idempotency keys; show "saved" only after commit; keep unsaved input as a local draft.
- Remove literal passwords/secrets (DPAPI, per-install random); local PostgreSQL on localhost with least privilege; rate limit and lockout for server login; bypass flag can never be active on hosted deployments.

### F. Tests
- Browser tests for every control behavior in A and B, with screenshots, run against the real built assets and with the service worker enabled for an upgrade-from-old-cache test.
- PostgreSQL integration tests: concurrency (50+ users), backup → restore, migration from released versions, interrupted update.
- CI must block merge on failure. Verify on Windows with WebView2 (CI runner), not only Linux.

## 4. Final report (Persian)
Table: item | status (done / partial / not done) | evidence. Then: remaining data-loss risks, rollback steps, and ONE approval question for merging to `main`.