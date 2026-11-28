# Requirements

## 原始输入

```text
USER_ORIGINAL（2026-11-28）
继续推进 → 选 A：开阶段 3 Forge 切片（只读分享链接 + JSON 导出）
→ 确认 Q-301/302/303 = AAA
```

```text
USER_ORIGINAL（既有材料，本轮纳入范围引用）
— plans/mvp-phases.md §阶段 3：ShareLink 只读 token；/s/:token 对齐 design/share.html；导出 JSON（同 sample-timeline.json）；CSV=P1
— docs/origin.md §4.4 分享/导出；§5 数据导出 JSON/CSV；§8 分享链接 + JSON 导出
— design/share.html：只读 banner + 复用时间轴视图（readOnly）；design/js/export-json.js 浏览器下载
— design/model/schema.md：ShareLink { token, readOnly, expiresAt? }
— 技术栈沿用：Vite+React+TS / ASP.NET Minimal APIs / EF Core + SQLite；鉴权仍属阶段 4
```

## 条目

| ID | 摘要 | 分类 | 优先级 | 状态 | 来源 | 关联 Q |
|----|------|------|--------|------|------|--------|
| RAW-301 | EF：`ShareLink`（`timelineId`、`token` 唯一、`readOnly=true`、`expiresAt` 可空、`createdAt`）；删轴级联删链接 | 功能 | P0 | CONFIRMED | schema + mvp-phases §3 | Q-301、Q-302 |
| RAW-302 | REST：生成/查询/吊销分享 — `POST/GET/DELETE /api/timelines/{id}/share`；`GET /api/share/{token}` 只读聚合 | 功能 | P0 | CONFIRMED | mvp-phases §3 | Q-301 |
| RAW-303 | Web `/s/:token`：对齐 `design/share.html`（只读 banner、无编辑入口）；无效/过期 token 明确错误 | 功能 | P0 | CONFIRMED | design/share.html | Q-302 |
| RAW-304 | Web `/t/:id`：可创建/复制/吊销分享链接；展示 `/s/{token}` 可复制 URL | 功能 | P0 | CONFIRMED | mvp-phases §3 | Q-301 |
| RAW-305 | Web `/t/:id`：工具栏「导出 JSON」客户端下载；结构对齐 `sample-timeline.json`；CSV 本轮不做 | 功能 | P0 | CONFIRMED | export-json.js + origin §5 | Q-303 |
| RAW-306 | 验收：持 token 打开只读页不可编辑；编辑页可导出 JSON 并生成可用分享链接 | 验收 | P0 | CONFIRMED | mvp-phases §3 验收 | — |
| RAW-307 | 注册登录、`visibility`、owner 权限 — **本轮不做**；「未登录只读」= 分享页无编辑 UI + 写 API 不接受 token | 约束 | P0 | DEFERRED | mvp-phases §4 | — |

### 本轮明确非目标（切片边界）

| 说明 | 来源 |
|------|------|
| 注册登录、visibility、公开目录 | 阶段 4 |
| CSV 导出 | mvp-phases §3 P1 / 非 MVP 排队 |
| 附件上传、拖拽改序、横向主视图、AI 抓事件 | origin §6 / 非 MVP |
| 把 `design/` HTML 拷进生产冒充实现 | Forge 原则 |

## 澄清笔记

### Q-301 — 每轴分享链接生命周期

- D等级：D1
- 选项（推荐 A）：
  - **A（推荐）**：每轴至多一条有效链接；`POST` 创建或轮换（新 token 使旧链失效）；`DELETE` 吊销
  - B：允许多条并存（列表管理）；本轮需列表 UI
  - C：其他（用户说明）
- 状态：**CONFIRMED A**（2026-11-28）

### Q-302 — 过期时间

- D等级：D1
- 选项（推荐 A）：
  - **A（推荐）**：MVP 不过期（`expiresAt` 恒空）；字段预留但不暴露 UI
  - B：创建时可选自选过期（如 7/30 天或自定义）；过期后 `GET /api/share/{token}` → 410/404
  - C：其他（用户说明）
- 状态：**CONFIRMED A**（2026-11-28）

### Q-303 — JSON 导出落点

- D等级：D1
- 选项（推荐 A）：
  - **A（推荐）**：编辑页客户端组装已加载聚合数据并下载（对齐 `design/js/export-json.js`）；形状兼容 `sample-timeline.json`（`coverFrom`/`coverTo` → `coverGradient`；`visibility` 可省略或占位）
  - B：服务端 `GET /api/timelines/{id}/export` 返回同形 JSON；Web 只触发下载
  - C：其他（用户说明）
- 状态：**CONFIRMED A**（2026-11-28）
