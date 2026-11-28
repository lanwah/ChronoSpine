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

```text
USER_ORIGINAL / RAW-012（2026-11-27）
记录需求，在主轴下钻模式下主轴的样式和数据结构跟子轴的样式和结构完全一致。
从数据结构上来看主轴是节点的集合，每个节点点开又是一个一样的节点集合，数据结构上完全一样，只是数据不一样。
```

```text
USER_ORIGINAL / RAW-013（2026-11-28）
主轴下钻模式下，能够下钻的节点需要做下区分或标识，提示也行，能够知道此子节点能够双击点击下钻查看子事件，结合现在的主题模式帮我设计下
```

```text
USER_ORIGINAL / RAW-014（2026-11-28）
时间正序/倒叙的排序模式
不管时主轴下钻模式还是侧栏子轴模式，
主轴，子轴，侧栏子轴都要按设置的时间排序。
```

## 条目

| ID | 摘要 | 分类 | 优先级 | 状态 | 来源 | 关联 Q |
|----|------|------|--------|------|------|--------|
| RAW-001 | Monorepo：`apps/web` + `apps/api`（或等价结构）可本地启动 | 功能 | P0 | CONFIRMED | USER_CONFIRMED_DECISION + plans/mvp-phases §0 | Q-001 |
| RAW-002 | 可空库迁移；**阶段 0–1 默认 SQLite**（文件库）；PostgreSQL 为后期升级目标（compose 可预留、阶段 0 不强制起 PG） | 功能 | P0 | CONFIRMED | Q-001 + **Q-005=A** 修订 | Q-001, Q-005 |
| RAW-003 | 前端 SPA 壳：路由占位 `/`、`/t/:id`、`/s/:token` 可访问 | 功能 | P0 | CONFIRMED | plans/mvp-phases §0 | Q-001 |
| RAW-004 | 后端 REST：健康检查 API（JSON） | 功能 | P0 | CONFIRMED | plans/mvp-phases §0 | Q-001 |
| RAW-005 | 从 `design/css/tokens.css` 提炼主题（CSS 变量 / Tailwind theme） | 功能 | P0 | CONFIRMED | plans/mvp-phases §0 + 关键决策 UI | Q-001 |
| RAW-006 | CI：lint + 单测占位可跑 | 非功能 | P0 | CONFIRMED | plans/mvp-phases §0 | Q-001 |
| RAW-007 | 一键本地起前后端 + 空库（文档或脚本验收；**默认无 Docker 依赖**） | 非功能 | P0 | CONFIRMED | plans/mvp-phases §0 验收 + Q-005 | Q-001, Q-005 |
| RAW-008 | 前端框架具体选型（Vite+React 或 Vue 3） | 约束 | P0 | CONFIRMED | USER_CONFIRMED_DECISION Q-002=A | Q-002 |
| RAW-009 | 后端：ASP.NET Core Minimal APIs + C# | 约束 | P0 | CONFIRMED | USER_CONFIRMED_DECISION Q-003=A | Q-003 |
| RAW-010 | ORM/迁移：EF Core；**阶段 0–1 用 SQLite provider**；避免绑死 SQLite 专有 SQL，便于后期升 PG（原 Q-004 Npgsql 改为升级路径） | 约束 | P0 | CONFIRMED | Q-004=A + **Q-005=A** | Q-004, Q-005 |
| RAW-011 | 鉴权方案（JWT/session、邮箱密码）— **不在本轮阶段 0 验收内**；仅预留扩展位即可 | 约束 | P1 | DEFERRED | plans/mvp-phases §0 表 & §阶段 4 | — |
| RAW-012 | 主轴下钻：主轴与子轴**样式与数据结构同构**——轴 = 节点集合，下钻仍是同形节点集合（仅数据不同）；**不在本轮阶段 0 验收内** | 功能/约束 | P0 | CONFIRMED | USER_ORIGINAL | — |
| RAW-013 | 主轴下钻：可下钻节点须有**可感知区分/标识或提示**（双击进入子事件）；侧栏子轴模式不显示；**不在本轮阶段 0 验收内** | 功能/UX | P0 | CONFIRMED | USER_ORIGINAL | — |
| RAW-014 | 时间正序/倒序为全局视图设置：主轴下钻与侧栏子轴模式下，**主轴、子轴、侧栏子轴**均按该设置排序；**不在本轮阶段 0 验收内** | 功能/UX | P0 | CONFIRMED | USER_ORIGINAL | — |

### 本轮明确非目标（切片边界）

| 说明 | 来源 |
|------|------|
| 不做阶段 1–4 业务功能实现（节点 CRUD、筛选、分享、账号等） | Q-001 = A |
| 不做完整 SRS / 概要·详细设计 | Forge Flow 边界 |
| `forge/demo/` 不作为生产代码 | Forge 原则 |
| RAW-012 / RAW-013 / RAW-014：阶段 0 不工程验收；`design/` 原型可先行对齐作实现参照 | Q-001 = A |

