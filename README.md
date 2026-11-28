# ChronoSpine

ChronoSpine is a vertical-timeline application. **Phase 2** adds a timeline library page, multi-timeline CRUD, and in-axis search/filter (keyword, tags, phase, date range).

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

### Seed, library & filters

1. API applies EF migrations on startup (`apps/api/chronospine.db`).
2. Seed is **idempotent**: `POST /api/seed` imports `design/model/sample-timeline.json` only when `tl-deepseek-demo` is missing.
3. Open `http://localhost:5173/` — library grid lists timelines (auto-seeds when empty).
4. **新建时间轴** → open `/t/:id` → add a node → return to `/` and confirm the card updates.
5. On the demo axis: use sidebar keyword / tag cloud / phase / date range; chip shows filtered counts.
6. Optional API checks:

```powershell
curl http://localhost:5154/api/timelines
curl "http://localhost:5154/api/timelines/tl-deepseek-demo/nodes?tag=%E5%8F%91%E5%B8%83"
curl -X POST http://localhost:5154/api/timelines -H "Content-Type: application/json" -d "{\"title\":\"空轴\",\"summary\":null,\"coverFrom\":\"#0d9488\",\"coverTo\":\"#1e3a5f\",\"rangeStart\":null,\"rangeEnd\":null}"
```

Vite proxies `/api` and `/health` to `http://localhost:5154`.

## Verify

```powershell
pnpm lint
pnpm test
pnpm build:web
```

## Data notes

SQLite is the phase 0–2 default; DB files are gitignored. The data layer avoids SQLite-specific SQL so a later PostgreSQL move is a dedicated migration, not a connection-string swap. Authentication, share links, and JSON export remain deferred to later phases.
