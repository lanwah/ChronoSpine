# Requirements

## 原始输入

```text
USER_ORIGINAL（2026-11-28）
继续往前推进，形成开发计划
→ 进入 MVP 阶段 1：单时间轴 + 节点 CRUD（见 plans/mvp-phases.md）
```

```text
USER_ORIGINAL（既有材料，本轮纳入范围引用）
— docs/origin.md §4.1–4.2.1：竖向时间轴、节点 CRUD、事件源/同题/进展嵌套
— plans/mvp-phases.md §阶段 1：Timeline/Phase/EventNode、竖向轴页、节点表单、种子 DeepSeek 数据
— design/model/schema.md + design/timeline.html：UI/领域参照
— 已确认：RAW-012 / RAW-013 / RAW-014（工程验收归属本业务阶段）
— 技术栈沿用阶段 0：Vite+React+TS / ASP.NET Minimal APIs / EF Core + SQLite
```

## 条目

| ID | 摘要 | 分类 | 优先级 | 状态 | 来源 | 关联 Q |
|----|------|------|--------|------|------|--------|
| RAW-101 | 持久化 `Timeline` / `Phase` / `EventNode` / `ProgressItem`；`SourceRef` 按 schema 挂载（节点与进展） | 功能 | P0 | CONFIRMED | mvp-phases §1 + schema | Q-101 |
| RAW-102 | REST：按 id 读取时间轴聚合（含 phases、nodes、嵌套源/同题/进展） | 功能 | P0 | CONFIRMED | mvp-phases §1 | Q-101 |
| RAW-103 | REST：事件节点增删改；同日 `sameDayOrder` 可调（按钮即可，不做拖拽） | 功能 | P0 | CONFIRMED | mvp-phases §1 + origin §6 拖拽非本轮 | Q-101 |
| RAW-104 | REST：进展条目增删改（挂在节点下）；事件源/同题随节点或进展一并读写 | 功能 | P0 | CONFIRMED | origin §4.2.1 | Q-101 |
| RAW-105 | 种子：导入 `design/model/sample-timeline.json`（≥10 节点演示轴） | 功能 | P0 | CONFIRMED | mvp-phases §1 | Q-101 |
| RAW-106 | Web `/t/:id`：竖向主轴（阶段分组、正/倒序、节点卡片、详情侧栏），行为对齐 `design/timeline.html` | 功能 | P0 | CONFIRMED | mvp-phases §1 | Q-101 |
| RAW-107 | 节点表单：日期时间、标题、描述、标签、重要性、阶段、事件源、同题、进展可编辑 | 功能 | P0 | CONFIRMED | mvp-phases §1 | Q-101 |
| RAW-108 | `viewMode`：`sidebar` + `drill`；主轴下钻同构（RAW-012）、可下钻标识（RAW-013）、全局排序（RAW-014） | 功能 | P0 | CONFIRMED | 关键决策 + RAW-012–014 | Q-102 |
| RAW-109 | 库页 `/`：至少能进入演示轴（完整多时间轴 CRUD 属阶段 2） | 功能 | P1 | CONFIRMED | 切片边界 | Q-101 |
| RAW-110 | 鉴权 / 分享 / 检索筛选 API / 附件上传 / 多时间轴管理 — **本轮不做** | 约束 | P0 | DEFERRED | mvp-phases §2–4；附件非 MVP 排队 | — |

### 本轮明确非目标（切片边界）

| 说明 | 来源 |
|------|------|
| 多时间轴库 CRUD、关键词/标签/阶段/时间范围筛选 API | 阶段 2 |
| ShareLink、JSON/CSV 导出 | 阶段 3 |
| 注册登录、visibility 权限闭环 | 阶段 4（RAW-011） |
| 附件上传、拖拽改序、横向主视图、AI 抓事件 | origin §6 / 非 MVP |
| 完整 SRS / 把 `design/` 拷进生产冒充实现 | Forge 原则 |

## 澄清笔记

### Q-101 — 本轮范围 = 阶段 1

- D等级：D1
- 选项（推荐 A）：
  - **A（推荐）**：按 `plans/mvp-phases.md` 阶段 1 + 嵌套源/同题/进展（否则种子与原型无法对齐）
  - B：仅扁平节点（title/date/tags），嵌套与双模式延后
  - C：其他（用户说明）
- 状态：**CONFIRMED A**（2026-11-28）

### Q-102 — 浏览模式是否进阶段 1

- D等级：D1
- 选项（推荐 A）：
  - **A（推荐）**：`sidebar` + `drill` 均实现，并验收 RAW-012/013/014
  - B：仅侧栏模式；下钻延后
- 状态：**CONFIRMED A**（2026-11-28）
