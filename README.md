# ChronoSpine

ChronoSpine is a vertical-timeline application. **Phase 4** adds email/password auth (JWT), timeline ownership, and visibility fields.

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

### Auth & library (phase 4)

1. API applies EF migrations on startup and ensures demo user `demo@chronospine.local` / `Demo123!`.
2. Open `http://localhost:5173/` → redirected to `/login` (demo credentials prefilled).
3. After login, library lists **your** timelines only; empty demo library auto-seeds DeepSeek demo axis.
4. **新建时间轴** → set visibility (private / unlisted / public; no public catalog this phase) → open `/t/:id`.
5. Register a second account; confirm the first user’s private axis is **not** listed and `/t/{id}` returns not found.

### Share & JSON export

1. As owner, open an axis → **分享** → generate/copy link → open `/s/{token}` anonymously.
2. Confirm share page is read-only (no add/edit/delete).
3. Owner can still **导出 JSON** from the editor.

Optional API checks:

```powershell
# login
curl -s -X POST http://localhost:5154/api/auth/login -H "content-type: application/json" -d "{\"email\":\"demo@chronospine.local\",\"password\":\"Demo123!\"}"
# use returned token:
curl -H "Authorization: Bearer <token>" http://localhost:5154/api/timelines
curl -X POST -H "Authorization: Bearer <token>" http://localhost:5154/api/timelines/tl-deepseek-demo/share
curl http://localhost:5154/api/share/<share-token>
```

Vite proxies `/api` and `/health` to `http://localhost:5154`.

## Verify

```powershell
pnpm lint
pnpm test
pnpm build:web
dotnet test apps/api.tests/ChronoSpine.Api.Tests.csproj
```

## Data notes

SQLite is the phase 0–4 default; DB files are gitignored. If a local DB fails to migrate, delete `apps/api/chronospine.db` (and `-shm`/`-wal` if present) and restart the API. The data layer avoids SQLite-specific SQL so a later PostgreSQL move is a dedicated migration, not a connection-string swap.
