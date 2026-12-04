# ChronoSpine MCP 使用说明（Agent 挂候选）

日期：2026-11-30  
包：[`apps/mcp`](../apps/mcp)（`@chronospine/mcp`）  
方案：[plans/agent-ingest.md](../plans/agent-ingest.md)

## 1. 做什么

本 MCP 是对现有 REST 的**薄封装**，让 Cursor / 其他 MCP 客户端把整理好的事件**写入候选池**。

| 会做 | 不会做 |
|------|--------|
| 列出你的时间轴 | 直接创建正式节点 |
| 查询时间轴阶段（`id` / `name` / 关联节点数） | 确认 / 拒绝候选 |
| 批量提交候选（`sourceType=agent`） | 在候选上写入 `phaseId`（确认入轴时在 Web 选阶段） |
| 查看候选列表 | 替代站内智能采集 / 会话采集 |

确认入库仍在 Web 应用的候选池完成（人工审核）。

```text
模型整理事件
  → MCP submit_candidates
  → 候选池（可 list_candidates）
  → 用户在软件里确认
  → 正式时间轴节点
```

## 2. 前置条件

1. **API 已启动**（默认 `http://localhost:5154`）  
   ```powershell
   pnpm dev:api
   # 或：dotnet run --project apps/api/ChronoSpine.Api.csproj
   ```
2. **本机已安装** Node.js 22+、pnpm 10+  
3. **仓库依赖已装**（含 `apps/mcp`）  
   ```powershell
   pnpm install
   ```
4. **JWT**：登录账号拿到 Bearer token（见 §3）

Demo 账号（若未改过）：

| 字段 | 值 |
|------|-----|
| Email | `demo@chronospine.local` |
| Password | `Demo123!` |

## 3. 获取 JWT

```powershell
curl -s -X POST http://localhost:5154/api/auth/login `
  -H "content-type: application/json" `
  -d "{\"email\":\"demo@chronospine.local\",\"password\":\"Demo123!\"}"
```

响应里的 `token`（或等价字段）即为 `CHRONOSPINE_TOKEN`。Token 过期后重新登录并更新 MCP 配置。

**不要**把 token 提交进 git；只放在本机 Cursor MCP env 或本机环境变量。

## 4. 环境变量

| 变量 | 必填 | 说明 |
|------|------|------|
| `CHRONOSPINE_TOKEN` | 是 | JWT Bearer |
| `CHRONOSPINE_API_BASE` | 否 | 默认 `http://localhost:5154`（勿带尾斜杠） |

本地单独试跑：

```powershell
$env:CHRONOSPINE_API_BASE = "http://localhost:5154"
$env:CHRONOSPINE_TOKEN = "<paste-jwt>"
pnpm dev:mcp
```

`dev:mcp` 走 stdio，适合被 Cursor 拉起；在终端里直接跑会“卡住”等待 JSON-RPC，属正常。

## 5. 在 Cursor 中挂载

1. 打开 Cursor → Settings → MCP（或编辑用户/项目 MCP JSON）  
2. 参考 [apps/mcp/mcp.json.example](../apps/mcp/mcp.json.example)，合并如下（**把路径和 token 换成你的**）：

```json
{
  "mcpServers": {
    "chronospine": {
      "command": "pnpm",
      "args": ["--dir", "D:/Projects/Other/ChronoSpine/apps/mcp", "start"],
      "env": {
        "CHRONOSPINE_API_BASE": "http://localhost:5154",
        "CHRONOSPINE_TOKEN": "<paste-jwt>"
      }
    }
  }
}
```

3. 保存后确认 MCP 列表里 `chronospine` 为已连接  
4. 对话中应能看到工具：`list_timelines`、`list_phases`、`list_tags`、`list_nodes`、`submit_candidates`、`list_candidates`

Windows 注意：`--dir` 建议用正斜杠或转义后的绝对路径；仓库根目录随本机位置修改。

## 6. 工具一览

### 6.1 `list_timelines`

无参数。列出当前用户拥有的时间轴（含 `id`、`title`、`nodeCount` 等）。

**典型用途**：提交前拿到 `timelineId`。

### 6.2 `list_phases`

| 字段 | 说明 |
|------|------|
| `timelineId` | 必填，目标时间轴 |

返回该轴下所有阶段：`id`、`name`、`sortOrder`、`colorToken`、`nodeCount`（已关联节点数）。

**典型用途**：挂候选或整理节点草稿前，先查已有阶段名称与 `id`，按时间或主题把事件归到正确阶段；确认入轴后在 Web 节点表单选同名阶段即可关联（候选池暂不含 `phaseId` 字段，可在 `summary` 或 `tags` 里注明建议阶段名）。

