# AI Finance Planner

An offline-first personal finance planner built with a React + TypeScript frontend and an ASP.NET Core (.NET 10) + SQLite sync backend.

## What It Does

- **Today's Overview & 5-Minute Payday Plan**: Track your active payday cycle and daily spending limits.
- **Log Spend**: Record expenses across spending buckets, stored locally first so the app works offline.
- **Bills & Due Dates**: Manage recurring bills and upcoming due dates.
- **Saving Goals**: Track progress toward personal saving targets.
- **Money Coach & Monthly Report**: Review coaching insights and monthly financial summaries.
- **Offline-First Sync**: Stores data locally in the browser and syncs changes with the backend (`GET /api/sync` and `POST /api/sync`) when online.

## Requirements

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js](https://nodejs.org/) (v20+ recommended) and `npm`

## Setup

### 1. Run the Backend (`AiFinancePlanner.Api`)

1. Open a terminal in the repository root.
2. Restore and run the API:

```bash
dotnet run --project backend/AiFinancePlanner.Api/AiFinancePlanner.Api.csproj
```

3. By default, the API listens on `http://localhost:5288` (HTTP) and `https://localhost:7108` (HTTPS). On startup, Entity Framework Core creates the SQLite database (`finance_planner.db`) automatically if it does not exist.
4. Verify the API is running by visiting `http://localhost:5288/api/health`. You should see a JSON response with `"status": "ok"`.

### 2. Run the Frontend

1. Open a second terminal in the `frontend` folder:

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
| `ConnectionStrings:DefaultConnection` | `Data Source=finance_planner.db` | SQLite database connection string (falls back to `finance_planner.db` if omitted). |
| `ASPNETCORE_ENVIRONMENT` | `Development` | Enables OpenAPI endpoint mapping when set to `Development`. |

### Frontend

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:5288` | Base URL for backend sync requests. |

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health check returning `{ "status": "ok", "utc": "..." }`. |
| `GET` | `/api/sync?since=<iso-timestamp>` | Pulls settings and records updated after `since` (or all records if omitted). |
| `POST` | `/api/sync` | Upserts incoming settings, payday cycles, spend entries, bills, saving goals, and daily limit overrides using `UpdatedAtUtc` timestamps. |

## Running Tests

Run the backend unit tests from the repository root:

```bash
dotnet test backend/AiFinancePlanner.slnx
```

Build the frontend for production from `frontend/`:

```bash
npm run build
```

## Project Structure

```text
AI Finance Planner/
├── backend/
│   ├── AiFinancePlanner.slnx          # .NET solution file
│   ├── AiFinancePlanner.Api/          # ASP.NET Core Web API (.NET 10 + EF Core SQLite)
│   │   ├── Data/                      # AppDbContext and database entities
│   │   ├── Domain/                    # Finance calculation logic
│   │   ├── Endpoints/                 # Minimal API sync & health endpoints
│   │   ├── Models/                    # SyncPayload DTOs
│   │   └── Program.cs                 # App startup, CORS, SQLite, and endpoint wiring
│   └── AiFinancePlanner.Tests/        # Backend unit tests
└── frontend/
    ├── public/                        # PWA manifest, service worker (sw.js), and icons
    ├── src/
    │   ├── components/                # Reusable UI components (e.g., PaydayWizard)
    │   ├── db/                        # Local browser storage (localDb) and syncService
    │   ├── domain/                    # Client-side finance calculations
    │   ├── screens/                   # App views (Home, SpendLog, Bills, Goals, Coach, MonthlyReport, Settings)
    │   ├── types/                     # TypeScript data models
    │   └── App.tsx                    # Main app shell and navigation
    ├── package.json
    └── vite.config.ts
```
