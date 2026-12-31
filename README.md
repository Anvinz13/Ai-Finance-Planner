# AI Finance Planner

An offline-first personal finance planner built with a React 19 + TypeScript + Vite PWA frontend and an ASP.NET Core (.NET 10) + EF Core SQLite sync backend.

## What It Does

- **Today's Overview & 5-Minute Payday Wizard**: Tracks the active payday cycle, 50/30/20 (or custom) budget buckets, and dynamic daily spending limits with yesterday-overspend carryover.
- **Spend Log & Templates**: Records Needs/Wants expenses with reusable quick templates (`SpendTemplates`) stored locally in IndexedDB.
- **Daily Spend Analytics**: Inspects spending by selected date with daily breakdown analytics.
- **Food Budget & Food Bills**: Manages a personal food menu (`FoodMenuItems`) and itemized food bills (`FoodBills`) linked to spend entries.
- **Petrol Tracker**: Logs fuel expenses (`PetrolExpenses`) including liters, price per liter, odometer km, station, and vehicle.
- **Bills & Needs**: Tracks recurring bills and due dates (`Bills` with `Bill`/`Need` kind).
- **Expense Splits**: Splits expenses among participants (`ExpenseSplits`), tracks partial/full settlements (`POST /api/splits/{id}/settle`), and surfaces unpaid splits from the previous month (`GET /api/splits/last-month`).
- **Saving Goals**: Tracks progress toward personal saving targets (`SavingGoals`).
- **Money Coach, Charts & Monthly Report**: Provides coaching insights, interactive charts, and monthly financial summaries.
- **Offline-First Sync & Mobile Web Push**: Persists all records in browser IndexedDB (`ai-finance-planner-db`) with an outbox queue (`syncOutbox`) that syncs via `GET /api/sync` and `POST /api/sync`, plus optional VAPID Web Push reminders for upcoming due bills on mobile PWAs.
- **Command Palette & Themes**: Keyboard-accessible command palette (`CommandPalette`) and Light/Dark/System theme support.

## Requirements

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js](https://nodejs.org/) (v20+ recommended; verified on v22.16.0) and `npm`

## Setup

### 1. Run the Backend (`AiFinancePlanner.Api`)

1. Open a terminal in the repository root.
2. Start the API:

```bash
dotnet run --project backend/AiFinancePlanner.Api/AiFinancePlanner.Api.csproj
```

3. By default, the API listens on `http://localhost:5288` (HTTP) and `https://localhost:7108` (HTTPS). On startup, EF Core creates `finance_planner.db` and `EnsureSchemaUpToDate` adds any missing columns or tables automatically.
4. Verify the API is running by opening `http://localhost:5288/api/health`. You should see JSON containing `"status":"ok"`.

### 2. Run the Frontend

1. Open a second terminal in `frontend/`:

```bash
cd frontend
```

2. Install dependencies:

```bash
npm install
```

3. Start the Vite development server:

```bash
npm run dev
```

4. Open the local URL printed by Vite in your browser.

## Configuration

### Backend (`backend/AiFinancePlanner.Api/appsettings.json`)

| Setting | Default | Description |
| --- | --- | --- |
| `ConnectionStrings:DefaultConnection` | `Data Source=finance_planner.db` | SQLite database connection string (falls back to `Data Source=finance_planner.db` if omitted). |
| `ASPNETCORE_ENVIRONMENT` | `Development` | Enables OpenAPI endpoint mapping (`MapOpenApi()`) when set to `Development`. |

### Frontend

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:5288` | Base URL used by `syncService.ts` and `pushService.ts` for backend requests. |

## API Endpoints

See [docs/API.md](docs/API.md) for full request/response details.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health check returning `{ "status": "ok", "utc": "..." }`. |
| `GET` | `/api/sync?since=<iso>` | Pulls settings and records updated after `since` (or all records if omitted). |
| `POST` | `/api/sync` | Upserts incoming settings and entity lists using `UpdatedAtUtc` last-write-wins. |
| `GET` | `/api/splits/last-month` | Lists unpaid non-self participant splits from the previous calendar month. |
| `POST` | `/api/splits/{id}/settle` | Records a partial or full split settlement and creates a linked `SpendEntry`. |
| `GET` | `/api/push/vapid-public-key` | Returns (or generates and stores) the VAPID public key for Web Push. |
| `POST` | `/api/push/subscribe` | Registers a mobile PWA push subscription (`IsMobile` must be `true`). |
| `POST` | `/api/push/unsubscribe` | Deactivates a push subscription by endpoint. |
| `POST` | `/api/push/test` | Sends a test Web Push notification to active mobile subscriptions. |

## Running Tests & Builds

Run backend unit tests from the repository root:

```bash
dotnet test backend/AiFinancePlanner.slnx
```

Build the frontend for production from `frontend/`:

```bash
npm run build
```

> **Windows note:** If the repository path contains `&` (for example `Projects & Development`), `npm run build` can fail in `cmd.exe` when invoking `node_modules/.bin/tsc.cmd`. Run TypeScript and Vite directly with Node from `frontend/`:
> ```powershell
> node .\node_modules\typescript\bin\tsc --noEmit
> node .\node_modules\vite\bin\vite.js build
> ```

## Project Structure

```text
AI Finance Planner/
├── docs/                                    # Architecture, API reference, and project report
├── backend/
│   ├── AiFinancePlanner.slnx                # .NET 10 solution
│   ├── AiFinancePlanner.Api/                # ASP.NET Core Minimal API + EF Core SQLite
│   │   ├── Data/                            # AppDbContext and entity models
│   │   ├── Domain/                          # FinanceCalculator (splits, daily limits)
│   │   ├── Endpoints/                       # SyncEndpoints, SplitEndpoints, PushEndpoints
│   │   ├── Models/                          # SyncPayload DTOs
│   │   ├── Services/                        # WebPushService and DueBillNotificationWorker
│   │   └── Program.cs                       # Startup, CORS, SQLite schema check, endpoints
│   └── AiFinancePlanner.Tests/              # xUnit tests for FinanceCalculator
└── frontend/
    ├── public/                              # PWA manifest, service worker (sw.js), icons
    ├── src/
    │   ├── components/                      # AppLogo, CommandPalette, ConfirmDialog, PaydayWizard, ToastHost
    │   ├── db/                              # IndexedDB (localDb.ts), syncService.ts, pushService.ts
    │   ├── domain/                          # Client-side finance calculations
    │   ├── screens/                         # 12 lazy/eager screens (Home, SpendLog, DailySpend, FoodBudget, Petrol, Bills, GoogleSplit, Goals, Coach, Charts, MonthlyReport, Settings)
    │   ├── types/                           # TypeScript models
    │   └── App.tsx                          # App shell, navigation, and state orchestration
    ├── package.json
    └── vite.config.ts
```

## Further Documentation

- [Architecture & Data Sync](docs/ARCHITECTURE.md)
- [API Reference](docs/API.md)
- [Project Status Report](docs/PROJECT_REPORT.md)
