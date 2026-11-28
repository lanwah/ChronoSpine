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
  - **`sortOrder` 全局生效**（RAW-014）：与 `viewMode` 无关；主轴根层、主轴下钻子轴（L2/L3）、侧栏节点小时间轴中的计时条目均按该方向排序。
- **viewMode**：`sidebar` | `drill` — 浏览模式（UI 首选项，可存 localStorage）
  - **侧栏子轴**（`sidebar`）：中间始终为大时间轴，右侧展示节点小时间轴（默认）
  - **主轴下钻**（`drill`）：中间随层级切换脊柱视图，右侧展示选中项展开详情
- **navStack**（仅 `drill`）：`main` → `node` → `progress` 导航栈，支持返回与面包屑跳层
- **selectedKey**（仅 `drill`）：当前层 SpineItem 选中键；下钻后默认展示该层上下文概览
- **NodeDetail**：选中节点 + 节点小时间轴视图 + 审计字段
- **thirdPartyOnly**：`!eventSource && sameTopicEvents.length > 0`（节点或进展级均可）

### 主轴下钻：同构递归（RAW-012）

在 **主轴下钻** 模式下，中间脊柱各层的**样式**与**数据结构**必须完全一致：

- **轴 = 节点集合**：每一层中间脊柱都是同一形状的节点列表（同一 `renderAxisNodeRow` 行样式）。
- **下钻 = 进入同形集合**：点开可下钻节点，进入的仍是「节点集合」视图；结构递归同构，**仅数据不同**。
- **与侧栏子轴模式隔离**：`viewMode=sidebar` 时，中间仍为大轴节点行，右侧「节点小时间轴」保持独立 `ctx-tl` 样式，**不**要求与主轴同构。
- **可下钻标识**（RAW-013，仅 `drill`）：仅当节点确有子条目（事件源 / 同题 / 进展）时显示 teal「可下钻」徽章、卡片轻强调、脊柱外环与「双击进入子事件」提示，并允许双击下钻；无子条目不提示。侧栏模式不显示。工程实现须保留等价可感知性。

原型（`design/`）：下钻 L2/L3 由 `buildNodeSpineItems` / `buildProgressSpineItems` 产出同构节点视图（`title/summary/tags/occurredAt/…`），经同一 `renderAxisNodeRow` 渲染；载荷仍可按 kind 区分事件源/同题/进展以便详情与导航。

### 时间排序（RAW-014）

`sortOrder`（正序/倒序）为全局视图设置：

| 轴 | 行为 |
|----|------|
| 主轴根层 | 节点按 `occurredAt` 正/倒序；「此刻」与阶段头随方向镜像（既有） |
| 主轴下钻子轴（L2/L3） | 同构节点按 `occurredAt` 混排，方向跟随 `sortOrder`；同刻 kind 优先：事件源 → 同题 → 事件进展 → 最新进展 |
| 侧栏子轴 | 节点小时间轴中进展等计时条目跟随同一 `sortOrder`；倒序时较新在上；事件源/同题块为结构头，正序置顶、倒序置底 |

同题事件每条报道各一张节点卡片（下钻混排时）。

## 示例数据

见 [sample-timeline.json](./sample-timeline.json)（DeepSeek 发展脉络，含 V3 发布完整同题/进展演示）。
