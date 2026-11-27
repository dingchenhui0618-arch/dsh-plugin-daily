# 点「做这个」之后发生什么

这篇笔记讲批准的完整路径：从面板上的一次点击，到一个真的开始干活的新窗口。对应代码是 `src/host.js` 的 `spawnFor`、`src/spawn.js` 和 `src/deliver.js`。

## 插件不开发，也不碰你当前的会话

`spawnFor` 的注释把这条规则写得直白：点「做这个」会**新建一个以条目命名的会话**并在那里开工，故意不碰用户正在用的会话——契约很长，它属于自己那扇窗，做完的活也不该和不相干的历史缠在一起（`src/host.js:671-679`）。

面板提交的是 `POST` 的 `approve`，body 可以是 `{ title }`（改进项或灵感都行）或 `{ basedOn }`（按来源仓库），host 用 `approvalFor` 在当前日报里找出对应条目（`src/host.js:741-763`、`src/host.js:907-923`）。标题在报告内唯一，所以一个 `title` 足以在两栏里定位；接口返回 `{ ok, spawned, replayed, sessionId, delivered, reason, title }`（`src/host.js:914-922`）。

## 三步：create → prompt → rename

优先路径走 `ctx.sessionController`，也就是 GUI 自己「新会话」按钮落到的那条宿主路径（`src/spawn.js:11-23`）：

1. **`controller.create({ workspaceId })`**。先按工作目录找登记的工作区：比较是**严格相等**，因为 `attachSession` 会拒绝 cwd 与工作区路径不一致的会话，宽松匹配只会做出半截窗口（`src/spawn.js:97-119`）。找到就传 `workspaceId`，找不到才退回 `{ cwd }`（`src/spawn.js:186-188`）。返回值只取 `sessionId`；拿不到就报 `create-returned-no-session`（`src/spawn.js:196-197`）。
2. **`controller.prompt({ sessionId, requestId, mode: 'queue', content })`**。这一步是必须的：全新会话是 `blank` 状态，侧边栏不画 blank 行，只有真起了一轮 turn 它才可见——**只建会话不发消息等于什么都没发生**（`src/spawn.js:25-27`、`src/spawn.js:199-216`）。
3. **`applyTitle`**。优先用 `controller.rename({ sessionId, title })` 钉住标题（它自己解析 live Agent，并写一条 `user` 来源的 `session/title` 事件，压过自动命名）；没有 controller 的 rename 时，退回 `sessions.get(id)` + `titles.rename(session, title)`；再不行就安静放弃（`src/spawn.js:278-310`）。标题服务失败不影响判定 spawn 成功——活比标签重要，何况第一条消息里已经带了名字（`src/spawn.js:282-287`）。

`prompt` **必须**收到 `AbortSignal`：它内部对这个 signal 调用 `throwIfAborted()` 而没有可选链，漏传会在会话已经建好**之后**失败。这是这段代码第一次真机运行时踩到的坑，所以现在由调用方往下传一个插件作用域的 signal（`src/spawn.js:199-206`）。

这个 signal 的寿命也是有讲究的：一次点击触发的 HTTP 请求会先返回确认，而第一轮 turn 还在启动，所以 signal 必须活得比请求久；同时插件卸载时它要被中止。host 因此只维护**一个**插件级 `AbortController`，在 `ctx.effect` 的清理里 abort（`src/host.js:203-224`、`src/host.js:708-715`）。

## 为什么第一条消息用 `source.kind: 'user'`

`buildFirstMessage` 把消息造成 `role: 'user'`、`source: { kind: 'user' }`（`src/spawn.js:74-91`）。理由是两点：

- 老的字面量 `{ kind: 'plugin', plugin }` 会被 v4 会话格式**直接拒收**（`src/spawn.js:77-80`）。
- `plugin:<name>` 虽然能过落盘校验，但在这个版本里不是一等生产者、也不算人类轮次，会话活跃度与自动标题都不会认它。

点「做这个」的人就是用户本人，所以这条消息按用户轮次投递是如实描述，不是技巧。

`src/deliver.js` 里另有一对导出 `buildUserMessage` / `deliverToAgent`（`src/deliver.js:127-189`），那是早期「塞进一个空闲根会话」的直投路径，消息来源写的是 `plugin:dsh-plugin-daily`。现在的批准路径不再用它——host 只从 `deliver.js` 取 `buildApprovalMessage`（`src/host.js:23`），投递统一走 `spawnSession`。

## 退回路径：`agents.create` + `followup`

`ctx.sessionController` 不存在时，走 `ctx.agents.create({ cwd, sessionId, model })`（`src/spawn.js:180-182`、`src/spawn.js:231-276`）。几个被代码注释点名过的细节：

- `sessionId` 在运行时是**必需**的，哪怕声明里看起来可选；省略它会让工厂用一个 undefined 身份准备会话，随后在 agent store 里以「agent id 与 session id 不匹配」失败。id 在这里用 `randomUUID()` 生成（`src/spawn.js:146-149`、`src/spawn.js:238-243`）。
- 模型以 AgentOptions 传入，避免第一次请求报「agent has no provider/model」（`src/spawn.js:244-246`）。
- 新会话是空闲的，消息不能 splice 进活动 turn，`agent.followup(...)` 让它成为**第一轮**并唤醒驱动（`src/spawn.js:263-269`）。

