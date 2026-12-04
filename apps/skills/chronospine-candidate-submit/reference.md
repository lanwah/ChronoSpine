# 入候选提交参考

对齐仓库：`docs/mcp-agent-ingest.md`、`docs/mcp-agent-prompt-templates.md`。

## MCP 调用顺序

1. `list_timelines` → 得 `timelineId`  
2. `list_phases`（推荐）→ 草稿标注建议阶段名  
3. **`list_candidates`（强制，提交前）** → `status=candidate`；推荐再查 `confirmed`  
4. **`list_nodes`（推荐，提交前）** → 已入轴正式节点，一并去重  
5. 按标题 / URL+标题 / 标题+日期 / 指纹跳过已有项  
6. `submit_candidates` → 仅提交剩余事件（若无剩余则跳过本步）  
7. **`list_candidates`（强制，提交后）** → 核对；汇报 `createdCount` 与跳过条数  

**不要**确认 / 拒绝。

中断或「继续」重试：从步骤 3 再走，**禁止**未查询就整批重提。

## submit_candidates 必填

| 参数 | 说明 |
|------|------|
| `timelineId` | 目标轴 |
| `events` | 1～50 条，早→晚；须已去重 |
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
| 调用中断后不确定是否成功 | 先 `list_candidates`，只补缺失项 |
| 池中已有双份指纹重复 | Web 拒绝多余条；技能侧下次预过滤避免再造 |

## 配套

- 草稿采集：`../chronospine-candidate-draft/SKILL.md`  
- 字段形状：`../chronospine-candidate-draft/reference.md`  
