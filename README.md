# 每日插件日报（dsh-plugin-daily）

[English](README.en.md) · 简体中文

<p align="center">
  <img src="docs/assets/hero.webp" width="100%" alt="左边是桌面宽度（1280）下的日报面板：标题行、指标条、今日一句话与改进项列表；右边是窄屏（390）下的同一套界面，标题与按钮折行、卡片元信息换行不溢出">
</p>

<p align="center">左边桌面、右边窄屏，同一套界面：一条改进项长什么样、证据在哪、点哪儿。</p>

<p align="center">
  <img alt="形态：对话视图里的一个日报 Tab" src="https://img.shields.io/badge/%E5%BD%A2%E6%80%81-%E5%AF%B9%E8%AF%9D%E8%A7%86%E5%9B%BE%E9%87%8C%E7%9A%84%E4%B8%80%E4%B8%AA_Tab-2ea44f?style=flat-square">
  <img alt="触发：每天 11:00 自动，可手动" src="https://img.shields.io/badge/%E8%A7%A6%E5%8F%91-%E6%AF%8F%E5%A4%A9_11%3A00_%C2%B7_%E5%8F%AF%E6%89%8B%E5%8A%A8-0071e3?style=flat-square">
  <img alt="数据源：市场自己的目录，实测 13445 条" src="https://img.shields.io/badge/%E6%95%B0%E6%8D%AE%E6%BA%90-%E5%B8%82%E5%9C%BA%E7%9B%AE%E5%BD%95_13445_%E6%9D%A1-8957e5?style=flat-square">
  <img alt="运行时依赖 0" src="https://img.shields.io/badge/%E4%BE%9D%E8%B5%96-0-4d6bfe?style=flat-square">
  <img alt="DSH >=0.2.1-rc.2 <0.3.0" src="https://img.shields.io/badge/DSH-0.2.1%E2%80%930.3.0-4d6bfe?style=flat-square">
  <a href="https://github.com/dingchenhui0618-arch/dsh-plugin-daily/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/dingchenhui0618-arch/dsh-plugin-daily/actions/workflows/ci.yml/badge.svg?branch=main&amp;style=flat-square"></a>
  <a href="LICENSE"><img alt="许可证 MIT" src="https://img.shields.io/badge/license-MIT-blue?style=flat-square"></a>
</p>