### RAW-012 澄清笔记

- D等级：D0（用户已明确）
- 语义：主轴下钻模式下，中间脊柱在每一层使用**同一套**节点行样式与**同一套**「节点集合」数据结构；打开任一节点进入的仍是同形集合，递归同构，仅载荷数据不同。
- 对照现状：`design/` 主轴下钻各层已共用同构节点行（`renderAxisNodeRow`）；侧栏子轴模式右侧小轴仍为独立 `ctx-tl` 样式（有意不同）。见 [design/model/schema.md](../design/model/schema.md)。
- 状态：已登记 CONFIRMED；原型已对齐；工程实现验收归属后续时间轴业务阶段，非阶段 0。

### RAW-013 澄清笔记

- D等级：D0（用户已明确）
- 语义：主轴下钻模式下，**能够再下钻**的节点须与不可下钻节点可区分；可用标识和/或文案提示，使用户知道可**双击**进入子事件轴。
- 适用范围：**仅** `viewMode=drill`；侧栏子轴模式不展示该标识。
- 设计参照（`design/` 已落地，实现须对齐）：
  - teal「可下钻」胶囊徽章（含双下箭头 glyph）
  - 可下钻卡片轻边框/角向 teal 渐变与悬停加强
  - 脊柱点外环脉冲（`node-dot--drillable`）
  - 卡片底文案「双击进入子事件」+ `title` 提示
- 出现规则：仅当节点**确有子条目**（事件源 / 同题 / 进展之一非空）时显示标识并允许双击下钻；无子条目不提示、不进入空层。
- 状态：已登记 CONFIRMED；原型已对齐；工程实现验收归属后续时间轴业务阶段，非阶段 0。见 [design/model/schema.md](../design/model/schema.md)。

### RAW-014 澄清笔记

- D等级：D0（用户已明确）
- 语义：`TimelineViewState.sortOrder`（正序/倒序）是**全局**视图设置，与 `viewMode` 无关。
  - **主轴**：根层节点列表按 `occurredAt` 正/倒序（既有行为）。
  - **子轴**（主轴下钻 L2/L3）：同构混排节点同样按该设置的时间方向排序（同刻仍 kind 优先：事件源 → 同题 → 事件进展 → 最新进展）。
  - **侧栏子轴**：右侧节点小时间轴中的计时条目（进展等）按同一设置排序；倒序时较新在上。
- 对照改前现状：下钻层曾固定正序且切换按钮在下钻时禁用；侧栏小轴进展固定正序。
- 状态：已登记 CONFIRMED；`design/` 原型已对齐；工程实现验收归属后续时间轴业务阶段，非阶段 0。见 [design/model/schema.md](../design/model/schema.md)。

## 澄清笔记

### Q-001

- D等级：D1
- 背景 / 影响：本轮 forge 切片范围
- 选项与推荐：A / B / C / D（推荐 A）
- 用户回答：**A** — 阶段 0 monorepo 骨架（web + api + Postgres + design tokens）
- 状态：已确认（`USER_CONFIRMED_DECISION`）

### 已记录、延期

| 项 | D等级 | 说明 | 重审点 |
|----|-------|------|--------|
| RAW-011 鉴权 | D2 | 阶段 0 验收不含鉴权闭环 | 阶段 4 / 若骨架预留 auth 模块时 |

### Q-002

- D等级：D1
- 关联：RAW-008
- 用户回答：**A** — Vite + React + TypeScript
- 状态：已确认（`USER_CONFIRMED_DECISION`）

### Q-003

- D等级：D1
- 关联：RAW-009
- 背景：用户询问是否可用 .NET；与 SPA+REST+PG 兼容
- 用户回答：**A** — ASP.NET Core Minimal APIs + C#
- 状态：已确认（`USER_CONFIRMED_DECISION`）

### Q-004

- D等级：D1
- 关联：RAW-010
- 用户回答：**A** — EF Core + 迁移（当时选项写 Npgsql；随后 **Q-005** 将默认引擎改为 SQLite）
- 状态：已确认（`USER_CONFIRMED_DECISION`）；引擎以 Q-005 为准

### Q-005

- D等级：D1
- 关联：RAW-002 / RAW-007 / RAW-010
- 背景：用户询问阶段 0 是否可先 SQLite、数据多了再升 PostgreSQL
- 用户回答：**A** — 阶段 0–1 先 SQLite；架构按可迁 PG 写；量大/多用户时再升 PostgreSQL（compose 可预留）
- 状态：已确认（`USER_CONFIRMED_DECISION`）
