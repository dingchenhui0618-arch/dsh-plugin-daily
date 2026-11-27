# 候选池与热度

这篇笔记解释日报里「在别人已发布的作品上往前走一步」那一栏的靶子是怎么选出来的。结论都能在 `src/market.js`、`src/select.js`、`src/host.js` 和 `test/*.mjs` 里找到对应代码。

## 起点：本地语料没有热度信号

最早的候选池是一份本地 CSV 快照，字段只有 `category / name / repo / url / desc`，没有任何 star 或下载量。`market.js` 开头的注释把当时的处境写死了：文档里没有可用数字，prompt 甚至禁止模型提 star 数（`src/market.js:5-9`）——不是不希望它提，是根本无从提起。

没有数字，排序就只能靠行序。同一分类里每个条目被选中的机会一样，「推荐」于是退化成把 CSV 的前几行搬进 prompt。这不是覆盖面问题，是信号问题。

## 数据源：市场自己的目录

现在的候选池来自市场 UI 读的同一份文档：

- 地址是 `https://awesome-dsh-plugin.com/catalog.json`（`src/market.js:211` 的 `CATALOG_URL`）。
- 一次 GET 返回全部条目，带分类、描述、star 数、下载量和收录日期。
- README 记的实测数字是 2026-10-15：**4765 条、23 个分类、2444 条有下载量、3723 条有 star**，文档里最新一条是当天收录的（README「候选池来自市场」一节，`src/market.js:15-21`）。
- 这份文档比仓库里两份原始 JSON 更新（后者的 `checkedAt` 都是 2026-08-19，且不带描述与分类），`market.js:22-25` 把这点作为选它的理由。

`parseCatalog` 把第三方文档的每个字段都当成可选的（`src/market.js:27-33`）：

- `slug` 优先，缺失时用 `owner/name` 拼出仓库身份；拼不出来就**丢弃并计数**，不用默认值兜底（`src/market.js:78-92`）。
- `url` 由仓库身份拼成，不采信文档里另给的链接（`src/market.js:93-99`）。
- 分类取 `tag`，缺失时退到 `cat`；都不认识就保留原始字符串，不猜映射（`src/market.js:95`）。
- 描述压成一行，最长 220 字符（`src/market.js:49-53`、`src/market.js:100`）。
- `npm` 只被读成一个布尔值：`item.npm === true || item.npm === 1`（`src/market.js:105`）。这个仓库不参与 npm 侧的任何探测，条目「是不是真属于这个仓库」的判定规则不在这里，笔记里也不替它下结论。

`parseCatalog` 另外返回文档里最新和最旧的 `added` 日期（`src/market.js:110-116`）。这个 `newest` 后面会成为 `sourceDate`，是「这份数据有多旧」的诚实答案。

## 排序：下载量优先，star 只用来打平

`popularityScores` 对**整个候选池**排一次序，再给每个条目一个 `(n-i)/n` 的分数：最好的是 1，最差的也是正数（`src/market.js:149-183`）。

关键规则：

1. **先比下载量，下载量相同才比 star**（`src/market.js:160-174`）。
2. **缺失的数字在每个层级都排在有数字的后面**，不当作 0（`src/market.js:158-173`）。
3. 因为分数恒为正，市场没测到的条目仍然会输给测到的条目（`src/market.js:178-181`）。
4. 必须传完整的池子，不能传切好的分页——在一个只有两条的分类内部算排名，会把其中一条说成「生态里最热的插件」（`src/market.js:142-145`）。

下载量当主信号的理由是它衡量的是「有人真的装了这个插件」，star 衡量的是认可；star 覆盖面更宽（3723 条 vs 2444 条），所以它负责给市场没测到下载量的条目排序（`src/market.js:131-134`）。

### 被否掉的第一版：两个排名加权相加

第一版是 `0.65×rank(下载) + 0.35×rank(star)`。问题是 star 项会在 star 相同或缺失时反压下载量：测试里三条都是 3★ 的条目，star 排名退化成文档顺序，把 5000 下载的条目压到 1 下载的下面（`src/market.js:122-129`）。主信号被次信号掀翻，所以改成排序元组而不是加权求和。

### 被否掉的第二版：字段完整度加权

第二版试过一个「breadth」项，按条目带了几个可选字段打分。拿真实目录量过：4765 条条目都能算出 2/3/4 的 breadth，而它对结果的影响只等价于「是否同时有下载量和 star」——同样是能反转主信号的假信号，于是删掉而不是留着当装饰（`src/market.js:136-140`）。

这两段历史在测试里都有对应断言：缺失的数字不变 0、没有数字的条目排在所有测到的条目之后、star 只在下载量相等时起作用（`test/market.test.mjs:69` 起的若干条）。

## 分类轮转：均衡不靠随机

排序完之后，`selectCandidates` 负责把池子缩到上限以内的均衡清单（`src/select.js:110-159`）：

1. 先剔掉无效条目、用户已装的、`seen` 里的、以及重复仓库，各自计数（`src/select.js:71-108`）。
2. 用分数对**整份幸存列表**降序排序；没有分数时保持原顺序，行为与加分数之前完全一致（`src/select.js:123-129`）。
3. 按分类分桶。因为入桶顺序来自排好序的列表，每个桶内部天然是分数序；`Map` 保持插入顺序，于是**分类的先后顺序 = 该分类最高分条目在全池的排名**（`src/select.js:140-150`）。
4. 按轮次跨桶取人，每轮每个分类一个，直到 `perCategory` 轮或达到 `max`（`src/select.js:152-159`）。