### 6.3 `list_tags`

| 字段 | 说明 |
|------|------|
| `timelineId` | 必填，目标时间轴 |

返回该轴正式节点上已出现的标签：`name`、`nodeCount`（使用该标签的节点数），按中文排序。

**典型用途**：挂候选前复用已有标签名，避免同义拆词；Web 节点编辑「选择标签」也走同一 REST。

### 6.4 `list_nodes`

| 字段 | 说明 |
|------|------|
| `timelineId` | 必填，目标时间轴 |
| `keyword` | 可选；标题 / 摘要 / 标签模糊匹配（大小写不敏感） |
| `tag` | 可选；标签精确匹配（大小写不敏感） |
| `phaseId` | 可选；按阶段过滤 |
| `from` / `to` | 可选；`occurredAt` 闭区间（ISO-8601） |

返回该轴**正式节点**（已确认入轴），按 `occurredAt` 升序；字段与 REST `GET /api/timelines/{id}/nodes` 一致（含 `title`、`summary`、`tags`、`phaseId`、`eventSource` 等）。

**典型用途**：分析时间轴内容；入候选前与正式节点去重；按阶段/标签/时间窗抽样。

### 6.5 `submit_candidates`

把结构化事件写入候选池。服务端规则与 REST `POST /api/ingest/candidates` 一致：

- `sourceType` 固定为 `agent`
- 每条至少 1 条非空 `evidenceSnippets`
- 无 `sourceUrl` 时生成 `agent://{producer}/{runId|index}`
- 置信度硬顶 **0.75**
- 单次最多 **50** 条
- **不会**自动入正式轴

#### 参数

| 字段 | 类型 | 说明 |
|------|------|------|
| `timelineId` | string | 必填，目标时间轴 |
| `provenance` | object | 可选；默认 `producer=cursor`，`tool=chronospine-mcp` |
| `provenance.producer` | string | 如 `cursor` / `claude` / `script` |
| `provenance.model` | string\|null | 可选模型名 |
| `provenance.tool` | string | 默认 `chronospine-mcp` |
| `provenance.runId` | string\|null | 可选；无 URL 时参与伪 URI |
| `provenance.conversationId` | string\|null | 可选 |
| `events` | array | 1～50 条事件 |

#### `events[]` 字段

| 字段 | 必填 | 说明 |
|------|------|------|
| `title` | 是 | 事件标题 |
| `evidenceSnippets` | 是 | ≥1；每项需非空 `snippet` |
| `summary` / `description` | 否 | 摘要 / 详述 |
| `publishedAtRaw` | 否 | 原始时间表述，如 `2024-01` |
| `publishedAtNormalized` | 否 | ISO-8601 UTC；**确认入轴时仍需要**规范化时间 |
| `confidence` | 否 | 0～1，服务端 cap 到 0.75 |
| `tags` | 否 | 字符串数组 |
| `sourceUrl` | 否 | `http(s)://…`；省略则用 `agent://…` |

#### `evidenceSnippets[]`

| 字段 | 说明 |
|------|------|
| `snippet` | 证据原文或主张（必填） |
| `locator` | 如 `para:2`；无 URL 时服务端可默认 `agent:claim` |
| `url` | 有网页时尽量填；确认时优先用作 EventSource |

#### 调用示例（模型侧参数形状）

```json
{
  "timelineId": "abc123…",
  "provenance": {
    "producer": "cursor",
    "model": "composer",
    "runId": "session-2026-11-30"
  },
  "events": [
    {
      "title": "完成 A 轮融资",
      "summary": "宣布完成 A 轮",
      "publishedAtRaw": "2024-01",
      "publishedAtNormalized": "2024-01-15T00:00:00Z",
      "confidence": 0.9,
      "tags": ["funding"],
      "sourceUrl": "https://example.com/press/a",
      "evidenceSnippets": [
        {
          "snippet": "公司于 2024 年 1 月完成 A 轮融资…",
          "locator": "para:1",
          "url": "https://example.com/press/a"
        }
      ]
    },
    {
      "title": "产品公开上线",
      "summary": "对话中确认约 2023 年中",
      "publishedAtRaw": "2023 年中",
      "publishedAtNormalized": null,
      "confidence": 0.55,
      "evidenceSnippets": [
        {
          "snippet": "用户确认产品约在 2023 年中公开上线",
          "locator": "agent:claim",
          "url": null
        }
      ]
    }
  ]
}
```

