# 开发与测试

这篇笔记讲这个仓库本身怎么跑、测试各自在管什么、以及那个「没有依赖」的构建到底做了什么。

## 三条命令

`package.json` 里只有三个脚本（`package.json:25-29`）：

- `npm test` → `node --test`，跑 `test/*.mjs`。
- `npm run build` → `node scripts/build.mjs`。
- `prepack` 也跑构建，所以发布包里的 `lib/` 一定来自当前 `src/`。

README 的「开发」一节写明另一条要人工跑的：`node scripts/verify-market.mjs`，**需要联网**，拿真实目录复核热度排序。

## 202 个测试，按文件分工

`node --test` 一共 202 个用例（README「开发」一节给的就是这个数；逐文件数 `test(...)` 与它一致）：

| 文件 | 用例数 | 在管什么 |
| --- | --- | --- |
| `test/report.test.mjs` | 46 | 四道产出校验、`parseReportJson`、`salvageReport`、类型归一与 prompt |
| `test/host.test.mjs` | 43 | 桩 Context 驱动真实 `apply()` 的集成行为 |
| `test/market.test.mjs` | 28 | 目录解析、热度打分、缓存与失败记录、取数边界 |
| `test/spawn.test.mjs` | 21 | 开窗：标题、消息形状、工作区匹配、两条路径与失败报告 |
| `test/deliver.test.mjs` | 16 | 交付契约文本、消息形状、直投路径的忙/无会话降级 |
| `test/select.test.mjs` | 14 | 预筛：热度决定名额、分类覆盖、稳定序、真实语料 |
| `test/profile.test.mjs` | 13 | 画像来源读取、截断、已装清单、缺失来源 |
| `test/corpus.test.mjs` | 10 | RFC4180 CSV 解析、BOM、按表头取列、不抛异常、搜索 |
| `test/schedule.test.mjs` | 7 | `dayKey` / `msUntilNext` / `missedToday` |
| `test/client.test.mjs` | 4 | 客户端半区的 cordis 契约、版本错配、Tab 注册与拆卸 |

### `host.test.mjs`：真的跑，不是复刻

文件开头的注释把立场写清楚了：一个桩 Context 驱动**真实的 `apply()`**，所以这些用例跑的是真的排期、真的池子过滤、真的模型输出校验、真的持久化和真的开窗投递，不是这些逻辑的复刻（`test/host.test.mjs:1-3`）。

它 stub 掉的是宿主边界：`webServer.register`、`llm.stream`、`ctx.timeout` 的两种返回值契约，以及 HTTP 的 req/res 小对象（`test/host.test.mjs:54-140`）。其余全是真的。

用例按主题分三块：

- **候选与模型**：市场目录按真实下载量排序进池（`test/host.test.mjs:320`）、市场失败回落语料并说明用的是哪个池（`test/host.test.mjs:352`）、非 JSON 首次重试（`:484`）、全同类型重试一次（`:514`）、重试仍窄保留内容（`:526`）。
- **截断补救**：截断算失败而不是安静的一天（`:554`）、保留写完的每一条（`:582`）、重试更差时补救版胜出（`:604`）。
- **批准路径**：带 session controller 时窗口附到项目工作区（`:722`）、第二次点击不开第二个窗口（`:740`）、开窗失败如实报告且不重试（`:751`）、卸载时定时器与路由都被回收（`:840`）、LLM 请求带生产者自己的 `source.kind`（`:863`）。

### 为什么默认注入一个必然失败的 fetch

`setup()` 里有一句注释和一个三行实现：除非某个用例自己提供市场替身，host 拿到的 `fetch` **永远抛错**（`test/host.test.mjs:87-91`）。

理由是有网的机器上，测试会真的去读市场目录，于是每条语料断言都会随当天发布的插件漂移——今天断言「候选里有 dsh-alpha」，明天目录变了就红。注入一个必然失败的 fetch，等于把「市场不可用」变成测试的固定初始条件。

这条约束只发生在测试注入上：host 只在 `testServices.fetch` 存在时用它（`src/host.js:156-159`），生产路径的 `resolveMarket` 与手动刷新都传这个注入值，不传就是全局 fetch（`src/host.js:275-280`、`src/host.js:937-943`）。

`test/market.test.mjs` 同样不碰网：纯函数（`parseCatalog` / `popularityScores` / `popularityLabel`）直接测，取数路径全部用注入的 Response 替身，连「超时」「非 200」「超大响应」「非白名单主机」都是构造出来的。真正走网络的只有 `scripts/verify-market.mjs`。

### 其余文件各管一件事

