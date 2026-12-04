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

## Monorepo layout

| Path | Role |
|------|------|
| Repository root | pnpm workspace; run **all** dev scripts here |
| `apps/api/` | ASP.NET Core API (SQLite + EF migrations) |
| `apps/web/` | Vite + React SPA (`pnpm dev:web` delegates here) |
| `apps/mcp/` | Thin MCP server over REST ingest (`pnpm dev:mcp`) |

Unless noted otherwise, open terminals at the **repository root** (the folder that contains `package.json` and `pnpm-workspace.yaml`). Do not `cd` into `apps/web` or `apps/mcp` for day-to-day dev commands.

Root `pnpm install` installs workspace packages **`apps/web`** and **`apps/mcp`** in one step.

## Quick start

```powershell
# repository root
pnpm install
```

Two terminals, **still at repository root**:

```powershell
# Terminal 1 — API http://localhost:5154 (applies EF migrations on start)
pnpm dev:api
# equivalent: dotnet run --project apps/api/ChronoSpine.Api.csproj
```

On Windows you can double-click or run `scripts\start-api.bat` from anywhere (it `cd`s to the repo root before starting the API).

```powershell
# Terminal 2 — SPA http://localhost:5173
pnpm dev:web
```

Vite proxies `/api` and `/health` to `http://localhost:5154`.

### Agent MCP (optional third process)

MCP talks to the **API only** (not the SPA). It can list timelines/phases/tags/**nodes**/candidates and submit ingest **candidates**; confirming nodes is done in the Web UI.

1. API must be running (`pnpm dev:api`).
2. JWT from `POST /api/auth/login` → env `CHRONOSPINE_TOKEN` (see demo login below).
3. Local smoke test (stdio, repository root):

```powershell
$env:CHRONOSPINE_API_BASE = "http://localhost:5154"
$env:CHRONOSPINE_TOKEN = "<jwt>"
pnpm dev:mcp
```

4. Cursor: copy [apps/mcp/mcp.json.example](apps/mcp/mcp.json.example) into your MCP config — `pnpm --dir <REPO_ROOT>/apps/mcp start` plus the same env vars.

Full tool list, JWT steps, and Windows path notes: [docs/mcp-agent-ingest.md](docs/mcp-agent-ingest.md).

### Demo login

| Account | Email | Password | Notes |
|---------|-------|----------|--------|
| Demo | `demo@chronospine.local` | `Demo123!` | System seed; login form prefilled |
| Other | `other@example.com` | `secret12` | Local second user for ownership isolation tests; re-register if DB was wiped |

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
- MCP 采集提问 / 入候选话术: [docs/mcp-agent-prompt-templates.md](docs/mcp-agent-prompt-templates.md)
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
