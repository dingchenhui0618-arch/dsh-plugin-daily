# Daily plugin brief (dsh-plugin-daily)

English · [简体中文](README.md)

<p align="center">
  <img src="docs/assets/hero.webp" width="100%" alt="Left: the daily panel at desktop width (1280) — title row, metrics strip, a one-line takeaway and the improvements list. Right: the same panel at 390 wide, with the title row and buttons wrapping instead of overflowing.">
</p>

<p align="center">Desktop on the left, 390 wide on the right — the same UI. What one item looks like, where its evidence lives, and where you click.</p>

<p align="center">
  <img alt="Form: one tab in the conversation view" src="https://img.shields.io/badge/form-a_tab_in_the_conversation_view-2ea44f?style=flat-square">
  <img alt="Trigger: daily at 11:00, or on demand" src="https://img.shields.io/badge/trigger-daily_11%3A00_%C2%B7_or_on_demand-0071e3?style=flat-square">
  <img alt="Data: the market's own catalog, 13,445 entries" src="https://img.shields.io/badge/data-the_market_catalog-13%2C445_entries-8957e5?style=flat-square">
  <img alt="Runtime dependencies: 0" src="https://img.shields.io/badge/runtime_deps-0-4d6bfe?style=flat-square">
  <img alt="DSH >=0.2.1-rc.2 <0.3.0" src="https://img.shields.io/badge/DSH-0.2.1--rc.2_%E2%80%93_0.3.0-4d6bfe?style=flat-square">
  <a href="https://github.com/dingchenhui0618-arch/dsh-plugin-daily/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/dingchenhui0618-arch/dsh-plugin-daily/actions/workflows/ci.yml/badge.svg?branch=main&amp;style=flat-square"></a>
  <a href="LICENSE"><img alt="license MIT" src="https://img.shields.io/badge/license-MIT-blue?style=flat-square"></a>
</p>

