# ChronoSpine

ChronoSpine is a vertical-timeline application. This repository currently contains the phase-0 foundation: a React SPA, a minimal ASP.NET Core API, and a local SQLite database managed by EF Core.

## Prerequisites

- Node.js 22+ and pnpm 10+
- .NET SDK 10+

## Start locally

From the repository root, install the web dependencies once:

```powershell
pnpm install
```

Then open two terminals:

```powershell
# Terminal 1 — creates/updates apps/api/chronospine.db and serves the API
dotnet run --project apps/api/ChronoSpine.Api.csproj
```

On Windows, you can alternatively double-click `scripts\start-api.bat` to start the API through its PowerShell launcher.

```powershell
# Terminal 2 — serves the SPA at the URL printed by Vite
pnpm dev:web
```

The API health endpoint is available at `http://localhost:5154/health`. Vite proxies `/api` and `/health` to that API during development. The SPA routes are `/`, `/t/:id`, and `/s/:token`.

## Verify

```powershell
pnpm lint
pnpm test
pnpm build:web
dotnet test apps/api.tests/ChronoSpine.Api.Tests.csproj
```

## Data and future PostgreSQL migration

SQLite is the phase-0 default and its local files are ignored by Git. The API applies EF Core migrations at startup, so no Docker is required. The data layer avoids SQLite-specific SQL; when PostgreSQL is needed, add the Npgsql provider and create a dedicated data-migration plan. Docker Compose is intentionally not included in phase 0.

Authentication is intentionally deferred; the API has no authentication configured yet.
