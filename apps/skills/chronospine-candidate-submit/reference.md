# 入候选提交参考

对齐仓库：`docs/mcp-agent-ingest.md`、`docs/mcp-agent-prompt-templates.md`。

## MCP 调用顺序

1. `list_timelines` → 得 `timelineId`  
2. `list_phases`（推荐）→ 草稿标注建议阶段名  
3. `submit_candidates` → 写入候选池  
4. `list_candidates`（可选）→ 核对  

**不要**确认 / 拒绝。

## submit_candidates 必填

| 参数 | 说明 |
|------|------|
| `timelineId` | 目标轴 |
| `events` | 1～50 条，早→晚 |
| `events[].title` | 必填 |
| `events[].evidenceSnippets` | 必填，≥1 条非空 `snippet` |

常用可选：`summary`、`description`、`publishedAtRaw`、`publishedAtNormalized`、`confidence`（服务端 cap 0.75）、`tags`、`sourceUrl`。

无 `sourceUrl` → 服务端生成 `agent://{producer}/{runId|index}`。

## 置信度与伪 URI

- 有可靠网页证据：可较高（仍会被 cap 到 0.75）  
- 仅主张 / 无 URL：建议 ≤0.55，locator 可用 `agent:claim`  

## 故障速查

| 现象 | 处理 |
|------|------|
| MCP 未连接 / token | 配 `CHRONOSPINE_TOKEN`，见 mcp-agent-ingest |
| 401 | 重新 login 换 JWT |
| 400 缺 evidence | 补 snippet 或剔除该条 |
| 400 sourceUrl | 仅 `http(s)://` 或省略 |
| 提交成功轴上无节点 | 正常；去 Web 候选池确认 |

## 配套

- 草稿采集：`../chronospine-candidate-draft/SKILL.md`  
- 字段形状：`../chronospine-candidate-draft/reference.md`  
