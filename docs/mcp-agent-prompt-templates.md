# ChronoSpine MCP：采集提问与入候选话术模板

日期：2026-12-02  
配套工具说明：[mcp-agent-ingest.md](mcp-agent-ingest.md)  
方案：[plans/agent-ingest.md](../plans/agent-ingest.md)

本文只规范**你怎么对 Agent 说话**，方便稳定产出可入候选池的事件，并触发 `submit_candidates`。不替代 MCP 配置与字段契约（见配套说明）。

## 0. 两步用法（先记这个）

| 步骤 | 目的 | 触发关键词（建议原样带上） |
|------|------|---------------------------|
| **① 采集整理** | 从链接 / 话题 / 粘贴文本抽出可挂候选的事件草稿 | 「整理成 ChronoSpine 候选草稿」「按 MCP events 字段整理」 |
| **② MCP 入候选** | 调用 chronospine MCP 写入候选池 | 「用 ChronoSpine MCP 入候选」「submit_candidates」 |

推荐流程：先 ① 核对草稿 → 再 ② 提交。信息已很干净时可一步到位（见 §3.2）。

确认入轴仍在 Web **候选池**完成；Agent / MCP **不会**确认入库。

---

## 1. MCP 需要什么（采集时对准这些字段）

整理时尽量覆盖下列项；缺项会在 Web 确认前补，但缺证据无法提交。

| 字段 | 必填？ | 采集时怎么问 / 怎么写 |
|------|--------|------------------------|
| 目标时间轴 | 提交时必填 | 标题或 `timelineId`；不确定就写「先 list_timelines」 |
| `title` | 是 | 一句事件名，避免散文 |
| `evidenceSnippets[].snippet` | 是 | 可核对的原文、引语或明确主张；每条 ≥1 |
| `sourceUrl` / 证据 `url` | 强烈建议 | 有网页就填；无网页会生成 `agent://…`，置信度宜更低 |
| `publishedAtRaw` | 建议 | 原文时间说法，如 `2024 年 1 月`、`2023 年中` |
| `publishedAtNormalized` | 建议 | 能规范则写 ISO-8601 UTC；确认入轴时仍需要规范化时间 |
| `summary` / `description` | 可选 | 摘要 / 详述；可写「建议阶段：xxx」 |
| `tags` | 可选 | 如 `funding`、建议阶段名 |
| `confidence` | 可选 | 0～1；服务端硬顶 **0.75** |
| 顺序 | 约定 | **`events` 按事件时间早 → 晚**；无日期放最后 |

硬限制（提交时）：单次最多 **50** 条；`sourceType` 固定为 `agent`；不写 `phaseId`（阶段在 Web 确认时选；草稿可用 summary/tags 注明建议阶段）。

---

## 2. ① 如何提问，才能采集出有用数据

### 2.1 完整采集模板（推荐）

把尖括号换成你的内容后发给 Agent：

```text
【ChronoSpine 候选草稿采集】

目标时间轴：<标题或「未定，先列出我的轴让我选」>
主题 / 范围：<例如：公司发展里程碑；只要融资与产品发布；排除八卦>

素材（可多选）：
- 链接：
  1. <url>
  2. <url>
- 或粘贴正文 / 纪要 / 对话要点：
  <……>
- 或纯话题（无链接，允许低置信度 agent 证据）：
  <一句话话题>

请整理为「可 submit_candidates 的事件列表」，不要调用 MCP、不要入正式轴。

输出要求：
1. 每条独立事件：title、summary、publishedAtRaw、publishedAtNormalized（能定则定，否则 null）、confidence、tags、sourceUrl、evidenceSnippets
2. 按事件时间从早到晚排序；无日期放最后
3. 每条至少 1 条非空 evidenceSnippets；有网页则证据尽量带来源 url
4. 先对照该轴已有阶段（若你能查 list_phases 或我告知阶段名），在 summary 或 tags 写「建议阶段：…」；标签优先复用 list_tags
5. 不确定的时间 / 事实：降低 confidence，并在 summary 注明疑点；禁止编造日期或引用
6. 单次草案控制在 50 条以内；超出则先给最重要的一批并说明省略了什么

最后用表格或编号列表给我核对；等我确认后再说「入候选」。
```

### 2.2 最短采集版

```text
按 ChronoSpine MCP events 字段，把下面素材整理成候选草稿（早→晚，每条要有证据；先别 submit）：
目标轴：<标题>
素材：<链接或粘贴文本>
```

### 2.3 提问技巧（提高可用率）

