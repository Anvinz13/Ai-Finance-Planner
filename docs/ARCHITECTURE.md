# Architecture

AI Finance Planner is an offline-first Progressive Web App (PWA) backed by an ASP.NET Core (.NET 10) Minimal API and SQLite.

## System Overview

```text
Browser (React 19 + Vite PWA)
  ├── IndexedDB ("ai-finance-planner-db", v3)
  │     ├── Entity stores (settings, paydayCycles, spendEntries, bills, ...)
  │     └── syncOutbox + syncMeta
  ├── syncService.ts  <── GET/POST /api/sync ──>  ASP.NET Core Minimal API
  └── pushService.ts  <── /api/push/*        ──>  SQLite (finance_planner.db)
                                                    └── DueBillNotificationWorker (hourly)
```

## Frontend (`frontend/`)

- **App Shell ([App.tsx](file:///d:/Anvin%20Important%20files/Projects%20&%20Development/Tools/AI%20Finance%20Planner/frontend/src/App.tsx))**: Manages navigation across 13 views (`home`, `food`, `spend`, `petrol`, `bills`, `needs`, `split`, `goals`, `coach`, `daily`, `charts`, `report`, `settings`), theme switching, command palette (`CommandPalette.tsx`), confirmation dialogs, and toasts. Heavy screens and `PaydayWizard` are lazy-loaded via `React.lazy`.
- **Local Storage ([localDb.ts](file:///d:/Anvin%20Important%20files/Projects%20&%20Development/Tools/AI%20Finance%20Planner/frontend/src/db/localDb.ts))**: Uses IndexedDB (`ai-finance-planner-db`, version `3`) with 13 object stores: `settings`, `paydayCycles`, `spendEntries`, `bills`, `savingGoals`, `dailyLimitOverrides`, `foodMenuItems`, `foodBills`, `petrolExpenses`, `expenseSplits`, `spendTemplates`, `syncOutbox`, and `syncMeta`.
- **Sync ([syncService.ts](file:///d:/Anvin%20Important%20files/Projects%20&%20Development/Tools/AI%20Finance%20Planner/frontend/src/db/syncService.ts))**: Deduplicates concurrent sync calls (`inFlightSync`). When online, it pushes queued `syncOutbox` items to `POST /api/sync`, clears the outbox, and pulls server changes from `GET /api/sync?since=...`.
- **Domain Logic ([finance.ts](file:///d:/Anvin%20Important%20files/Projects%20&%20Development/Tools/AI%20Finance%20Planner/frontend/src/domain/finance.ts))**: Mirrors payday cycle, bill due-date, and split-participant calculations on the client for instant offline feedback.

## Backend (`backend/AiFinancePlanner.Api/`)

- **Database ([AppDbContext.cs](file:///d:/Anvin%20Important%20files/Projects%20&%20Development/Tools/AI%20Finance%20Planner/backend/AiFinancePlanner.Api/Data/AppDbContext.cs))**: EF Core + SQLite (`finance_planner.db`). On startup, [Program.cs](file:///d:/Anvin%20Important%20files/Projects%20&%20Development/Tools/AI%20Finance%20Planner/backend/AiFinancePlanner.Api/Program.cs) calls `db.Database.EnsureCreated()` followed by `EnsureSchemaUpToDate(db)` to add new columns (`Settings.FoodBudgetMinor`, `Bills.Kind`, `ExpenseSplits.Bucket`) and V2 tables (`FoodMenuItems`, `FoodBills`, `PetrolExpenses`, `ExpenseSplits`, `SpendTemplates`, `PushSubscriptions`, `PushVapidConfigs`) without dropping existing local SQLite data.
- **Conflict Resolution ([SyncEndpoints.cs](file:///d:/Anvin%20Important%20files/Projects%20&%20Development/Tools/AI%20Finance%20Planner/backend/AiFinancePlanner.Api/Endpoints/SyncEndpoints.cs))**: `POST /api/sync` performs last-write-wins upserts by `Id` comparing `UpdatedAtUtc >= existing.UpdatedAtUtc`. Deletions use soft-delete (`IsDeleted`) flags so tombstones sync across devices.
- **Split Settlement ([SplitEndpoints.cs](file:///d:/Anvin%20Important%20files/Projects%20&%20Development/Tools/AI%20Finance%20Planner/backend/AiFinancePlanner.Api/Endpoints/SplitEndpoints.cs))**: `POST /api/splits/{id}/settle` updates participant `PaidMinor` / `IsPaid` inside `ParticipantsJson` and creates a corresponding `SpendEntry` dated to `split.SplitDate` so settling a prior-month split attributes the expense to that month.
- **Web Push ([PushEndpoints.cs](file:///d:/Anvin%20Important%20files/Projects%20&%20Development/Tools/AI%20Finance%20Planner/backend/AiFinancePlanner.Api/Endpoints/PushEndpoints.cs), [DueBillNotificationWorker.cs](file:///d:/Anvin%20Important%20files/Projects%20&%20Development/Tools/AI%20Finance%20Planner/backend/AiFinancePlanner.Api/Services/DueBillNotificationWorker.cs))**: Generates and persists VAPID keys in `PushVapidConfigs` and runs an hourly background worker (15-second initial delay) to notify active mobile subscriptions (`IsMobile = true`) of upcoming due bills.
- **CORS**: Configured in `Program.cs` with `AllowAnyOrigin().AllowAnyMethod().AllowAnyHeader()` for local/LAN development.
