# Development Plan

- 状态：F5 已关闸（目视验收通过）
- 依据：[analysis.md](analysis.md)；产品 UI 参照 `design/index.html` + `design/timeline.html` + [design/model/schema.md](../design/model/schema.md)
- 日期：2026-11-28
- 范围：MVP **阶段 2** — 库页 + 筛选 + 多时间轴 CRUD

## 约定（实现时遵守）

- 在既有 `apps/web` / `apps/api` 上增量；不新建第二套栈
- SQLite + EF 迁移；避免 SQLite 专有 SQL
- 无鉴权；不实现 ShareLink / 导出 / 账号可见性
- `design/`、`forge/demo/` 不拷进生产冒充实现；行为对齐原型
- Q-201/202/203 = A（已确认）

## 任务

- [x] **TODO-201**（依赖：无）— EF：`Timeline` 增 `CoverFrom`/`CoverTo`、`RangeStart`/`RangeEnd`、`CreatedAt`/`UpdatedAt`；迁移；种子写入封面渐变与时间戳  
  - DoD：migrate 后旧库可升；演示轴字段有值  
  - 关联：RAW-201、Q-201

- [x] **TODO-202**（依赖：TODO-201）— API：`GET/POST /api/timelines`；`PUT/DELETE /api/timelines/{id}`；列表含 `nodeCount`；删轴级联；写操作刷新 `updatedAt`  
  - DoD：curl 可建空轴、改元数据、删轴后节点不可见；列表含种子轴  
  - 关联：RAW-202、Q-202

- [x] **TODO-203**（依赖：TODO-202）— API：`GET /api/timelines/{id}/nodes` 支持 `keyword`/`tag`/`phaseId`/`from`/`to`（可组合）；404 明确  
  - DoD：对演示轴按标签/关键词 curl 结果与预期子集一致  
  - 关联：RAW-203、Q-203

- [x] **TODO-204**（依赖：TODO-202）— Web `LibraryPage`：`/` 对齐库页（hero + 网格卡片）；拉取列表；进 `/t/:id`；新建/编辑/删除轴表单  
  - DoD：可建第二轴并打开；删非演示轴后网格更新  
  - 关联：RAW-204、RAW-205

- [x] **TODO-205**（依赖：TODO-203 可并行 UI）— Web `/t/:id`：补标签云 + 时间范围筛选；与关键词/阶段组合；空结果有提示  
  - DoD：演示轴按标签筛选可见节点变化；刷新筛选状态可接受重置  
  - 关联：RAW-206

- [x] **TODO-206**（依赖：TODO-204、TODO-205）— 节点写路径刷新轴 `updatedAt`（API）；README 补阶段 2 验收路径；最小测（列表 CRUD + 筛选查询）  
  - DoD：按 README 可走通「建轴 → 录入一点 → 库页可见更新 → 搜索/标签筛选」  
  - 关联：RAW-207

## 验收对照（阶段 2）

- [x] 库页展示多轴；可新建/编辑/删除（级联）— API 冒烟已过；待目视
- [x] 封面渐变、简介、起止时间可编辑并在卡片/详情头可见
- [x] 轴内关键词 + 标签 + 阶段 + 时间范围筛选可用
- [x] origin §8 前半：创建轴、录入、搜索、标签筛选（实现齐；待目视）
- [x] 无鉴权、无分享/导出；README 可复现

## 实现证据（F5 回写）

| TODO | 证据（路径 / 简述） | 完成日 |
|------|---------------------|--------|
| TODO-201 | `ChronoSpineDbContext.cs` Timeline 字段；`Data/Migrations/20261128130626_AddTimelineLibraryFields.cs`；seed 写 cover/range | 2026-11-28 |
| TODO-202 | `Program.cs`：`GET/POST/PUT/DELETE /api/timelines`；级联删；列表 `nodeCount` | 2026-11-28 |
| TODO-203 | `GET /api/timelines/{id}/nodes?keyword&tag&phaseId&from&to` | 2026-11-28 |
| TODO-204 | `LibraryPage.tsx` + `TimelineEditor.tsx`；`App.tsx` `/` → 库页 | 2026-11-28 |
| TODO-205 | `TimelinePage` 标签云 + 日期范围；`lib/filterNodes.ts`；空结果提示 | 2026-11-28 |
| TODO-206 | 节点/进展写路径 `TouchTimelineAsync`；README 阶段 2 路径；`filterNodes.test.ts` + API 测 | 2026-11-28 |
