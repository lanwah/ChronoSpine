# Analysis

- 状态：**已确认（Q-401/Q-402/Q-403 = A；F2 关闭，跳过 F3，F5 完成关闸）**
- 关联需求：requirements.md（RAW-401–409）
- 日期：2026-11-28
- 来源：用户确认 Q-401/402/403 = AAA

## 范围

### 目标

本轮交付**账号与可见性**，并收紧阶段 0–3 的开放写接口：

1. `User` 表 + `Timeline.ownerId` / `visibility` 迁移
2. 注册、登录、`/api/me`；JWT 保护写路径与「我的」读路径
3. 可见性过滤与 owner 校验（Q-402=A：库页仅「我的」，无公开目录）
4. Web 登录/注册与会话；库页/编辑页鉴权引导；轴可见性编辑
5. 分享 token 匿名只读保留；分享管理仅 owner
6. 验收：私有轴他人不可见；token 只读

### 非目标

| 说明 | 依据 |
|------|------|
| 团队协编 / 角色 | RAW-409 |
| OAuth、邮箱验证 | RAW-409 |
| 公开发现目录 | Q-402=A |
| 升 PostgreSQL | 长期目标 |

## 推荐决策（确认即生效）

| ID | 推荐 | 理由 |
|----|------|------|
| Q-401 | **A** JWT Bearer + PasswordHasher | SPA 常见；与现有 CORS 简单配合；无 CSRF 负担 |
| Q-402 | **A** 三态字段 + 库页仅「我的」；不做公开目录 | 对齐 schema；MVP 验收靠 private + 分享；避免目录产品化 |
| Q-403 | **A** 种子用户接管既有轴 | 本地演示轴可续用；少打断 |
| UI | 登录/注册独立路由；顶栏显示用户与退出 | 与深色+teal 现有壳一致 |
| Share | `GET /api/share/{token}` 仍匿名；POST/DELETE share 要 owner | 阶段 3 行为 + 鉴权收紧 |

## 架构要点

```text
apps/api
  User { Id, Email (unique), PasswordHash, DisplayName, CreatedAt }
  Timeline += OwnerId (FK User), Visibility ("private"|"public"|"unlisted")
  POST /api/auth/register  { email, password, displayName? } → { token, user }
  POST /api/auth/login     { email, password } → { token, user }
  GET  /api/me             → user（需 Bearer）
  既有 /api/timelines* 写路径与 share 管理：RequireAuth + owner
  GET  /api/timelines      → 仅当前用户的轴（Q-402=A）
  GET  /api/timelines/{id} → 仅 owner（非 owner → 404）
  GET  /api/share/{token}  → 匿名只读聚合（不变）

apps/web
  /login、/register
  AuthContext：token localStorage；apiFetch 带 Authorization
  / 库页：未登录 → 登录引导；已登录 → 我的轴 + 可见性展示
  /t/:id：未登录或非 owner → 不可编辑
  /s/:token：保持匿名只读
```

### 权限矩阵（Q-402=A）

| 操作 | 匿名 | 登录非 owner | owner |
|------|------|--------------|--------|
| 列表库页 | 否（引导登录） | 仅自己的轴 | 自己的轴 |
| `GET /api/timelines/{id}` | 401 | 404（隐藏存在） | 200 |
| 写节点/轴/分享管理 | 401 | 403 | 允许 |
| `GET /api/share/{token}` | 只读 200 | 只读 200 | 只读 200 |
| 导出 JSON | 编辑页需 owner | — | 客户端导出 |

## 风险

| 风险 | 缓解 |
|------|------|
| 本地已有 DB 迁移失败 | Q-403=A 种子接管；README 提供删库路径 |
| JWT 存 localStorage XSS | MVP 接受；CSP/后续可改 Cookie |
| `public` 字段无目录易误解 | UI 文案说明「公开目录后续」 |
| 测试与 seed 需登录 | 种子用户写入 README；API 测带 token |

## 关闸建议

- ~~用户确认 Q-401/Q-402/Q-403~~ → 关 F2，**跳过 F3** → 以 [plan.md](plan.md) 进 F5。
