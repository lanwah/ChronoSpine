# LLM 采集需求与方向（阶段 5 草案）

日期：2026-11-29  
状态：方向确认，待按切片实现

## 1. 背景与目标

当前界面手工录入成本较高。新增“LLM 辅助采集”能力，降低录入门槛，并保持时间轴数据质量与可追溯性。

本阶段目标：

- 允许用户提供官网地址，一次性补全历史关键节点（基线构建）
- 允许用户后续仅提供单个节点 URL，自动抽取并生成可入库草稿（增量更新）
- 把“自动采集”改为“自动草稿 + 人工确认”，避免幻觉直接入库

## 2. 范围（本阶段）

### In Scope

1. 官网初始化采集（Bootstrap）
2. 单 URL 增量采集（Ingest Node）
3. 结构化抽取（JSON Schema 约束）
4. 候选池与人工确认流
5. 去重与同题聚合的最小规则
6. （拟定增强）会话采集：多轮聊天后从 transcript 生成候选 — 见 [plans/session-ingest.md](../plans/session-ingest.md)

### Out of Scope

- 多站点全网抓取引擎
- 自动发布为公开目录
- 附件 OCR/视频转写
- 无人工确认的全自动入库

## 3. 双阶段流程

### 阶段 A：官网历史补全（Bootstrap）

输入：`officialSiteUrl`

流程：

1. 站点发现：sitemap、news/blog/press/announcement 列表页
2. 候选抓取：URL、标题、发布时间、正文摘要
3. LLM 抽取：转换为时间轴事件草稿
4. 规则过滤：关键性评分、时间有效性、字段完整度
5. 入候选池：高置信自动入候选池，低置信标记待人工

输出：候选事件列表（未直接写正式节点）

### 阶段 B：单节点增量采集（Ingest Node）

输入：`nodeUrl`

流程：

1. 抓取正文与元信息
2. LLM 抽取结构化字段
3. 去重匹配（标题相似 + 时间接近 + 同域）
4. 生成“新建候选”或“更新候选”
5. 人工确认后写入 Timeline

输出：单条候选草稿或候选更新建议

## 4. 数据模型增补（在现有节点上扩展）

- `sourceUrl`：来源 URL（必填）
- `sourceType`：`official | media | social | filing | other`
- `publishedAtRaw`：原始时间字符串
- `publishedAtNormalized`：标准化时间（UTC）
- `evidenceSnippets[]`：证据片段（含位置）
- `confidence`：0~1 置信度
- `extractionVersion`：抽取版本（prompt/schema 版本）
- `dedupeFingerprint`：去重指纹（域名+标题归一+日期）
- `ingestStatus`：`candidate | confirmed | rejected`

## 5. API 草案（MVP+1）

### `POST /api/ingest/bootstrap`

请求：

```json
{
  "officialSiteUrl": "https://example.com",
  "timelineId": "uuid",
  "maxPages": 100
}
```

响应：任务 ID 与候选统计（异步）

### `POST /api/ingest/node`

请求：

```json
{
  "timelineId": "uuid",
  "nodeUrl": "https://example.com/news/launch"
}
```

响应：单条候选草稿（含字段、证据、置信度、去重建议）

### `POST /api/ingest/confirm`

请求：

```json
{
  "timelineId": "uuid",
  "candidateId": "uuid",
  "action": "create_or_update"
}
```

响应：正式节点 ID 与写入结果

## 6. 质量门槛与策略

- 关键字段（标题、时间、来源 URL）缺失时禁止直接入库
- 必须包含 `evidenceSnippets` 才允许进入候选池
- `confidence >= 0.85`：默认建议“可直接确认”
- `0.60 <= confidence < 0.85`：默认“需人工复核”
- `< 0.60`：默认“建议拒绝”

## 7. 风险与缓解

- 幻觉：所有结构化字段要求证据片段可追溯
- 时间误判：保存 `publishedAtRaw` 并明确时区归一规则
- 重复节点：使用去重指纹 + 相似度阈值
- 成本与延迟：长文先分段摘要，再结构化抽取

## 8. 实施切片（建议）

1. `TODO-501`：定义候选模型与 API 协议（不接外部 LLM）
2. `TODO-502`：接入单 URL 采集链路（抓取 + 抽取 + 候选入库）
3. `TODO-503`：实现候选确认 UI（确认/拒绝/编辑后确认）
4. `TODO-504`：实现官网 Bootstrap（批量发现 + 异步任务）
5. `TODO-505`：去重与同题聚合规则首版

## 9. 验收标准（本方向）

- 给一个官网地址，可产出历史候选节点列表
- 给一个节点 URL，可在 30 秒内产出结构化候选草稿
- 候选确认后，能生成正式时间轴节点并保留证据链
- 未确认候选不会进入正式时间轴

## 10. LLM 协议与配置（已确认）

同时支持两套厂商协议，按配置切换：

| `Llm:Provider` | 协议 | 默认 BaseUrl | 默认 Model |
|----------------|------|--------------|------------|
| `OpenAI` | Chat Completions（`POST {BaseUrl}/chat/completions`，Bearer） | `https://api.openai.com/v1` | `gpt-4o-mini` |
| `Anthropic` | Messages（`POST {BaseUrl}/v1/messages`，`x-api-key` + `anthropic-version`） | `https://api.anthropic.com` | `claude-sonnet-4-5` |
| `Local` | 不调用 LLM，使用本地 HTML 抽取占位 | — | — |

配置优先级：`appsettings.json`（默认可提交）← `appsettings.local.json`（本机覆盖，gitignore）← 环境变量 `Llm__*`。

生成本机覆盖：

```powershell
Copy-Item apps/api/appsettings.local.json.example apps/api/appsettings.local.json
```

`appsettings.local.json.example` 仅作模板，**不参与运行**。本机文件示例：

```json
{
  "Llm": {
    "Provider": "Anthropic",
    "ApiKey": "YOUR_TOKEN",
    "BaseUrl": "https://api.longcat.chat/anthropic",
    "Model": "LongCat-2.5[1M]",
    "TimeoutSeconds": 60,
    "MaxContentChars": 12000,
    "FallbackToLocalOnError": true
  }
}
```

- `ApiKey` 为空或 `Provider=Local` 时走本地抽取。
- OpenAI 兼容网关：`Provider=OpenAI`，并改 `BaseUrl` / `Model`。
- 抽取输出统一为内部 JSON schema，与厂商协议解耦。
- 失败时可按 `FallbackToLocalOnError` 回退本地抽取。
- **禁止**把真实 Key 写进可提交的 `appsettings.json`。

## 11. 会话采集与智能采集

- **智能采集（推荐主路径）**：`POST /api/ingest/analyze`，输入 `sourceUrl` 和/或 `topic` → 抓取/检索材料 → LLM 拆成多条候选 → 人工确认。适合 DeepSeek 分享对话、长文时间线、纯话题。
- **会话采集**：多轮问答后再 extract；进阶用途，见 [plans/session-ingest.md](../plans/session-ingest.md)。
