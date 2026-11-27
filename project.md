# 项目看板

## 项目目标
ChronoSpine 是以**竖向时间轴**为核心视图、用于记录与追溯事物发展过程中重要事件节点的软件。MVP 范围见 [docs/origin.md](docs/origin.md) 第 4–6 节。

## 当前状态
- 仓库已初始化（提交 `#1 项目初始化`）。
- 原始需求已写入 [docs/origin.md](docs/origin.md)。
- 已启用序号提交规范（`.cursor/rules/sequential-commit-msg.mdc`）与项目看板规则（`.cursor/rules/project-board.mdc`）。
- 已建立 `plans/`、`design/` 目录；尚无应用代码与依赖清单。
- `design/` 静态原型可交互（节点 CRUD、分钟级时间、此刻定位、节点小时间轴、**侧栏子轴/主轴下钻**双浏览模式）；入口 [design/index.html](design/index.html)。「此刻」按排序插入；阶段头正序段首、倒序段尾（镜像）。
- 领域模型已对齐三层时间轴语义，见 [design/model/schema.md](design/model/schema.md)（`sameTopicEvents` + 嵌套 `ProgressItem`）。
- [plans/mvp-phases.md](plans/mvp-phases.md) 已起草 SPA+API+PG 分阶段计划。
- Forge Flow：本轮范围已确认 = **阶段 0 monorepo 骨架**（Q-001=A）；F1 已登记 RAW-001–012，待确认进入 F2。
- 已登记 RAW-012：主轴下钻模式下主轴与子轴样式/数据结构同构（轴 = 递归节点集合）；本轮仅落档，不改正原型。

## 关键决策
- 竖向时间轴为核心差异点；MVP 不做以横向时间轴为主视图（见 `docs/origin.md` §6）。
- 界面先中文、命名英文，预留 i18n（见 `docs/origin.md` §5）。
- Git 提交首行格式：`#序号 说明`（见 `.cursor/rules/sequential-commit-msg.mdc`）。
- UI 视觉：深色 + teal 脊柱轴（以 `design/` 原型为准）。
- 同题事件 = 同一主题的第三方平行报道（`SourceRef[]`），非主时间轴节点互链；进展条目自带事件源与同题。
- 技术路线：SPA 前端 + REST/JSON API + PostgreSQL（分阶段见 [plans/mvp-phases.md](plans/mvp-phases.md)）。
- 主轴下钻：主轴与子轴样式与数据结构**同构**（轴 = 节点集合，下钻仍为同形集合，仅数据不同）；见 RAW-012 与 [design/model/schema.md](design/model/schema.md)。

## 待办
- 确定技术栈与工程骨架（前端/后端/存储）。
- 按 `docs/origin.md` MVP 交付：时间轴主体、节点 CRUD、检索筛选、多时间轴、基础账号与只读分享、JSON 导出。
- 按 RAW-012 收敛 `design/` 主轴下钻原型（L1 与 L2/L3 同构节点集合），再对齐实现。

已完成记录 → [plans/done.md](plans/done.md)

## 风险
- MVP 清单同时覆盖账号、分享与导出，范围偏大；需分阶段验收，避免首版无法闭环。
- 现行原型 L1/`EventNode` 与 L2–L3/`SpineItem` 尚未同构，与 RAW-012 存在差距，业务实现前需先改模型与原型。

## 下一步
确认 Forge F1 采集完成并进入 F2 分析（[forge/status.md](forge/status.md)）；RAW-012 已登记，可直接确认进入 F2。
