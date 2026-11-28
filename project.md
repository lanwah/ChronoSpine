# 项目看板

## 项目目标
ChronoSpine 是以**竖向时间轴**为核心视图、用于记录与追溯事物发展过程中重要事件节点的软件。MVP 范围见 [docs/origin.md](docs/origin.md) 第 4–6 节。

## 当前状态
- 阶段 0–4 完成并关闸；MVP 主路径已闭环（见 [plans/mvp-phases.md](plans/mvp-phases.md)）。
- 阶段 4：JWT 注册/登录、Owner/Visibility、写接口鉴权、库页仅「我的」、分享仍匿名只读；目视验收通过。
- 演示账号：`demo@chronospine.local` / `Demo123!`。
- 技术栈：Vite+React+TS / ASP.NET Core Minimal APIs / EF Core + **SQLite**，后期升 PG。
- 已以 **MIT** 发布到 GitHub：https://github.com/lanwah/ChronoSpine

## 关键决策
- 竖向时间轴为核心差异点；MVP 不做以横向时间轴为主视图（见 `docs/origin.md` §6）。
- 界面先中文、命名英文，预留 i18n（见 `docs/origin.md` §5）。
- Git 提交首行格式：`#序号 说明`（见 `.cursor/rules/sequential-commit-msg.mdc`）。
- UI 视觉：深色 + teal 脊柱轴（以 `design/` 原型为准）。
- 同题事件 = 同一主题的第三方平行报道（`SourceRef[]`），非主时间轴节点互链；进展条目自带事件源与同题。
- 技术路线：SPA + REST/JSON；**Vite+React+TS** / **ASP.NET Core Minimal APIs** / **EF Core**；存储 **SQLite（阶段 0–4）**，长期目标 PostgreSQL。
- Forge：以 `design/` 为产品参照，可跳过 F3；阶段 1–4 关闸（见 `forge/`）。
- 主轴下钻：中间脊柱各层样式与数据结构**同构**；侧栏子轴模式主轴与右侧小轴样式可不同（见 RAW-012）。
- 主轴下钻：可下钻节点须有可感知标识/提示（双击进入子事件）；侧栏模式不显示（见 RAW-013）。
- 时间正/倒序为全局视图设置：主轴、下钻子轴、侧栏子轴均跟随（见 RAW-014）。
- 库页封面：渐变色对 `coverFrom`/`coverTo`；删轴硬删级联；轴内筛选客户端为主 + `GET …/nodes` 查询 API。
- 分享：每轴一条有效链（POST 轮换 / DELETE 吊销）；MVP 不过期；导出为编辑页客户端 JSON（Q-301/302/303=A）。
- 鉴权：JWT Bearer + PasswordHasher；可见性三态无公开目录；种子用户接管无主轴（Q-401/402/403=A）。

## 待办
- [ ] 与用户确认 MVP 后优先项（公开目录 / 升 PG / 非 MVP 排队）

已完成记录 → [plans/done.md](plans/done.md)

## 风险
- 先 SQLite 后升 PG：需避免专有 SQL；升级时另排迁移任务，非改连接串即可。
- JWT 存 localStorage：MVP 接受 XSS 风险；后续可改 Cookie。
- `public` 字段无公开目录：语义预留，产品化需另开切片。

## 下一步
与用户确认 MVP 之后的优先方向（见 [plans/mvp-phases.md](plans/mvp-phases.md) 非 MVP 排队，或公开目录 / 升 PostgreSQL）。
