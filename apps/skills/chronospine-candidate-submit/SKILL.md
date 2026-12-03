---
name: chronospine-candidate-submit
description: >-
  把本会话已整理好的 ChronoSpine 事件草稿（来自 chronospine-candidate-draft 或其他提问）
  经字段校验/补全后，用 chronospine MCP 的 submit_candidates 写入目标时间轴候选池；
  不确认入轴。当用户点名 chronospine-candidate-submit、说「用 ChronoSpine MCP 入候选」、
  「submit_candidates」、或使用「/chronospine-candidate-submit」
  「/chronospine-candidate-submit <时间轴名称>」时使用。
  典型：「/chronospine-candidate-submit」或「/chronospine-candidate-submit DeepSeek」。
version: 1.0.0
disable-model-invocation: true
---

# ChronoSpine 入候选

把**已有检索/整理结果**提交到候选池。配套草稿技能：`chronospine-candidate-draft`（只整理不提交）。

## 触发

```text
/chronospine-candidate-submit
/chronospine-candidate-submit <时间轴名称>
```

示例：`/chronospine-candidate-submit` · `/chronospine-candidate-submit DeepSeek`

## 硬性禁止

- **禁止**确认 / 拒绝候选、写入正式时间轴节点（MCP 无 confirm，也不要走 REST 确认）
- **禁止**编造证据、日期、URL 以凑齐字段
- 无可用事件草稿时：**禁止**空提交；请用户先跑草稿技能或提供事件列表

## 前置

1. chronospine MCP 已连接（工具：`list_timelines`、`list_phases`、`submit_candidates`、`list_candidates`）  
2. 调用前用动态工具发现读 schema，再 `CallDynamicTool`（本机命名空间常见为 `user-chronospine`）  
3. 缺 token / 401 → 提示按仓库 `docs/mcp-agent-ingest.md` 配 `CHRONOSPINE_TOKEN`，中止提交

## 强制工作流

按顺序执行，不得跳过。

### 1. 锁定目标时间轴

1. 调用 **`list_timelines`**。  
2. 解析触发消息：技能名后的非空文本视为**时间轴名称提示**（如 `DeepSeek`）。  
3. 匹配规则：

| 情况 | 动作 |
|------|------|
| 名称与某轴 `title` **唯一**精确或唯一清晰包含匹配 | 直接用该轴 `id`，进入步骤 2 |
| 未带名称，但本会话草稿/上文**唯一**点名过某轴且与列表唯一对应 | 可用该轴，并在回复里写明选用了哪条 |
| 未带名称、或多条匹配、或无法确定 | **必须用 AskQuestion 卡片**列出时间轴供选择（见下）；选完再进步骤 2 |
| 列表为空 | 请用户先在 Web 新建时间轴后重试；中止 |

**AskQuestion（时间轴选择）**

- `title`：如「选择 ChronoSpine 目标时间轴」  
- 一题：选项 = 各轴 `title`（可在 label 附 `nodeCount`）；推荐项放第一；保留「其他（我会在下一条消息说明）」  
- **禁止**用正文编号列表代替卡片  
- AskQuestion 工具不可用时：极简列出轴名请用户回复选项字母/全名，并说明「当前无法用选项卡片」

用户选定前**不要**调用 `submit_candidates`。

### 2. 校验并补全必填字段

事件来源优先级：

1. 本会话中 `chronospine-candidate-draft`（或等价）已产出的候选草稿  
2. 用户消息 / 上文中已结构化的事件列表  
3. 皆无 → 请用户先 `/chronospine-candidate-draft <问题>` 或粘贴事件；中止

对每条检查（提交硬门槛）：

| 字段 | 要求 |
|------|------|
| `title` | 非空 |
| `evidenceSnippets` | ≥1，且每条 `snippet` 非空 |
| `sourceUrl` / 证据 `url` | 有网页则尽量补全；无则可省略（将生成 `agent://`） |
| `publishedAtRaw` / `publishedAtNormalized` | 能补则补；缺 normalized 仍可提交，但须在汇报中提醒 Web 确认前要补时间 |
| 顺序 | **早 → 晚**；无日期放最后 |
| 条数 | 1～50；超出则分批提交并说明 |

缺必填（尤其证据）→ 针对性检索 / `WebFetch` 补全，再检一次。补不到 → 该条降置信度并保留真实缺口，或征得用户同意后**剔除**该条再提交；**不要编造**。

推荐：锁定 `timelineId` 后调用 **`list_phases`**，在 `summary`/`tags` 注明「建议阶段：…」（仍不写 `phaseId`）。

字段细节见 [reference.md](reference.md)；与草稿技能共用约定见 `chronospine-candidate-draft` 的 `reference.md`。

### 3. 写入候选池

调用 **`submit_candidates`**：

```json
{
  "timelineId": "<从步骤 1>",
  "provenance": {
    "producer": "cursor",
    "tool": "chronospine-candidate-submit",
    "runId": "<可选：会话或日期戳>"
  },
  "events": [ /* 早→晚，每条含 title + evidenceSnippets */ ]
}
```

可选：再 **`list_candidates`**（`status=candidate`）核对。

### 4. 向用户汇报

```markdown
## 入候选结果
- 时间轴：<title>（id 可省略或截短）
- createdCount：…
- 去重/跳过提示：（若有）
- 建议阶段：（若 list_phases 有标注）

## 请你这边
打开该轴 → **候选池** → 补时间/证据 → 选阶段 → **确认入轴**。
Agent 不会确认入库。
```

## 与草稿技能配合

```text
/chronospine-candidate-draft DeepSeek 公司发展里程碑（创立、融资、产品、风险）
→ 核对草稿
/chronospine-candidate-submit DeepSeek
```

仅有草稿、轴名已在上文唯一出现时，可只发 `/chronospine-candidate-submit`。

## 版本记录

- **1.0.0**（2026-12-03）：初版 — 选轴（AskQuestion）→ 字段补全 → submit_candidates；不确认入轴。
