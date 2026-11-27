# Analysis

- 状态：草案（待 F2 启动后定稿）
- 关联需求版本：requirements.md（RAW-001–011）
- 日期：2026-11-27

## 范围

### 目标

（F2 填写）阶段 0：本地可起的 monorepo + Postgres 空库迁移 + tokens 主题 + CI 占位。

### 非目标

阶段 1–4 业务功能；完整鉴权闭环。

## 角色与主流程

| 角色 | 目标 | 主流程摘要 |
|------|------|------------|
| 开发者 | 本地一键起环境 | compose up → migrate → api health → web 壳页 |

## 功能清单

| 能力 | 关联 RAW | 说明 | 优先级 |
|------|----------|------|--------|
| （F2 展开） | RAW-001–007 | | P0 |

## 关键约束

- 总路线：SPA + REST/JSON + PostgreSQL（已确认）
- UI：深色 + teal，tokens 来自 `design/css/tokens.css`
- 细项框架：RAW-008/009/010 待 F2 确认

## 验收要点

- [ ] 对齐 plans/mvp-phases.md 阶段 0 验收句

## 未决与假设

| 项 | 类型 | 说明 |
|----|------|------|
| RAW-008/009/010 | D1 未决 | 框架细项，F2 出口前确认 |
| 包管理 / monorepo 工具 | AI_DERIVED 候选 | 倾向 pnpm workspace + turbo/nx 择一；F2 披露 |
