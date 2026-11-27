# Requirements

## 原始输入

```text
USER_CONFIRMED_DECISION / Q-001：选 A
本轮 forge 速构范围 = 按看板阶段 0：monorepo 骨架（web + api + Postgres + design tokens）
```

```text
USER_ORIGINAL（既有材料，本轮纳入范围引用）
— docs/origin.md：ChronoSpine 竖向时间轴产品定位；技术非功能见 §5；MVP 边界 §6
— plans/mvp-phases.md §阶段 0：工程骨架验收「本地一键起前后端 + 空库迁移」
— 已定：SPA + REST/JSON API + PostgreSQL；深色 UI / design tokens（design/css/tokens.css）
— 看板下一步曾指向：搭建 monorepo（web + api + Postgres），design tokens 迁入前端主题
```

## 条目

| ID | 摘要 | 分类 | 优先级 | 状态 | 来源 | 关联 Q |
|----|------|------|--------|------|------|--------|
| RAW-001 | Monorepo：`apps/web` + `apps/api`（或等价结构）可本地启动 | 功能 | P0 | CONFIRMED | USER_CONFIRMED_DECISION + plans/mvp-phases §0 | Q-001 |
| RAW-002 | `docker-compose`（或等价）提供 PostgreSQL；可空库迁移 | 功能 | P0 | CONFIRMED | USER_CONFIRMED_DECISION + plans/mvp-phases §0 | Q-001 |
| RAW-003 | 前端 SPA 壳：路由占位 `/`、`/t/:id`、`/s/:token` 可访问 | 功能 | P0 | CONFIRMED | plans/mvp-phases §0 | Q-001 |
| RAW-004 | 后端 REST：健康检查 API（JSON） | 功能 | P0 | CONFIRMED | plans/mvp-phases §0 | Q-001 |
| RAW-005 | 从 `design/css/tokens.css` 提炼主题（CSS 变量 / Tailwind theme） | 功能 | P0 | CONFIRMED | plans/mvp-phases §0 + 关键决策 UI | Q-001 |
| RAW-006 | CI：lint + 单测占位可跑 | 非功能 | P0 | CONFIRMED | plans/mvp-phases §0 | Q-001 |
| RAW-007 | 一键本地起前后端 + 空库（文档或脚本验收） | 非功能 | P0 | CONFIRMED | plans/mvp-phases §0 验收 | Q-001 |
| RAW-008 | 前端框架具体选型（Vite+React 或 Vue 3） | 约束 | P0 | NEEDS_CLARIFICATION | plans/mvp-phases §0 建议 | — |
| RAW-009 | 后端运行时/框架选型（Node Fastify/Nest 或 Go/Python） | 约束 | P0 | NEEDS_CLARIFICATION | plans/mvp-phases §0 建议 | — |
| RAW-010 | 迁移/ORM 工具选型（Prisma / Drizzle / 其他） | 约束 | P0 | NEEDS_CLARIFICATION | plans/mvp-phases §0 建议 | — |
| RAW-011 | 鉴权方案（JWT/session、邮箱密码）— **不在本轮阶段 0 验收内**；仅预留扩展位即可 | 约束 | P1 | DEFERRED | plans/mvp-phases §0 表 & §阶段 4 | — |

### 本轮明确非目标（切片边界）

| 说明 | 来源 |
|------|------|
| 不做阶段 1–4 业务功能实现（节点 CRUD、筛选、分享、账号等） | Q-001 = A |
| 不做完整 SRS / 概要·详细设计 | Forge Flow 边界 |
| `forge/demo/` 不作为生产代码 | Forge 原则 |

## 澄清笔记

### Q-001

- D等级：D1
- 背景 / 影响：本轮 forge 切片范围
- 选项与推荐：A / B / C / D（推荐 A）
- 用户回答：**A** — 阶段 0 monorepo 骨架（web + api + Postgres + design tokens）
- 状态：已确认（`USER_CONFIRMED_DECISION`）

### 已记录、本轮未提问（不影响 F1 登记出口）

| 项 | D等级 | 说明 | 重审点 |
|----|-------|------|--------|
| RAW-008/009/010 技术栈三选细项 | D1 | 已有「SPA+API+PG」总路线；具体框架未定 | F2 分析出口前成组确认 |
| RAW-011 鉴权 | D2 | 阶段 0 验收不含鉴权闭环 | 阶段 4 / 若骨架预留 auth 模块时 |
