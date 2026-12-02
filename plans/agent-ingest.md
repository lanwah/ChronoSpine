# Agent 候选提交（外部模型 → 候选池）

日期：2026-11-30  
状态：REST + 薄 MCP 已实现  
关联：[docs/llm-ingestion-roadmap.md](../docs/llm-ingestion-roadmap.md)、现有候选确认流

## 0. 已确认决策（2026-11-30）

| 项 | 选择 |
|----|------|
| 首版范围 | **A**：REST 批量提交 + 标准化来源；MCP 薄封装已补（`apps/mcp`） |
| 无网页 URL | **A**：允许伪 URI `agent://…`，但每条候选必须有非空 `evidenceSnippets` |
| 入库路径 | 只进候选池；**不**经 Agent 直接确认；软件内人工审核后入正式轴 |
| 与站内采集关系 | 智能采集 / URL / 官网 / 会话继续负责「站内生成候选」；本入口负责「站外已整理 → 投递候选」 |
| 候选池时间顺序 | **按事件时间正序**（`publishedAtNormalized` 升序，无日期靠后）；Agent 提交时 `events` 也应早→晚；列表 API / 落库均按此排序 |

## 1. 问题

Cursor 及其他模型整理好事件后，缺少「一键挂候选」入口：

- 现有 `/api/ingest/node`、`/analyze`、会话 extract 都假设 ChronoSpine **自己抓取/自己调 LLM**
- 直接 `POST .../nodes` 会绕开候选审核与证据门槛
- 无 MCP；也无「外部已结构化事件」的批量提交 API
- 来源难以区分站内抽取 vs 外部 Agent

## 2. 目标

1. 提供标准 **`POST /api/ingest/candidates`**：批量写入 `IngestCandidate`
2. 标准化来源：`sourceType=agent` + `provenance` + 可追溯证据
3. 复用现有候选面板确认 / 编辑 / 拒绝 / 去重提示
4. （后续）薄 MCP 包装同一 REST，便于 Cursor 挂载

## 3. 范围

### In Scope（首版）

1. `sourceType` 扩展：`agent`
2. 批量提交 API + 校验（标题、证据必填；时间可空但确认时仍按现有门槛拦截）
3. `sourceUrl`：有网页用真实 URL；否则 `agent://{producer}/{runId|uuid}`
4. `payloadJson.provenance` 固定 schema；`extractionVersion = agent-submit-v1`
5. 对 `agent` 来源的 `confidence` 服务端硬顶（建议 ≤ `0.75`）
6. 确认入库时写入节点 `EventSource`（Label / Publisher / Url）
7. 候选列表可识别 Agent 来源（简单徽章或 `sourceType` 文案即可）

### Out of Scope（首版不做）

- MCP server / Cursor `mcp.json` 示例（下一步）
- 用户级 PAT（首版继续用 JWT；文档说明如何 login 取 token）
- Agent 侧 `confirm` / `create_node`
- 改站内智能采集 / 会话 prompt

## 4. 推荐流程

```text
外部模型整理事件 JSON
  → POST /api/ingest/candidates（JWT）
  → 校验 + 置信度 cap + 去重指纹/匹配
  → 写入候选池（ingestStatus=candidate）
  → 用户在软件候选面板审核
  → confirm → 正式节点（带标准化 EventSource）
```

## 5. 数据约定

### Provenance（写入 `payloadJson`）

```json
{
  "provenance": {
    "producer": "cursor|claude|openai|script|other",
    "model": "string|null",
    "tool": "http|chronospine-mcp",
    "runId": "string|null",
    "conversationId": "string|null"
  }
}
```

### 候选侧

| 字段 | 约定 |
|------|------|
| `sourceType` | `agent` |
| `sourceUrl` | 真实 `https://…` 或 `agent://{producer}/{runId\|n}` |
| `evidenceSnippets` | **必填至少 1 条**非空 `snippet`；尽量带 `url`；无 URL 时 `locator` 可用 `agent:claim` |
| `confidence` | 客户端可报；服务端 `min(reported, 0.75)` |
| `extractionVersion` | `agent-submit-v1` |
| `dedupeFingerprint` | 复用现有 `IngestDedupe.BuildFingerprint(sourceUrl, title, publishedAtNormalized)` |

### 确认入库 EventSource

