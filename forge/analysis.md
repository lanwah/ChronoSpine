# Analysis

- 状态：**已确认（Q-101/Q-102 = A；F2 关闭，跳过 F3，F5 进行中）**
- 关联需求：requirements.md（RAW-101–110；Q-101/102 = A）
- 日期：2026-11-28
- 来源：用户「继续往前推进，形成开发计划」+ `plans/mvp-phases.md` §阶段 1

## 范围

### 目标

本轮交付**单时间轴可读写闭环**（仍无 Docker / 无鉴权）：

1. EF Core 实体与迁移：`Timeline`、`Phase`、`EventNode`、`ProgressItem`；`SourceRef` 用 JSON/owned 存（避免过早拆表），读写形状对齐 [design/model/schema.md](../design/model/schema.md)
2. API：时间轴聚合读取；节点 CRUD；进展 CRUD；同日顺序调整（非拖拽）
3. 种子：导入 DeepSeek 演示 JSON，库中 ≥10 节点
4. Web `/t/:id`：竖向轴 + 阶段分组 + 全局正/倒序 + 详情侧栏 + 节点表单
5. 双浏览模式：侧栏子轴 + 主轴下钻（同构、可下钻标识、全局排序）
6. `/` 可进入演示轴（不做多轴管理）

### 非目标

| 说明 | 依据 |
|------|------|
| 多时间轴 CRUD、筛选检索 API | 阶段 2 |
| 分享链接、导出 | 阶段 3 |
| 账号与可见性 | 阶段 4 |
| 附件、拖拽改序 | 非 MVP / origin §6 |
| 把 `design/` HTML 原样嵌入生产 | Forge 原则 |

## 推荐决策（确认即生效）

| ID | 推荐 | 理由 |
|----|------|------|
| Q-101 | **A** 完整嵌套模型进阶段 1 | 种子与 `design/` 原型强依赖事件源/同题/进展 |
| Q-102 | **A** 双模式 + RAW-012/013/014 | 已确认需求，归属「时间轴业务阶段」；推迟会造成二次返工 |
| 存储 | 继续 SQLite；`SourceRef` / tags 用 JSON 列或 EF owned，**禁止** SQLite 专有 SQL | Q-005 |
| 鉴权 | 不实现；Timeline 无强制 owner | RAW-011 / RAW-110 |
| UI | 行为对齐 `design/timeline.html`；视觉沿用现有 tokens | 关键决策 |

## 架构要点

```text
apps/api
  Data/Entities + Migrations（业务表）
  Endpoints: timelines/{id}, nodes, progress, seed（或 CLI）
apps/web
  /          → 链到演示轴
  /t/:id     → TimelinePage（主轴 + 侧栏/下钻 + 表单）
  api client → 开发代理沿用阶段 0
```

- **聚合读**：一次 `GET` 返回 timeline + phases + nodes（含嵌套），降低首屏 round-trip。
- **写路径**：节点/进展分资源或嵌套 PUT 均可；计划采用「节点资源为主、进展为子资源」，表单保存时编排调用。
- **最新进展**：不落库，API/前端由 `progress` 按 `occurredAt` 派生。
- **id**：可用 Guid；种子可映射 sample 中的稳定字符串 id → Guid，或保留字符串主键（推荐 Guid + 种子映射表/固定 Guid，避免二次迁移）。

## 风险

| 风险 | 缓解 |
|------|------|
| UI 从静态原型迁 React 工作量大 | 计划拆「只读主轴 → CRUD → 双模式」；先通数据再抠交互 |
| JSON 列与后期 PG | 使用可移植类型（EF 转换 / 文本 JSON），升级时再评估 |
| 阶段 1 范围仍偏满 | 验收以「种子可展示 + 节点 CRUD 闭环」为硬门槛；双模式为同轮 P0 但可最后合并 |

## 关闸建议

- 用户确认 Q-101/Q-102（或默许推荐 A/A）→ 关 F2，**跳过 F3**（产品交互仍以 `design/` 为准）→ 以 [plan.md](plan.md) 进 F5。