成功时返回 `createdCount` 与候选列表（含去重提示）。第二条无网页 URL，会以 `agent://cursor/session-2026-11-30` 一类伪 URI 入池；缺规范化时间的条目在软件里需先补时间再确认。

### 6.6 `list_candidates`

| 字段 | 说明 |
|------|------|
| `timelineId` | 必填 |
| `status` | 可选：`candidate`（默认）/ `confirmed` / `rejected` |

用于核对是否已挂上、查看去重匹配；**不能**确认或拒绝。

## 7. 推荐工作流

1. 确保 API + Web 可用；MCP 已连接  
2. 调用 **`list_timelines`**，选定目标 `timelineId`（没有则先在 Web 库里新建）  
3. （推荐）**`list_phases`** 查看现有阶段，便于在草稿里标注建议阶段  
4. （推荐）**`list_tags`** 查看已有标签，提交时优先复用  
5. （推荐）**`list_nodes`** 查看已入轴节点，便于分析与提交前去重  
6. 模型整理事件（标题、时间、证据、可选 URL）；**`events` 必须按事件时间从早到晚排列**（`publishedAtNormalized` 升序；无规范化时间的放最后）  
7. **`list_candidates`** 去重后调用 **`submit_candidates`**（服务端也会再按事件时间排序后落库；候选池列表按事件时间正序展示）  
8. 再 **`list_candidates`** 核对  
9. 打开时间轴 → **采集 / URL 采集候选**（候选池）→ 编辑补全时间/证据 → 选阶段 → **确认入轴**  
10. 候选卡片带 **Agent** 徽章；确认后节点 `EventSource.publisher` 为 provenance.producer

给模型的提示语示例：

> 使用 chronospine MCP：先 list_timelines 选轴，list_phases 看阶段，list_tags / list_nodes 了解已有标签与正式节点，list_candidates 去重后再 submit_candidates。events 按时间从早到晚；每条必须有 evidenceSnippets；有网页就填 sourceUrl；建议在 summary 或 tags 注明建议阶段名。不要尝试确认入库，让我在应用里审核。

完整的**采集提问模板**与**入候选话术**（含最短版 / 一步到位 / 自检清单）见：[mcp-agent-prompt-templates.md](mcp-agent-prompt-templates.md)。

## 8. 与 REST 的对应关系

| MCP | REST |
|-----|------|
| `list_timelines` | `GET /api/timelines` |
| `list_phases` | `GET /api/timelines/{id}/phases` |
| `list_tags` | `GET /api/timelines/{id}/tags` |
| `list_nodes` | `GET /api/timelines/{id}/nodes`（可选 `keyword`/`tag`/`phaseId`/`from`/`to`） |
| `submit_candidates` | `POST /api/ingest/candidates` |
| `list_candidates` | `GET /api/timelines/{id}/ingest/candidates?status=…` |

无 MCP 时也可直接用 curl + JWT 调同一套 API（见 [plans/agent-ingest.md](../plans/agent-ingest.md) §6）。

## 9. 故障排查

| 现象 | 排查 |
|------|------|
| MCP 启动失败 / `CHRONOSPINE_TOKEN is required` | 配置里未设 token，或 Cursor 未注入 env |
| `401` / Unauthorized | Token 过期或错误；重新 login |
| `403` / 非 owner | `timelineId` 不属于当前用户 |
| `400` 缺 evidence | 每条至少一条非空 `snippet` |
| `400` sourceUrl 非法 | 仅允许 `http(s)://` 或省略（由服务端生成 `agent://`） |
| 工具列表为空 | 检查 MCP 连接状态；`pnpm --dir apps/mcp typecheck`；路径是否指向本仓 `apps/mcp` |
| 提交成功但轴上无节点 | 正常：需在 Web 候选池确认；缺 `publishedAtNormalized` 无法确认 |
| API 连不上 | 确认 `CHRONOSPINE_API_BASE` 与 API 监听端口一致 |

## 10. 安全注意

- JWT 等同登录态：可写你名下时间轴的候选，勿分享、勿提交仓库  
- MCP **故意不提供** confirm，避免模型绕过人工审核  
- 生产环境请换强密码 / 自有账号，并限制 API 网络暴露面  

## 11. 相关文档

- 采集提问与入候选话术模板：[mcp-agent-prompt-templates.md](mcp-agent-prompt-templates.md)  
- 方案与数据约定：[plans/agent-ingest.md](../plans/agent-ingest.md)  
- 采集总方向：[docs/llm-ingestion-roadmap.md](llm-ingestion-roadmap.md)  
- 配置样例：[apps/mcp/mcp.json.example](../apps/mcp/mcp.json.example)  