- `Label`：优先证据 URL 的可读名或 `proposedTitle` 截断；否则 `Agent ({producer})`
- `Publisher`：`provenance.producer`
- `Url`：候选 `sourceUrl`（若为 `agent://` 且证据有 https，可用首条证据 URL）
- `OccurredAt`：`publishedAtNormalized`

## 6. API 草案

### `POST /api/ingest/candidates`

鉴权：`RequireAuthorization`（JWT）。

请求：

```json
{
  "timelineId": "uuid",
  "sourceType": "agent",
  "provenance": {
    "producer": "cursor",
    "model": "composer",
    "tool": "http",
    "runId": "optional"
  },
  "events": [
    {
      "title": "完成 A 轮融资",
      "summary": "…",
      "description": null,
      "publishedAtRaw": "2024-01",
      "publishedAtNormalized": "2024-01-15T00:00:00Z",
      "confidence": 0.7,
      "tags": ["funding"],
      "sourceUrl": "https://example.com/press/a",
      "evidenceSnippets": [
        { "snippet": "…摘录…", "locator": "para:2", "url": "https://example.com/press/a" }
      ]
    },
    {
      "title": "产品公开上线",
      "summary": "对话中确认的大致时间",
      "publishedAtRaw": "2023 年中",
      "publishedAtNormalized": null,
      "confidence": 0.55,
      "tags": [],
      "sourceUrl": null,
      "evidenceSnippets": [
        { "snippet": "用户确认约 2023 年中上线", "locator": "agent:claim", "url": null }
      ]
    }
  ]
}
```

规则：

- `timelineId` 必须属当前用户
- `events` 非空；单次建议上限 50（超出 400）
- 每条 `title` 非空；每条至少一条非空 evidence
- `sourceUrl` 空则服务端生成 `agent://{producer}/{runId|candidateLocalIndex}`
- `sourceType` 首版固定按 `agent` 处理（若传入其他值可 400 或忽略为 agent）
- 响应含 `createdCount` + 候选 DTO（含 `dedupeMatches`）

响应：与 `/api/ingest/analyze` 类似的候选列表摘要即可。

### 不新增

- 不新增 Agent 专用 confirm；继续 `POST /api/ingest/confirm`
- 不新增公开匿名写入

## 7. UI（最小）

- 候选卡片：`sourceType === 'agent'` 显示「Agent」徽章；副文案可显示 `producer`
- 伪 URI `agent://…` 不作为可点击外链（或禁用跳转）
- 确认门槛不变（缺时间/证据仍拦截）

## 8. MCP（已实现）

**使用说明（推荐阅读）→ [docs/mcp-agent-ingest.md](../docs/mcp-agent-ingest.md)**

包：`apps/mcp`（`@chronospine/mcp`），stdio 薄封装同一 REST。

| Tool | 行为 |
|------|------|
| `list_timelines` | `GET /api/timelines` |
| `list_phases` | `GET /api/timelines/{id}/phases` |
| `submit_candidates` | `POST /api/ingest/candidates`（默认 provenance.tool=`chronospine-mcp`） |
| `list_candidates` | `GET /api/timelines/{id}/ingest/candidates` |

环境变量：`CHRONOSPINE_API_BASE`（默认 `http://localhost:5154`）、`CHRONOSPINE_TOKEN`（JWT）。**不**暴露 confirm。

### Cursor 挂载

1. API 已启动；`POST /api/auth/login` 取 token  
2. `pnpm install`（workspace 含 `apps/mcp`）  
3. 复制 [apps/mcp/mcp.json.example](../apps/mcp/mcp.json.example) 到 Cursor MCP 配置，替换 `<REPO_ROOT>` 与 token  
4. 或根目录：`pnpm dev:mcp`（需已设 env）

## 9. 实施切片

1. API：`POST /api/ingest/candidates` + provenance / `agent` sourceType / confidence cap / 伪 URI — 完成
2. 确认路径：EventSource 带 producer / Url 规则 — 完成
3. 前端：Agent 来源展示 — 完成
4. 测试：批量写入、无 URL、缺证据拒收 — 完成
5. MCP 包 + 配置示例 — 完成

## 10. 验收标准

- 用 JWT 批量提交 ≥2 条事件，候选池可见且 `sourceType=agent`
- 无 https 的条目以 `agent://…` 入池，且有证据；缺证据返回 400
- 人工确认后正式节点带可辨认的 Agent 来源信息
- 未确认前正式轴无新节点
- 置信度 > 0.75 的提交入库后显示值 ≤ 0.75
