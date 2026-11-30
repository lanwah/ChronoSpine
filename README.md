# ChronoSpine

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Vertical-timeline app for recording and tracing important events along a spine-like axis（竖向时间轴）.

MVP (phases 0–4) is complete: library + editor + share links + JWT auth / visibility.

## Stack

| Layer | Choice |
|-------|--------|
| Web | Vite + React + TypeScript |
| API | ASP.NET Core Minimal APIs |
| Data | EF Core + SQLite (PostgreSQL later) |

## Features

- Vertical timeline with chronological / reverse order and phase grouping
- Event nodes: date, title, description, tags, sources, same-topic refs, progress
- Timeline library with cover gradients; create / edit / hard-delete
- Read-only share links (`/s/:token`) and client JSON export
- Email/password auth (JWT); ownership; private / unlisted / public visibility (no public catalog yet)

## Prerequisites

- Node.js 22+ and [pnpm](https://pnpm.io/) 10+
- [.NET SDK](https://dotnet.microsoft.com/download) 10+

## Quick start

From the repository root:

```powershell
pnpm install
```

Two terminals:

```powershell
# Terminal 1 — migrate SQLite + API on http://localhost:5154
dotnet run --project apps/api/ChronoSpine.Api.csproj
```

On Windows you can also use `scripts\start-api.bat`.

```powershell
# Terminal 2 — SPA (usually http://localhost:5173)
pnpm dev:web
```

Vite proxies `/api` and `/health` to `http://localhost:5154`.

### Demo login

| Field | Value |
|-------|--------|
| Email | `demo@chronospine.local` |
| Password | `Demo123!` |

1. Open `http://localhost:5173/` → `/login` (demo credentials prefilled).
2. Library lists **your** timelines; an empty demo library auto-seeds the DeepSeek sample axis.
3. Create timelines, edit nodes on `/t/:id`, share read-only links, export JSON.

### Optional API checks

```powershell
curl -s -X POST http://localhost:5154/api/auth/login -H "content-type: application/json" -d "{\"email\":\"demo@chronospine.local\",\"password\":\"Demo123!\"}"
# use returned token:
curl -H "Authorization: Bearer <token>" http://localhost:5154/api/timelines
```

## Verify

```powershell
pnpm lint
pnpm test
pnpm build:web
dotnet test apps/api.tests/ChronoSpine.Api.Tests.csproj
```

## Docs & design

- Product origin / MVP scope: [docs/origin.md](docs/origin.md)
- Phased plan: [plans/mvp-phases.md](plans/mvp-phases.md)
- Agent MCP（挂候选）: [docs/mcp-agent-ingest.md](docs/mcp-agent-ingest.md)
- UI / data prototypes: [design/](design/)
- Living board: [project.md](project.md)

## LLM ingest (optional)

URL / bootstrap ingest can use an LLM for structured extraction.

| Provider | Protocol |
|----------|----------|
| `Local` (default) | No LLM; HTML heuristic extractor |
| `OpenAI` | Chat Completions (`/chat/completions`, Bearer) |
| `Anthropic` | Messages (`/v1/messages`, `x-api-key`) |

**Local overrides (recommended for API keys):**

```powershell
Copy-Item apps/api/appsettings.local.json.example apps/api/appsettings.local.json
# edit apps/api/appsettings.local.json — fill ApiKey / Provider / BaseUrl / Model
```

Merge order: `appsettings.json` ← `appsettings.local.json` ← env (`Llm__*`).  
`appsettings.local.json` is gitignored; do not commit secrets. Details: [docs/llm-ingestion-roadmap.md](docs/llm-ingestion-roadmap.md) §10.

## Data notes

SQLite is the default for phases 0–4; DB files are gitignored. If a local DB fails to migrate, delete `apps/api/chronospine.db` (and `-shm` / `-wal` if present) and restart the API. The data layer avoids SQLite-specific SQL so a later PostgreSQL move is a dedicated migration, not a connection-string swap.

## License

MIT — see [LICENSE](LICENSE).
