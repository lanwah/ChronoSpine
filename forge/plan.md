# Development Plan

- 状态：目视通过，阶段 4 关闸
- 依据：[analysis.md](analysis.md)；产品参照 `design/model/schema.md` User/Timeline.visibility
- 日期：2026-11-28
- 范围：MVP **阶段 4** — 账号与可见性

## 约定（实现时遵守）

- 在既有 `apps/web` / `apps/api` 上增量；不新建第二套栈
- SQLite + EF 迁移；避免 SQLite 专有 SQL
- Q-401/402/403 = A（已确认）
- OAuth / 邮箱验证 / 团队协编 / 公开目录不做
- `design/`、`forge/demo/` 不拷进生产

## 任务

- [x] **TODO-401**（依赖：无）— EF：`User`；`Timeline.OwnerId`、`Visibility`；迁移 + 种子用户接管既有轴  
  - DoD：migrate 成功；演示轴有 owner；User.Email 唯一  
  - 关联：RAW-401、Q-403

- [x] **TODO-402**（依赖：TODO-401）— API：`POST /api/auth/register|login`、`GET /api/me`；JWT；PasswordHasher  
  - DoD：注册→登录→me 闭环；错误密码 401  
  - 关联：RAW-402、Q-401

- [x] **TODO-403**（依赖：TODO-402）— API：时间轴/节点/进展/分享管理端点 RequireAuth + owner；列表仅「我的」；`GET /api/share/{token}` 保持匿名  
  - DoD：无 token 写 → 401；他用户写 → 403；私有轴他用户 GET → 404；分享 token 仍可读  
  - 关联：RAW-403、RAW-404、RAW-407、Q-402

- [x] **TODO-404**（依赖：TODO-402）— Web：`/login` `/register`、AuthContext、api 客户端带 Bearer；未登录访问库/编辑引导登录  
  - DoD：登录后可见库页；退出后写操作失败有提示  
  - 关联：RAW-405

- [x] **TODO-405**（依赖：TODO-403、TODO-404）— Web：创建/编辑轴 `visibility`；库卡片展示可见性；非 owner 不可进编辑态  
  - DoD：改为 private 后他账号不可见；分享页仍只读  
  - 关联：RAW-406、RAW-408

- [x] **TODO-406**（依赖：TODO-403–405）— README 阶段 4 验收路径；最小测（auth、owner 隔离、share 匿名读）  
  - DoD：按 README 可走通「注册 → 建私有轴 → 他用户不可见 → 分享只读」  
  - 关联：RAW-408

## 验收对照（阶段 4）

- [x] 可注册/登录；会话可调用受保护 API — 目视通过
- [x] 私有轴他人不可见、不可写 — 目视通过
- [x] 分享 token 匿名只读；吊销/轮换仅 owner — 目视通过（含弹窗修复）
- [x] 无团队协编、无 OAuth；README 可复现

## 实现证据（F5 回写）

| TODO | 证据（路径 / 简述） | 完成日 |
|------|---------------------|--------|
| TODO-401 | `User`/`OwnerId`/`Visibility`；`20261128144822_AddAuthAndVisibility`；`DemoUserBootstrap` | 2026-11-28 |
| TODO-402 | `Program.cs` auth endpoints；`JwtTokenIssuer`；JWT Bearer | 2026-11-28 |
| TODO-403 | 写路径 RequireAuthorization + owner；`GET /api/share/{token}` 匿名 | 2026-11-28 |
| TODO-404 | `/login` `/register`；`lib/auth.tsx`；`apiFetch` Bearer | 2026-11-28 |
| TODO-405 | `TimelineEditor` visibility；库卡片标签；编辑页 owner 校验 | 2026-11-28 |
| TODO-406 | README 阶段 4 路径；API User/Visibility 单测；curl 登录/隔离/分享通过 | 2026-11-28 |
