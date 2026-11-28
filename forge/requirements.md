# Requirements

## 原始输入

```text
USER_ORIGINAL（2026-11-28）
继续推进 → 选 A：开阶段 2 Forge 切片（库页 + 筛选 + 多时间轴 CRUD）
```

```text
USER_ORIGINAL（既有材料，本轮纳入范围引用）
— plans/mvp-phases.md §阶段 2：库页、关键词/标签/阶段/时间范围筛选 API、多时间轴 CRUD、封面/简介/起止时间
— docs/origin.md §4.3–4.4、§8 验收示例 1–2（创建轴、录入、搜索、标签筛选）
— design/index.html + TIMELINE_LIBRARY：库页卡片网格；design/timeline.html：侧栏筛选 UI
— design/model/schema.md：Timeline 封面/起止；TimelineViewState 筛选字段
— 技术栈沿用：Vite+React+TS / ASP.NET Minimal APIs / EF Core + SQLite；无鉴权
```

## 条目

| ID | 摘要 | 分类 | 优先级 | 状态 | 来源 | 关联 Q |
|----|------|------|--------|------|------|--------|
| RAW-201 | `Timeline` 补齐库页字段：`cover`（展示用）、`rangeStart`/`rangeEnd`、`createdAt`/`updatedAt`；列表可派生 `nodeCount` | 功能 | P0 | CONFIRMED | mvp-phases §2 + schema | Q-201 |
| RAW-202 | REST：时间轴列表 `GET /api/timelines`；单轴元数据 `POST/PUT/DELETE /api/timelines[/{id}]`（删轴级联节点/阶段/进展） | 功能 | P0 | CONFIRMED | mvp-phases §2 + origin §4.4 | Q-202 |
| RAW-203 | REST：节点检索/筛选（关键词、标签、阶段、时间范围）；可挂在轴聚合或独立查询，须可被 Web 复用 | 功能 | P0 | CONFIRMED | mvp-phases §2 + origin §4.3 | Q-203 |
| RAW-204 | Web `/`：库页对齐 `design/index.html`（hero +「我的时间轴」卡片网格）；可进入任意轴 `/t/:id` | 功能 | P0 | CONFIRMED | mvp-phases §2 | — |
| RAW-205 | Web：新建/编辑/删除时间轴（标题必填；简介、封面展示、起止时间可选） | 功能 | P0 | CONFIRMED | mvp-phases §2 | Q-201 |
| RAW-206 | Web `/t/:id`：侧栏筛选闭环 — 关键词、标签云、阶段、时间范围；与 API/客户端过滤结果一致 | 功能 | P0 | CONFIRMED | design/timeline.html + schema ViewState | Q-203 |
| RAW-207 | 验收场景：可新建空轴并录入节点；演示轴可搜索与按标签筛选（origin §8 前半） | 验收 | P0 | CONFIRMED | origin §8 | — |
| RAW-208 | 分享链接、JSON 导出、注册登录、visibility — **本轮不做** | 约束 | P0 | DEFERRED | mvp-phases §3–4 | — |

### 本轮明确非目标（切片边界）

| 说明 | 来源 |
|------|------|
| ShareLink、`/s/:token` 只读分享、JSON/CSV 导出 | 阶段 3 |
| 注册登录、`visibility`、owner 权限 | 阶段 4 |
| 附件上传、拖拽改序、横向主视图、AI 抓事件 | origin §6 / 非 MVP |
| 完整 SRS / 把 `design/` 拷进生产冒充实现 | Forge 原则 |

## 澄清笔记

### Q-201 — 库页封面如何存储

- D等级：D1
- 选项（推荐 A）：
  - **A（推荐）**：存一对渐变色（如 `coverFrom`/`coverTo`），对齐 `design/` 卡片；`coverUrl` 本轮不做
  - B：仅 `coverUrl` 字符串（可空）；无图时用默认渐变
  - C：其他（用户说明）
- 状态：**CONFIRMED A**（2026-11-28）

### Q-202 — 删轴行为

- D等级：D1
- 选项（推荐 A）：
  - **A（推荐）**：`DELETE` 级联删除该轴下阶段、节点、进展；不可恢复（MVP）
  - B：软删除（`deletedAt`）；本轮仍隐藏，物理清理由后排
- 状态：**CONFIRMED A**（2026-11-28）

### Q-203 — 节点筛选落点

- D等级：D1
- 选项（推荐 A）：
  - **A（推荐）**：轴内筛选以**客户端**为主（聚合 GET 已含全量节点；阶段 1 已有关键词/阶段）；本轮补标签云 + 时间范围；另提供轻量 `GET /api/timelines/{id}/nodes?…` 便于验收与后续扩展
  - B：强制服务端筛选为主；Web 每次改筛选都打 API（聚合 GET 不再用于筛选）
  - C：仅客户端，不新增筛选 API
- 状态：**CONFIRMED A**（2026-11-28）