| 项目 | 说明 |
|---|---|
| 形态 | 对话视图里的一个「日报」Tab，不占独立页面、不弹窗 |
| 触发 | 每天 11:00（本地时间）自动跑一次；面板上的「立即生成」随时手动 |
| 数据源 | 市场自己发布的目录 `catalog.json` —— 就是市场浏览器读的那份，按**真实下载量与 star** 排序 |
| 产出 | 改进项（默认 ≤10 条）+ 灵感（默认 ≤3 条），每条带类型、证据与丢弃统计 |
| 批准之后 | 走宿主「新会话」的同一条路径开一个窗口，把一份固定交付契约当第一条消息投进去 |
| 运行时依赖 | **0** —— host 半区只 import `node:` 内置模块和同目录兄弟模块 |
| DSH 版本 | `>=0.2.1-rc.2 <0.3.0`（按 0.2.2-rc.1 的源码逐条核对过用到的接口，不是只看版本号） |
| 装法 | `dsh plugin --profile <p> add github:dingchenhui0618-arch/dsh-plugin-daily` |
| 测试 | 202 个单测（`node --test` 全绿），零运行时依赖 |
| 原名 | `dsh-daily`（2026-11-27 起包名与仓库改为 `dsh-plugin-daily`；npm 上的同名包**不是**这个项目，见[安装](#安装)） |

它是 **DSH（DeepSeek Harness）的一个插件**，每天把插件市场按真实热度筛一遍，交给你两样东西：**在别人已经发布的作品上往前走一步**的具体改法，和**生态里还没有的新方向**。你点「做这个」，它才开一个新窗口去做——**它不会每天自动造一个仓库**。

[上手](#30-秒上手) · [界面](#界面) · [能力和它不做什么](#能力和它不做什么) · [候选池怎么来的](#候选池来自市场并且按真实热度排序) · [四条硬保证](#四条硬保证) · [点做这个之后](#点做这个之后发生什么) · [安装](#安装) · [配置](#配置) · [数据落在哪](#数据落在哪) · [运行时兼容](#运行时兼容) · [安全边界](#安全边界) · [已知限制](#已知限制) · [作者的其他插件](#作者的其他-dsh-插件) · [文档](#文档) · [开发](#开发)

## 30 秒上手

1. **装插件**（在跑 DSH 的那台电脑上）：

   ```sh
   dsh plugin --profile <你的 profile> add github:dingchenhui0618-arch/dsh-plugin-daily
   ```

2. **重启 DSH**（桌面客户端关掉再打开；命令行装的用 `dsh web`）。插件行来自 profile 的 bundle 图，不重启不生效。
3. **打开对话视图里的「日报」Tab**。不用等 11:00 —— 点右上角**「立即生成」**现在就跑一次（202，异步；跑完刷新一下）。
4. **看中一条点「做这个」**：它会**新建一个窗口**去做，你当前这个会话完全不受影响。

## 界面

<p align="center">
  <img src="docs/screenshots/current/panel-light.png" width="100%" alt="亮色整屏：标题行「日报 · 日期 · 模型」与「立即生成」，指标条显示下次运行时刻、候选、预筛、带热度与已推荐过，下面是今日一句话与改进项列表">
</p>

<p align="center"><em>亮色整屏。指标条那几个数字不是装饰：候选来自市场、预筛 60 条进模型、带热度是其中真带数字的条数、已推荐过是你点过的累计。</em></p>

面板只有一段主线，从上到下：**标题行**（`日报 · 日期 · 模型` 与「立即生成」）→ **指标条** → **今日一句话** → **改进项** → **灵感** → 类型分布与丢弃统计 → 历史。

<p align="center">
  <img src="docs/screenshots/current/phone-light.png" width="300" alt="窄屏（390）下的同一套界面：标题行折行、按钮落到底下、条目卡片里的元信息换行">
  <img src="docs/screenshots/current/panel-ideas.png" width="640" alt="滚到「灵感」一节：3 条灵感（2 条带未经证实标记）、类型分布、生成时丢弃统计与 12 天历史">
</p>

<p align="center"><em>左：390 宽下同一套界面（不裁切、不横向滚动）。右：「灵感」一节 —— 没有来源仓库可锚定的那类条目，没有证据就老实打「未经证实」。</em></p>

<p align="center">
  <img src="docs/screenshots/current/panel-dark.png" width="100%" alt="暗色整屏：同一份内容走暗色令牌，面板只用 currentColor 与 color-mix">
</p>

<p align="center"><em>暗色。客户端 CSS 只用 <code>currentColor</code> + <code>color-mix(in srgb, …)</code>，不依赖宿主的 CSS 变量，所以浅色、深色、窄屏三套都是同一份样式表算出来的。</em></p>

被截断的那一天长这样（琥珀色提示，不是红色报错）：

<p align="center">
  <img src="docs/screenshots/current/panel-truncated.png" width="640" alt="截断提示的形态：橙框里写「回复被输出长度上限截断：写完的 13 条已保留，其余在写出过程中丢失。配置里调高 maxTokens 可减少这种情况。」">
</p>

<p align="center"><em>这一张是<strong>构造状态</strong>（demo 的 <code>?variant=truncated</code>），只为展示提示的确切形态；其余四张都由真实快照渲染。清单与口径见 <a href="docs/screenshots/README.md">截图索引</a>。</em></p>

## 能力和它不做什么

| 能力 | 你得到什么 |
|---|---|
| **按热度挑靶子** | 候选池不是本地快照的顺序，而是市场目录里**装的人最多**的那些；提示词里带真实下载量/star 数字，模型知道哪些插件真有人在用 |
| **只写说得清差距的改法** | 每条改进项的核心字段是「原版是 A，我要做成 B」。只写「做得更好」「增强体验」这类空话的会被**丢弃并计数** |
| **灵感标明是猜的** | 生态里还没有的方向没有来源可锚定，所以证据要么引用真实存在的东西、要么写「无直接证据」，界面上打「未经证实」标记 —— 不冒充调研结论 |
| **批准才动手** | 点「做这个」→ 新建一个会话去实现。插件自己不开发、不往你当前会话里塞东西、不自动发布 |
| **点两次只开一个窗口** | 批准接口幂等：同名条目已成功过就直接回放上次结果（`replayed: true`） |
| **糊弄不了你** | 每次生成都显示丢弃了多少条、分别因为什么被丢 |
| **防重复** | 改进项按**来源仓库**记（同一来源不再出现），灵感按**标题**记并回灌进 prompt（同一方向不再重复提） |
| **市场挂了也不假装** | 取不到市场就回落本地语料，界面上写明「候选（本地语料）」+ 一行警告，此时**没有热度排序** |
| **手动重跑** | 「立即生成」不用等 11:00；`POST /dsh-plugin-daily/market` 是唯一允许绕过 24 小时缓存的路径 |

**它不做的事**：不 fork 别人的仓库、不 clone 别人的仓库再改、不整段搬运原版代码、不自动发布、不替你按下 `gh repo create`——最后那一下是它递过去的契约要那个新会话做的，你点之前就该知道。

## 候选池来自市场，并且按真实热度排序

改进项的价值取决于**靶子选得对不对**。所以候选池和排序都不由本地快照决定：

- **数据源是市场自己的目录**：`https://awesome-dsh-plugin.com/catalog.json`，也就是 app 里那个市场读的同一份文档。一次 GET 拿回全部条目，带分类、描述、下载量、star 与收录日期。实测 **2026-10-15：4765 条、23 个分类**；**2026-11-27：13445 条**（本仓库截图当天的数字：候选 13445 · 预筛 60 · 带热度 12961 · 已推荐过 478，数据日期 2026-11-26）。
- **排序按热度，不是按行号**。每个分类里优先取**装的人最多**的那几个。原本按语料行序取，等于随机——本机实测同一份候选集，按热度选出来的 60 条下载量合计是不排序的 **46 倍**，中位数从 0 变成 25828，60 个名额里换掉了 58 个。
- **提示词里带真实数字**，并且明确告知「候选已按热度排序、这些数字取自市场」。
- **没有数字就说没有**。市场没给某个条目下载量时它是 `—`，绝不按 0 处理：0 是「没人装过」，缺失是「市场没测到」，两句话不一样。报告里那条会显示 `无热门度数据`。
- **分层降级，并且自己说出来**。取不到市场（离线、被墙、站点挂了）就回落到本地语料，此时没有热度排序；连语料也没有才报错。市场数据缓存到 `$DSH_HOME/daily/market-cache.json`，24 小时内不重复拉；**失败只记一次**（`attemptedAt` 单独记），所以离线一上午只付一次连接超时，而不是每次轮询都付。

热度只有两个来源，且**下载量优先、star 只用来打平**。这不是随手定的：第一版把两个排名加权相加（`0.65×rank(下载) + 0.35×rank(star)`），结果当 star 数相同或缺失时 star 项会反压下载量——测试里三条都是 3★ 的条目，star 排名退化成文档顺序，直接把 5000 下载的条目压到 1 下载的下面。第二版还试过一个「字段完整度」加权项，实测在真实目录上它 100% 等价于「是否同时有下载量和 star」，同样是能反转主信号的假信号，所以删掉了。现在按 `(下载量, star)` 排序，主信号不可能被次信号掀翻。

要人工核对一次：

```sh
node scripts/verify-market.mjs      # 拉真实目录，打印预筛结果、分类头名与 A/B 数字
```

它只读、只打印，不改任何数据。逐条推导（含被否掉的两次加权方案、分类轮转、缓存与落盘）见 [候选池与热度笔记](docs/notes/market.md)。

## 为什么日报不全是开发工具

这是踩过的一次坑。插件读的画像（agent 记忆 + 工作约定）通篇是工程纪律：证据边界、安全门、密钥扫描、开源同步。模型照实读，于是交回来的 8 条全是网关、台账和门禁——**这是正确行为，是画像把它塑造窄了。**

候选池从来不是问题：它按 23 个生态分类轮转取样，`Just for Fun`、`Themes & Appearance`、`Voice & Audio` 本来就在里面（实测 60 条覆盖 23/23 个分类）。所以修的是两处指令：

- **画像**多一节「非官方来源的插件」。官方 bundle 是 harness 本身，其余的（含 `dsh-holdem`）是他自己写或特意装的——把兴趣范围摆到模型眼前，而不是让它从工程记忆里推断。
- **每条产出带 `type`**，取值 `工具 / 游戏 / 趣味 / 外观 / 多媒体 / 传播`。prompt 明确要求**至少覆盖 3 种**，并且要主动去找游戏、趣味、外观、多媒体、传播方向。

模型如果还是交回一份全是「工具」的清单，host 会**用更强硬的措辞重试一次**；重试仍是同一个类型就**保留内容**，只在界面上标出「今天所有条目都是同一个类型」——**宁可告诉你它没变宽，也不假装这是一份均衡的日报。**

## 四条硬保证

模型的输出在落到你眼前之前，要过四道纯函数校验（`src/report.js`，全部有单测）：

1. **不许编造来源。** 每条改进的 `basedOn` 必须**逐字**命中预筛池；不命中就丢弃并计数。链接和分类也取自语料，不采信模型给的 URL。
2. **不许说空话。** `delta` 为空、或只是「做得更好 / 增强体验 / 优化性能」这类空话，丢弃并计数。`why` 同理（「很强大 / 值得一试」会被丢弃）。
3. **不许改名重发。** `title` 撞上原仓库的名字（`dsh-alpha`、`DSH Alpha`、`acme/dsh-alpha` 都算）就丢弃并计数。两栏之间也不许重名——名字一样的两条你分不出来，按名字批准也会歧义。名字里连字母数字都没有（`!!!` 这种）单独计为「无名字」，因为它没法当仓库名。
4. **证据要么可核验，要么标明是猜的。** `evidence` 必须引用池子里的某个 repo 或一个真实链接；拿不出来就只能写 `无直接证据`，界面上打「未经证实」。

界面上会显示每次生成丢弃了多少条、分别因为什么被丢，所以模型糊弄不了你。

### 被截断的回复：救回来，而不是扔掉

`finish=max-tokens` 意味着输出预算用尽——注意**推理 token 也计入 `maxTokens`**，所以给 JSON 的余量比看上去少得多。每个 `delta` 变成一句具体的话之后，一份日报的体积大约翻了一倍，8000 的预算就不够了（默认已提到 16000）。

这里踩过一个更糟的设计错误：**被截断的回复当时是被整份丢掉的。** 一份在最后一条写到一半的回复里，前面几条往往是完整的、合格的——把它们扔掉等于丢掉了模型已经做出来的工作，界面上还会显示「0 条」配一个错误。

现在的处理（细节见 [容错与产出校验](docs/notes/robustness.md)）：

1. **先补救再放弃。** 字符串感知的括号扫描器把每个**完整闭合**的对象捞出来（`salvageReport`）。只有完整的才要，而且它们走**和其他条目完全一样的校验**——补救可以增加条目，但绝不能让不合格的混进来。
2. **按预算重试。** 重试时不再重复同样的要求（那样只会再次超预算），而是明确要求**更短的清单**：最多 4 个改进项、2 个灵感，每条 60 字以内。**写不完整不如少写几条。**
3. **两版取内容多的那版。** 一份「完整但空」的重试**不能**顶掉一份有 3 条真内容的补救结果。
4. **如实标注。** 救回来的报告带 `truncated: true`，界面上是琥珀色提示：写完的 N 条已保留，其余丢失。它既不是失败，也不是完整报告。

对着真实失败数据验过：那份 3498 字符、`parseReportJson` 全盘失败的回复，补救逻辑捞回了 **3 条完整改进项**，全部通过校验、零丢弃，覆盖工具/多媒体/外观三类。

## 点「做这个」之后发生什么

点下去之后，插件**不自己开发，也不往你当前这个会话里塞东西**。它按项目名新建一个会话（`dsh-xxx`），把交付契约当第一条消息投进去，那个窗口立刻开始干活。

新建走的是 GUI 自己「新会话」的同一条宿主路径：

1. `ctx.sessionController.create({ workspaceId })` —— 和界面上点「新会话」落到的是同一个函数，所以会话**附在你的项目工作区分组里**，不会掉进「未分组」；按路径找不到登记的工作区时退回 `{ cwd }`。
2. 然后 `sessionController.prompt({ sessionId, mode: 'queue', content })` 投第一条消息。这一步是必须的：全新会话是 `blank` 状态，侧边栏不画 blank 行，只有真起了一轮 turn 它才可见——**只建会话不发消息等于什么都没发生**。
3. 再把标题钉成项目名（`sessionController.rename({ sessionId, title })`），免得自动命名和你要的名字不一致。

第一条契约消息以**用户轮次**（`source.kind: 'user'`）投递，因为点「做这个」的人就是你。老的 `{ kind: 'plugin', plugin }` 会被 v4 会话格式直接拒收；`plugin:<name>` 虽然能过落盘校验，但在这个版本里不是一等生产者、也不算人类轮次，会话活跃度与自动标题都不会认它。

`ctx.sessionController` 不存在时退回 `ctx.agents.create({ cwd })` + `agent.followup()`。这条路一样能开窗、一样不用刷新页面，区别只是会话会落进「未分组」。

**同一个条目点两次只会开一个窗口。** 批准接口是幂等的：同名条目已成功过就直接回放上次结果（`replayed: true`），不会开第二个窗口、也不会白跑一轮开发。开窗失败会如实报告原因（`create-failed: …`），**不会自动重试**——自动重试可能给同一个条目开出第二个窗口。

投递的消息里写死了交付契约（`src/deliver.js`）：

1. **独立实现，不要 fork。** 禁止 `gh repo fork`；禁止 clone 原仓库改；禁止整段搬运原版代码
2. 在自己的项目根下起工程，骨架照抄一个现成插件的结构
3. 写实现和测试，`node --test` 必须全绿，测试不过不许发布
4. 推送前跑三步检查：密钥扫描、`.gitignore` 核对、无关文件清理
5. **三步检查任一命中就停下来报告，不许推送**
6. 全过才用 `gh repo create <你自己的项目名> --public --source . --push` 建**你自己的**仓库
7. 回报仓库 URL、测试通过数、commit hash、三步检查结果，以及**你和原版的具体差异**

**改 host 半区必须重启 app。** Node 按 URL 缓存 ES 模块，`plugin_manager` 的关开、甚至卸载 bundle 再装回，都不会换掉已经加载的 host 代码。客户端半区可以热更新（刷新页面），host 不行。

## 安装

```sh
# 从 GitHub 装（推荐；本仓库没有发布到 npm）
dsh plugin --profile <name> add github:dingchenhui0618-arch/dsh-plugin-daily

# 本地开发：直接指向工作副本
dsh plugin --profile <name> add <绝对路径>/dsh-plugin-daily
```

> **npm 上的 `dsh-plugin-daily` 不是这个项目。** 那个包名（以及旧的 `dsh-daily`）已被别人占用，仓库指向别人的仓库；本仓库只通过 GitHub 分发。所以下面的徽章里没有 npm 版本号——有的话就是在骗你。

桌面版（Electron）的 `desktop` profile 由 app 独占，npm 版 CLI 会被拒绝：

```sh
# error: profile "desktop" is managed exclusively by the Electron application
# 用它自带的那个 CLI（在 app 的 resources/runtime/cli/bin/dsh 下）：
"<app>/resources/runtime/cli/bin/dsh" plugin --profile desktop add github:dingchenhui0618-arch/dsh-plugin-daily
```

装完**重启一次**，对话视图里会出现「日报」Tab。

- **环境**：Node ≥ 20（`engines.node`）。`engines.dsh` 声明 `>=0.2.1-rc.2 <0.3.0`——这是逐条核对过接口的范围，更低版本没有验证过。
- **没有构建步骤**：`lib/` 是提交进仓库的产物，从源码安装不需要任何构建授权。

## 配置

`apply(ctx, config)` 的 config 全部可覆盖：

| key | 默认 | 说明 |
| --- | --- | --- |
| `hour` / `minute` | `11` / `0` | 每日触发时刻（本地时间） |
| `maxCandidates` | `60` | 送进模型的预筛池上限 |
| `perCategory` | `4` | 每个分类最多进池几个。语料有 23 个分类，所以 4 足够填满 60；设成 2 只能凑到 46 |
| `maxImprovements` | `10` | 日报最多几条改进项 |
| `maxIdeas` | `3` | 日报最多几条灵感 |
| `maxTokens` | `16000` | 单次生成的最大输出 token。要留出推理余量：**推理 token 也算在里面** |
| `historyKeep` | `30` | 保留多少天历史 |
| `profileName` | `desktop` | 读哪个 profile 的已装插件清单 |
| `dataDir` | `$DSH_HOME/daily` | 报告、缓存与状态写在这里 |
| `corpusPath` | `$DSH_HOME/daily/corpus.csv` | 语料。不存在时从 `seedCorpus` 复制一份 |
| `seedCorpus` | 无 | 首次播种来源；不配就是空语料 |
| `marketSource` | 市场 `catalog.json` | 热度数据源。指向镜像或固定副本时改这里 |
| `marketTimeoutMs` | `20000` | 单次取目录的超时 |
| `projectsRoot` | `~/Projects` | 交给 agent 的契约里，新工程建在哪 |
| `templateRoot` | 无 | 骨架照抄哪个现成插件；不配时契约改为描述骨架要求 |

### 本机配置：`$DSH_HOME/daily/config.json`

凡是跟**你这台机器**有关的 key（语料在哪、项目建在哪、照抄哪个骨架），都不写进仓库——公开仓库里塞死某台机器的绝对路径，既泄露本机布局，也让别人 clone 下来开箱即废。本机值放在 `$DSH_HOME/daily/config.json`，插件加载时读：

```json
{
  "seedCorpus": "D:\\somewhere\\plugins.csv",
  "projectsRoot": "D:\\Projects",
  "templateRoot": "D:\\Projects\\some-skeleton"
}
```

优先级：**显式 config > `config.json` > 内置通用默认**。文件坏了（JSON 不合法）只退回默认值，不会让插件加载失败。

## 数据落在哪

| 路径 | 内容 |
| --- | --- |
| `$DSH_HOME/daily/reports/YYYY-MM-DD.json` | 每天的完整日报（含每条的类型、丢弃统计与原始回复） |
| `$DSH_HOME/daily/state.json` | seen（来源仓库）、提过的灵感标题、历史索引 |
| `$DSH_HOME/daily/approvals.jsonl` | 批准审计流水（会话 id、是否真开了会话、失败原因） |
| `$DSH_HOME/daily/market-cache.json` | 上一次成功取回的市场目录（含 `fetchedAt` / `attemptedAt` / 文档里的最新收录日期） |
| `$DSH_HOME/daily/market.json` | 最近一次市场读取的结论（状态、数据日期、带热度条目数、警告），面板直接读它，不再联网 |
| `$DSH_HOME/daily/corpus.csv` | 本地语料。**只在市场取不到时才作为候选池** |

HTTP 面（挂在宿主 `webServer` 的 `/dsh-plugin-daily` 前缀下）：

```
GET  /dsh-plugin-daily/state     配置、状态、当天日报、历史、批准记录、最近一次市场读取结论
POST /dsh-plugin-daily/run       立即生成（202，异步）
POST /dsh-plugin-daily/market    强制刷新市场目录（忽略 24 小时缓存）
POST /dsh-plugin-daily/approve   { title } 按项目名批准（改进项或灵感都行），或 { basedOn } 按来源批准
                                 → { ok, spawned, replayed, sessionId, title, reason }
POST /dsh-plugin-daily/skip      { repo } 不再出现
```

> 改名时**故意不动**两样东西：数据目录仍是 `$DSH_HOME/daily/`（12 天历史、`seen`、`state.json`、`approvals.jsonl` 都留着），面板的 slot id 仍是 `daily`（它只是对话视图里的一个格子，跟包名无关）。

## 运行时兼容

声明 `engines.dsh: ">=0.2.1-rc.2 <0.3.0"`，宿主升级时会按它自己判定。v0.3.1 按 **DSH 0.2.2-rc.1** 的源码逐条核对过这个插件用到的每一个接口（不是只看版本号对得上）：

| 用到的接口 | 0.2.2-rc.1 现状 |
| --- | --- |
| `inject: ['timer','webServer']`、`ctx.effect`、`ctx.on`、`ctx.get(name)` | 不变 |
| `ctx.timeout(fn, delay)` | **返回 disposer，不是 id**；服务只 mixin `timeout/interval/throttle/debounce/setTimeout/setInterval`，**没有 `ctx.clearTimeout`** |
| `ctx.webServer.register({ kind:'prefix', path, handler })` | 不变（`kind` 必填；注意 0.2.2 起 webserver 的 `host` 只接受本地接口的具体字面量，不再接受 `0.0.0.0`） |
| `llm.stream({ provider, model, system, messages, temperature, maxTokens, reasoningEffort })` | 不变；新增的 `purpose` 是可选 |
| `agentDefaultModel.currentSelection()` | 不变 |
| `sessionController.create/prompt/rename` | 不变；`prompt(request, signal)` 仍然**必须**传 `AbortSignal` |
| `agents.create({ cwd, sessionId, model })` + `agent.followup(message)` | 不变；`sessionId` 仍必须与 agent id 一致 |
| `sessions.get(id)`、`sessionTitle.rename(session, title)`、`workspaceRegistry.get/list/attachSession` | 不变 |
| 消息 `source` | **已弃用的 `{ kind:'plugin', plugin:'x' }` 包装被 v4 校验直接拒**（校验条件是 `kind !== 'plugin'`）；现行写法是产生方自己的 kind：`plugin:<name>` / `user` / `dsh-<pkg>` |

v0.3.1 修的两处：

- **`ctx.timeout` 的取消从来是空操作。** 拿到的 disposer 被传给了 Node 的 `clearTimeout`，而它只认 Timeout 对象，对函数静默忽略；`ctx.clearTimeout` 也确实不存在。现在直接调用 disposer（同时兼容返回 id 的宿主）。
- **LLM 请求消息还带着已弃用的 source 包装。** 这条只用于模型调用、不进会话，所以没有被校验，也没坏——但它是该被换掉的旧字面量。现行形状是 `{ kind: 'plugin:dsh-plugin-daily' }`，和 v3→v4 迁移的映射结果一致。请求路径只对 assistant 消息读 `source`，所以这处改动对模型调用是中性行为。

`appendPluginRecord`、`agent/request`、`snapshotEvents`/`eventAt`/`ownEvents`、`tools.resolve/executable`、旧 PTC 包名——这些在 0.2.2 里被改动或弃用的接口，本插件都没用（全量扫描零命中）。逐条对照见 [运行时兼容笔记](docs/notes/runtime.md)。

## 安全边界

**最重要的一条：它会把你自己的东西自动发给模型。** 每次生成日报，`buildProfileBrief` 会把长期记忆摘要（`~/.codex/memories/memory_summary.md`）、工作约定（`$DSH_HOME/AGENTS.md`）和当前 profile 的已装插件清单拼进 prompt，连同候选池（名称、描述、下载量、星数）一起发给你配置的模型提供方。这件事**每天到点自动发生，不需要你在场**，而且只有 `hour`/`minute` 可以调，没有「先问我再发」的开关。不想让它读到某些内容，就别放在那两个文件里。

其余几条（逐条理由与信任边界表见 [SECURITY.md](SECURITY.md)）：

- **面板路由没有自己的 token**：`/run`、`/approve`、`/market` 的边界是宿主的 web server。能访问那个端口的人可以触发一次付费模型调用、一次出站请求，或一次新会话（后者还要求匹配当天的候选）。**别把 DSH 的端口暴露到公网。**
- **只有两个出站主机**：`awesome-dsh-plugin.com` 与 `raw.githubusercontent.com`，只允许 https，响应体上限 16 MiB，超时 20 秒；响应必须是带非空 `items` 的 JSON，否则当「目录不可用」而不是收下半份数据。
- **目录是第三方数据**：它能决定候选池里有什么、描述里写什么；插件只做形状校验（缺 `slug`/`owner` 的条目直接丢弃、描述截到 220 字符），不校验内容真实性。
- **一次点击的终点是你自己的公开仓库**：契约要求那个新会话 `gh repo create --public`。新会话的权限由宿主决定——如果那个 profile 是 `danger-full-access`，它就能建公开仓库。这是你点之前要想清楚的一件事。
- **日报不保证正确**：`report.js` 只校验结构与证据形状，不校验事实。模型仍可能写出不准确的对比。
- **不算漏洞的**：日报读你的记忆是它「按你这个人排序」的前提；新会话没按契约独立实现是 prompt 不是强制机制；面板文本走 `React.createElement` 渲染，没有 `innerHTML`。

## 已知限制

- 界面文案目前是**中文**，还没有做多语言。
- **日报质量的上限是模型**：它只被给了目录和画像，prompt 要求「宁可少选，不可凑数」，但仍可能写出不准确的对比；插件只做结构校验。
- **模型偶尔吐不出 JSON 是常态**：第一次不解析会追加更强约束重试一次，仍不解析就把 `finish` 原因、收到的字符数与原始回复前 2000 字写进报告，并在界面上报错。**空报告绝不能被伪装成「今天没有好东西」。**
- **重试花的是真 token**：每次重试都是一次真实模型调用；一天多跑几次「立即生成」就多花几次，插件没有额度上限。
- **截断只救回完整条目**：写到一半的那条一定丢，界面会如实标注。
- **候选池的上限是市场目录**：目录没测到热度的条目显示 `无热门度数据`；市场取不到时回落本地语料，此时没有热度排序。
- **缓存不过期清理**：`market-cache.json` 与 `reports/` 只增不减，`historyKeep` 只管内存里的历史条数。
- **真机验收范围**：截图与断言来自真 Chrome + CDP（DPR2、1280×800 与 390×844）渲染 `docs/demo.html`，不是宿主机上的实时页面——真实页面里有你的会话标题、`cwd` 与对话正文，截图会泄露它们。`panel-truncated.png` 一张是构造状态，已在[截图索引](docs/screenshots/README.md)里标明。

## 作者的其他 DSH 插件

这个插件本身是这套东西里的一件。同一个账号在 DSH 生态里还发布了 **40 个公开插件**（另有 1 个私有仓库不公开）：市场在架 **37** 个、待审 1 个、未上架 2 个。按市场下载量排，最靠前的是这几件：

| 插件 | 一句话 | star | 市场下载 |
| --- | --- | --- | --- |
| [dsh-in-hand](https://github.com/dingchenhui0618-arch/dsh-in-hand) | 手机浏览器查看 DSH 会话、对话、后台任务与待批准 | 106 | 8578 |
| [dsh-warden](https://github.com/dingchenhui0618-arch/dsh-warden) | 危险工具调用执行前由独立小模型复核，放行或拒绝 | 0 | 1117 |
| [dsh-poker-night](https://github.com/dingchenhui0618-arch/dsh-poker-night) | 与七个 LLM 创始人人设同桌打无限注德州扑克 | 2 | 862 |
| [dsh-chatroom](https://github.com/dingchenhui0618-arch/dsh-chatroom) | 你和你携带的 agent 同处一个聊天室，局域网可加入 | 1 | — |
| [dsh-market-sidebar](https://github.com/dingchenhui0618-arch/dsh-market-sidebar) | 把 dshmarket 市场搬进 DSH 侧边栏独立面板 | 1 | — |
| [dsh-tab-complete](https://github.com/dingchenhui0618-arch/dsh-tab-complete) | 用模型预测输入框要打的字，灰字提示、按 Tab 填入 | 1 | — |
| [dsh-adaptive](https://github.com/dingchenhui0618-arch/dsh-adaptive) | 按当前 DSH 版本扫描已装插件的兼容性与废弃 API | 0 | — |
| [dsh-signal-pet](https://github.com/dingchenhui0618-arch/dsh-signal-pet) | 角落里的小宠物跟着真实事件流动，兼作忙碌与报错指示 | 0 | — |
| [dsh-ship-receipt](https://github.com/dingchenhui0618-arch/dsh-ship-receipt) | 交付回执按已验证/仅本地/未验证分区，没证据就留空 | 0 | — |
| [dsh-launch-card](https://github.com/dingchenhui0618-arch/dsh-launch-card) | 从仓库真实产物生成 hero 图、特性网格与双语文案 | 0 | — |
| [dsh-readme-reel](https://github.com/dingchenhui0618-arch/dsh-readme-reel) | 把仓库截图合成 6 秒静音循环的 webm 头图 | 0 | — |
| [dsh-vision-diff](https://github.com/dingchenhui0618-arch/dsh-vision-diff) | 比对两张本地截图，输出差异区域与判定结果 | 0 | — |

**全部 40 个**（按市场分类分组，含一句话、star、下载量与上架状态）在同仓库的 [插件清单](docs/plugins.md) 里，数据快照日期 2026-11-27，来源是 GitHub 仓库清单 + 市场自己发布的 `catalog.json`。那份清单的口径也写清了：**下载量为「—」表示市场未测到，不是 0**；star 是抓取时的快照；私有仓库不展示。

## 文档

| 想知道 | 看 |
| --- | --- |
| 每天读什么、发给谁、写到哪里、点「做这个」之后会发生什么 | [SECURITY.md](SECURITY.md) |
| 候选池与热度：两次被否掉的加权方案、分类轮转、缓存与降级 | [候选池与热度](docs/notes/market.md) |
| 四条硬保证、类型覆盖、截断补救与失败语义 | [容错与产出校验](docs/notes/robustness.md) |
| 点「做这个」之后的会话创建路径、幂等与投递契约 | [开窗与投递](docs/notes/delivery.md) |
| 用到的每个宿主接口在 0.2.2-rc.1 里的现状，以及改名保留了什么 | [运行时兼容](docs/notes/runtime.md) |
| 202 个测试各自在管什么、构建脚本做了什么 | [开发与测试](docs/notes/dev.md) |
| 作者全部 40 个公开插件 | [插件清单](docs/plugins.md) |
| 截图清单、尺寸与哪张是构造状态 | [截图索引](docs/screenshots/README.md) |
| 不用装任何东西、用浏览器点着看的演示页 | [演示页](docs/demo.html) |

## 开发

```sh
node --test                      # 202 个测试
node scripts/build.mjs           # src/*.js -> lib/*.js，客户端半区打进 lib/client.js
node scripts/verify-market.mjs   # 需要联网：拉真实目录复核热度排序（只读）
npm run demo && npm run shots    # 生成 docs/demo.html，再渲染 docs/screenshots/current/*.png
npm run hero                     # 由真实截图排版出 docs/assets/hero.png / .webp
```

零依赖构建：host 半区只 import `node:` 内置模块和同目录兄弟模块，所以复制 `src/*.js` 到 `lib/` 就是完整构建——没有会在安装时挂掉的 devDependency。client 半区是 CJS，构建时把唯一的相对 require（样式表）内联进去，然后用 `new Function()` 编译一次，并在浏览器之外直接 import `lib/index.js` 校验导出，坏构建在构建期就炸。CI 里还有一条：`lib/` 必须与 `src/` 一致（忘了重新构建就红）。

测试用桩 Context 驱动真实的 `apply()`（`test/host.test.mjs`），跑的是真的排期、真的池子过滤、真的输出校验、真的持久化和真的开窗投递，不是这些逻辑的复刻；它默认注入一个必然失败的 fetch 替身，否则在有网的机器上测试会**真的去读市场目录**，每条语料断言都会随当天发布的插件漂移。其余几个文件各管一块：`market` 管热度信号与降级、`report` 管四条校验与截断补救、`spawn` 管开窗那几个会被你直接看见的细节、`client` 把客户端半区也拉进测试（只桩掉 React）。每个文件在证明什么见 [开发与测试](docs/notes/dev.md)。

## 许可证

MIT，见 [LICENSE](LICENSE)。
