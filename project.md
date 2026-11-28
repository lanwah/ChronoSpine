# 项目看板

## 项目目标
ChronoSpine 是以**竖向时间轴**为核心视图、用于记录与追溯事物发展过程中重要事件节点的软件。MVP 范围见 [docs/origin.md](docs/origin.md) 第 4–6 节。

## 当前状态
- 阶段 0–2 完成：库页多轴 CRUD、封面渐变、轴内关键词/标签/阶段/时间范围筛选；目视验收通过。
- 整盘路线：[plans/mvp-phases.md](plans/mvp-phases.md)（0–2 齐；3–4 未做）。
- API：时间轴列表 CRUD、聚合读、节点筛选查询、节点/进展 CRUD、幂等 seed。
- 技术栈：Vite+React+TS / ASP.NET Core Minimal APIs / EF Core + **SQLite（阶段 0–2）**，后期升 PG。

## 关键决策
- 竖向时间轴为核心差异点；MVP 不做以横向时间轴为主视图（见 `docs/origin.md` §6）。
- 界面先中文、命名英文，预留 i18n（见 `docs/origin.md` §5）。
- Git 提交首行格式：`#序号 说明`（见 `.cursor/rules/sequential-commit-msg.mdc`）。
- UI 视觉：深色 + teal 脊柱轴（以 `design/` 原型为准）。
- 同题事件 = 同一主题的第三方平行报道（`SourceRef[]`），非主时间轴节点互链；进展条目自带事件源与同题。
- 技术路线：SPA + REST/JSON；**Vite+React+TS** / **ASP.NET Core Minimal APIs** / **EF Core**；存储 **阶段 0–2 = SQLite，长期目标 PostgreSQL**（见 [forge/analysis.md](forge/analysis.md)）。
- Forge：以 `design/` 为产品参照，可跳过 F3；阶段 1–2 切片已关闸（见 `forge/`）。
- 主轴下钻：中间脊柱各层样式与数据结构**同构**；侧栏子轴模式主轴与右侧小轴样式可不同（见 RAW-012）。
- 主轴下钻：可下钻节点须有可感知标识/提示（双击进入子事件）；侧栏模式不显示（见 RAW-013）。
- 时间正/倒序为全局视图设置：主轴、下钻子轴、侧栏子轴均跟随（见 RAW-014）。
- 库页封面：渐变色对 `coverFrom`/`coverTo`；删轴硬删级联；轴内筛选客户端为主 + `GET …/nodes` 查询 API。

## 待办
- [ ] 阶段 3–4：分享导出、账号可见性（见 [plans/mvp-phases.md](plans/mvp-phases.md)）

已完成记录 → [plans/done.md](plans/done.md)

## 风险
- MVP 清单同时覆盖账号、分享与导出，范围偏大；需分阶段验收，避免首版无法闭环。
- 先 SQLite 后升 PG：需避免专有 SQL；升级时另排迁移任务，非改连接串即可。

## 下一步
与用户确认：是否开阶段 3 Forge 切片（只读分享链接 + JSON 导出，见 [plans/mvp-phases.md](plans/mvp-phases.md)）。
