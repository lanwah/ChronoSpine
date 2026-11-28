# Requirements

## 原始输入

```text
USER_ORIGINAL（2026-11-28）
继续下个阶段 → 开阶段 4 Forge 切片（账号与可见性）
→ 确认 Q-401/402/403 = AAA
```

```text
USER_ORIGINAL（既有材料，本轮纳入范围引用）
— plans/mvp-phases.md §阶段 4：注册/登录；Timeline.visibility = private|public|unlisted；公开轴可选入目录（MVP 可仅 unlisted 链接分享）；验收：私有轴他人不可见；分享 token 仅只读
— docs/origin.md §4.5：用户注册/登录；时间轴公开/私有；团队协作后续
— design/model/schema.md：User { email, displayName }；Timeline.ownerId、visibility
— 阶段 3 已交付 ShareLink /s/:token 与 JSON 导出；写接口仍无鉴权（RAW-307 延期至本轮）
— 技术栈沿用：Vite+React+TS / ASP.NET Minimal APIs / EF Core + SQLite
```

## 条目

| ID | 摘要 | 分类 | 优先级 | 状态 | 来源 | 关联 Q |
|----|------|------|--------|------|------|--------|
| RAW-401 | EF：`User`（email 唯一、passwordHash、displayName、createdAt）；`Timeline.ownerId` FK、`visibility` 枚举 | 功能 | P0 | CONFIRMED | schema + mvp-phases §4 | Q-401、Q-403 |
| RAW-402 | REST 鉴权：注册 / 登录 / 当前用户；受保护写接口校验 owner | 功能 | P0 | CONFIRMED | origin §4.5 | Q-401 |
| RAW-403 | 可见性规则：三态入库；库页仅「我的」；本轮无公开目录；写操作仅 owner | 功能 | P0 | CONFIRMED | mvp-phases §4 | Q-402 |
| RAW-404 | 收紧既有写 API：无登录 → 401；非 owner → 403；列表/读按「我的」过滤 | 功能 | P0 | CONFIRMED | 阶段 3 风险闭环 | Q-402 |
| RAW-405 | Web：注册/登录页与会话态；库页/编辑页在未登录时引导登录；退出 | 功能 | P0 | CONFIRMED | mvp-phases §4 | Q-401 |
| RAW-406 | Web：创建/编辑轴可选 `visibility`；库页仅展示当前用户可见集合 | 功能 | P0 | CONFIRMED | schema | Q-402 |
| RAW-407 | 分享：`GET /api/share/{token}` 仍匿名只读；创建/吊销分享仅 owner | 功能 | P0 | CONFIRMED | 阶段 3 + 验收 | — |
| RAW-408 | 验收：私有轴他人不可见/不可写；分享 token 只读；owner 可改可见性 | 验收 | P0 | CONFIRMED | mvp-phases §4 验收 | — |
| RAW-409 | 团队协编、OAuth、邮箱验证、公开发现目录 — **本轮不做** | 约束 | P0 | DEFERRED | origin §4.5 / 非 MVP | Q-402 |

### 本轮明确非目标（切片边界）

| 说明 | 来源 |
|------|------|
| 团队协作 / 多成员权限 | origin §4.5 后续 |
| OAuth / 第三方登录 / 邮箱验证码 | MVP 简化 |
| 公开发现目录 | Q-402=A |
| 升 PostgreSQL | 长期目标，另排 |
| CSV、附件、拖拽改序、横向主视图 | 非 MVP |
| 把 `design/` HTML 拷进生产 | Forge 原则 |

## 澄清笔记

### Q-401 — 鉴权载体（SPA）

- D等级：D1
- 选项（推荐 A）：
  - **A（推荐）**：自定义 `User` + **JWT Bearer**（登录发 token；Web `Authorization` 头；本地存 access token）；密码用 ASP.NET `PasswordHasher`
  - B：Cookie Session（`AddAuthentication` cookie + SPA `credentials: 'include'`）
  - C：其他（用户说明）
- 状态：**CONFIRMED A**（2026-11-28）

### Q-402 — 可见性 MVP 范围

- D等级：D1
- 选项（推荐 A）：
  - **A（推荐）**：三态 `private|public|unlisted` 入库；库页**只列「我的」轴**；`public` 本轮**不做公开目录**（对非 owner 与 private 一样不可发现，仅语义/字段预留；陌生人仍靠分享 token）
  - B：仅 `private|unlisted` 两态；不做 `public` 枚举
  - C：三态 + 简易公开目录（未登录可浏览全部 `public` 列表与只读打开，不经分享 token）
  - D：其他（用户说明）
- 状态：**CONFIRMED A**（2026-11-28）

### Q-403 — 既有无主数据迁移

- D等级：D1
- 选项（推荐 A）：
  - **A（推荐）**：迁移增加 `OwnerId`/`Visibility`；提供种子用户（如 `demo@chronospine.local`）并把现有轴（含演示轴）挂到该用户；开发库可文档说明「删库重迁」备选
  - B：不兼容迁移；阶段 4 要求清空/重建 SQLite；README 写明
  - C：其他（用户说明）
- 状态：**CONFIRMED A**（2026-11-28）
