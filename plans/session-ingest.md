# 会话采集（Session Ingest）方案

日期：2026-11-30  
状态：已实现（含「联网→节点草稿」对话行为）；主入口已让位于「智能采集」，会话采集保留为进阶选项  
关联：[docs/llm-ingestion-roadmap.md](../docs/llm-ingestion-roadmap.md)

## 0. 已确认决策（2026-11-30）

| 项 | 选择 |
|----|------|
| 知识来源 | **B**：聊天阶段可搜网页 / 抓 URL（工具循环：`search` + `fetch_urls`），再回答 |
| 生成时机 | **A**：用户点「生成候选」后批量抽取 |
| UI 入口 | 时间轴顶栏单一「采集」**下拉按钮**，选项进入：URL 采集 / 官网采集 / 会话采集 |

## 1. 问题

现有两条入口：

| 入口 | 强项 | 短板 |
|------|------|------|
| 官网 Bootstrap | 同域批量发现历史页 | 依赖 sitemap/列表结构；主题散落多站时几乎无效 |
| 单 URL 增量 | 有正文可证伪 | 用户必须先找到具体页面；主题探索阶段成本高 |

典型缺口：想梳理「DeepSeek 发展历程」——未必有一份可抓的完整官网时间线，也难提前备齐每条事件 URL。需要**以对话为主入口**：围绕主题提问、追问、纠偏，再把会话结果变成候选节点。

## 2. 目标

新增第三种采集模式：**会话采集**。

- 在时间轴编辑页打开「会话采集」聊天界面
- 用户与 LLM 多轮问答（可指定主题、范围、粒度）
- 会话结束后（或中途）基于聊天记录生成事件候选
- 候选仍进现有候选池，**人工确认后**才入正式轴（与 URL / Bootstrap 同一确认流）

## 3. 范围

### In Scope（建议首版）

1. 绑定 `timelineId` 的采集会话（创建 / 续聊 / 结束）
2. 多轮聊天 UI（用户消息 + 助手回复；流式可选，首版可非流式）
3. 「从会话生成候选」：把会话 transcript 结构化为多条 `IngestCandidate`
4. `sourceType = session`；证据为会话内可定位摘录（非网页 URL）
5. 复用现有确认 / 编辑 / 拒绝 / 去重提示

### Out of Scope（首版不做）

- 全自动边聊边入库
- 商业搜索 API 深度集成（首版用公开 HTML 搜索 + 页面抓取，可失败降级）
- 语音输入、多会话协作、会话分享公开页

## 4. 推荐流程

```text
打开会话采集
  → 可选填写主题（如「DeepSeek 发展历程」）
  → 多轮问答（用户追问 / 纠错 / 补范围）
  → 用户点「生成候选」
  → LLM 从 transcript 抽事件 JSON 列表
  → 写入候选池（置信度上限低于有 URL 的抽取）
  → 用户在候选面板确认 / 编辑 / 拒绝
```

与 URL 采集的关系：会话里若用户粘贴了 URL，首版可先当普通文本进 transcript；后续可做「会话内附 URL → 触发单 URL 抽取并挂到同会话」的增强。

## 5. 数据模型增补

### `IngestSession`

| 字段 | 说明 |
|------|------|
| `id` | 会话 ID |
| `timelineId` | 所属时间轴 |
| `ownerId` | 创建者 |
| `topic` | 可选主题 |
| `status` | `active` \| `closed` |
| `messagesJson` | 有序消息列表 |
| `createdAt` / `updatedAt` | 时间戳 |

### 消息项

```json
{
  "id": "m1",
  "role": "user|assistant|system",
  "content": "...",
  "createdAt": "ISO-8601"
}
```

### 候选侧约定

