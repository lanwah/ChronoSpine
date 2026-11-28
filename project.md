# 项目看板

## 项目目标
ChronoSpine 是以**竖向时间轴**为核心视图、用于记录与追溯事物发展过程中重要事件节点的软件。MVP 范围见 [docs/origin.md](docs/origin.md) 第 4–6 节。

## 当前状态
- 仓库已初始化；原始需求见 [docs/origin.md](docs/origin.md)；分阶段计划见 [plans/mvp-phases.md](plans/mvp-phases.md)。
- `design/` 静态原型可交互；领域模型见 [design/model/schema.md](design/model/schema.md)；阶段 0 应用代码已落地于 `apps/web` 与 `apps/api`。
- Forge：**F5 阶段 0 已完成**；已跳过 F3；实现与验收证据见 [forge/plan.md](forge/plan.md)。
- 技术栈：Vite+React+TS / ASP.NET Core Minimal APIs / EF Core + **SQLite（阶段 0–1）**，后期升 PG。

## 关键决策
- 竖向时间轴为核心差异点；MVP 不做以横向时间轴为主视图（见 `docs/origin.md` §6）。
- 界面先中文、命名英文，预留 i18n（见 `docs/origin.md` §5）。
- Git 提交首行格式：`#序号 说明`（见 `.cursor/rules/sequential-commit-msg.mdc`）。
- UI 视觉：深色 + teal 脊柱轴（以 `design/` 原型为准）。
- 同题事件 = 同一主题的第三方平行报道（`SourceRef[]`），非主时间轴节点互链；进展条目自带事件源与同题。
- 技术路线：SPA + REST/JSON；**Vite+React+TS** / **ASP.NET Core Minimal APIs** / **EF Core**；存储 **阶段 0–1 = SQLite，长期目标 PostgreSQL**（见 [forge/analysis.md](forge/analysis.md)）。
- 本轮 Forge：跳过 F3 Demo，以 `design/` 为产品参照；阶段 0 只交工程骨架。
- 主轴下钻：中间脊柱各层样式与数据结构**同构**；侧栏子轴模式主轴与右侧小轴样式可不同（见 RAW-012）。
- 主轴下钻：可下钻节点须有可感知标识/提示（双击进入子事件）；侧栏模式不显示（见 RAW-013）。
- 时间正/倒序为全局视图设置：主轴、下钻子轴、侧栏子轴均跟随（见 RAW-014）。

## 待办
- 按 `docs/origin.md` MVP 交付：时间轴主体、节点 CRUD、检索筛选、多时间轴、基础账号与只读分享、JSON 导出。

已完成记录 → [plans/done.md](plans/done.md)

## 风险
- MVP 清单同时覆盖账号、分享与导出，范围偏大；需分阶段验收，避免首版无法闭环。
- 先 SQLite 后升 PG：需避免专有 SQL；升级时另排迁移任务，非改连接串即可。

## 下一步
进入后续业务阶段：时间轴主体、节点 CRUD、检索筛选、多时间轴、基础账号与只读分享、JSON 导出。