- **圈范围**：写清「只要 / 不要」的主题、时间窗、是否含传闻。  
- **给可核验来源**：优先 URL 或可引用原文；纯口述要标明「用户主张」。  
- **要结构化输出**：点名字段名，避免只要「讲个故事」。  
- **显式禁止入轴 / 先别 MCP**：避免 Agent 未核对就提交。  
- **阶段只建议不绑定**：候选暂无 `phaseId`，用文字标注即可。  
- **分批**：素材很大时要求「先里程碑 20 条」，确认后再补第二批。

### 2.4 自检清单（发出去或收草稿时扫一眼）

- [ ] 每条有标题 + ≥1 条证据  
- [ ] 有网页的条目带了 URL  
- [ ] 时间：raw 与（尽量）normalized 齐；不确定已标明  
- [ ] 列表已按早 → 晚  
- [ ] 已标建议阶段（若轴上有阶段）  
- [ ] 无编造引用；条数 ≤50  

---

## 3. ② 如何表述：把采集结果用 MCP 入候选

### 3.1 完整入候选模板（推荐）

```text
【ChronoSpine MCP 入候选】

动作：用 chronospine MCP 把下列事件提交到候选池（submit_candidates）。
不要确认/拒绝入轴；提交后可选 list_candidates 核对。

目标时间轴：<时间轴标题，或 timelineId>
（若不确定：先 list_timelines；选标题含「<关键字>」的轴）

工作流：
1. list_timelines → 锁定 timelineId
2. list_phases → 便于核对建议阶段名（仍不写 phaseId）
3. list_tags → 优先复用已有标签名
4. list_nodes / list_candidates → 与已入轴节点、待审候选去重
5. submit_candidates（events 早→晚；每条有 evidenceSnippets；仅提交未重复项）
6. list_candidates 回报 createdCount / 跳过条数

事件（已核对，可直接用；或附上一轮草稿）：
1. <title> | <时间> | <证据或链接> | 建议阶段：<名>
2. …

提交后简要告诉我：createdCount、时间轴名、建议我去 Web 候选池怎么审。
```

### 3.2 最短入候选版（草稿已在对话里）

```text
用 ChronoSpine MCP 入候选：时间轴「<标题>」，把上面整理好的事件 submit_candidates；
先 list_timelines / list_phases / list_tags / list_nodes / list_candidates 去重；events 早→晚；每条要有证据；不要确认入轴。
```

### 3.3 一步到位（采集 + 提交）

仅在素材可信、你接受「整理完直接挂候选」时使用：

```text
【ChronoSpine MCP：采集并入候选】

目标时间轴：<标题>
素材：<链接 / 粘贴 / 话题>

请先整理为符合 submit_candidates 的 events（早→晚，每条 evidenceSnippets），
再调用 chronospine MCP：list_timelines → list_phases → list_tags → list_nodes → list_candidates 去重 → submit_candidates；
不要确认入轴；完成后用 list_candidates 核对并汇报 createdCount / 跳过条数。
```

### 3.4 表述禁忌（容易触发失败或误操作）

| 少说 | 原因 |
|------|------|
| 「记到时间轴上」「直接入库」 | 易被理解成正式节点；MCP 只能入**候选** |
| 不点名 chronospine / MCP / 入候选 | Agent 可能只聊天整理，不调工具 |
| 无目标轴、无证据的长文一丢 | 缺 `timelineId` / `evidenceSnippets` 会 400 |
| 要求 Agent「确认入轴」 | 工具故意不提供 confirm |

---

## 4. 端到端小例子

**① 采集**

```text
【ChronoSpine 候选草稿采集】
目标时间轴：DeepSeek
主题：公司发展里程碑（创立、融资、产品、风险）
链接：https://example.com/about
请整理为可 submit 的事件列表，先别调 MCP。
```

**② 入候选（核对后）**

```text
用 ChronoSpine MCP 入候选：时间轴「DeepSeek」，把上面草稿 submit_candidates；
先 list_timelines/list_phases/list_tags/list_nodes/list_candidates 去重；不要确认入轴。
```

之后在 Web：打开该轴 → **候选池** → 补时间/证据 → 选阶段 → **确认入轴**。

---

## 5. 相关文档

- MCP 工具、JWT、故障排查：[mcp-agent-ingest.md](mcp-agent-ingest.md)  
- REST / 数据约定：[plans/agent-ingest.md](../plans/agent-ingest.md)  
- 站内智能采集 / 会话采集方向：[llm-ingestion-roadmap.md](llm-ingestion-roadmap.md)  