- `sourceType`: `session`（扩展现有 `official | media | social | filing | other`）
- `sourceUrl`: 合成引用 `session:{sessionId}`（满足现有非空约束，可跳转回会话）
- `evidenceSnippets[]`: `snippet` 取自助手/用户原文；`locator` 形如 `message:{messageId}`；`url` 可空或同 `sourceUrl`
- `confidence`: 建议硬顶 ≤ `0.75`（无外部 URL 时默认「需人工复核」），有会话内附带 URL 且与字段一致时可放宽
- `extractionVersion`: `session-llm-{provider}-{model}-v1`

## 6. API 草案

### `POST /api/ingest/sessions`

```json
{ "timelineId": "uuid", "topic": "DeepSeek 发展历程" }
```

→ `{ "sessionId", "status": "active" }`

### `POST /api/ingest/sessions/{id}/messages`

```json
{ "content": "请按时间顺序列出关键里程碑，不确定的标出来" }
```

→ 追加 user 消息，调用 LLM 追加 assistant 消息，返回本轮双方消息（或整段会话）

### `GET /api/ingest/sessions/{id}`

→ 会话元数据 + messages

### `POST /api/ingest/sessions/{id}/extract`

```json
{ "replacePendingFromSession": false }
```

→ 基于 transcript 生成多条候选；`sourceUrl = session:{id}`；返回候选列表摘要

说明：聊天与抽取分两步，便于用户控制成本与结果时机；也可后续加「边聊边提案」开关。

## 7. Prompt 策略（摘要）

**聊天阶段 system**：目标是积累可抽取的**节点草稿**（日期｜标题｜摘要｜来源 URL｜不确定标注），而不是把联网搜索结果原样甩给用户。需要外部事实时才发 `search` / `fetch_urls` JSON；拿到工具结果后必须整理成时间序节点列表再回复用户；禁止粘贴搜索命中列表或长页摘录。工具原文仍写入 transcript（`role=tool`）供抽取证据用，**UI 不展示**。工具轮次用尽时强制再合成一轮节点草稿（提示词不落库）。

**抽取阶段 system**：仅根据会话 transcript 输出事件数组 JSON（与现有单条 schema 对齐，外加数组包装）；每条必须有 `evidenceSnippets` 引用会话原文；禁止引入会话未出现的新事实；缺日期则 `publishedAtNormalized=null` 并由质量门槛拦确认。

## 8. UI（编辑页）

- 入口：顶栏「采集」下拉 →「URL 采集」「官网 Bootstrap」「会话采集」
- 会话布局：聊天气泡区（仅 user/assistant）+ 输入框；底部「生成候选」；生成后可打开候选面板复核
- 创建时可填主题；首条用户引导要求「联网后整理节点草稿、勿罗列搜索列表」

## 9. 质量与风险

| 风险 | 缓解 |
|------|------|
| 模型幻觉 | 抽取禁止会话外事实；证据必引 transcript；置信度封顶；人工确认 |
| 无真实 URL | `sourceType=session` 明示；确认 UI 提示「来自会话，建议核对」 |
| 成本 | 聊天与抽取分离；限制单会话消息数 / 抽取 token；复用现有 `Llm` 配置 |
| 与 URL 候选混淆 | 列表展示来源标签；去重仍按指纹，session 源与 URL 源可同题引用 |

## 10. 实施切片（建议）

1. `TODO-601`：`IngestSession` 模型 + CRUD/消息 API（可先 mock LLM 回声）
2. `TODO-602`：接入真实多轮聊天（扩展 `ILlmChatClient` 支持非 JSON 文本回复）
3. `TODO-603`：`extract` → 多候选写入，复用确认/去重
4. `TODO-604`：编辑页会话采集 UI
5. `TODO-605`（可选）：会话内粘贴 URL 时联动单 URL 抽取并回写会话

## 11. 验收（首版）

- 新建会话并围绕主题至少完成 3 轮问答
- 「生成候选」产出 ≥3 条候选，且均带会话证据摘录
- 未确认候选不入正式轴；确认后节点 `source`/`证据` 可追溯到会话
- 无 `Llm` Key（`Provider=Local`）时聊天有明确降级提示，不静默写假历史

## 12. 待确认项

已确认（见 §0）。按 §10 实现。
