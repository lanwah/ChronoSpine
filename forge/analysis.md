# Analysis

- 状态：**已确认（Q-301/Q-302/Q-303 = A；F2 关闭，跳过 F3，F5 进行中）**
- 关联需求：requirements.md（RAW-301–307）
- 日期：2026-11-28
- 来源：用户确认开阶段 3 Forge（选项 A）+ Q-301/302/303 = AAA

## 范围

### 目标

本轮交付**只读分享 + JSON 导出**（仍无 Docker / 无鉴权 / 无 visibility）：

1. `ShareLink` 表与迁移；删轴级联
2. API：按轴创建/查询/吊销分享；按 token 只读读轴聚合
3. Web `/s/:token`：只读时间轴页（banner + 无增删改入口），对齐 `design/share.html`
4. Web `/t/:id`：分享管理（复制链接）+「导出 JSON」
5. 验收：token 页不可编辑；编辑页可导出并分享

### 非目标

| 说明 | 依据 |
|------|------|
| 账号、visibility、owner | 阶段 4 / RAW-307 |
| CSV 导出 | P1 |
| 附件、拖拽改序 | 非 MVP |
| 把 `design/` HTML 原样嵌入生产 | Forge 原则 |

## 推荐决策（确认即生效）

| ID | 推荐 | 理由 |
|----|------|------|
| Q-301 | **A** 每轴一条有效链；POST 轮换；DELETE 吊销 | MVP 足够；避免多 token 列表 UI |
| Q-302 | **A** 不过期；字段可空预留 | 减 UI；过期可阶段 4 与可见性一起加 |
| Q-303 | **A** 客户端下载已加载数据 | 与 design 原型一致；无额外导出端点；单轴体量可接受 |
| 鉴权 | 不实现；分享页靠「无编辑 UI」+ token 只读 API | RAW-307；阶段 4 再收紧写接口 |
| UI | `/s/:token` 对齐 `design/share.html`；复用现有脊柱/详情只读能力 | 关键决策 |

## 架构要点

```text
apps/api
  ShareLink { Id, TimelineId (unique), Token (unique), ReadOnly=true, ExpiresAt?, CreatedAt }
  POST   /api/timelines/{id}/share     → 创建或轮换，返回 { token, urlPath }
  GET    /api/timelines/{id}/share     → 当前有效链接或 404
  DELETE /api/timelines/{id}/share     → 吊销
  GET    /api/share/{token}            → 只读 Timeline 聚合（同 GET /api/timelines/{id} 形状）

apps/web
  /t/:id   → TimelinePage：分享面板 + 导出 JSON
  /s/:token → TimelinePage(readOnly)：banner；隐藏新建/编辑/删除/分享管理
```

- **Token**：加密安全随机串（URL-safe）；不暴露内部 timelineId。
- **导出 JSON**：`{ timeline, phases, nodes }`；`coverGradient = [coverFrom, coverTo]`。
- **路由**：替换现有 `/s/:token` → `LibraryPage` 占位。

## 风险

| 风险 | 缓解 |
|------|------|
| 无鉴权下任何人可对已知 timelineId 建分享/导出 | 接受为阶段 3 边界；阶段 4 加 owner |
| 分享 token 泄露即可持续只读访问（无过期） | Q-302=A 明示；支持吊销/轮换（Q-301） |
| 导出形状与 sample 细微差异 | 最小测断言关键键 |

## 关闸建议

- ~~用户确认 Q-301/Q-302/Q-303~~ → 关 F2，**跳过 F3** → 以 [plan.md](plan.md) 进 F5。
