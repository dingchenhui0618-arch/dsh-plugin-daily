# 容错与产出校验

这篇笔记讲两件事：模型交回来的东西凭什么能信，以及这一条链路上任何一处坏掉时，用户看到的是什么。

## 总姿态：不抛异常

host 半区开头的注释把姿态写死了：缺语料、模型路由不可用、画像读不出来、agent 正忙，全部降级成一条被报告的状态，不允许把 harness 拖下去（`src/host.js:11-13`）。

具体落点：

- `runDaily` 整体包在 `try/catch/finally` 里，任何异常都变成 `lastError` 字符串，`running` 标志一定复位（`src/host.js:516-518`、`src/host.js:663-668`）。
- `webServer.register` 失败只是**没有 HTTP 面**，定时器与生成照常（`src/host.js:840-956`；测试 `test/host.test.mjs:377`）。
- 读不到的画像来源会被列进 `missing`，写进 brief 的「读不到的画像来源」一节，而不是悄悄给出一份泛泛的日报（`src/profile.js:141-145`，报告字段在 `src/host.js:586-592`）。
- 定时器句柄按两种宿主契约解除：拿到函数就调用，拿到 id 才走 `ctx.clearTimeout`/全局 `clearTimeout`（`src/host.js:771-799`；测试 `test/host.test.mjs:850`）。

## 生成不是一锤子买卖

`ask()` 把模型侧失败归成一类返回值：没有 `llm` 服务是 `no-llm`，选不出路由是 `no-route`，stream 以 `error` / `aborted` 结束就把失败消息带出来（`src/host.js:338-388`）。收到 `finish.kind` 为 `max-tokens` 或 `length` 时会单独记录，因为被截断的回复解析不出东西，必须读成生成失败而不是安静的一天（`src/host.js:371-374`、`src/host.js:415-420`）。

`composeReport` 最多问两次（`src/host.js:440-450`）。第一次不解析，就追加 `STRICT_SUFFIX`——「只输出那个 JSON 对象本身」——重试一次（`src/host.js:390-393`）。重试仍不解析，就把 `finish` 原因、收到的字符数和**原始回复前 2000 字**写进报告（`src/host.js:605-612`），同时在界面上报错（`src/host.js:640-655`）。

这条规则是刻意的：**空报告绝不能被伪装成「今天没有好东西」**。没有它，模型失败和风平浪静在界面上长得一模一样（README「容错姿态」一节）。对应的测试是从「不是 JSON 就交一份空报告」到「第一次不是 JSON 会重试、且用重试的那份」（`test/host.test.mjs:468`、`test/host.test.mjs:484`），以及「第一份就好时不重试」（`test/host.test.mjs:498`）。

## 四条纯函数校验

模型输出落到用户眼前之前要过四道校验，全部在 `src/report.js`，全部是纯函数，全部有单测（README「四条硬保证」一节）。

### 1. 来源必须逐字命中预筛池

`validateReport` 先把池子按规范化后的仓库名建成 `Map`（`src/report.js:380-387`），每条改进的 `basedOn` 必须命中，否则计入 `dropped.hallucinated` 并丢弃（`src/report.js:400-405`）。

通过校验的条目，`basedOn`、`basedOnUrl`、`category`、`desc` 一律**取自语料条目**，不采信模型自己给的链接或分类（`src/report.js:462-471`）。来源匹配忽略大小写和首尾空白（`test/report.test.mjs` 有对应断言）。

### 2. 空话必须被丢弃

`delta` 是这一栏的全部价值。为空计 `noDelta`（`src/report.js:427-430`）；命中空话表计 `hollowDelta`（`src/report.js:431-434`）。空话表是字面量：`做得更好 / 做得更完善 / 更加完善 / 更好用 / 增强体验 / 优化体验 / 提升体验 / 功能更强大 / 增强功能 / 优化性能` 加三条英文（`src/report.js:81-84`）。

