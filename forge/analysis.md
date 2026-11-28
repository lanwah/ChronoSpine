# Analysis

- 状态：**已确认**（用户选 A：关 F2；跳过 F3 进 F4）
- 关联需求版本：requirements.md（RAW-001–014；RAW-002/007/010 经 Q-005 修订）
- 日期：2026-11-28
- 来源：`USER_CONFIRMED_DECISION` Q-001–005=A；分析确认 + 跳过 F3 = A

## 范围

### 目标

本轮（阶段 0）交付**可本地一键启动的 monorepo 工程骨架**（默认**不依赖 Docker**）：

1. `apps/web` + `apps/api`（或等价）可启动（RAW-001）
2. **SQLite 文件库** + EF Core 空库/基线迁移可应用；架构按可迁 PostgreSQL 编写（RAW-002 + Q-005）（可选：预留 `docker-compose` Postgres，阶段 0 不强制）
3. 前端 SPA 壳：路由占位 `/`、`/t/:id`、`/s/:token`（RAW-003）
4. 后端健康检查 API（JSON）（RAW-004）
5. 从 `design/css/tokens.css` 提炼主题（CSS 变量 / Tailwind theme）（RAW-005）
6. CI：lint + 单测占位可跑（RAW-006）
7. 文档或脚本验收「一键起前后端 + 空库」（RAW-007）

### 非目标

| 说明 | 依据 |
|------|------|
| 阶段 1–4 业务（节点 CRUD、筛选、多轴、分享、账号等） | Q-001 = A |
| 完整鉴权闭环（仅可预留扩展位） | RAW-011 DEFERRED |
| 阶段 0 强制起 PostgreSQL / 完成 PG 数据迁移 | Q-005 = A |
| RAW-012 / 013 / 014 工程验收（原型已对齐，后续业务阶段实现） | requirements 切片边界 |
| 完整 SRS / 概要·详细设计 | Forge Flow 边界 |
| 把 `forge/demo/` 或 `design/` 当生产代码 | Forge 原则 |

## 角色与主流程

| 角色 | 目标 | 主流程摘要 |
|------|------|------------|
| 开发者 | 克隆后本地起环境 | 装依赖 → EF migrate（SQLite 文件）→ api `/health` → web 壳三路由可开 → CI lint+占位测 |

无终端用户业务流（本轮无产品功能）。

## 功能清单

| 能力 | 关联 RAW | 说明 | 优先级 |
|------|----------|------|--------|
| Monorepo 双应用可启动 | RAW-001 | web（pnpm）+ api（dotnet）；根文档约定启动 | P0 |
| SQLite + 空库迁移 | RAW-002 | 默认文件库；PG 为后期目标 | P0 |
| SPA 路由壳 | RAW-003 | `/`、`/t/:id`、`/s/:token` 占位页 | P0 |
| 健康检查 API | RAW-004 | REST JSON，如 `{ "ok": true }` | P0 |
| Design tokens 主题 | RAW-005 | 对齐 `design/css/tokens.css` 深色 + teal | P0 |
| CI 占位 | RAW-006 | lint + 至少一个 trivial test | P0 |
| 一键本地验收路径 | RAW-007 | README/脚本；默认无 Docker | P0 |
| 前端框架 | RAW-008 | Vite + React + TypeScript | P0 |
| 后端框架 | RAW-009 | ASP.NET Core Minimal APIs + C# | P0 |
| ORM/迁移 | RAW-010 | EF Core + SQLite；可迁 PG 写法 | P0 |
| 鉴权预留 | RAW-011 | 本轮不实现 | P1 / DEFERRED |
| 下钻同构 / 标识 / 全局排序 | RAW-012–014 | 本轮不工程验收；参照 `design/` | 后续 |

## 关键约束

- **总路线**：SPA + REST/JSON API；**存储**阶段 0–1 = SQLite，长期目标 PostgreSQL（Q-005）。
- **UI**：深色 + teal；tokens 以 `design/css/tokens.css` 为准。
- **提交规范**：`#序号 说明`。
- **前端（Q-002）**：Vite + React + TypeScript；包管理推荐 pnpm（`AI_DERIVED`）。
- **后端（Q-003）**：ASP.NET Core Minimal APIs + C#。
- **数据（Q-004 + Q-005）**：EF Core 迁移；默认 `Microsoft.EntityFrameworkCore.Sqlite`；避免 SQLite 专有 SQL；升 PG 时再加 Npgsql provider / 切换连接。
- **跨端类型**（`AI_DERIVED`）：C# / TS 分栈；OpenAPI 或手写 fetch。

## 验收要点

（相对 [plans/mvp-phases.md](../plans/mvp-phases.md) 阶段 0，按 Q-005 修订）

- [ ] 无需 Docker 即可：migrate（SQLite）→ API health → Web 三路由
- [ ] 空库/基线迁移可成功执行（生成 SQLite 文件）
- [ ] API 健康检查返回 JSON 成功
- [ ] Web 占位页可访问，主题色来自 tokens
- [ ] CI（或本地等价）lint + 单测占位通过
- [ ] README/脚本描述一键路径；注明后期可迁 PostgreSQL

## 对后续阶段的影响（披露）

- F3 Demo：产品主流程已在 `design/`；`forge/demo/` 不阻塞阶段 0。
- 升 PG：数据量/多用户压力出现时再做；需单独迁移任务（导出/导入或双写），非改连接串即可。
- F4/F5：技术栈已齐，确认本分析后即可写计划与实现。

## 未决与假设

| 项 | 类型 | 说明 | 重审点 |
|----|------|------|--------|
| Q-002–005 | 已确认 | 见 status.md | — |
| RAW-011 鉴权 | D2 延期 | JWT/session、邮箱密码 | 阶段 4 |
| pnpm + dotnet 双工具链 | AI_DERIVED | web pnpm；api `dotnet`；无强制 compose | F4 |
| OpenAPI 客户端 | AI_DERIVED | 可选 | F4 |
| 分析范围本身 | 已确认 | 用户选 A 关 F2；跳过 F3 | — |
