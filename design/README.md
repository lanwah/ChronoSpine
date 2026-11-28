# ChronoSpine 设计原型

静态 HTML/CSS/JS，无构建步骤。入口：**[index.html](./index.html)**。

| 页面 | 说明 |
|------|------|
| [index.html](./index.html) | 首页 / 时间轴库 |
| [timeline.html](./timeline.html) | 竖向时间轴 + 侧栏筛选 + 节点详情 |
| [share.html](./share.html) | 只读分享布局预览 |
| [model/schema.md](./model/schema.md) | MVP 领域模型 |
| [model/sample-timeline.json](./model/sample-timeline.json) | 与演示一致的 JSON 样例 |

## 本地预览

脚本为普通 `<script src>`，**可直接双击** `index.html` / `timeline.html` 用 `file://` 预览。若仍见旧版报错，请 **Ctrl+F5** 硬刷新。

需要 HTTP 时，在仓库根目录或 `design/` 下执行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File design/scripts/preview.ps1
```

无 Python 时会自动尝试 `npx serve`。或手动：

```powershell
npx --yes serve -l 8765 design
```

浏览器打开 `http://localhost:8765/index.html`。

### 原型已模拟的 MVP 交互

- 时间轴：正/倒序（全局：主轴 / 下钻子轴 / 侧栏子轴，RAW-014）、关键词、阶段与标签筛选
- 节点：添加 / 编辑 / 删除（含事件源、同题第三方报道、进展条目；仅当前浏览器会话内存，刷新恢复）
- 节点详情：嵌套「节点小时间轴」（事件源 → 同题 → 事件进展 → 最新进展）；无官方源时显示「仅第三方报道」
- 浏览模式：**侧栏子轴**（默认，右侧独立小时间轴样式）与 **主轴下钻**（各层中间脊柱同构节点行、双击下钻、返回/面包屑）；见 [model/schema.md](./model/schema.md) RAW-012
- 导出：工具栏「导出 JSON」下载当前数据
- 窄屏：工具栏「筛选」「详情」切换侧栏

## 视觉方向（当前稿）

- 深色背景 +  teal「脊柱」光轴，里程碑用 amber 高亮
- 节点卡片左右交替，阶段用胶囊标题分组
- 中文界面，CSS 变量集中在 `css/tokens.css`
