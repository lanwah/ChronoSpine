# 项目看板

## 项目目标
ChronoSpine 是以**竖向时间轴**为核心视图、用于记录与追溯事物发展过程中重要事件节点的软件。当前已完成 MVP（阶段 0–4），下一阶段聚焦“低成本高质量的数据采集”。

## 当前状态
- 阶段 0–4 完成并关闸；MVP 主路径已闭环（见 [plans/mvp-phases.md](plans/mvp-phases.md)）。
- 采集主路径：**智能采集**（地址或话题 → 抓取/检索 → LLM 拆多条候选）；会话/单 URL/官网仍在下拉中。
- 会话采集：联网后合成**节点草稿**（UI 隐藏 tool 原文）；工具轮次用尽强制再整理一轮。
- 智能采集：DDG `uddg=` 解包、话题回退、并行短抓取 + 8k 语料、Timeout 默认 120。
- Agent 候选 REST + 薄 MCP 已落地：`POST /api/ingest/candidates`；`apps/mcp` 提供 `list_timelines` / `list_phases` / `submit_candidates` / `list_candidates`（见 [plans/agent-ingest.md](plans/agent-ingest.md) §8）。
- 节点编辑：阶段为可输入 combobox（匹配则关联、未匹配则创建、留空则未分组）；「阶段管理」可删未关联阶段。

## 关键决策
- 竖向时间轴仍是核心差异点；横向主视图继续排除在 MVP 外（见 `docs/origin.md`）。
- LLM 采集：官网 Bootstrap + 单 URL 增量 + 会话采集；结果先入候选池，人工确认后再入正式轴。
- LLM 协议：**同时支持 OpenAI Chat Completions 与 Anthropic Messages**，由 `Llm:Provider` 切换；`Local` 为无 LLM 回退。
- 抽取输出统一内部 JSON schema（与厂商协议解耦）；失败可回退本地 HTML 抽取。
- 会话采集：聊天可 `search`/`fetch_urls`；与「生成候选」分步；`sourceType=session`；顶栏统一「采集」下拉入口（见 [plans/session-ingest.md](plans/session-ingest.md) §0）。
- Agent 挂候选：REST 批量提交 + `sourceType=agent`；无网页允许 `agent://` 伪 URI但必须有证据；Cursor 经 `apps/mcp` 挂载（见 [plans/agent-ingest.md](plans/agent-ingest.md) §0 / §8）。

## 待办
- （当前无未完成看板项）

已完成记录 → [plans/done.md](plans/done.md)

## 风险
- LLM 幻觉与时间误判：证据片段、置信度门槛、人工确认三重约束；纯话题无 URL 时置信度更低。
- 外部页面结构不稳定：sitemap/列表/正文失败需降级；分享页依赖 meta/HTML 可抓性。
- API Key 勿提交仓库：用环境变量 `Llm__ApiKey` 或本机覆盖配置。

## 下一步
重启 MCP（或重载 Cursor MCP 配置）后用 `list_phases` 对照目标轴阶段，再试 `submit_candidates` 挂候选并在 Web 确认入轴时选阶段。
