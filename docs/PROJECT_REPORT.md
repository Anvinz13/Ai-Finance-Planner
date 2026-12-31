# Project Status Report: AI Finance Planner (V2)

**Date:** 2026-12-31  
**Type:** Technical & Status Report  
**Audience:** Project Owner / Engineering  

## Summary

AI Finance Planner V2 is feature-complete for local single-user personal finance tracking, offline-first IndexedDB sync, expense splitting, and mobile Web Push bill reminders. All 13 backend unit tests pass and the React + TypeScript frontend compiles cleanly with zero TypeScript or Vite bundling errors. Before any public or multi-user deployment, three operational items need attention: a high-severity NuGet advisory (`NU1903` on `Microsoft.OpenApi 2.0.0`), the lack of authentication/tenant isolation, and a Windows `npm run build` failure when the repo path contains `&`.

## Implemented Scope

- **Frontend (React 19, TypeScript, Vite PWA):**
  - 13 routed views (`home`, `food`, `spend`, `petrol`, `bills`, `needs`, `split`, `goals`, `coach`, `daily`, `charts`, `report`, `settings`) with lazy-loaded screens.
  - IndexedDB v3 persistence (`ai-finance-planner-db`) across 11 domain stores plus `syncOutbox` and `syncMeta`.
  - Command palette, Payday Wizard, Light/Dark/System themes, and PWA service worker (`sw.js`).
- **Backend (ASP.NET Core .NET 10 + EF Core SQLite):**
  - Minimal API endpoints for health/sync (`/api/health`, `/api/sync`), split settlement (`/api/splits/last-month`, `/api/splits/{id}/settle`), and Web Push (`/api/push/*`).
  - `FinanceCalculator` domain logic for 50/30/20 payday splits and dynamic daily limits with overspend carryover.
  - `DueBillNotificationWorker` background service running hourly to send VAPID Web Push reminders to subscribed mobile PWAs.

## Verification Results (2026-12-31)

| Check | Command | Outcome | Details |
| --- | --- | --- | --- |
| Backend unit tests | `dotnet test backend/AiFinancePlanner.slnx` | Passed | 13/13 passed in 160 ms (`FinanceCalculatorTests` + `UnitTest1`). |
| Frontend typecheck | `node .\node_modules\typescript\bin\tsc --noEmit` | Passed | 0 errors. |
| Frontend production build | `node .\node_modules\vite\bin\vite.js build` | Passed | 39 modules transformed; `dist/` built in 302 ms. |
| `npm run build` via `cmd.exe` | `npm run build` | Failed | Fails when workspace path contains `&` (`Projects & Development`). |

## Risks & Open Issues

1. **NuGet vulnerability warning (`NU1903`):** `Microsoft.AspNetCore.OpenApi 10.0.10` transitively pulls `Microsoft.OpenApi 2.0.0` (GHSA-v5pm-xwqc-g5wc).
2. **Schema management:** `Program.cs` uses `EnsureCreated()` plus manual `ALTER TABLE` / `CREATE TABLE IF NOT EXISTS` SQL instead of EF Core Migrations, which will become harder to evolve as the schema grows.
3. **Security posture (single-user local assumption):** Endpoints have no authentication/authorization and CORS is set to `AllowAnyOrigin()`. Safe for localhost/private LAN use only.
4. **Test coverage gap:** Only `FinanceCalculator` has automated tests (13 tests); `SyncEndpoints`, `SplitEndpoints`, `PushEndpoints`, and frontend components have no automated tests yet.
5. **Windows path limitation:** `npm run build` fails under `cmd.exe` when the directory path includes `&`.

## Next Steps

| Action | Owner | Target |
| --- | --- | --- |
| Upgrade `Microsoft.AspNetCore.OpenApi` / pin patched `Microsoft.OpenApi` when available | Backend | Next maintenance pass |
| Add integration tests for `/api/sync` and `/api/splits/{id}/settle` using in-memory SQLite | Backend | Next sprint |
| Adopt EF Core Migrations before the next schema change | Backend | Next schema change |
| Add authentication and restrict CORS origins before any hosted deployment | Backend | Before public hosting |

---
*Assumptions: Report reflects repository state at commit `8d1b552` and local test/build runs executed on Windows 11 with .NET 10 SDK and Node.js v22.16.0.*
