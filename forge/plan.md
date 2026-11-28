# Development Plan

- 状态：F5 已关闸（目视验收通过；墙钟时间/`showModal` 验收修补已落地）
- 依据：[analysis.md](analysis.md)；产品 UI 参照 `design/timeline.html` + [design/model/schema.md](../design/model/schema.md)
- 日期：2026-11-28
- 范围：MVP **阶段 1** — 单时间轴 + 节点 CRUD（含嵌套源/同题/进展与双浏览模式）

## 约定（实现时遵守）

- 在既有 `apps/web` / `apps/api` 上增量；不新建第二套栈
- SQLite + EF 迁移；避免 SQLite 专有 SQL；tags / SourceRef 用可移植 JSON 或 owned
- 无鉴权；不实现 ShareLink / 多轴库 / 筛选 API / 附件上传 / 拖拽改序
- `design/`、`forge/demo/` 不拷进生产冒充实现；行为对齐原型

## 任务

- [x] **TODO-101**（依赖：无）— EF 实体与迁移：`Timeline`、`Phase`、`EventNode`、`ProgressItem`；节点/进展上的 `eventSource`、`sameTopicEvents`、`tags` 可读写；`latestProgress` 不落库  
  - DoD：migrate 后表结构可用；空库可启动  
  - 关联：RAW-101

- [x] **TODO-102**（依赖：TODO-101）— 种子导入：读取 `design/model/sample-timeline.json` 写入库（脚本或 `POST /api/seed` 开发向）；可重复执行策略文档化（清空再导或幂等）  
  - DoD：导入后该轴节点 ≥10，含阶段与至少一条含同题/进展的演示节点  
  - 关联：RAW-105

- [x] **TODO-103**（依赖：TODO-101）— API：`GET /api/timelines/{id}` 返回聚合（timeline + phases + nodes 嵌套）  
  - DoD：对种子 id curl 得完整 JSON；404 明确  
  - 关联：RAW-102

- [x] **TODO-104**（依赖：TODO-103）— API：节点 `POST/PUT/DELETE`；同日 `sameDayOrder` 调整（上移/下移或显式顺序）  
  - DoD：增删改后再次 GET 一致；同日顺序可复现  
  - 关联：RAW-103

- [x] **TODO-105**（依赖：TODO-103）— API：进展子资源 CRUD；节点/进展上事件源与同题可随写接口更新  
  - DoD：对演示节点增删一条进展与一条同题后 GET 一致  
  - 关联：RAW-104

- [x] **TODO-106**（依赖：TODO-103）— Web `/t/:id`：拉取聚合；竖向主轴、阶段分组、全局正/倒序、节点卡片与「此刻」标记；视觉用现有 tokens  
  - DoD：打开种子轴可滚完 ≥10 节点；切换正/倒序主轴重排  
  - 关联：RAW-106、RAW-014（主轴部分）

- [x] **TODO-107**（依赖：TODO-104、TODO-106）— 节点详情侧栏 + 新建/编辑/删除表单（字段对齐 mvp-phases §1）；保存走真实 API  
  - DoD：增删改后列表与详情一致，刷新不丢  
  - 关联：RAW-107

- [x] **TODO-108**（依赖：TODO-105、TODO-107）— 详情内展示/编辑事件源、同题、进展（含仅第三方标识）；最新进展派生高亮  
  - DoD：种子中含嵌套的节点侧栏结构可读可改  
  - 关联：RAW-104、RAW-107、origin §4.2.1

- [x] **TODO-109**（依赖：TODO-106、TODO-108）— `viewMode`：`sidebar` | `drill`；下钻同构（RAW-012）、可下钻标识/双击（RAW-013）、子轴与侧栏跟随全局排序（RAW-014）  
  - DoD：对照 `design/timeline.html` 走通侧栏与下钻各一层；排序两模式均生效  
  - 关联：RAW-108、RAW-012–014

- [x] **TODO-110**（依赖：TODO-102、TODO-106）— `/` 入口进入演示轴；README 补充：migrate → seed → api → web 验收路径；补最小 API/Web 测（聚合 GET 或种子后计数）  
  - DoD：按 README 无 Docker 可复现「看见 DeepSeek 轴并完成一次节点编辑」  
  - 关联：RAW-109

## 验收对照（阶段 1）

- [x] 种子轴 ≥10 节点竖向展示，滚动流畅（桌面）  
- [x] 节点增删改后列表与详情一致（含刷新）  
- [x] 事件源 / 同题 / 进展可展示；进展可增删改  
- [x] 正/倒序全局；侧栏 + 下钻可用且 RAW-012/013 可感知  
- [x] 无鉴权、无 Docker；README 路径可走通  

## 实现证据（F5 回写）

| TODO | 证据（路径 / 简述） | 完成日 |
|------|---------------------|--------|
| TODO-101 | `apps/api/Data/ChronoSpineDbContext.cs` + `Data/Migrations/20261128104553_AddTimelineDomain.cs` | 2026-11-28 |
| TODO-102 | `POST /api/seed`（幂等跳过已有 `tl-deepseek-demo`）；README 文档化 | 2026-11-28 |
| TODO-103 | `GET /api/timelines/{id}` 聚合 DTO（phases + nodes 嵌套） | 2026-11-28 |
| TODO-104 | 节点 CRUD + `POST /api/nodes/{id}/reorder` | 2026-11-28 |
| TODO-105 | 进展 `POST/PUT/DELETE /api/progress*`；节点写入口含 eventSource/sameTopic | 2026-11-28 |
| TODO-106 | `apps/web/src/components/SpineTrack.tsx` + 移植 `styles/timeline.css` | 2026-11-28 |
| TODO-107 | `TimelinePage` 详情 + `NodeEditor` 表单走真实 API | 2026-11-28 |
| TODO-108 | 详情展示源/同题/进展/最新进展；编辑器可改 | 2026-11-28 |
| TODO-109 | `viewMode` sidebar/drill、面包屑下钻、可下钻徽章；`lib/spineItems.ts` | 2026-11-28 |
| TODO-110 | `/` 入口；README 验收路径；`spineItems.test.ts` + `TimelineDomainTests.cs` | 2026-11-28 |