判定函数 `isHollow` 先看长度（不足 12 字直接算空话），再看是否命中短语且去掉标点后不超过 24 字（`src/report.js:331-337`）。所以「一句话里恰好含『优化』」不会被误杀，只有通篇都是套话才会。

`why` 走同一套机制，单独的 `BOILERPLATE_WHY` 表收「很强大 / 值得一试 / 很有用」这类词（`src/report.js:73-76`、`src/report.js:435-442`）。

### 3. 不许改名重发

`sameName` 把标题和来源条目的三个身份做比较：条目名、仓库最后一段、完整的 `owner/repo`（`src/report.js:343-356`）。比较前用 `nameKey` 折叠成「字母与数字」，这个正则是 Unicode 感知的——早期版本只留 `[a-z0-9]`，会把中文标题全部折成空串，于是合规模型写的每条中文标题都被当成改名重发丢掉（`src/report.js:306-319`）。

标题里连字母数字都没有（`!!!` 这种）单独计 `noTitle`，因为它没法当仓库名和目录名（`src/report.js:417-426`）。两栏之间也不许重名：`usedTitles` 是跨 `improvements` 与 `ideas` 共用的（`src/report.js:394-395`、`src/report.js:447-450`、`src/report.js:502-506`）——名字一样的两条，用户分不出来，按名字批准也会有歧义。

### 4. 证据要么可核验，要么标明是猜的

字面量 `无直接证据`（`EVIDENCE_UNVERIFIED`，`src/report.js:27`）表示「我只是在推测」。其他任何证据都必须 `grounded`：要么含一个 http(s) 链接，要么命中池子里某个长度大于 3 的名字（`src/report.js:452-459`、`src/report.js:507-509`）。

最终条目的 `verified = claimsVerified && grounded`：既不能说「无直接证据」又假装核验过，也不能写一段什么都不指向的话冒充发现。不满足的条目仍然保留，但带 `verified: false`，界面上打「未经证实」的标记（`src/client.cjs:88-92`、`src/client.cjs:116-120`）。

### 丢弃统计是给人看的

`validateReport` 返回的 `dropped` 按原因分项计数：`hallucinated / noDelta / hollowDelta / noWhy / boilerplateWhy / malformed / malformedIdea / noTitle / sameName / duplicate`（`src/report.js:367-370`）。这些数字进报告，面板逐项显示「幻觉来源 / 没写改什么 / 空话改法 / 空理由 / 套话理由 / 改名重发 / 无名字 / 残缺 / 残缺灵感」（`src/client.cjs:308-318`）。模型糊弄不了用户，因为每一次丢弃都留了账。

## 类型覆盖：要求 3 种，没做到就说没做到

日报里每条都带 `type`，取值固定六个：`工具 / 游戏 / 趣味 / 外观 / 多媒体 / 传播`（`src/report.js:41`）。prompt 明确要求**一份日报里至少覆盖 3 种**，并且要主动去找游戏、趣味、外观、多媒体、传播方向（`src/report.js:184-188`）。

`normaliseType` 把模型写出来的别名、限定词（「工具类插件」「游戏/game」）折回六个规范值；完全没写标记成 `未标注`，认不出来的标记成 `其他`（`src/report.js:43-69`）。

校验阶段只标记不删除：`monotone` 为真当且仅当条目数 ≥2、不同 `type` 恰好一种、且那一种不是 `未标注`（`src/report.js:522-533`）。少写 `type` 是另一种失败，重试它只会白烧一次调用，所以不算 `monotone`。

host 侧的处理：

- 拿这份 `monotone` 当额外闸门；为真就追加 `DIVERSITY_SUFFIX`，用更硬的措辞要求重试一次（`src/host.js:395-406`、`src/host.js:543-551`）。
- 重试仍然是同一个类型，就**保留内容**，只在界面上标出「今天所有条目都是同一个类型……内容留着，但别把它当成一份均衡的日报」（`src/host.js:487-499`、`src/client.cjs:295-299`）。

对应的测试覆盖了这三步：全同类型会被重试、重试仍窄时内容不丢、少写 `type` 不重试（`test/host.test.mjs:514`、`test/host.test.mjs:526`、`test/host.test.mjs:541`）。

