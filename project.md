# 项目看板

## 项目目标
ChronoSpine 是以**竖向时间轴**为核心视图、用于记录与追溯事物发展过程中重要事件节点的软件。当前已完成 MVP（阶段 0–4），下一阶段聚焦“低成本高质量的数据采集”。

## 当前状态
- 阶段 0–4 完成并关闸；MVP 主路径已闭环（见 [plans/mvp-phases.md](plans/mvp-phases.md)）。
- 采集主路径：**智能采集**（地址或话题 → 抓取/检索 → LLM 拆多条候选）；会话/单 URL/官网仍在下拉中。
- Agent 薄 MCP（`apps/mcp` **0.1.3**）含 `list_nodes`：可查正式轴节点做分析/入候选去重；见 [docs/mcp-agent-ingest.md](docs/mcp-agent-ingest.md)。
- **LongCatAI** 轴已有正式节点与 changelog 向候选；**DeepSeek** 轴仍有待审/已入轴模型与公司里程碑。
- 候选池按事件时间正序；顶栏「候选池」入口；入候选技能要求提交前 `list_candidates`（推荐 `list_nodes`）去重。
- 节点编辑：阶段 combobox +「阶段管理」；标签可手写或「选择标签」；MCP `list_tags`。

## 关键决策
- 竖向时间轴仍是核心差异点；横向主视图继续排除在 MVP 外（见 `docs/origin.md`）。
- LLM 采集：官网 Bootstrap + 单 URL 增量 + 会话采集；结果先入候选池，人工确认后再入正式轴。
- LLM 协议：**同时支持 OpenAI Chat Completions 与 Anthropic Messages**，由 `Llm:Provider` 切换；`Local` 为无 LLM 回退。
- 抽取输出统一内部 JSON schema（与厂商协议解耦）；失败可回退本地 HTML 抽取。
- 会话采集：聊天可 `search`/`fetch_urls`；与「生成候选」分步；`sourceType=session`；顶栏统一「采集」下拉入口（见 [plans/session-ingest.md](plans/session-ingest.md) §0）。
- Agent 挂候选：REST 批量提交 + `sourceType=agent`；无网页允许 `agent://` 伪 URI但必须有证据；Cursor 经 `apps/mcp` 挂载（见 [plans/agent-ingest.md](plans/agent-ingest.md) §0 / §8）。
- 候选池顺序：按事件时间正序（无日期靠后）；Agent `events` 约定早→晚提交。

## 待办
- （当前无未完成看板项）

已完成记录 → [plans/done.md](plans/done.md)

## 风险
- LLM 幻觉与时间误判：证据片段、置信度门槛、人工确认三重约束；纯话题无 URL 时置信度更低。
- 外部页面结构不稳定：sitemap/列表/正文失败需降级；分享页依赖 meta/HTML 可抓性。
- API Key 勿提交仓库：用环境变量 `Llm__ApiKey` 或本机覆盖配置。

## 下一步
重启/刷新 chronospine MCP 后，用 `list_nodes` 抽查 LongCatAI（或 DeepSeek）正式节点；确认工具可用后再按需继续候选审核。