- `corpus.test.mjs`：引号里的逗号与 `""` 转义、引号内的换行、CRLF 与 LF 等价、BOM、按表头（不是位置）取列、缺列给空串、文件读不到返回 `[]`（`src/corpus.js:145-160`）。
- `market.test.mjs`：缺失的数字**不许**变成 0、不是目录的回复不许变成空池、刷新失败回落缓存并说出数据日期、失败要记 `attemptedAt` 而不是假装刷新成功、只允许从白名单 https 主机取数（`test/market.test.mjs:256-310` 是缓存与失败那一组）。
- `report.test.mjs`：四道校验各自的丢弃计数、证据的 `verified` 判定、中文标题不被误判成改名、`salvageReport` 只收完整对象且同样过校验、prompt 要求两栏而不是一份阅读清单。
- `select.test.mjs`：热度决定分类里谁拿到名额、没数字的条目排在测到的后面、分类覆盖不被热度破坏、同分保持原序。这个文件里还有一条**真实语料**用例：读出本机一份语料、断言条目数 > 3000、每个条目都有非空 repo、`max: 60 / perCategory: 60` 时正好选满 60（`test/select.test.mjs:213-244`）。语料文件不存在时这条用例自动 skip（`test/select.test.mjs:8`）。
- `spawn.test.mjs`：标题清洗（已经是 slug 的原样保留、不是的压成 slug、没有可用标题时给诚实的兜底名）、第一条消息同时带可见标题和完整契约、消息按用户轮次投递、工作区按目录精确匹配、controller 路径与工厂路径各自的失败措辞、`prompt` 收到调用方给的 abort signal。
- `deliver.test.mjs`：交付契约七条硬门齐全、禁止 fork/clone/搬运、`delta/why/gap` 原样写进契约、灵感与改进用不同的框架、`buildUserMessage` 的消息形状；以及直投函数 `deliverToAgent` 的行为——没有 agents 服务、服务坏了、没有 live 会话、agent 忙、agent 缺 API，全部返回 `{ delivered: false, reason }` 而不是抛异常（`src/deliver.js:145-189`）。注意这个直投函数不是当前的批准路径（host 只 import `buildApprovalMessage`），但它的契约仍被单测钉住。
- `profile.test.mjs`：按行边界截断并注明原文长度、已装清单合并 dependencies 与 `dsh.profile.bundles` 并去重排序、brief 里把官方 bundle 与用户自己装/写的分开、读不到的来源要显式列出。
- `schedule.test.mjs`：按本地日历生成日期键、目标时刻已过就顺延到明天、剩余毫秒永不为 0（否则排期会自旋）、今天已有报告时不补跑。
- `client.test.mjs`：客户端半区是 CJS、期望宿主提供 React，所以只桩掉 `react` 一个依赖，其余是被测的真模块（`test/client.test.mjs:1-19`）；它管住 `name/inject/apply` 契约、版本错配的两种方向（新 host 配旧报告、旧 host 配新报告）以及「日报」视图在 `conversation.view` 上注册并在卸载时清理。

## 零依赖构建做了什么

`node scripts/build.mjs` 没有打包器，也没有 devDependency（`scripts/build.mjs:2-7`）：

1. 删掉 `lib/` 再建，然后把 `src/*.js` 按文件名排序整体复制进去；`host.js` 改名为 `index.js`（`scripts/build.mjs:24-31`）。host 半区的 import 只有 `node:` 内置模块和同目录兄弟模块，所以「复制」就是完整构建。
2. `src/host.js` 缺席直接抛错（`scripts/build.mjs:28`）。
3. client 半区是 CJS，浏览器那边通过 `window.__ModuleLoader__` 加载，所以包里不能有相对 require。唯一的相对 require（样式表）按正则找出来：匹配不到就抛错并提示改构建脚本；找到就把 CSS 字符串内联进去（`scripts/build.mjs:33-45`、`scripts/wrap-client.mjs:1-17`）。
4. 产物写 `lib/client.js` 前先 `new Function(bundle)` 编译一次——坏构建在构建期就炸，而不是等到浏览器里报一个难读的错（`scripts/build.mjs:48-50`）。
5. 最后 `import` 一次 `lib/index.js`，断言 `name === pkg.name` 且 `apply` 是函数（`scripts/build.mjs:51-54`），并打印构建了几个 host 模块（`scripts/build.mjs:56`）。

`test/client.test.mjs` 用的是 `src/client.cjs`（源码），浏览器跑到的是 `lib/client.js`（构建产物）——构建期的 `new Function` 就是这两者之间那道检查。

## `lib/` 是提交进仓库的产物

包是「预构建发布」的：`main` 指向 `lib/index.js`，`files` 里收 `lib`，`prepack` 再跑一次构建（`package.json:10`、`package.json:17-24`、`package.json:28`）。

CI 因此把 `lib/` 当作必须与 `src/` 一致的东西：矩阵是 ubuntu 与 windows × Node 22 与 24，先跑构建，再用 `git status --porcelain -- lib` 检查有没有差异，有差异就报错「lib/ is out of date - run npm run build and commit the result」，最后才跑 `npm test`（`.github/workflows/ci.yml:13-44`）。

所以改 `src/` 之后的标准动作是：跑构建、把 `lib/` 的改动一起提交；只改 `src/` 不重建，CI 会拒绝。`engines` 声明的是 `node >=20` 与 `dsh >=0.2.1-rc.2 <0.3.0`（`package.json:4-7`）。

## `verify-market.mjs` 与测试的分工

`scripts/verify-market.mjs` 是唯一会联网的脚本。它用 `globalThis.fetch` 和真实目录跑一遍 `loadMarket` → `popularityScores` → `selectCandidates` → `buildReportPrompt`，把「这些数字是真的」变成可核对的输出，而不是信念（`scripts/verify-market.mjs:1-9`、`scripts/verify-market.mjs:28`）；取不到条目就退出并提示先看 `warning`（`scripts/verify-market.mjs:39-42`）。它只读、只打印，缓存写在临时目录（`scripts/verify-market.mjs:26`）。具体验了什么，见 [market.md](market.md)。

`src/` → 构建 → `lib/` → CI 这条链路，和 host 半区改完要重启 app 是两件事：前者是包里的代码从哪来，后者是已经加载进 Node 的模块不会被换掉（README「装」一节的警告）。