两条路的能力差别只有一个：`agents.create` 不会把会话附到工作区，所以窗口会落进「未分组」（`src/spawn.js:20-23`）。**两条路都一样会真的起第一轮 turn、一样不需要刷新页面**（`src/spawn.js:25-27`）。会话控制器那条路优先，因为它在一次调用里完成了 attach；两条都失败时，host 把两个原因都报出来（`src/spawn.js:165-177`）。工作区 attach 的行为有集成测试：`test/host.test.mjs:722`。

## 幂等：同一个条目点两次只开一个窗口

`spawnFor` 先查批准记录：如果有一个 `spawned === true` 且标题相同的记录，直接回放上次结果，带 `replayed: true`，不开第二个窗口、也不白跑一轮开发（`src/host.js:680-694`）。一秒内点两次曾经会把整份契约投递两遍、白烧一整个开发流程，所以这道闸门是契约的一部分，而不是留给界面的禁用按钮（`src/host.js:676-679`）。

每次真正尝试开窗都会追加一条记录：`at / label / title / spawned / via / sessionId / delivered / reason`；`delivered` 与 `spawned` 同值，保留是为了兼容已有状态文件与面板措辞（`src/host.js:719-737`）。记录进 `state.json` 的 `approvals`（内存里最多留 50 条），并逐行追加到 `$DSH_HOME/daily/approvals.jsonl`（`src/host.js:161`、`src/host.js:730-737`）。测试覆盖「第二次点击不开第二个窗口」：`test/host.test.mjs:740`。

## 开窗失败：如实报告，不自动重试

这条路径上没有任何一个失败会被吞掉：

- `create` 抛错 → `create-failed: …`（`src/spawn.js:191-195`）。
- 建好了但 `prompt` 失败 → 结果里**保留 sessionId**，理由写明「窗口已创建但从未启动」（`src/spawn.js:217-225`）。用户需要这个 id 去关掉那扇窗。
- 工厂路线的 `followup` 失败 → 同样保留 sessionId（`src/spawn.js:265-272`）。
- 契约文本为空 → 直接 `empty-contract`，什么都不开（`src/spawn.js:141-142`）。

**失败不会自动重试**，这是刻意的：自动重试可能给同一个条目开出第二个窗口。旧的「等一个空闲根会话、失败了排队再试」的路径已经删掉，代码里只留了一句说明（`src/host.js:765-769`）。失败也从不抛异常，`spawnSession` 顶部注释写明「开不出新会话是一个被报告的结果，不是崩溃」（`src/spawn.js:35-37`）。测试：`test/host.test.mjs:751`。

## 投递的契约：七条硬门

`contractLines` 把同一份交付契约拼进每条消息（`src/deliver.js:26-37`）：

1. **独立实现，不要 fork**：禁止 `gh repo fork`，禁止 clone 别人的仓库后改，禁止整段搬运别人的代码。
2. 在 `<projectsRoot>\<你自己的项目名>` 新建工程，并照骨架要求搭起来。
3. 写实现和测试，`node --test` 必须全绿，测试失败不许发布。
4. 推送前跑三步检查：密钥/token 扫描、`.gitignore` 核对、无关文件与临时文件清理。
5. **三步检查任一命中就停下来报告，绝对不要推送。**
6. 全过才用 `gh repo create <你自己的项目名> --public --source . --push` 建自己的仓库。
7. 回报仓库 URL、测试通过数、commit hash、三步检查结果，以及「你和原版的具体差异」（新方向那条是「和这条设想的差异」）。

契约的措辞由 `item.kind` 决定：`improvement` 面向一个已发布的原版仓库，会把 `basedOn`、`delta`、`why`、`gap`、`evidence` 和原版 URL 一并写进去；`idea` 面向「生态里还没有的方向」，写标题、一句话、缺口和证据（`src/deliver.js:46-100`）。两栏共享同一组硬门和同一条边界——「不许把日报里标为『无直接证据』的推测写成已核实的事实」「不许提交凭据、客户资产或 `~/.dsh` 下的本机配置」（`src/deliver.js:70-74`、`src/deliver.js:94-98`）。

骨架是**描述**而不是路径：没有配置 `templateRoot` 时，契约写成「要有零依赖构建、`cordis.patch.yml`、host/client 双半区、README 和测试」，这样在一台没有本地模板的机器上契约仍然可执行（`src/deliver.js:48-54`）。项目根没配时退成占位符 `<你的项目目录>`（`src/deliver.js:49`）。

## 为什么 host 半区必须重启 app

README 的安装一节写明：Node 按 URL 缓存 ES 模块，`plugin_manager` 的关开、甚至卸载 bundle 再装回，都不会换掉已经加载的 host 代码。所以**改 host 半区必须重启 app**；客户端半区可以热更新，host 不行（README「装」一节）。这条也出现在使用说明的收尾（README「用」一节末尾）。

## 审计流水

批准、跳过、每日生成都会留下落盘痕迹：

- `$DSH_HOME/daily/approvals.jsonl`：每次开窗尝试一行 JSON（`src/host.js:733`）。
- `$DSH_HOME/daily/state.json`：`seen`、提过的灵感标题、历史索引、批准记录（`src/host.js:163-182`、`src/host.js:192-201`）。
- 面板读到的 `approvals` 是最近 12 条（倒序），历史同样只回 12 条（`src/host.js:887-888`）；完整的当天报告在 `$DSH_HOME/daily/reports/YYYY-MM-DD.json`（`src/host.js:615-616`）。

这条链路的取舍很一致：窗口开成什么样、失败在哪一步、用的是哪条路径，全部写下来并且能回放；不做「尽力而为、出了事不留痕」的自动化。
