# Phase 5 Plan — LLM 采集（首版）

状态：草案已确认，可执行  
日期：2026-11-29  
主文档：[docs/llm-ingestion-roadmap.md](../docs/llm-ingestion-roadmap.md)

## 约束

- 在现有 `apps/web` 与 `apps/api` 上增量实现，不新起第二套服务
- 首版只做“候选池 + 人工确认”，不做全自动直写正式节点
- 保留证据链：无 `evidenceSnippets` 不得进入可确认态

## TODO

- [x] **TODO-501**（依赖：无）— 候选模型与 API 协议
  - API：`POST /api/ingest/bootstrap`、`POST /api/ingest/node`、`POST /api/ingest/confirm`
  - 模型：`IngestCandidate`、`IngestEvidence`、`IngestJob`
  - DoD：完成 DTO 与最小持久化模型；已落地三条 ingest API 骨架与 EF 迁移

- [x] **TODO-502**（依赖：TODO-501）— 单 URL 采集链路首版
  - 能力：抓取 URL 正文、结构化抽取、候选入库、置信度与证据落盘
  - DoD：输入一个 URL 可得到单条候选；当前以本地 Extractor 占位（`todo-502-local-extractor-v1`），后续替换为真实 LLM 抽取

- [x] **TODO-503**（依赖：TODO-501/502）— 候选确认 UI
  - 能力：候选列表、查看证据、确认创建、拒绝、编辑后确认
  - DoD：已提供 `URL采集` 弹窗；支持采集、候选编辑、确认入轴、拒绝；确认后刷新时间轴

- [x] **TODO-504**（依赖：TODO-503）— 官网 Bootstrap 异步任务执行器
  - 能力：队列轮询、站点发现、批量采集、任务状态追踪
  - DoD：已实现后台 Worker；任务状态覆盖 `queued/running/completed/failed`；候选计数/指标回写；每 URL 失败重试；支持任务查询 API

- [x] **TODO-505**（依赖：TODO-502）— 双协议 LLM 抽取器
  - 能力：`Llm:Provider` 切换 OpenAI Chat Completions / Anthropic Messages；Local 回退；统一 JSON schema 抽取
  - DoD：配置驱动接线；无 Key 时仍可用本地抽取；失败可回退本地

- [x] **TODO-506**（依赖：TODO-502/503）— 去重与同题聚合规则首版
  - 能力：域名+标题归一+日期指纹；同域+近日期+标题相似度同题；确认前提示；精确匹配合并同题来源
  - DoD：`IngestDedupe` + 候选 `dedupeMatches`；确认 `merged_same_topic` / `created`；前端确认对话框提示

## 验收

- 输入官网地址可以触发 bootstrap 任务并看到候选计数
- 输入单 URL 可以在可接受时延内得到候选草稿
- 候选确认后可在时间轴编辑页看到新节点
- 无证据候选不可确认
