---
name: chronospine-candidate-submit
description: >-
  把本会话已整理好的 ChronoSpine 事件草稿（来自 chronospine-candidate-draft 或其他提问）
  经字段校验/补全后，用 chronospine MCP 的 submit_candidates 写入目标时间轴候选池；
  提交前必须 list_candidates 去重跳过；不确认入轴。当用户点名 chronospine-candidate-submit、
  说「用 ChronoSpine MCP 入候选」、「submit_candidates」、或使用「/chronospine-candidate-submit」
  「/chronospine-candidate-submit <时间轴名称>」时使用。
  典型：「/chronospine-candidate-submit」或「/chronospine-candidate-submit DeepSeek」。
version: 1.1.1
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
- **禁止**在未调用 `list_candidates` 去重前调用 `submit_candidates`
- **禁止**对已判定为重复的草稿再次提交（见步骤 3）；整批皆重复 → **禁止**空 `events` 提交，改为汇报「全部跳过」

## 前置

1. chronospine MCP 已连接（工具：`list_timelines`、`list_phases`、`list_nodes`、`submit_candidates`、`list_candidates`）  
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

### 3. 提交前查询并去重（强制）

在**每一次**调用 `submit_candidates` 之前（含中断后重试、用户说「继续」、分批第二批），必须：

1. 调用 **`list_candidates`**，`timelineId` = 目标轴，`status=candidate`（默认即可）。  
2. **推荐**再调一次 `status=confirmed`，避免与已确认的 ingest 记录撞车。  
3. **推荐**调用 **`list_nodes`**（正式轴节点），避免与已入轴事件重复提交。  
4. 将待提交草稿与上述结果对照，**跳过**判定为重复的条目，只把剩余条目送入下一步。

**重复判定（满足任一条即跳过）**

| 条件 | 说明 |
|------|------|
| 标题相同 | 去空白后大小写不敏感比较草稿 `title` 与候选 `proposedTitle` / 节点 `Title` |
| 同源同题 | `sourceUrl` 主机+路径相同（忽略末尾 `/` 与 fragment）且标题相同；节点侧可比 `eventSource.url` |
| 同题同时 | 标题相同，且日期部分相同（候选用 `publishedAtNormalized`；节点用 `occurredAt`） |
| 已知指纹 | 若池中条目带 `dedupeFingerprint`，且与即将提交条的「host\|归一化标题\|YYYY-MM-DD」明显一致 |

同题但**日期或 URL 明显不同** → **不**自动跳过（可能是升级版/不同事件）；可在汇报里标「疑似相近，已提交请人工核」。

**中断 / 重试**

- `submit_candidates` 超时、客户端中断、或不确定是否成功 → **禁止**直接整批重提。  
- 必须先走本步骤 `list_candidates`（及推荐的 `list_nodes`）；已在池中或已入轴的跳过，只提交缺失项。  
- 若查询显示本批已全部在池中或轴上 → 不调用 `submit_candidates`，直接进入步骤 5 汇报「0 新提交，已全部跳过」。

### 4. 写入候选池

仅当步骤 3 过滤后仍有 ≥1 条事件时，调用 **`submit_candidates`**：

```json
{
  "timelineId": "<从步骤 1>",
  "provenance": {
    "producer": "cursor",
    "tool": "chronospine-candidate-submit",
    "runId": "<可选：会话或日期戳>"
  },
  "events": [ /* 早→晚，已去重，每条含 title + evidenceSnippets */ ]
}
```

提交成功后**必须**再调一次 **`list_candidates`**（`status=candidate`）核对条数；若返回体带 `dedupeMatches`，在汇报中写明（服务端可能仍创建重复告警条——以步骤 3 预过滤为主）。

### 5. 向用户汇报

```markdown
## 入候选结果
- 时间轴：<title>（id 可省略或截短）
- createdCount：…
- 跳过（已在候选/已确认）：N 条 — 简述标题或「见上批」
- 去重/服务端提示：（若有 dedupeMatches）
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

- **1.1.1**（2026-12-04）：去重推荐 `list_nodes`（已入轴正式节点）。
- **1.1.0**（2026-12-04）：提交前强制 `list_candidates` 去重；中断重试禁止整批重提；汇报含跳过条数。
- **1.0.0**（2026-12-03）：初版 — 选轴（AskQuestion）→ 字段补全 → submit_candidates；不确认入轴。
