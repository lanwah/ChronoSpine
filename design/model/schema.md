# ChronoSpine 初始领域模型（设计稿）

> 与实现技术栈无关的 MVP 实体关系说明，供 UI 原型与后续 API 对齐。

## 层级概念

1. **大时间轴**（如「DeepSeek 发展」）— 主题脉络。
2. **事件节点** — 大轴上的一个节点，本身是一条**小时间轴**。
3. **事件进展** — 节点小轴上的后续演化条目，每条进展又是一根**迷你轴**（含事件源与同题事件）。

## 实体概览

```mermaid
erDiagram
    User ||--o{ Timeline : owns
    Timeline ||--o{ Phase : groups
    Timeline ||--o{ EventNode : contains
    Phase ||--o{ EventNode : optional
    EventNode ||--o{ ProgressItem : has
    EventNode ||--o{ Attachment : has
    Timeline ||--o{ ShareLink : generates

    User {
        uuid id PK
        string email
        string displayName
        datetime createdAt
    }

    Timeline {
        uuid id PK
        uuid ownerId FK
        string title
        string summary
        string coverUrl
        date rangeStart
        date rangeEnd
        enum visibility "private|public|unlisted"
        datetime createdAt
        datetime updatedAt
    }

    Phase {
        uuid id PK
        uuid timelineId FK
        string name
        int sortOrder
        string colorToken
    }

    EventNode {
        uuid id PK
        uuid timelineId FK
        uuid phaseId FK "nullable"
        datetime occurredAt "大轴锚点，精确到分钟"
        date occurredOn "派生，便于按日分组"
        int sameDayOrder
        string title
        string summary
        text description
        object eventSource "唯一主源 SourceRef"
        object[] sameTopicEvents "同题第三方报道 SourceRef[]"
        enum importance "low|normal|high|milestone"
        string[] tags
        datetime createdAt
        datetime updatedAt
    }

    ProgressItem {
        uuid id PK
        uuid nodeId FK
        datetime occurredAt
        string title
        string summary
        object eventSource "该进展主源，可空"
        object[] sameTopicEvents "该进展第三方报道"
        int sortOrder
    }

    Attachment {
        uuid id PK
        uuid nodeId FK
        string fileName
        string mimeType
        url storageUrl
    }

    ShareLink {
        uuid id PK
        uuid timelineId FK
        string token
        boolean readOnly
        datetime expiresAt "nullable"
    }
```

## SourceRef（事件源 / 同题事件共用形状）

| 字段 | 说明 |
|------|------|
| `label` | 报道标题或简称 |
| `publisher` | 渠道/发布方（如 IT之家、OpenRouter、某公众号） |
| `url` | 可选链接 |
| `occurredAt` | 可选，该来源/报道的发生或发布时间（精确到分钟）；主轴下钻模式下用于混排排序；缺省时 UI 回退父级锚点并标注「约」 |

**语义区分**：

- **事件源**：每个节点或每条进展**至多一条**，表示最权威/最原始来源（如官方公告）。
- **同题事件**：**可多条**，表示同一主题的第三方平行报道或记录。
- **仅第三方**：允许无事件源、仅有同题事件；UI 须特殊标识（如「仅第三方报道」徽章）。

## 节点小时间轴（视图顺序）

节点详情按竖向小轴展示，顺序固定：

1. 事件源（×1，可为空并带仅第三方标识）
2. 同题事件（×N）
3. 事件进展（×N，每条展开迷你轴：事件源 + 同题事件）
4. 最新进展（派生：时间最晚的进展，高亮展示其迷你轴）

`latestProgress` **不持久化**，由 `progress[]` 按 `occurredAt` 取最新。

## 字段约束（MVP）

| 实体 | 必填 | 说明 |
|------|------|------|
| EventNode | `occurredAt`, `title` | 同日内顺序用 `sameDayOrder` |
| ProgressItem | `occurredAt`, `title`, `nodeId` | 嵌套于节点或独立表存储 |
| Timeline | `title` | 封面、简介、起止时间为可选展示 |
| Phase | `name`, `sortOrder` | 节点可未归属阶段 |
| ShareLink | `token`, `readOnly=true` | MVP 仅只读分享 |

## 视图层概念（非持久化）

- **TimelineViewState**：`sortOrder`（asc/desc）、`keyword`、`tagFilter[]`、`phaseFilter[]`、`dateRange`
- **viewMode**：`sidebar` | `drill` — 浏览模式（UI 首选项，可存 localStorage）
  - **侧栏子轴**（`sidebar`）：中间始终为大时间轴，右侧展示节点小时间轴（默认）
  - **主轴下钻**（`drill`）：中间随层级切换脊柱视图，右侧展示选中项展开详情
- **navStack**（仅 `drill`）：`main` → `node` → `progress` 导航栈，支持返回与面包屑跳层
- **selectedKey**（仅 `drill`）：当前层 SpineItem 选中键；下钻后默认展示该层上下文概览
- **NodeDetail**：选中节点 + 节点小时间轴视图 + 审计字段
- **thirdPartyOnly**：`!eventSource && sameTopicEvents.length > 0`（节点或进展级均可）

### 主轴下钻：同构递归（RAW-012）

在 **主轴下钻** 模式下，主轴与子轴的**样式**与**数据结构**必须完全一致：

- **轴 = 节点集合**：每一层中间脊柱都是同一形状的节点列表（同一组件/行样式）。
- **下钻 = 进入同形集合**：点开任一节点，进入的仍是「节点集合」视图；结构递归同构，**仅数据不同**。
- 实现约束：禁止为「大轴一层 / 子轴一层」维护两套平行的行模型与两套视觉皮肤；应共用同一节点行与同一集合渲染路径。

> 原型差距：当前 `design/` 仍为 L1=`EventNode` 行、L2/L3=混排 `SpineItem`，与本条尚未对齐；后续改原型/实现时按本条收敛（见 `forge/requirements.md` RAW-012）。

### 主轴下钻：SpineItem 混排（现行原型）

节点层（L2）与进展层（L3）的中间脊柱条目归一化为 **SpineItem**，按 `occurredAt` **全局时间正序**混排（同刻时 kind 优先：事件源 → 同题 → 事件进展 → 最新进展）。同题事件每条报道各一张卡片。该混排形状若与上节「同构节点集合」冲突，以 **RAW-012** 为准，混排需在后续设计中并入或替换为同构节点模型。

## 示例数据

见 [sample-timeline.json](./sample-timeline.json)（DeepSeek 发展脉络，含 V3 发布完整同题/进展演示）。
