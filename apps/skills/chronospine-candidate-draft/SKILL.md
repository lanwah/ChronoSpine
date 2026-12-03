---
name: chronospine-candidate-draft
description: >-
  按用户问题检索并整理 ChronoSpine 入候选所需事件草稿（对齐 submit_candidates 的 events 字段），
  按时间早→晚回答；不调用 MCP、不 submit_candidates、不入正式轴。
  当用户点名 chronospine-candidate-draft、说「整理 ChronoSpine 候选草稿」、
  「按 MCP events 字段整理」、或使用「/chronospine-candidate-draft <问题>」时使用。
  典型：「/chronospine-candidate-draft DeepSeek 公司发展里程碑（创立、融资、产品、风险）」。
version: 1.0.0
disable-model-invocation: true
---

# ChronoSpine 候选草稿采集

根据问题做检索与字段补全，产出**可入候选的事件草稿**。本技能**只整理、不提交**；入候选交给后续配套技能。

## 触发

```text
/chronospine-candidate-draft <问题>
```

示例：`/chronospine-candidate-draft DeepSeek 公司发展里程碑（创立、融资、产品、风险）`

消息里紧跟技能名后的内容即为**问题**；若只有技能名无问题 → 请用户补一句主题/范围后中止。

## 硬性禁止

- **禁止**调用 chronospine MCP 的 `submit_candidates`（或等价 REST）
- **禁止**确认/拒绝候选、写入正式时间轴节点
- **禁止**编造日期、引语、URL；无来源则标低置信度并写明疑点

可选：若对话已指定时间轴且 MCP 可用，可用 `list_phases` **仅**为草稿标注「建议阶段」；仍不得提交。

## 强制工作流

按顺序执行，不得跳过。

### 1. 解析问题与检索范围

从用户消息取出问题全文，拆出：

| 项 | 做法 |
|----|------|
| 主体 | 公司 / 产品 / 人物等 |
| 主题维度 | 如创立、融资、产品、风险；用户写了「只要/不要」须遵守 |
| 时间窗 | 有则记下；无则不臆造截止日 |
| 素材 | 若用户附了 URL / 粘贴正文，优先采用 |

### 2. 首轮检索

用可用检索工具（`WebSearch` / `WebFetch` / `XSearch` 等）围绕**完整问题**检索。优先权威来源：官网、融资/产品公告、监管或主流媒体报道。

产出候选事件清单草稿（可先粗），每条尽量带：标题要点、时间线索、来源 URL、可摘录证据。

### 3. 字段完备性检查 → 针对性补检

对每条事件对照下表；缺项则**只针对缺口**再检索（勿整题重搜）。

| 字段 | 必备？ | 补全标准 |
|------|--------|----------|
| `title` | 是 | 一句事件名，非散文 |
| `evidenceSnippets[].snippet` | 是 | ≥1 条可核对原文/引语/明确主张 |
| `evidenceSnippets[].url` / `sourceUrl` | 强烈建议 | 有网页则填；无则 `sourceUrl` 可空（后续会 `agent://`），`confidence` 宜 ≤0.55 |
| `publishedAtRaw` | 建议 | 保留原文说法，如 `2024 年 1 月` |
| `publishedAtNormalized` | 建议 | 能定则 ISO-8601 UTC；否则 `null`，summary 注明不确定 |
| `summary` / `description` | 建议 | 摘要；可写「建议阶段：…」 |
| `tags` | 可选 | 如 `funding`、`product`、建议阶段名 |
| `confidence` | 建议 | 0～1；与证据强度一致（服务端提交时硬顶 0.75，草稿可写真实估计） |

硬约束对齐 MCP：单次草案 **≤50** 条；超出则先给最重要一批并说明省略项。详细字段说明见 [reference.md](reference.md)。

补检优先级：缺证据 / 缺时间 / 缺 URL → 缺 summary/tags。补不到则保留缺口并降低 `confidence`，**不要编造**。

### 4. 排序与回答用户

1. 按事件时间**早 → 晚**排序；无日期的放最后。  
2. 用时间线回答用户原问题（可读叙述 + 结构化草稿）。  
3. 文末给自检与「下一步可入候选」提示（勿自动提交）。

## 输出模板

```markdown
## 问题回答（时间线）
按早→晚用短段落或编号概括检索结论，直接回应用户问题。

## 候选草稿（events，早→晚）

### 1. <title>
- publishedAtRaw: …
- publishedAtNormalized: … | null
- confidence: …
- tags: […]
- sourceUrl: …
- summary: …
- evidenceSnippets:
  - snippet: "…"
    url: … | null
    locator: …（可选）

（其余条目同结构）

## 字段缺口
- 列出仍缺证据/时间/URL 的条目与原因；无则写「无」

## 自检
- [ ] 每条有 title + ≥1 evidenceSnippets
- [ ] 有网页的带了 URL
- [ ] 已按早→晚；无日期在后
- [ ] ≤50 条；未编造引用
- [ ] **未**调用 submit_candidates

核对无误后，用配套技能提交：`/chronospine-candidate-submit` 或 `/chronospine-candidate-submit <时间轴名>`。
```

## 检索质量要点

- 圈清范围：用户括号里的维度（创立/融资/产品/风险）要覆盖，未要求的八卦不收。  
- 冲突来源：并列注明，取较可信者并压低 `confidence`。  
- 纯话题无网页：允许低置信度主张，snippet 标明来源性质（如「报道称…」）。  
- 与后续入候选技能衔接：本技能输出应可直接作为 `events[]` 草稿；提交见 **`chronospine-candidate-submit`**。

## 版本记录

- **1.0.0**（2026-12-03）：初版 — 问题检索 → 字段补全 → 时间线回答；明确不入候选。
