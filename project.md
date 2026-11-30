# 项目看板

## 项目目标
ChronoSpine 是以**竖向时间轴**为核心视图、用于记录与追溯事物发展过程中重要事件节点的软件。当前已完成 MVP（阶段 0–4），下一阶段聚焦“低成本高质量的数据采集”。

## 当前状态
- 阶段 0–4 完成并关闸；MVP 主路径已闭环（见 [plans/mvp-phases.md](plans/mvp-phases.md)）。
- LLM 采集链路 501–504 已落地；双协议抽取器已接线（OpenAI / Anthropic / Local）。
- 默认 `Llm:Provider=Local`（无 Key 也可跑）；配置 Key 后按协议调用真实模型。
- 方案与协议说明：[docs/llm-ingestion-roadmap.md](docs/llm-ingestion-roadmap.md) §10。
- 技术栈：Vite+React+TS / ASP.NET Core Minimal APIs / EF Core + SQLite（后期升 PG）。

## 关键决策
- 竖向时间轴仍是核心差异点；横向主视图继续排除在 MVP 外（见 `docs/origin.md`）。
- LLM 采集双阶段：官网历史补全 + 单 URL 增量；结果先入候选池，人工确认后再入正式轴。
- LLM 协议：**同时支持 OpenAI Chat Completions 与 Anthropic Messages**，由 `Llm:Provider` 切换；`Local` 为无 LLM 回退。
- 抽取输出统一内部 JSON schema（与厂商协议解耦）；失败可回退本地 HTML 抽取。

## 待办
- [ ] 增加候选质量策略：低置信候选高亮、关键字段缺失禁确认的前端提示细化
- [ ] 增加 Bootstrap 可视化任务面板：显示队列状态、已发现 URL 数、失败明细与重试入口
- [ ] 去重与同题聚合规则首版（原 roadmap TODO-505 语义，编号顺延）

已完成记录 → [plans/done.md](plans/done.md)

## 风险
- LLM 幻觉与时间误判：证据片段、置信度门槛、人工确认三重约束。
- 外部页面结构不稳定：sitemap/列表/正文失败需降级。
- API Key 勿提交仓库：用环境变量 `Llm__ApiKey` 或本机覆盖配置。

## 下一步
复制 `apps/api/appsettings.local.json.example` → `appsettings.local.json`，填入 Provider/ApiKey/BaseUrl/Model 后重启 API，用「URL采集」跑通真实抽取并确认入轴。
