# 项目看板

## 项目目标
ChronoSpine 是以**竖向时间轴**为核心视图、用于记录与追溯事物发展过程中重要事件节点的软件。MVP 范围见 [docs/origin.md](docs/origin.md) 第 4–6 节。

## 当前状态
- 仓库已初始化（提交 `#1 项目初始化`）。
- 原始需求已写入 [docs/origin.md](docs/origin.md)。
- 已启用序号提交规范（`.cursor/rules/sequential-commit-msg.mdc`）与项目看板规则（`.cursor/rules/project-board.mdc`）。
- 已建立 `plans/`、`design/` 目录；尚无应用代码与依赖清单。

## 关键决策
- 竖向时间轴为核心差异点；MVP 不做以横向时间轴为主视图（见 `docs/origin.md` §6）。
- 界面先中文、命名英文，预留 i18n（见 `docs/origin.md` §5）。
- Git 提交首行格式：`#序号 说明`（见 `.cursor/rules/sequential-commit-msg.mdc`）。

## 待办
- 确定技术栈与工程骨架（前端/后端/存储）。
- 按 `docs/origin.md` MVP 交付：时间轴主体、节点 CRUD、检索筛选、多时间轴、基础账号与只读分享、JSON 导出。

已完成记录 → [plans/done.md](plans/done.md)

## 风险
- MVP 清单同时覆盖账号、分享与导出，范围偏大；需分阶段验收，避免首版无法闭环。

## 下一步
与用户确认技术栈选型，并在 `plans/` 起草可验收的 MVP 分阶段实施计划。
