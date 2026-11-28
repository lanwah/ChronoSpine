# ChronoSpine

ChronoSpine is a vertical-timeline application. **Phase 3** adds read-only share links (`/s/:token`) and client-side JSON export.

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

### Share & JSON export (phase 3)

1. Open `/t/tl-deepseek-demo` (or any axis).
2. Click **分享** → **生成分享链接** → **复制链接** → open in a new tab (`/s/{token}`).
3. Confirm the share page shows the teal banner and has **no** add/edit/delete controls.
4. Back on the editor page, click **导出 JSON** and confirm the download parses (phases + nodes with progress).
5. Optional API checks:

```powershell
curl -X POST http://localhost:5154/api/timelines/tl-deepseek-demo/share
curl http://localhost:5154/api/timelines/tl-deepseek-demo/share
# use the returned token:
curl http://localhost:5154/api/share/<token>
curl -X DELETE http://localhost:5154/api/timelines/tl-deepseek-demo/share
```

Vite proxies `/api` and `/health` to `http://localhost:5154`.

## Verify

```powershell
pnpm lint
pnpm test
pnpm build:web
```

## Data notes

SQLite is the phase 0–3 default; DB files are gitignored. The data layer avoids SQLite-specific SQL so a later PostgreSQL move is a dedicated migration, not a connection-string swap. Authentication and visibility remain deferred to phase 4.
