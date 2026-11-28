# Development Plan

- 状态：F5 实现齐（待目视验收）
- 依据：[analysis.md](analysis.md)；产品 UI 参照 `design/share.html` + `design/timeline.html` + [design/model/schema.md](../design/model/schema.md)
- 日期：2026-11-28
- 范围：MVP **阶段 3** — 只读分享 + JSON 导出

## 约定（实现时遵守）

- 在既有 `apps/web` / `apps/api` 上增量；不新建第二套栈
- SQLite + EF 迁移；避免 SQLite 专有 SQL
- 无鉴权；不实现注册登录 / visibility
- CSV 导出不做；`design/`、`forge/demo/` 不拷进生产
- Q-301/302/303 = A（已确认）

## 任务

- [x] **TODO-301**（依赖：无）— EF：`ShareLink` 实体与迁移；`Timeline` 一对多；删轴级联；token 唯一索引  
  - DoD：migrate 成功；DbContext 可查 ShareLinks  
  - 关联：RAW-301

- [x] **TODO-302**（依赖：TODO-301）— API：`POST/GET/DELETE /api/timelines/{id}/share`；`GET /api/share/{token}` 返回只读聚合；无效 token 404；写路径不接受 token  
  - DoD：curl 创建 token → 只读 GET 有数据；DELETE 后 GET 404；旧 token 在轮换后失效（若 Q-301=A）  
  - 关联：RAW-302、Q-301、Q-302

- [x] **TODO-303**（依赖：TODO-302）— Web：`/s/:token` 只读页（banner、无编辑/分享管理）；加载 `GET /api/share/{token}`；复用脊柱与详情  
  - DoD：演示轴分享后新标签打开不可新增/编辑/删除节点  
  - 关联：RAW-303

- [x] **TODO-304**（依赖：TODO-302）— Web `/t/:id`：分享入口（生成/复制/吊销）；展示可复制 `/s/{token}`  
  - DoD：一键复制后粘贴可打开只读页  
  - 关联：RAW-304

- [x] **TODO-305**（依赖：无，可与 API 并行 UI）— Web `/t/:id`：「导出 JSON」客户端下载；形状对齐 sample（coverGradient 等）  
  - DoD：下载文件可被 JSON.parse；含 phases 与带 progress 的 nodes  
  - 关联：RAW-305、Q-303

- [x] **TODO-306**（依赖：TODO-303–305）— README 阶段 3 验收路径；最小测（share CRUD + token 读；导出形状单测）  
  - DoD：按 README 可走通「生成分享 → 只读打开 → 导出 JSON」  
  - 关联：RAW-306

## 验收对照（阶段 3）

- [x] 可生成只读分享链接；`/s/:token` 无编辑入口 — 实现齐；待目视
- [x] 无效/已吊销 token 有明确失败态
- [x] 编辑页可导出 JSON（结构可用）
- [x] 无鉴权、无 CSV、无 visibility；README 可复现

## 实现证据（F5 回写）

| TODO | 证据（路径 / 简述） | 完成日 |
|------|---------------------|--------|
| TODO-301 | `ChronoSpineDbContext.cs` ShareLink；`Data/Migrations/20261128135317_AddShareLink.cs` | 2026-11-28 |
| TODO-302 | `Program.cs`：`/api/timelines/{id}/share` CRUD + `GET /api/share/{token}` | 2026-11-28 |
| TODO-303 | `App.tsx` `/s/:token` → `TimelinePage readOnly`；share-banner | 2026-11-28 |
| TODO-304 | `ShareDialog.tsx` 生成/复制/轮换/吊销 | 2026-11-28 |
| TODO-305 | `lib/exportJson.ts` + 编辑页「导出 JSON」 | 2026-11-28 |
| TODO-306 | README 阶段 3 路径；`exportJson.test.ts` + API ShareLink 默认测 | 2026-11-28 |
