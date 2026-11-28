# ChronoSpine MVP 分阶段实施计划

依据 [docs/origin.md](../docs/origin.md) §4–6 与已定方向：**深色 UI（design 原型）**、**SPA + REST/JSON API + PostgreSQL**。

设计参照：[design/index.html](../design/index.html)、[design/model/schema.md](../design/model/schema.md)。

---

## 阶段 0 — 工程骨架（验收：本地一键起前后端 + 空库迁移）

| 项 | 建议 |
|----|------|
| 前端 | Vite + React（或 Vue 3），路由：`/` 时间轴库、`/t/:id` 编辑轴、`/s/:token` 只读分享 |
| 后端 | Node（Fastify/Nest）或 Go/Python 任选；REST JSON，OpenAPI 可选 |
| 数据库 | PostgreSQL；迁移工具（Prisma / Drizzle / Flyway 等） |
| 鉴权 | JWT 或 session；MVP 仅邮箱+密码 |
| 样式 | 从 `design/css/tokens.css` 提炼为 CSS 变量 / Tailwind theme |

**验收**：健康检查 API；前端壳页面可访问；CI 跑 lint + 单测占位。

---

## 阶段 1 — 单时间轴 + 节点 CRUD（验收：DeepSeek 演示数据入库并竖向展示）

- 实现 `Timeline`、`Phase`、`EventNode` 表与 API（对齐 schema）
- 竖向时间轴页：正/倒序、阶段分组、节点卡片、详情侧栏（行为对齐 `design/timeline.html`）
- 节点表单：日期、标题、描述、标签、来源、重要性、阶段；同日期 `sameDayOrder`（MVP 可先按钮调序，拖拽后做）
- 种子脚本：导入 `design/model/sample-timeline.json`

**验收**：≥10 节点流畅滚动；增删改后列表与详情一致。

---

## 阶段 2 — 检索筛选 + 多时间轴（验收：库页 + 筛选闭环）

- 时间轴库页（对齐 `design/index.html`）
- 关键词、标签、阶段、时间范围筛选 API
- 用户下多时间轴 CRUD；封面/简介/起止时间字段

**验收**：origin §8 示例场景 1–2 条（创建轴、录入、搜索、标签筛选）。

---

## 阶段 3 — 只读分享 + JSON 导出（验收：分享链接 + 下载）

- `ShareLink` 生成只读 token；`/s/:token` 布局对齐 `design/share.html`
- 导出当前时间轴 JSON（结构同 sample-timeline.json）；CSV 可列为 P1

**验收**：未登录只读页不可编辑；登录用户可导出 JSON。

---

## 阶段 4 — 账号与可见性（验收：私有/公开 + 基础权限）

- 注册/登录；时间轴 `visibility`: private / public / unlisted
- 公开轴可选入目录（MVP 可仅 unlisted 链接分享）

**验收**：私有轴他人不可见；分享 token 仅只读。

---

## 非 MVP（明确排队）

- 拖拽改序、附件上传、CSV 导出、团队协编、AI 抓事件、横向主视图

---

## 建议的下一步（执行顺序）

1. ~~阶段 0 骨架~~（已完成）。
2. ~~阶段 1~~（已完成；见历史 [forge/plan.md](../forge/plan.md) TODO-101–110 证据）。
3. ~~阶段 2~~（已完成；见 [forge/plan.md](../forge/plan.md) TODO-201–206）。
4. ~~阶段 3~~（已完成关闸；见 [forge/plan.md](../forge/plan.md) TODO-301–306）。
5. ~~阶段 4~~（已完成关闸；见 [forge/plan.md](../forge/plan.md) TODO-401–406）。
