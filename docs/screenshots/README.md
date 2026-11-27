# 截图索引

README 只引用 `current/` 里的图。全部由 `node scripts/make-shots.mjs` 生成：真 Chrome（headless + CDP）、DPR2，渲染 [`docs/demo.html`](../demo.html)。

## 为什么不是宿主机上直接截

真实界面里有会话标题、`cwd`、命令行和对话正文，那些是使用者的私有数据。`docs/demo.html` 由 `scripts/make-demo.mjs` 从**当前已构建的 `lib/client.js`** 生成，只替换取数与启动逻辑——也就是说图里画的是**当前实现渲染的界面**，喂给它的是一份脱敏快照（`state.json`：日期、模型名、候选/预筛/带热度/已推荐数字、13 条条目与 12 天历史）。目录里不许出现本机绝对路径，示例域名一律 `example.com`。

## current/

| 文件名 | 尺寸 | 体现的界面状态 | 数据 |
| --- | --- | --- | --- |
| `current/panel-light.png` | 2560×1600（1280×800 @DPR2） | 亮色整屏：标题行「日报 · 日期 · 模型」+「立即生成」，指标条（下次运行 / 候选 / 预筛 / 带热度 / 已推荐过），今日一句话，改进项列表首屏（类型徽标、证据徽标、「做这个 / 不感兴趣」） | 真实快照 |
| `current/panel-dark.png` | 2560×1600 | 同一屏的暗色：主题走 `prefers-color-scheme`，面板只用 `currentColor` + `color-mix`，没有宿主 CSS 变量 | 真实快照 |
| `current/panel-ideas.png` | 2560×1600 | 滚到「灵感」一节：3 条灵感（其中 2 条带「未经证实」标记）、类型分布、生成时丢弃统计、12 天历史 | 真实快照 |
| `current/panel-truncated.png` | 2560×1600 | **构造状态**：`?variant=truncated` 打开 `today.truncated/salvaged`，看琥珀色截断提示的确切形态（「写完的 N 条已保留，其余在写出过程中丢失」） | 注入 |
| `current/phone-light.png` | 780×1688（390×844 @DPR2） | 窄屏同一套界面：标题行折行、按钮落到底下、条目卡片里的元信息换行不溢出 | 真实快照 |

`panel-truncated.png` 是唯一一张构造出来的状态：真实快照里当天没有发生截断，这张只用于展示该提示长什么样，**不要**把它当作某天真实发生过的报告。其余四张都由真实快照渲染。

## 断言

每张图在截图前都会断言（任一失败直接非 0 退出，不留下「看起来能用」的图）：

- `documentElement.scrollWidth <= innerWidth` 且 `body.scrollWidth <= innerWidth`（无页面级横向溢出）；
- 面板内没有图片/图标加载失败；
- 目标区块落在视口内，且面板内没有文字被横向切断；
- 深浅色在打开页面前就用 `prefers-color-scheme` 设好，避免抓到换肤过渡的半截状态。

重拍：`node scripts/make-demo.mjs && node scripts/make-shots.mjs`。改动 `src/client.cjs` 或 `src/client-css.cjs` 之后必须重拍，否则图与实现对不上。
