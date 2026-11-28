# Development Plan

- 状态：已完成（F5 实现与本地验收完成）
- 依据：[analysis.md](analysis.md)（已确认）；产品 UI 参照 `design/`（已跳过 F3）
- 日期：2026-11-28
- 范围：阶段 0 monorepo 骨架（Q-001=A）

## 约定（实现时遵守）

- 结构建议：`apps/web`（Vite+React+TS，pnpm）、`apps/api`（ASP.NET Core Minimal APIs）
- 默认库：SQLite 文件 + EF Core 迁移；避免 SQLite 专有 SQL；可选预留 `docker-compose.yml`（Postgres，阶段 0 不强制）
- 鉴权：不实现；可留注释/空扩展位（RAW-011）
- `forge/demo/`、`design/` 不拷进生产源码冒充实现

## 任务

- [x] **TODO-001**（依赖：无）— 根仓库骨架：`.gitignore` 补齐（node / .NET / `*.db`）、根 `README.md` 启动说明占位、可选 `pnpm-workspace.yaml` 纳入 `apps/web`
  - DoD：克隆后目录约定清晰；忽略规则不含误提交 SQLite/密钥
  - 关联：RAW-001、RAW-007

- [x] **TODO-002**（依赖：TODO-001）— 创建 `apps/api`：ASP.NET Core Minimal APIs；`GET /health`（或 `/api/health`）返回 JSON 成功体
  - DoD：`dotnet run` 后健康检查可 curl/浏览器验证
  - 关联：RAW-004、RAW-009

- [x] **TODO-003**（依赖：TODO-002）— EF Core + SQLite：`DbContext`（可空模型）、基线迁移、启动时或文档命令应用迁移并生成库文件
  - DoD：migrate 后出现 SQLite 文件；进程可连库；无业务表亦可（空/占位实体）
  - 关联：RAW-002、RAW-010、Q-005

- [x] **TODO-004**（依赖：TODO-001）— 创建 `apps/web`：Vite + React + TS；路由 `/`、`/t/:id`、`/s/:token` 占位页可访问
  - DoD：`pnpm dev` 三路由均可打开；无业务数据要求
  - 关联：RAW-003、RAW-008

- [x] **TODO-005**（依赖：TODO-004）— 从 `design/css/tokens.css` 提炼主题（CSS 变量，可选 Tailwind theme 映射）并挂到 web 全局
  - DoD：占位页可见深色底 + teal 强调色来自 tokens
  - 关联：RAW-005

- [x] **TODO-006**（依赖：TODO-002、TODO-004）— 开发代理或文档约定：web 调用 api health（可选页内展示）；根 README 写清「一键」步骤（api + web + migrate）
  - DoD：新人按 README 无需 Docker 可复现；健康检查链路可走通
  - 关联：RAW-007

- [x] **TODO-007**（依赖：TODO-002、TODO-004）— CI：lint + 至少各一侧 trivial 测试（web / api）可在流水线或本地脚本跑通
  - DoD：文档或 workflow 标明命令；占位测试通过
  - 关联：RAW-006

- [x] **TODO-008**（依赖：TODO-003）— （可选）预留 `docker-compose.yml` 仅 Postgres，README 注明「后期升 PG，阶段 0 不用」
  - DoD：文件存在或明确写「本阶段不提供」；不阻塞验收
  - 关联：Q-005、RAW-002

## 验收对照（阶段 0）

- [x] 无 Docker：migrate（SQLite）→ API health → Web 三路由
- [x] tokens 主题生效
- [x] CI/本地 lint + 占位测
- [x] README 一键路径

## 实现证据（F5 回写）

| TODO | 证据（路径 / 简述） | 完成日 |
|------|---------------------|--------|
| TODO-001 | `.gitignore`、`README.md`、`pnpm-workspace.yaml`、根 `package.json` | 2026-11-28 |
| TODO-002 | `apps/api/Program.cs`：`/health` 与 `/api/health` 返回 JSON | 2026-11-28 |
| TODO-003 | `ChronoSpineDbContext`、基线迁移；启动实测生成 `apps/api/chronospine.db` | 2026-11-28 |
| TODO-004 | `apps/web`：Vite + React + TS，实测 `/`、`/t/demo`、`/s/demo-token` 均为 HTTP 200 | 2026-11-28 |
| TODO-005 | `apps/web/src/styles.css`：提炼深色、teal 脊柱等 design tokens | 2026-11-28 |
| TODO-006 | `vite.config.ts` 开发代理；README 与 `scripts/start-api.bat`/`.ps1` 启动路径 | 2026-11-28 |
| TODO-007 | `.github/workflows/ci.yml`；Web lint/test/build、API xUnit 测试均本地通过 | 2026-11-28 |
| TODO-008 | README 明确阶段 0 不提供 Docker Compose，后期再迁 PostgreSQL | 2026-11-28 |
