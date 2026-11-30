# 已完成记录

按时间正序追加。每行一条：

`YYYY-MM-DD — 一句话结果`（可选：链到相关规格文档或 PR）

- 2026-10-24 — 安装项目看板规则与根目录 `project.md`
- 2026-10-24 — 在 `design/` 落地静态 UI 原型（index / timeline / share）与 MVP 领域模型说明
- 2026-10-24 — 设计原型补充节点 CRUD 弹窗、JSON 导出、阶段筛选与 `design/scripts/preview.ps1` 本地预览
- 2026-10-24 — 确认深色 UI 与 SPA+API+PostgreSQL 路线，新增 [plans/mvp-phases.md](plans/mvp-phases.md)
- 2026-10-24 — 设计原型增强：此刻脊柱标记、卡片连线、分钟时间、事件源/同题/进展子时间轴
- 2026-10-24 — 对齐三层时间轴语义：同题事件改为第三方报道（`sameTopicEvents`）、进展嵌套迷你轴、仅第三方标识与节点小时间轴 UI（见 [design/model/schema.md](../design/model/schema.md)）
- 2026-10-25 — 设计原型新增侧栏子轴/主轴下钻双模式：`SourceRef.occurredAt`、SpineItem 混排、返回与面包屑导航（见 [design/model/schema.md](../design/model/schema.md)）
- 2026-11-27 — 启用 Forge Flow 1.0.2，落盘 `forge/` 骨架（status / requirements / analysis / plan / demo）
- 2026-11-27 — Forge Q-001 确认阶段 0 切片；F1 登记 RAW-001–011（见 [forge/requirements.md](../forge/requirements.md)）
- 2026-11-27 — 修复设计原型「此刻」标记在时间倒序时仍贴底的问题（`nowInsertAfterIndex` 按 `sortAsc` 插入）
- 2026-11-27 — 阶段头改为正序段首、倒序段尾镜像，切换排序时「创立与定位」顶/底对调
- 2026-11-27 — 登记 RAW-012：主轴下钻主/子轴样式与数据结构同构（递归节点集合）；写入 `forge/requirements.md` 与 `design/model/schema.md`
- 2026-11-27 — 主轴下钻原型按 RAW-012 收敛为同构节点行（`renderAxisNodeRow`）；侧栏子轴右侧小轴未改
- 2026-11-28 — 主轴下钻可下钻节点增加 teal 徽章/外环/「双击进入子事件」提示（侧栏模式不显示）
- 2026-11-28 — 登记 RAW-013（可下钻节点标识/双击提示）；写入 `forge/requirements.md` 与关键决策
- 2026-11-28 — 登记 RAW-014（时间正/倒序全局：主轴 / 下钻子轴 / 侧栏子轴）；原型与 [design/model/schema.md](../design/model/schema.md) 已对齐
- 2026-11-28 — 将事件源/同题/进展/最新进展嵌套关系写入 [docs/origin.md](../docs/origin.md) §4.2.1
- 2026-11-28 — 用户确认 F1→F2；写入阶段 0 分析草案 [forge/analysis.md](../forge/analysis.md)
- 2026-11-28 — F2 技术栈确认：Vite+React+TS、ASP.NET Core Minimal APIs、EF Core（Q-002–004）
- 2026-11-28 — Q-005：阶段 0–1 先 SQLite、后期升 PostgreSQL；修订 RAW-002/007/010 与 [forge/analysis.md](../forge/analysis.md)
- 2026-11-28 — 技术栈细项拍板完成（Q-002–005）；待办中「确定技术栈」关闭，余「搭骨架」
- 2026-11-28 — 确认 F2 分析；跳过 F3；写入 F4 计划草案 [forge/plan.md](../forge/plan.md)（TODO-001–008）
- 2026-11-28 — 完成阶段 0 monorepo 骨架：React/Vite 三路由、Minimal API health、EF Core + SQLite 基线迁移、设计 tokens 主题、CI/占位测试与 Windows API 启动脚本。
- 2026-11-28 — 开阶段 1 Forge 切片：写入 requirements / analysis / 计划草案 TODO-101–110（见 [forge/plan.md](../forge/plan.md)）。
- 2026-11-28 — 修复 API 启动崩溃：手写 `AddTimelineDomain` 未更新 ModelSnapshot 触发 `PendingModelChangesWarning`；已用 `dotnet ef` 重生成迁移并验证 `/health`。
- 2026-11-28 — 确认 Q-101/Q-102 = A；阶段 1 F5：Web 对齐 design 主轴/双模式、API reorder、README 与最小测（见 [forge/plan.md](../forge/plan.md)）。
- 2026-11-28 — 目视验收阶段 1 通过；修编辑弹窗顶层（`showModal`）与墙钟时间无 UTC 偏移；演示轴时间已还原。
- 2026-11-28 — 开阶段 2 Forge 切片：写入 requirements / analysis / 计划草案 TODO-201–206（见 [forge/plan.md](../forge/plan.md)）。
- 2026-11-28 — 确认 Q-201/202/203 = A；阶段 2 F5：库页多轴 CRUD、筛选 API、标签云/时间范围、README 与最小测（见 [forge/plan.md](../forge/plan.md)）。
- 2026-11-28 — 目视验收阶段 2 通过；阶段 2 关闸。
- 2026-11-28 — 开阶段 3 Forge 切片：写入 requirements / analysis / 计划草案 TODO-301–306（见 [forge/plan.md](../forge/plan.md)）。
- 2026-11-28 — 确认 Q-301/302/303 = A；阶段 3 F5：ShareLink、只读分享页、JSON 导出、README 与最小测（见 [forge/plan.md](../forge/plan.md)）。
- 2026-11-28 — 目视验收阶段 3 通过；阶段 3 关闸。
- 2026-11-28 — 开阶段 4 Forge 切片：写入 requirements / analysis / 计划草案 TODO-401–406（见 [forge/plan.md](../forge/plan.md)）。
- 2026-11-28 — 确认 Q-401/402/403 = A；阶段 4 F5：JWT 鉴权、Owner/Visibility、库页登录、README 与最小测（见 [forge/plan.md](../forge/plan.md)）。
- 2026-11-28 — 目视验收阶段 4 通过；修复分享弹窗后关闸；MVP 阶段 0–4 闭环。
- 2026-11-28 — 补充 MIT LICENSE 与公开 README，发布到 GitHub（https://github.com/lanwah/ChronoSpine）。
- 2026-11-29 — 确认后续方向为 LLM 辅助采集，新增官网历史补全与单 URL 增量采集方案文档（见 [docs/llm-ingestion-roadmap.md](../docs/llm-ingestion-roadmap.md)）。
- 2026-11-29 — 完成 TODO-501 首版：新增 ingest 候选/任务模型、`/api/ingest/bootstrap|node|confirm` API 骨架与迁移（见 [forge/phase5-llm-ingest-plan.md](../forge/phase5-llm-ingest-plan.md)）。
- 2026-11-29 — 完成 TODO-502 首版：`/api/ingest/node` 接入 URL 抽取占位器并落盘候选标题/时间/证据/置信度（见 [forge/phase5-llm-ingest-plan.md](../forge/phase5-llm-ingest-plan.md)）。
- 2026-11-29 — 完成 TODO-503：编辑页新增“URL采集”候选弹窗，支持候选编辑、确认入轴、拒绝（见 [forge/phase5-llm-ingest-plan.md](../forge/phase5-llm-ingest-plan.md)）。
- 2026-11-29 — 完成 TODO-504：`bootstrap` 异步执行器上线，支持任务状态流转、候选计数回写、失败重试与任务查询 API（见 [forge/phase5-llm-ingest-plan.md](../forge/phase5-llm-ingest-plan.md)）。
- 2026-11-29 — 完成双协议 LLM 抽取：OpenAI Chat Completions + Anthropic Messages，按 `Llm:Provider` 配置切换，默认 Local 回退（见 [docs/llm-ingestion-roadmap.md](../docs/llm-ingestion-roadmap.md) §10）。
- 2026-11-30 — API 支持本机覆盖配置：`appsettings.local.json`（gitignore）+ `appsettings.local.json.example`；合并顺序 defaults ← local ← env。
- 2026-11-30 — 本机 Anthropic/LongCat 真实抽取验收通过：`/api/ingest/node` 产出 `llm-anthropic-LongCat-2.5-v1` 候选，补 `publishedAtNormalized` 后确认入轴。
- 2026-11-30 — 候选质量前端：`ingestCandidateQuality` 对齐确认门槛与置信度分档；低置信高亮、缺字段禁确认并提示原因。
- 2026-11-30 — Bootstrap 可视化任务面板：`BootstrapDialog` + metrics（discovered/failures）+ `POST /api/ingest/jobs/{id}/retry`。
- 2026-11-30 — 去重/同题聚合首版：`IngestDedupe` 指纹+相似度；确认时精确匹配合并同题，相似匹配写入同题引用并前端提示。
- 2026-11-30 — 修复 Bootstrap：进程重启后 `running` 任务无人认领；启动时自动重新排队，UI 支持对卡住的执行中任务「重新排队」。
- 2026-11-30 — Bootstrap 运行中逐步回写 discovered/processed/候选数；「重新排队」可中断当前执行并重跑。
- 2026-11-30 — 修复 URL 采集候选「编辑」看似无反应：编辑表单改在对应卡片下方展开并自动滚入视口。
- 2026-11-30 — 修复「保存候选编辑」无反馈：按钮显示保存中/已保存，成功与错误提示改在编辑区旁可见。