`Array.prototype.sort` 稳定，所以同分条目保持到达顺序，这让同一份输入两次运行的结果可以直接 diff。`max` 和 `perCategory` 的默认值在模块里是 60 / 2（`src/select.js:8-9`），但 host 侧配置默认给的是 `maxCandidates: 60` 与 `perCategory: 4`（`src/host.js:36`、`src/host.js:39`）——23 个分类每类 4 条足以填满 60。

热度和均衡是同时成立的：README 记的实测是 60 条覆盖 23/23 个分类。

## 没有数字就说没有

`countOf` 对非有限值和 ≤0 一律返回 `undefined`，绝不默认成 0（`src/market.js:55-60`）。理由是两条不同的陈述：「没人装过」（0）和「市场没测到」（缺失）。

界面上，两个数字都缺时 `popularityLabel` 返回 `无热门度数据`（`src/market.js:192-199`）；prompt 里也把这件事写给模型看——显示「无热门度数据」表示市场没有这个数字，**不是** 0（`src/report.js:120-124`）。面板和报告直接复用这个标签，不需要再判断一次。

## 缓存、失败记录与结论落盘

市场目录缓存在 `$DSH_HOME/daily/market-cache.json`（`src/market.js:213`、`src/host.js:155`）：

- 成功取回后 24 小时内直接吃缓存（`MAX_CACHE_AGE_MS`，`src/market.js:220`、`src/market.js:406-411`）。
- 刷新失败后 1 小时内不再重试（`RETRY_AFTER_MS`，`src/market.js:230`）。离线一上午只付一次连接超时，而不是每次轮询都付（`src/market.js:402-404`、`src/market.js:412-417`）。
- **失败只记一次**：写缓存时 `attemptedAt` 更新成现在，`fetchedAt` 原地不动（`src/market.js:442-450`）。所以 `sourceDate` 和 `ageMs` 继续说实话，不会假装刚刷新过。
- 缓存的字段是白名单，只留报告真正读的那些，上游加字段不会静默改变行为（`src/market.js:428-436`，测试 `test/market.test.mjs:402`）。
- 缓存文件坏了或没有条目都按「没有缓存」处理，不信任半份数据（`src/market.js:337-352`）。

`loadMarket` 的返回永远带一个 `meta`，`status` 会是 `fresh` / `cache` / `stale` / `unavailable` 之一，并带一行给用户看的 `warning`（`src/market.js:379-393`、`src/market.js:439-460`）。任何一条路径都不抛异常：一份没有热度的日报仍然是日报，抛出去就一条都没有了（`src/market.js:201-208`）。

host 每次读市场后把结论写进 `$DSH_HOME/daily/market.json`（`src/host.js:230-248`）：`status`、`source`、`sourceDate`、`withDownloads`、`withStars`、`total`、`ageMs`、`warning`、`using`、`at`。面板读这份侧文件，刷新界面不需要联网（`src/host.js:250-257`）。真实日报里也会带上这份摘要（`src/host.js:575-584`）。

`resolveMarket` 决定这一天的池子来自哪里：市场有条目就用市场，否则回落到本地语料；两者都空才报错（`src/host.js:273-299`）。`using` 反过来写进 `market.json` 和报告，让「今天用的是语料」这件事在界面上看得见，而不是让降级的一次运行长得像正常的一次。

## `scripts/verify-market.mjs` 在验什么

这个脚本是人工核对用的，`node scripts/verify-market.mjs` 直接跑，用真的全局 fetch、真的解析、真的打分、真的预筛（`scripts/verify-market.mjs:1-9`）。它只读、只打印，缓存写在临时目录里（`scripts/verify-market.mjs:26`）。

它打印和验证的东西：

1. **市场数据本身**：`status`、`source`、`sourceDate`（文档里最新一条 `added`）、条目数、有下载量/有 star 的条数、`warning`、取回耗时（`scripts/verify-market.mjs:30-37`）。取不到条目就直接退出并提示先看 `warning`（`scripts/verify-market.mjs:39-42`）。
2. **在市场目录上预筛**：因为目录本身已经是下载量降序，排序与不排序的结果应当几乎一致——这是一个「排序没有额外乱动」的自证（`scripts/verify-market.mjs:46-54`）。
3. **在本地语料上做真正的 A/B**：语料不是按下载量排的，所以它才是有效对照。脚本按 URL 把语料条目 join 到市场数据上（`scripts/verify-market.mjs:56-69`），然后分别跑排序与不排序的预筛，打印两组候选的下载量合计、中位数、倍数，以及被换掉/新进的条目数（`scripts/verify-market.mjs:70-83`）。README 引用的「46 倍、中位数 0 → 25828、换掉 58 条」就是这组数字。
4. **每个分类的头名**：报告会优先看到的那些条目（`scripts/verify-market.mjs:88-95`）。
5. **prompt 里候选行的原样**：前 4 行长什么样，以及整段 prompt 的字符数（`scripts/verify-market.mjs:97-106`）。

## 这一层的形状校验

除了条目级解析，取数路径本身也有硬边界（`src/market.js:232-334`）：

- 只允许 `https:`，只允许白名单主机 `awesome-dsh-plugin.com` 与 `raw.githubusercontent.com`（`src/market.js:236-237`、`src/market.js:288-289`）。
- 非 200 直接拒绝（`src/market.js:309`）；响应体超过 16 MB 在解析前就拒绝（`src/market.js:233`、`src/market.js:311`）。
- 解析后 `items` 必须是非空数组，半截 JSON 不能冒充目录（`src/market.js:324-334`）。
- 真 fetch 的 `text()` 是方法、测试替身给的是字符串，两条都接受（`src/market.js:245-263`）——第一版只认一种，结果对一个健康的目录报「没有正文」。

这些边界决定了热门度排序整条链路要么拿到真数据，要么明确降级，没有中间态。
