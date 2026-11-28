# ChronoSpine

ChronoSpine is a vertical-timeline application. Phase 0 delivered the monorepo skeleton; **phase 1** delivers a single DeepSeek demo timeline with node CRUD, nested sources/same-topic/progress, and sidebar + drill view modes.

## Prerequisites

- Node.js 22+ and pnpm 10+
- .NET SDK 10+

## Start locally (acceptance path)

From the repository root:

```powershell
pnpm install
```

Open two terminals:

```powershell
# Terminal 1 — migrate SQLite + serve API on http://localhost:5154
dotnet run --project apps/api/ChronoSpine.Api.csproj
```

On Windows you can also use `scripts\start-api.bat`.

```powershell
# Terminal 2 — SPA at the URL printed by Vite (usually http://localhost:5173)
pnpm dev:web
```

### Seed & open the demo axis

1. API applies EF migrations on startup (`apps/api/chronospine.db`).
2. Seed is **idempotent**: `POST /api/seed` imports `design/model/sample-timeline.json` only when `tl-deepseek-demo` is missing; if it already exists the call returns `{ seeded: false }`.
3. Open `http://localhost:5173/` → **打开 DeepSeek 演示时间轴**, or go directly to `/t/tl-deepseek-demo`.
4. The web app auto-calls seed when the demo timeline 404s.
5. Edit a node (详情 → 编辑), save, refresh — changes should persist.

Vite proxies `/api` and `/health` to `http://localhost:5154`.

## Verify

```powershell
pnpm lint
pnpm test:run
pnpm build:web
dotnet test apps/api.tests/ChronoSpine.Api.Tests.csproj
```

Optional API smoke:

```powershell
curl http://localhost:5154/health
curl -X POST http://localhost:5154/api/seed
curl http://localhost:5154/api/timelines/tl-deepseek-demo
```

## Data notes

SQLite is the phase 0–1 default; DB files are gitignored. The data layer avoids SQLite-specific SQL so a later PostgreSQL move is a dedicated migration, not a connection-string swap. Authentication, share links, multi-timeline library CRUD, and filter APIs are deferred to later phases.