## 被截断的回复：救回来，而不是扔掉

`finish=max-tokens` 意味着输出预算用尽，而**推理 token 也计入 `maxTokens`**，所以留给 JSON 的余量比看起来少得多。默认值从 8000 提到 16000 就是因为这件事（`src/host.js:41-45`）。但真正被修掉的设计错误是：被截断的回复当时是整份丢掉的，而一份写到一半的回复里，前面几条往往完整、合格（`src/report.js:212-226`）。

现在的处理分四步：

1. **先补救。** `salvageReport` 用字符串感知的括号扫描器，把每个**完整闭合**的对象捞出来（`src/report.js:227-245`）。扫描器会在字符串内部跳过花括号和方括号，所以 `delta` 文案里带 `{}` 不会切错位置（`src/report.js:247-300`，测试里有专门的用例）。捞出来的条目走**和其他条目完全一样的校验**——补救可以增加条目，绝不能让不合格的混进来（`src/report.js:222-225`）。
2. **按预算重试。** 解析失败且是截断时，重试不再重复同样的要求，而是明确要一份更短的清单：**最多 4 个 `improvements`、2 个 `ideas`**，每条控制在 60 字以内，并写明「写不完整不如少写几条」（`src/host.js:422-431`、`src/host.js:467-469`）。
3. **两版取内容多的那版。** `composeReport` 用 `itemCount` 比较两版；一份「完整但空」的重试**不能**顶掉一份有真内容的补救结果（`src/host.js:408-413`、`src/host.js:482-499`）。已经补救出条目的那一版不会被当作最终结果直接返回，它会先作为 `best` 兜底，只有重试更差时才胜出。
4. **如实标注。** 救回来的报告带 `truncated: true` / `salvaged: true`（`src/host.js:598-602`），界面用琥珀色提示（`.dd-warn` 取 `#d97706` 系，`src/client-css.cjs:44`）说明「写完的 N 条已保留，其余在写出过程中丢失。配置里调高 maxTokens 可减少这种情况」（`src/client.cjs:301-306`）。它既不是失败，也不是完整报告。

这一串行为有四条单独的测试：截断算失败而不是安静的一天、截断时保留写完的每一条、重试更差时补救版胜出、补救不到东西时仍是诚实的失败（`test/host.test.mjs:554`、`test/host.test.mjs:582`、`test/host.test.mjs:604`）。README 还记录了一次对着真实失败数据的验证：一份 3498 字符、`parseReportJson` 全盘失败的回复，补救逻辑捞回 3 条完整改进项，全部通过校验、零丢弃，覆盖三类。

## 失败在界面上是一行字，不是异常

- **市场取不到**：回落到本地语料，`status` 是 `stale` / `unavailable` 之一，带一行 `warning`；市场取不到、语料也没有，才抛错并被 `runDaily` 收成 `lastError`（`src/market.js:442-460`、`src/host.js:273-299`、`src/host.js:663-668`）。
- **用的是语料**：报告里 `corpus.source === 'corpus'`，面板直接写「候选（本地语料）」而不是「候选（市场）」（`src/host.js:570-574`、`src/client.cjs:242-244`）；市场那行 `warning` 也会显示（`src/client.cjs:236`）。
- **开新会话失败**：`spawnSession` 从不抛异常，失败是一个 `{ spawned: false, reason }` 的结果，并且**不会自动重试**（`src/spawn.js:35-37`、`src/host.js:765-769`）。
- **批准失败留痕**：每次批准的记录都写进 `$DSH_HOME/daily/approvals.jsonl` 与 `state.json`，含 `spawned`、`via`、`sessionId`、`reason`（`src/host.js:719-737`）。

一句话总结这一层的取舍：能救的救（截断补救、缓存回落、语料降级），救不了的说清楚（`lastError`、`warning`、`dropped`、`truncated`），**没有任何一条路径用「今天没有好东西」来掩盖失败**。
