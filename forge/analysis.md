# Analysis

- 状态：**已确认（Q-201/Q-202/Q-203 = A；F2 关闭，跳过 F3，F5 进行中）**
- 关联需求：requirements.md（RAW-201–208）
- 日期：2026-11-28
- 来源：用户确认开阶段 2 Forge（选项 A）+ `plans/mvp-phases.md` §阶段 2

## 范围

### 目标

本轮交付**多时间轴库 + 检索筛选闭环**（仍无 Docker / 无鉴权 / 无分享导出）：

1. `Timeline` 补库页字段（封面展示、起止、时间戳）；列表带 `nodeCount`
2. API：时间轴列表与元数据 CRUD；删轴级联；节点筛选查询（与 Q-203 对齐）
3. Web `/`：库页卡片网格 + 新建/编辑/删除轴；进入 `/t/:id`
4. Web `/t/:id`：补齐标签云与时间范围筛选（关键词/阶段已有），行为对齐 `design/timeline.html`
5. 验收：新建空轴可录入；演示轴可搜索与按标签筛选

### 非目标

| 说明 | 依据 |
|------|------|
| ShareLink、只读分享页、JSON/CSV 导出 | 阶段 3 |
| 账号、visibility、owner | 阶段 4 |
| 附件、拖拽改序 | 非 MVP |
| 把 `design/` HTML 原样嵌入生产 | Forge 原则 |

## 推荐决策（确认即生效）

| ID | 推荐 | 理由 |
|----|------|------|
| Q-201 | **A** 渐变色对 `coverFrom`/`coverTo` | 与 `design/` 库页卡片一致；免图片存储 |
| Q-202 | **A** 硬删级联 | MVP 无回收站；实现简单 |
| Q-203 | **A** 客户端筛选为主 + 轻量 nodes 查询 API | 单轴节点量 MVP 可接受；API 满足「筛选 API」字面与后续扩展 |
| 鉴权 | 不实现；全库时间轴同一池 | RAW-208 / 阶段 4 |
| UI | 库页对齐 `design/index.html`；轴内筛选对齐 `design/timeline.html` | 关键决策 |

## 架构要点

```text
apps/api
  Timeline += CoverFrom, CoverTo, RangeStart?, RangeEnd?, CreatedAt, UpdatedAt
  GET    /api/timelines
  POST   /api/timelines
  PUT    /api/timelines/{id}
  DELETE /api/timelines/{id}   → cascade
  GET    /api/timelines/{id}/nodes?keyword&tag&phaseId&from&to   （Q-203=A）
apps/web
  /        → LibraryPage（网格 + CRUD 对话框）
  /t/:id   → TimelinePage（补 tag + dateRange 筛选）
```

- **列表 DTO**：`id/title/summary/cover*/range*/nodeCount/updatedAt`，不含全量 nodes。
- **写元数据**：创建空轴即可；阶段可后续在轴页维护（本轮可不做 Phase CRUD UI，种子轴已有阶段）。
- **updatedAt**：节点增删改时刷新所属轴 `updatedAt`（库页「更新」文案）。
- **筛选**：客户端对已加载 nodes 过滤；可选调用 nodes 查询 API 做对照/测试。

## 风险

| 风险 | 缓解 |
|------|------|
| 无鉴权下误删演示轴 | 删前确认文案；种子可再 `POST /api/seed` 幂等恢复演示轴 |
| 客户端筛选与「筛选 API」字面不一致 | Q-203=A 仍暴露查询端点；计划写清验收以 UI 闭环为准 |
| Timeline 迁移字段 | 可空字段 + 默认渐变，避免破坏现有种子行 |

## 关闸建议

- 用户确认 Q-201/Q-202/Q-203（或默许推荐 A/A/A）→ 关 F2，**跳过 F3**（产品交互仍以 `design/` 为准）→ 以 [plan.md](plan.md) 进 F5。
