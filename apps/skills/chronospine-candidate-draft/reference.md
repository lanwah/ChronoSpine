# ChronoSpine 入候选字段参考

与仓库文档对齐：`docs/mcp-agent-ingest.md`、`docs/mcp-agent-prompt-templates.md`。本技能只产出草稿，不调用 MCP。

## events[] 形状

```json
{
  "title": "完成 A 轮融资",
  "summary": "宣布完成 A 轮；建议阶段：融资扩张",
  "description": null,
  "publishedAtRaw": "2024-01",
  "publishedAtNormalized": "2024-01-15T00:00:00Z",
  "confidence": 0.72,
  "tags": ["funding", "建议阶段:融资扩张"],
  "sourceUrl": "https://example.com/press/a",
  "evidenceSnippets": [
    {
      "snippet": "公司于 2024 年 1 月完成 A 轮融资…",
      "locator": "para:1",
      "url": "https://example.com/press/a"
    }
  ]
}
```

## 字段说明

| 字段 | 提交时 | 草稿采集 |
|------|--------|----------|
| `title` | 必填 | 必须写出 |
| `evidenceSnippets` | 必填，≥1 且 snippet 非空 | 必须写出；无网页可用主张型 snippet |
| `sourceUrl` | 可选；省略则服务端 `agent://…` | 有则填 `http(s)://` |
| `publishedAtRaw` | 可选 | 尽量保留原文时间说法 |
| `publishedAtNormalized` | 可选；**Web 确认入轴仍需要** | 能规范则写 UTC ISO；否则 `null` |
| `summary` / `description` | 可选 | 建议有；可注建议阶段 |
| `tags` | 可选 | 主题词 / 建议阶段名 |
| `confidence` | 可选；服务端 cap **0.75** | 按证据写 0～1 |
| 顺序 | `events` 早→晚 | 同上；无日期放最后 |

## evidenceSnippets[]

| 字段 | 说明 |
|------|------|
| `snippet` | 证据原文或主张（必填） |
| `locator` | 如 `para:2`；无 URL 时可 `agent:claim` |
| `url` | 证据页；有网页尽量填 |

## 提交侧硬限制（草稿也对齐）

- 单次最多 **50** 条  
- `sourceType` 固定为 `agent`（提交技能负责）  
- 不写 `phaseId`（确认入轴时在 Web 选；草稿用 summary/tags 建议）  
- 无 `sourceUrl` 时置信度宜更低  

## 与配套技能分工

| 技能 | 职责 |
|------|------|
| **本技能** `chronospine-candidate-draft` | 检索 + 字段补全 + 时间线回答 |
| 后续「入候选」技能 | `list_timelines` → `list_phases` → `submit_candidates` |
