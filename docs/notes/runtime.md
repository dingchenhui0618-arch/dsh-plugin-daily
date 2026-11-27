# 运行时兼容与改名

这份笔记讲两件事：**这个插件用到的每一个宿主接口，在 DSH 0.2.2-rc.1 里是什么样**；以及 **2026-11-27 那次改名（`dsh-daily` → `dsh-plugin-daily`）动了什么、故意没动什么**。

## 声明范围与核对方式

`package.json` 里写的是 `engines.dsh: ">=0.2.1-rc.2 <0.3.0"`，宿主升级时会按它自己判定兼容性。写这个范围之前，把插件实际用到的接口**逐条对着 0.2.2-rc.1 的源码看了一遍**——不是只看版本号对得上。

| 用到的接口 | 0.2.2-rc.1 现状 |
| --- | --- |
| `inject: ['timer','webServer']`、`ctx.effect`、`ctx.on`、`ctx.get(name)` | 不变 |
| `ctx.timeout(fn, delay)` | **返回 disposer，不是 id**；服务只 mixin `timeout/interval/throttle/debounce/setTimeout/setInterval`，**没有 `ctx.clearTimeout`** |
| `ctx.webServer.register({ kind:'prefix', path, handler })` | 不变（`kind` 必填；0.2.2 起 webserver 的 `host` 只接受本地接口的具体字面量，不再接受 `0.0.0.0`） |
| `llm.stream({ provider, model, system, messages, temperature, maxTokens, reasoningEffort })` | 不变；新增的 `purpose` 是可选 |
| `agentDefaultModel.currentSelection()` | 不变 |
| `sessionController.create/prompt/rename` | 不变；`prompt(request, signal)` 仍然**必须**传 `AbortSignal`（内部对它不做可选链） |
| `agents.create({ cwd, sessionId, model })` + `agent.followup(message)` | 不变；`sessionId` 仍必须与 agent id 一致 |
| `sessions.get(id)`、`sessionTitle.rename(session, title)`、`workspaceRegistry.get/list/attachSession` | 不变 |
| 消息 `source` | **已弃用的 `{ kind:'plugin', plugin:'x' }` 包装被 v4 校验直接拒**（校验条件是 `kind !== 'plugin'`）；现行写法是产生方自己的 kind：`plugin:<name>` / `user` / `dsh-<pkg>` |

## v0.3.1 修的两处

- **`ctx.timeout` 的取消从来是空操作。** 拿到的 disposer 被传给了 Node 的 `clearTimeout`，而它只认 Timeout 对象，对函数静默忽略；`ctx.clearTimeout` 也确实不存在。现在直接调用 disposer（同时兼容返回 id 的宿主）。
- **LLM 请求消息还带着已弃用的 source 包装。** 这条只用于模型调用、不进会话，所以没有被校验，也没坏——但它是该被换掉的旧字面量。现行形状是 `{ kind: 'plugin:dsh-plugin-daily' }`（`src/host.js` 的请求处、`src/deliver.js` 的 `buildUserMessage` 默认值同源）。请求路径只对 assistant 消息读 `source`，所以这处改动对模型调用是中性行为。

## 被改动或弃用、但这里没用的接口

`appendPluginRecord`、`agent/request`、`snapshotEvents`/`eventAt`/`ownEvents`、`tools.resolve`/`executable`、旧 PTC 包名——在 0.2.2 里被改动或弃用，本插件全量扫描零命中。

## 改名（2026-11-27）：动了什么

| 位置 | 从 | 到 |
| --- | --- | --- |
| 包名 / 仓库名 | `dsh-daily` | `dsh-plugin-daily` |
| host 半区导出名 | `dsh-daily` | `dsh-plugin-daily`（`src/host.js`） |
| HTTP 前缀 | `/dsh-daily` | `/dsh-plugin-daily`（注册处与解析处一起改） |
| 客户端取数前缀 | `/dsh-daily` | `/dsh-plugin-daily`（`src/client.cjs`） |
| 客户端根节点标记 | `style.dataset.plugin = 'dsh-daily'` | `'dsh-plugin-daily'` |
| 消息产生方 kind | `plugin:daily` | `plugin:dsh-plugin-daily` |
| 市场条目 | `dingchenhui0618-arch__dsh-daily.yml` | `dingchenhui0618-arch__dsh-plugin-daily.yml` |

**安装方式也跟着变了**：npm 上的 `dsh-daily` 与 `dsh-plugin-daily` 两个名字都已被别人占用（对方仓库不是这个项目），所以 `package.json` 里删掉了 `publishConfig`，改为只按 GitHub 安装：

```sh
dsh plugin --profile <p> add github:dingchenhui0618-arch/dsh-plugin-daily
```

## 改名：故意没动什么

| 保留 | 为什么 |
| --- | --- |
| 数据目录仍是 `$DSH_HOME/daily/` | 12 天历史、`seen`（已推荐过的来源）、`state.json`、`approvals.jsonl` 全部原地保留。改目录等于让用户丢掉「已经推荐过什么」的记忆 |
| 面板 slot `id: 'daily'` | 它只是对话视图里的一个格子身份，和包名无关；改它会让布局注册表和用户偏好对不上 |
| Tab 标签「日报」 | 面向使用者的是这个中文名，包名变了它也不该变 |

## 热更新边界

**host 半区改动必须重启 app。** Node 按 URL 缓存 ES 模块，`plugin_manager` 的关开、甚至卸载 bundle 再装回，都不会换掉已经加载的 host 代码。客户端半区可以热更新——刷新页面即可。

这条对开发者的实际影响：改 `src/host.js` 之后 `node scripts/build.mjs` 只是把 `lib/` 更新到磁盘，跑在进程里的仍是旧代码，得重启才会换。CI 里有一条检查专门防止另一种错：`lib/` 必须与 `src/` 一致（忘了重新构建就红）。
