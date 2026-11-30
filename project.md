# 项目看板

## 项目目标
ChronoSpine 是以**竖向时间轴**为核心视图、用于记录与追溯事物发展过程中重要事件节点的软件。当前已完成 MVP（阶段 0–4），下一阶段聚焦“低成本高质量的数据采集”。

## 当前状态
- 阶段 0–4 完成并关闸；MVP 主路径已闭环（见 [plans/mvp-phases.md](plans/mvp-phases.md)）。
- LLM 采集 501–504、候选质量提示、Bootstrap 任务面板已落地；双协议抽取器已接线。
- 去重/同题聚合首版：指纹精确匹配合并同题，相似匹配确认前提示并写入同题引用。
- URL 采集候选：编辑表单在卡片下方展开；保存有「保存中… / 已保存」反馈，失败信息显示在编辑区旁。
- 方案与协议说明：[docs/llm-ingestion-roadmap.md](docs/llm-ingestion-roadmap.md) §10。

## 关键决策
- 竖向时间轴仍是核心差异点；横向主视图继续排除在 MVP 外（见 `docs/origin.md`）。
- LLM 采集双阶段：官网历史补全 + 单 URL 增量；结果先入候选池，人工确认后再入正式轴。
- LLM 协议：**同时支持 OpenAI Chat Completions 与 Anthropic Messages**，由 `Llm:Provider` 切换；`Local` 为无 LLM 回退。
- 抽取输出统一内部 JSON schema（与厂商协议解耦）；失败可回退本地 HTML 抽取。

## 待办
- （当前无未完成看板项；后续增强可再列入）

已完成记录 → [plans/done.md](plans/done.md)

## 风险
- LLM 幻觉与时间误判：证据片段、置信度门槛、人工确认三重约束。
- 外部页面结构不稳定：sitemap/列表/正文失败需降级。
- API Key 勿提交仓库：用环境变量 `Llm__ApiKey` 或本机覆盖配置。

## 下一步
在编辑页打开「URL 采集候选」，点「保存候选编辑」确认出现「已保存」反馈；再验收去重提示与同题合并后决定下一增强方向。