| | |
|---|---|
| Form | One 「日报」 tab inside the conversation view — no separate page, no modal |
| Trigger | Once a day at 11:00 local time; the panel's **Run now** button any time |
| Data source | The market's own published catalog (`catalog.json` — the same document the market browser reads), ranked by **real install counts and stars** |
| Output | Improvements (≤10 by default) + ideas (≤3), each with a type, evidence, and drop counters |
| After you approve | A new session, opened through the same host path the GUI's own "new session" uses, handed a fixed delivery contract as its first message |
| Runtime dependencies | **0** — the host half imports only `node:` builtins and sibling modules |
| DSH version | `>=0.2.1-rc.2 <0.3.0` (every interface it touches was checked against the 0.2.2-rc.1 source, not just the version range) |
| Install | `dsh plugin --profile <p> add github:dingchenhui0618-arch/dsh-plugin-daily` |
| Tests | 202 unit tests (`node --test`, all green), zero runtime dependencies |
| Formerly | `dsh-daily` (package and repository renamed to `dsh-plugin-daily` on 2026-11-27; the npm package with this name is **not** this project — see [Install](#install)) |

It is a **plugin for DSH (DeepSeek Harness)**. Once a day it walks the plugin market ranked by real popularity and hands you two things: **concrete deltas on work other people have already published**, and **directions nobody has built yet**. Only when you click **Do this** does it open a window and start building — **it does not create a repository a day on its own.**

[Quick start](#quick-start) · [Screens](#screens) · [What it does and does not do](#what-it-does-and-does-not-do) · [Where the pool comes from](#the-candidate-pool-comes-from-the-market-ranked-by-real-popularity) · [Four hard guarantees](#four-hard-guarantees) · [After you approve](#what-happens-after-you-click-do-this) · [Install](#install) · [Config](#config) · [Where data lives](#where-data-lives) · [Runtime compatibility](#runtime-compatibility) · [Security boundaries](#security-boundaries) · [Known limits](#known-limits) · [The author's other plugins](#the-authors-other-dsh-plugins) · [Docs](#docs) · [Development](#development)

## Quick start

1. **Install** (on the machine running DSH):

   ```sh
   dsh plugin --profile <your profile> add github:dingchenhui0618-arch/dsh-plugin-daily
   ```

2. **Restart DSH** (close and reopen the desktop app; for a CLI install, `dsh web`). The plugin row comes from the profile's bundle graph — no restart, no effect.
3. **Open the 「日报」 tab in the conversation view.** Don't wait for 11:00 — hit **Run now** in the top right (202, asynchronous; refresh when it finishes).
4. **Click Do this on an item you like.** It opens a **new window** to build it; the session you are in is untouched.

## Screens

<p align="center">
  <img src="docs/screenshots/current/panel-light.png" width="100%" alt="Light theme, full width: the title row with date and model plus Run now, a metrics strip showing the next run, candidates, shortlist, entries with popularity data and how many you have already been recommended, then the takeaway line and the improvements list.">
</p>

<p align="center"><em>Light theme, full width. The metrics strip is not decoration: candidates come from the market, 60 go into the model, "with popularity" counts those carrying real numbers, and "already recommended" is your running total.</em></p>

The panel is one column: **title row** (`日报 · date · model`, plus *Run now*) → **metrics** → **takeaway line** → **improvements** → **ideas** → type distribution and drop counters → history.

<p align="center">
  <img src="docs/screenshots/current/phone-light.png" width="300" alt="The same panel at 390 wide: the title row and buttons wrap, item metadata wraps instead of overflowing.">
  <img src="docs/screenshots/current/panel-ideas.png" width="640" alt="Scrolled to the ideas section: three ideas, two of them marked unverified, then type distribution, drop counters and 12 days of history.">
</p>

<p align="center"><em>Left: the same UI at 390 wide (no cropping, no horizontal scrolling). Right: the ideas section — the entries with no source repository to anchor to; when there is no evidence it says so.</em></p>

<p align="center">
  <img src="docs/screenshots/current/panel-dark.png" width="100%" alt="Dark theme, full width: the same content rendered from dark tokens; the panel CSS uses only currentColor and color-mix.">
</p>

<p align="center"><em>Dark theme. The client CSS uses only <code>currentColor</code> and <code>color-mix(in srgb, …)</code> — no host CSS variables — so light, dark and narrow all come out of one stylesheet.</em></p>

A truncated day looks like this (amber notice, not a red error):

<p align="center">
  <img src="docs/screenshots/current/panel-truncated.png" width="640" alt="The truncation notice: an amber box reading that the reply was cut off at the output limit, the 13 items that were finished are kept, the rest was lost, and raising maxTokens makes this rarer.">
</p>

<p align="center"><em>This one is a <strong>constructed state</strong> (the demo's <code>?variant=truncated</code>) shown only to document the notice; the other four are rendered from a real snapshot. See the <a href="docs/screenshots/README.md">screenshot index</a> (Chinese) for sizes and provenance.</em></p>

## What it does and does not do

| Capability | What you get |
|---|---|
| **Targets picked by popularity** | The candidate pool is not local file order: it is the plugins **most people actually installed**, and the prompt carries the real download/star numbers so the model knows what is in use |
| **Only deltas that say something** | Every improvement's core field is "the original does A, this would do B". A delta that only says "improve the UX" is **dropped and counted** |
| **Ideas are labelled as guesses** | A direction nobody has built has no repository to anchor to, so its evidence either cites something real or reads "no direct evidence" and the UI marks it unverified — never dressed up as research |
| **Nothing happens without you** | *Do this* opens a session to build it. The plugin never develops anything itself, never injects into your current session, never publishes on its own |
| **Two clicks, one window** | The approve endpoint is idempotent: a title that already succeeded replays the previous result (`replayed: true`) |
| **You can see it being fooled** | Every run shows how many items were dropped and why |
| **No repeats** | Improvements are remembered by **source repository**, ideas by **title** (and fed back into the prompt so the same direction is not proposed twice) |
| **It says so when the market is down** | Falling back to the local corpus is stated in the UI, with a warning line, and there is **no popularity ranking** in that mode |
| **Run it again** | *Run now* skips the 11:00 wait; `POST /dsh-plugin-daily/market` is the only path allowed to bypass the 24-hour cache |

**What it never does**: fork someone's repository, clone it and patch it, copy the original code wholesale, publish automatically, or press `gh repo create` for you — that last step belongs to the session it hands the contract to, and you should know that before you click.

## The candidate pool comes from the market, ranked by real popularity

An improvement is only worth as much as the target it points at, so neither the pool nor the ordering comes from a local snapshot:

- **The source is the market's own catalog**: `https://awesome-dsh-plugin.com/catalog.json`, the same document the in-app market reads. One GET returns every entry with category, description, downloads, stars and date added. Measured **2026-10-15: 4,765 entries, 23 categories**; **2026-11-27: 13,445 entries** (the numbers in this repo's screenshots that day: 13,445 candidates · 60 shortlisted · 12,961 carrying popularity data · 478 already recommended, data date 2026-11-26).
- **Ordered by popularity, not by line number.** Inside each category the entries **most people installed** come first. The original took the pool in file order, which is random: on one and the same candidate set, popularity-ordered picks totalled **46×** the downloads of unordered picks, the median went from 0 to 25,828, and 58 of the 60 slots changed.
- **The real numbers go into the prompt**, together with an explicit note that the pool is popularity-ordered and the numbers come from the market.
- **No number means no number.** When the market has no download count for an entry it shows `—`, never 0: 0 means "nobody installed it", missing means "the market did not measure it". Those are different sentences, and the report prints *no popularity data* for the latter.
- **Layered fallback that admits it.** If the market cannot be reached (offline, blocked, site down) the pool falls back to the local corpus, the UI says 「候选（本地语料）」 and warns on a line — and there is no popularity ordering in that mode. Only when the corpus is empty too does it fail. The catalog is cached to `$DSH_HOME/daily/market-cache.json` for 24 hours, and **a failure is recorded once** (`attemptedAt` is tracked separately), so an offline morning costs one connect timeout instead of one per poll.

There are exactly two popularity signals, and **downloads come first with stars only breaking ties**. That was not obvious: the first version added two weighted ranks (`0.65×rank(downloads) + 0.35×rank(stars)`), and when star counts were equal or missing the star term overrode downloads — three 3-star entries in the tests degenerated to document order and pushed a 5,000-download entry below a 1-download entry. A second version added a "field completeness" weight, which on the real catalog turned out to be 100% equivalent to "has both downloads and stars" — another fake signal that could flip the primary one, so it was removed. Sorting is now `(downloads, stars)`, where the primary signal cannot be overturned by the secondary one.

To check it by hand:

```sh
node scripts/verify-market.mjs      # fetches the real catalog, prints the shortlist, category leaders and A/B numbers
```

It only reads and prints; it changes nothing. The full reasoning (including the two rejected weighting schemes, category rotation, caching and persistence) is in [the market notes](docs/notes/market.md) (Chinese).

## Why the brief is not all developer tooling

This was a real miss. The profile the plugin reads (agent memory + working agreements) is wall-to-wall engineering discipline: evidence boundaries, safety gates, secret scanning, open-source sync. The model read it literally and returned eight items that were all gateways, ledgers and access control — **correct behaviour, narrowed by the profile.**

The pool was never the problem: it rotates over 23 ecosystem categories, `Just for Fun`, `Themes & Appearance` and `Voice & Audio` are all in there (the 60-entry shortlist covered 23/23 categories). So two instructions were fixed:

- **The profile** gained a section on non-official plugins. Official bundles are the harness itself; everything else (including `dsh-holdem`) is something the user wrote or deliberately installed — the interests belong in front of the model instead of being inferred from engineering memory.
- **Every item carries a `type`** from `tool / game / fun / appearance / media / outreach`, and the prompt requires **at least 3 types** and asks the model to actively look for game, fun, appearance, media and outreach angles.

If the model still returns a list of nothing but "tool", the host **retries once with firmer wording**; if the retry is still a single type it **keeps the content** and only marks the day as "all items are the same type" in the UI — **better to tell you it did not widen than to pretend the brief is balanced.**

## Four hard guarantees

Before model output reaches you it passes four pure-function checks (`src/report.js`, all unit-tested):

1. **No invented sources.** Every improvement's `basedOn` must match a repository in the shortlist **word for word**; if it does not, the item is dropped and counted. Links and categories come from the corpus too — model-supplied URLs are not trusted.
2. **No empty claims.** An empty `delta`, or one that only says "better UX / improved experience / optimized performance", is dropped and counted. Same for `why` ("very powerful / worth a try" is dropped).
3. **No rename-and-republish.** A `title` that collides with the source repository's name (`dsh-alpha`, `DSH Alpha`, `acme/dsh-alpha` all count) is dropped and counted. Titles must be unique across both sections as well — two items with the same name are indistinguishable to you and ambiguous to approve. A title with no alphanumeric characters at all (`!!!`) is counted separately as "no name", because it cannot be a repository name.
4. **Evidence is either checkable or admits it is a guess.** `evidence` must cite a repository from the pool or a real link; failing that it reads *no direct evidence* and the UI marks it unverified.

The panel shows how many items were dropped per run and why, so the model cannot quietly pad the list.

### Truncated replies are salvaged, not thrown away

`finish=max-tokens` means the output budget ran out — and note that **reasoning tokens count against `maxTokens`**, so the room left for JSON is smaller than it looks. Once every `delta` became a concrete sentence, a brief roughly doubled in size and a budget of 8,000 stopped being enough (the default is now 16,000).

That exposed a worse design mistake: **truncated replies used to be discarded whole.** In a reply cut off mid-sentence, the earlier items are usually complete and valid — throwing them away discards work the model already did, and the UI showed "0 items" plus an error, the worst of both.

What happens now (details in [robustness notes](docs/notes/robustness.md), Chinese):

1. **Salvage before giving up.** A string-aware bracket scanner extracts every **fully closed** object (`salvageReport`). Only complete ones qualify, and they go through **exactly the same validation** as any other item — salvage may add items, it may never let an invalid one through.
2. **Retry with a budget.** The retry does not repeat the same request (which would overspend again) but explicitly asks for a **shorter list**: at most 4 improvements and 2 ideas, 60 characters each. **Writing less beats writing half a sentence.**
3. **Keep whichever version has more content.** A "complete but empty" retry must not overwrite a salvage result carrying 3 real items.
4. **Say so.** A salvaged report carries `truncated: true` and the UI shows an amber notice: the N finished items are kept, the rest was lost. It is neither a failure nor a complete brief.

Validated against a real failure: a 3,498-character reply that `parseReportJson` rejected entirely yielded **3 complete improvements**, all passing validation with zero drops, covering tool / media / appearance.

## What happens after you click "Do this"

The plugin **does not develop anything itself and does not push anything into your current session**. It creates a new session named after the project (`dsh-xxx`) and delivers the delivery contract as its first message; that window starts working immediately.

Session creation goes through the same host path as the GUI's own "new session":

1. `ctx.sessionController.create({ workspaceId })` — the same function the "new session" button lands on, so the session **joins your project workspace group** instead of falling into "ungrouped"; if no registered workspace matches the path it falls back to `{ cwd }`.
2. Then `sessionController.prompt({ sessionId, mode: 'queue', content })` delivers the first message. This step is required: a brand-new session is in `blank` state, the sidebar does not draw blank rows, and it only becomes visible once a real turn starts — **creating a session without sending a message is the same as doing nothing.**
3. Finally the title is pinned to the project name (`sessionController.rename({ sessionId, title })`) so automatic naming cannot disagree with the name you approved.

The first contract message is delivered as a **user turn** (`source.kind: 'user'`), because the person who clicked *Do this* is you. The old `{ kind: 'plugin', plugin }` wrapper is rejected outright by the v4 session format; `plugin:<name>` passes persistence validation but is not a first-class producer in this version and is not a human turn, so neither session activity nor automatic titling counts it.

When `ctx.sessionController` is absent it falls back to `ctx.agents.create({ cwd })` + `agent.followup()`. That path still opens a window without a page refresh; the only difference is that the session lands in "ungrouped".

**Clicking the same item twice opens one window.** The approve endpoint is idempotent: a title that already succeeded replays the previous result (`replayed: true`) instead of opening a second window and burning another development round. A failed open reports the reason (`create-failed: …`) and **does not retry automatically** — an automatic retry could open a second window for the same item.

The delivered message contains a fixed delivery contract (`src/deliver.js`):

1. **Implement independently, do not fork.** No `gh repo fork`, no cloning the original and patching it, no copying the original code wholesale
2. Start the project under your own project root, modelling the layout on an existing plugin
3. Write implementation and tests; `node --test` must be green, no publishing on red
4. Before pushing, run the three-step check: secret scan, `.gitignore` review, unrelated-file cleanup
5. **If any step hits, stop and report — do not push**
6. Only when everything passes, `gh repo create <your own project> --public --source . --push`
7. Report the repository URL, test count, commit hash, the three check results, and **exactly how it differs from the original**

**Host-half changes need an app restart.** Node caches ES modules by URL, so toggling the plugin in `plugin_manager` — even uninstalling and reinstalling the bundle — will not replace already-loaded host code. The client half hot-reloads on a page refresh; the host half does not.

## Install

```sh
# From GitHub (recommended; this repository is not published to npm)
dsh plugin --profile <name> add github:dingchenhui0618-arch/dsh-plugin-daily

# Local development: point at your working copy
dsh plugin --profile <name> add <absolute path>/dsh-plugin-daily
```

> **The npm package `dsh-plugin-daily` is not this project.** That name (and the older `dsh-daily`) is taken by someone else and points at their repository; this repository ships via GitHub only. That is also why there is no npm badge above — one would be a lie.

The desktop (Electron) `desktop` profile is owned by the app and rejects the npm CLI:

```sh
# error: profile "desktop" is managed exclusively by the Electron application
# Use the CLI shipped inside the app (resources/runtime/cli/bin/dsh):
"<app>/resources/runtime/cli/bin/dsh" plugin --profile desktop add github:dingchenhui0618-arch/dsh-plugin-daily
```

Restart once after installing; the 「日报」 tab appears in the conversation view.

- **Environment**: Node ≥ 20 (`engines.node`). `engines.dsh` declares `>=0.2.1-rc.2 <0.3.0` — the range in which every used interface was verified; lower versions are untested.
- **No build step**: `lib/` is committed and runnable, so installing from source needs no build authorisation.

## Config

Everything `apply(ctx, config)` accepts can be overridden:

| key | default | meaning |
| --- | --- | --- |
| `hour` / `minute` | `11` / `0` | Daily trigger time (local) |
| `maxCandidates` | `60` | Shortlist size sent to the model |
| `perCategory` | `4` | Entries per category in the pool. With 23 categories, 4 fills 60; 2 only reaches 46 |
| `maxImprovements` | `10` | Maximum improvements per brief |
| `maxIdeas` | `3` | Maximum ideas per brief |
| `maxTokens` | `16000` | Output token budget for one generation. Leave headroom: **reasoning tokens count too** |
| `historyKeep` | `30` | Days of history kept |
| `profileName` | `desktop` | Which profile's installed-plugin list to read |
| `dataDir` | `$DSH_HOME/daily` | Where reports, caches and state are written |
| `corpusPath` | `$DSH_HOME/daily/corpus.csv` | Local corpus; seeded from `seedCorpus` when absent |
| `seedCorpus` | none | First-run seed; unset means an empty corpus |
| `marketSource` | the market `catalog.json` | Popularity source; point it at a mirror or a frozen copy |
| `marketTimeoutMs` | `20000` | Catalog fetch timeout |
| `projectsRoot` | `~/Projects` | Where the contract tells the agent to create the project |
| `templateRoot` | none | Which existing plugin to model the layout on; unset means the contract describes the requirement instead |

### Machine-local config: `$DSH_HOME/daily/config.json`

Anything specific to **your machine** (where the corpus is, where projects go, which skeleton to copy) stays out of the repository — hard-coding one machine's absolute paths both leaks the local layout and makes a fresh clone useless. Machine values live in `$DSH_HOME/daily/config.json`, read at load time:

```json
{
  "seedCorpus": "D:\\somewhere\\plugins.csv",
  "projectsRoot": "D:\\Projects",
  "templateRoot": "D:\\Projects\\some-skeleton"
}
```

Precedence: **explicit config > `config.json` > built-in generic defaults**. A malformed file falls back to defaults; it never breaks plugin loading.

## Where data lives

| Path | Contents |
| --- | --- |
| `$DSH_HOME/daily/reports/YYYY-MM-DD.json` | The full brief for that day (types, drop counters, raw reply) |
| `$DSH_HOME/daily/state.json` | Skipped sources, proposed idea titles, history index |
| `$DSH_HOME/daily/approvals.jsonl` | Approval audit trail (session id, whether a session was really opened, failure reason) |
| `$DSH_HOME/daily/market-cache.json` | Last successfully fetched catalog (`fetchedAt` / `attemptedAt` / latest entry date) |
| `$DSH_HOME/daily/market.json` | Outcome of the last catalog read (status, data date, entries with popularity, warnings); the panel reads this instead of going online |
| `$DSH_HOME/daily/corpus.csv` | Local corpus — **used as the pool only when the market is unavailable** |

HTTP surface (mounted under the host `webServer`'s `/dsh-plugin-daily` prefix):

```
GET  /dsh-plugin-daily/state     config, status, today's brief, history, approvals, last catalog outcome
POST /dsh-plugin-daily/run       generate now (202, asynchronous)
POST /dsh-plugin-daily/market    force a catalog refresh (ignore the 24-hour cache)
POST /dsh-plugin-daily/approve   { title } to approve by project name (improvement or idea), or { basedOn }
                                 → { ok, spawned, replayed, sessionId, title, reason }
POST /dsh-plugin-daily/skip      { repo } never show this source again
```

> The rename deliberately left two things alone: the data directory is still `$DSH_HOME/daily/` (12 days of history, `seen`, `state.json` and `approvals.jsonl` all survive), and the panel's slot id is still `daily` — it is just a cell in the conversation view and has nothing to do with the package name.

## Runtime compatibility

`engines.dsh` is `>=0.2.1-rc.2 <0.3.0`, and the host decides against it when upgrading. v0.3.1 checked every interface this plugin touches against the **DSH 0.2.2-rc.1** source (not just the version number):

| Interface used | State in 0.2.2-rc.1 |
| --- | --- |
| `inject: ['timer','webServer']`, `ctx.effect`, `ctx.on`, `ctx.get(name)` | unchanged |
| `ctx.timeout(fn, delay)` | **returns a disposer, not an id**; the service only mixes in `timeout/interval/throttle/debounce/setTimeout/setInterval` and there is **no `ctx.clearTimeout`** |
| `ctx.webServer.register({ kind:'prefix', path, handler })` | unchanged (`kind` is required; since 0.2.2 `host` accepts only a concrete local-interface literal, no `0.0.0.0`) |
| `llm.stream({ provider, model, system, messages, temperature, maxTokens, reasoningEffort })` | unchanged; the new `purpose` is optional |
| `agentDefaultModel.currentSelection()` | unchanged |
| `sessionController.create/prompt/rename` | unchanged; `prompt(request, signal)` still **requires** an `AbortSignal` |
| `agents.create({ cwd, sessionId, model })` + `agent.followup(message)` | unchanged; `sessionId` must still equal the agent id |
| `sessions.get(id)`, `sessionTitle.rename(session, title)`, `workspaceRegistry.get/list/attachSession` | unchanged |
| Message `source` | the **deprecated `{ kind:'plugin', plugin:'x' }` wrapper is rejected outright by v4 validation** (the check is `kind !== 'plugin'`); the current form is the producer's own kind: `plugin:<name>` / `user` / `dsh-<pkg>` |

The two things v0.3.1 fixed:

- **Cancelling a `ctx.timeout` was a no-op.** The returned disposer was handed to Node's `clearTimeout`, which only accepts Timeout objects and silently ignores a function; `ctx.clearTimeout` does not exist either. It now calls the disposer directly (staying compatible with hosts that return an id).
- **The LLM request still carried the deprecated source wrapper.** That path only feeds the model call and never enters a session, so nothing was broken — but it was the old literal. The current form is `{ kind: 'plugin:dsh-plugin-daily' }`, matching the v3→v4 migration mapping. Request paths read `source` only for assistant messages, so this is behaviour-neutral.

`appendPluginRecord`, `agent/request`, `snapshotEvents`/`eventAt`/`ownEvents`, `tools.resolve/executable` and the old PTC package names were changed or deprecated in 0.2.2 and are all unused here (a full scan found zero hits). The point-by-point comparison is in [the runtime notes](docs/notes/runtime.md) (Chinese).

## Security boundaries

**The most important one: it sends your own material to the model automatically.** Every run, `buildProfileBrief` puts your long-term memory summary (`~/.codex/memories/memory_summary.md`), your working agreements (`$DSH_HOME/AGENTS.md`) and the current profile's installed-plugin list into the prompt, together with the candidate pool (names, descriptions, downloads, stars) — sent to whichever model provider you configured. This **happens automatically every day, without you present**, and only `hour`/`minute` are configurable: there is no "ask me first" switch. If you do not want it read, do not keep it in those two files.

The rest (per-item reasoning and the trust-boundary table are in [SECURITY.md](SECURITY.md), Chinese):

- **The panel routes carry no token of their own**: `/run`, `/approve` and `/market` are bounded by the host web server. Anyone who can reach that port can trigger a paid model call, an outbound request, or a new session (the last one also has to match that day's candidates). **Do not expose the DSH port to the internet.**
- **Only two outbound hosts**: `awesome-dsh-plugin.com` and `raw.githubusercontent.com`, https only, 16 MiB response cap, 20 s timeout; the response must be JSON with a non-empty `items` array, otherwise it is treated as "catalog unavailable" rather than accepted as half a document.
- **The catalog is third-party data**: it decides what is in the pool and what the descriptions say. The plugin only validates shape (entries without `slug`/`owner` are dropped, descriptions truncated to 220 characters) — never content truthfulness.
- **One click ends at a public repository of yours**: the contract asks that session to run `gh repo create --public`. What that session may do is decided by the host — on a `danger-full-access` profile it can create public repositories. Worth knowing before you click.
- **The brief is not guaranteed correct**: `report.js` validates structure and evidence shape, not facts. The model can still write an inaccurate comparison.
- **Not vulnerabilities**: the brief reading your memory is the premise of ranking for you; a session not honouring the contract is a prompt, not an enforcement mechanism; panel text renders through `React.createElement` with no `innerHTML`.

## Known limits

- The UI is **Chinese only**; no localisation yet.
- **Brief quality is capped by the model**: it is given the catalog and your profile, the prompt says "pick fewer rather than pad", and still it may write an inaccurate comparison. The plugin validates structure only.
- **The model failing to emit JSON is normal, not exceptional**: the first unparseable reply triggers one retry with firmer constraints; if that fails too, the `finish` reason, the character count and the first 2,000 characters of the raw reply go into the report and the UI shows an error. **An empty report must never be passed off as "nothing good today".**
- **Retries cost real tokens**: each retry is a real model call, and running *Run now* several times a day costs accordingly. There is no quota or cost ceiling.
- **Truncation only salvages complete items**: an item written halfway is always lost, and the UI says so.
- **The pool is capped by the catalog**: entries the market did not measure show *no popularity data*; when the catalog is unreachable the local corpus takes over with no popularity ordering.
- **Caches never expire**: `market-cache.json` and `reports/` only grow; `historyKeep` governs only the in-memory history count.
- **Scope of visual verification**: screenshots and assertions come from real Chrome + CDP (DPR2, 1280×800 and 390×844) rendering `docs/demo.html`, not the live page in your host — the live page contains your session titles, `cwd` and conversation text, which a screenshot would leak. `panel-truncated.png` is a constructed state, flagged in the [screenshot index](docs/screenshots/README.md).

## The author's other DSH plugins

This plugin is one item in a larger set. The same account has published **40 public plugins** for DSH (plus one private repository): **37** live in the market, 1 awaiting review, 2 not submitted. By market downloads, the leaders are:

| Plugin | What it is | stars | market downloads |
| --- | --- | --- | --- |
| [dsh-in-hand](https://github.com/dingchenhui0618-arch/dsh-in-hand) | Read sessions, conversations, background jobs and pending approvals from a phone browser | 106 | 8578 |
| [dsh-warden](https://github.com/dingchenhui0618-arch/dsh-warden) | An independent small model reviews dangerous tool calls before they run | 0 | 1117 |
| [dsh-poker-night](https://github.com/dingchenhui0618-arch/dsh-poker-night) | No-limit hold'em against seven LLM-founder personas | 2 | 862 |
| [dsh-chatroom](https://github.com/dingchenhui0618-arch/dsh-chatroom) | You and the agents you carry in one chat room, joinable over LAN | 1 | — |
| [dsh-market-sidebar](https://github.com/dingchenhui0618-arch/dsh-market-sidebar) | Puts the dshmarket catalog into its own DSH sidebar panel | 1 | — |
| [dsh-tab-complete](https://github.com/dingchenhui0618-arch/dsh-tab-complete) | Predicts the next words in the input box; Tab accepts | 1 | — |
| [dsh-adaptive](https://github.com/dingchenhui0618-arch/dsh-adaptive) | Scans installed plugins against the current DSH version for deprecated APIs | 0 | — |
| [dsh-signal-pet](https://github.com/dingchenhui0618-arch/dsh-signal-pet) | A small creature in the corner that moves with real events and doubles as a busy/error indicator | 0 | — |
| [dsh-ship-receipt](https://github.com/dingchenhui0618-arch/dsh-ship-receipt) | A delivery receipt split into verified / local-only / unverified, blank when there is no evidence | 0 | — |
| [dsh-launch-card](https://github.com/dingchenhui0618-arch/dsh-launch-card) | Builds hero images, feature grids and bilingual copy from a repo's real artefacts | 0 | — |
| [dsh-readme-reel](https://github.com/dingchenhui0618-arch/dsh-readme-reel) | Turns repository screenshots into a 6-second silent looping webm header | 0 | — |
| [dsh-vision-diff](https://github.com/dingchenhui0618-arch/dsh-vision-diff) | Compares two local screenshots and reports the differing regions | 0 | — |

**All 40** — grouped by market category, with a one-liner, stars, downloads and submission status — are in [the plugin list](docs/plugins.md) (Chinese). Its snapshot is dated 2026-11-27 and its method is stated: a download count of `—` means the market did not measure it, **not** zero; stars are a snapshot; private repositories are excluded.

## Docs

| If you want | Read |
| --- | --- |
| What it reads daily, who receives it, what it writes, what happens after *Do this* | [SECURITY.md](SECURITY.md) (Chinese) |
| The pool and popularity: two rejected weighting schemes, category rotation, caching, fallback | [Market notes](docs/notes/market.md) (Chinese) |
| The four guarantees, type coverage, truncation salvage and failure semantics | [Robustness notes](docs/notes/robustness.md) (Chinese) |
| The session-creation path behind *Do this*, idempotency, the delivered contract | [Delivery notes](docs/notes/delivery.md) (Chinese) |
| Every host interface used, as of 0.2.2-rc.1, and what the rename preserved | [Runtime notes](docs/notes/runtime.md) (Chinese) |
| What each of the 202 tests guards, and what the build script does | [Development notes](docs/notes/dev.md) (Chinese) |
| All 40 public plugins by the same author | [Plugin list](docs/plugins.md) (Chinese) |
| Screenshot list, sizes, and which one is a constructed state | [Screenshot index](docs/screenshots/README.md) (Chinese) |
| A demo page you can click through without installing anything | [Demo](docs/demo.html) |

## Development

```sh
node --test                      # 202 tests
node scripts/build.mjs           # src/*.js -> lib/*.js, client half bundled into lib/client.js
node scripts/verify-market.mjs   # needs network: re-check popularity ordering against the real catalog (read-only)
npm run demo && npm run shots    # build docs/demo.html, then render docs/screenshots/current/*.png
npm run hero                     # lay out the real screenshots into docs/assets/hero.png / .webp
```

Zero-dependency build: the host half imports only `node:` builtins and sibling modules, so copying `src/*.js` to `lib/` is the whole build — there is no devDependency that can break at install time. The client half is CJS; the build inlines its one relative require (the stylesheet), compiles it once with `new Function()`, and imports `lib/index.js` outside a browser to verify the exports, so a broken build fails at build time. CI adds one more check: `lib/` must match `src/` (forgetting to rebuild turns it red).

The tests drive the real `apply()` with a stub context (`test/host.test.mjs`): real scheduling, real pool filtering, real output validation, real persistence and real delivery. It injects a deliberately failing `fetch` by default, otherwise on a networked machine the tests would **really read the market catalog** and every corpus assertion would drift with that day's publications. The other files each own a slice: `market` guards the popularity signals and fallback, `report` the four checks and truncation salvage, `spawn` the details you would see directly, `client` pulls the client half into the test run (stubbing only React). See [development notes](docs/notes/dev.md) for what each file proves.

## License

MIT, see [LICENSE](LICENSE).
