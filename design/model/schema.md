# ChronoSpine 初始领域模型（设计稿）

> 与实现技术栈无关的 MVP 实体关系说明，供 UI 原型与后续 API 对齐。

## 实体概览

```mermaid
erDiagram
    User ||--o{ Timeline : owns
    Timeline ||--o{ Phase : groups
    Timeline ||--o{ EventNode : contains
    Phase ||--o{ EventNode : optional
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
        date occurredOn
        int sameDayOrder
        string title
        string summary
        text description
        url sourceUrl
        enum importance "low|normal|high|milestone"
        string[] tags
        datetime createdAt
        datetime updatedAt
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

## 字段约束（MVP）

| 实体 | 必填 | 说明 |
|------|------|------|
| EventNode | `occurredOn`, `title` | 同日内顺序用 `sameDayOrder` |
| Timeline | `title` | 封面、简介、起止时间为可选展示 |
| Phase | `name`, `sortOrder` | 节点可未归属阶段 |
| ShareLink | `token`, `readOnly=true` | MVP 仅只读分享 |

## 视图层概念（非持久化）

- **TimelineViewState**：`sortOrder`（asc/desc）、`keyword`、`tagFilter[]`、`phaseFilter[]`、`dateRange`
- **NodeDetail**：由选中节点 + 审计字段（createdAt/updatedAt）组成

## 示例数据

见 [sample-timeline.json](./sample-timeline.json)（DeepSeek 发展脉络演示，≥10 节点）。
