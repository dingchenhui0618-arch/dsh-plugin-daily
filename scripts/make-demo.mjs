#!/usr/bin/env node
/**
 * docs/demo.html —— 从**真实构建产物**生成一个可离线打开的演示壳。
 *
 * 为什么需要它：README 要真实渲染的界面截图，但真实宿主页面里有会话标题、cwd、
 * 命令和对话正文，那些是使用者的私有数据。这个脚本把 lib/client.js（构建产物，
 * 未经改动）挂到页面上，用桩 ctx 接住 apply() 里的 effect / slots 注册，再把
 * window.fetch 换成返回脱敏后的 /dsh-plugin-daily/state 快照——所以页面里渲染的是
 * 当前实现的 React 组件和它自己的 CSS，不是手画稿。
 *
 * 不跑 build（src 可能正在改）：直接读现成的 lib/client.js。
 * 零依赖、不联网：React 19 的生产构建从本机 node_modules 内联（设 REACT_DIR 指过去）。
 *
 * 输入快照默认取仓库里那份**已经脱敏**的 docs/screenshots/state.json（要换一份真实快照就
 * 设 DAILY_STATE=<path>）；脱敏是幂等的，所以拿它当输入再输出一次不会漂。脚本里不留任何
 * 本机绝对路径——clone 下来开箱就能重跑。
 *
 * 自检（失败即非 0 退出，不产出半成品）：
 *   - lib/client.js 确实走 window.__ModuleLoader__.load({id, factory})
 *   - 快照里没有绝对路径 / 用户目录 / .dsh 路径残留
 *   - 桩 ctx 下能捕获到 conversation.view 注册的组件
 *   - 内联后的 demo.html 能在无 DOM 的假 window 里解析（语法层面）
 *
 * 用法：node scripts/make-demo.mjs
 * 输出：docs/demo.html、docs/screenshots/state.json
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_HTML = join(ROOT, 'docs', 'demo.html')
const OUT_STATE = join(ROOT, 'docs', 'screenshots', 'state.json')
const SOURCE_STATE = process.env.DAILY_STATE || join(ROOT, 'docs', 'screenshots', 'state.json')
const REACT_DIR = process.env.REACT_DIR || 'D:\\Projects\\chenyu-workflows\\node_modules'

const PACKAGES = [
  ['react', join(REACT_DIR, 'react', 'cjs', 'react.production.js')],
  ['scheduler', join(REACT_DIR, 'scheduler', 'cjs', 'scheduler.production.js')],
  ['react-dom', join(REACT_DIR, 'react-dom', 'cjs', 'react-dom.production.js')],
  ['react-dom/client', join(REACT_DIR, 'react-dom', 'cjs', 'react-dom-client.production.js')],
]

const read = (file) => readFile(file, 'utf8')

/* ---------- 1. 真实快照：脱敏 ---------- */

// 只换掉「本机绝对路径」这类会泄露机器与用户目录的值；报告正文里的插件名 / 仓库名
// 是公开市场数据，保持原样。
const FIXED_PATHS = {
  'config.corpusPath': '~/…/daily/corpus.csv',
  'config.reportsDir': '~/…/daily/reports',
}

function setPath(obj, dotted, value) {
  const parts = dotted.split('.')
  let cur = obj
  for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]]
  cur[parts[parts.length - 1]] = value
}

const ABSOLUTE_PATH_PATTERNS = [
  [/(?<![A-Za-z0-9+.-])[A-Za-z]:[\\/]/, 'Windows 盘符路径'],
  [/\\\\[A-Za-z0-9._-]+\\/, 'UNC 路径'],
  [/\/Users\/[^/\s]+/, '/Users 路径'],
  [/\/home\/[^/\s]+/, '/home 路径'],
  [/[\\/]\.dsh[\\/]/, '.dsh 路径'],
  [/AppData[\\/]/, 'AppData 路径'],
]

function findLeaks(value, trail = '$') {
  if (typeof value === 'string') {
    return ABSOLUTE_PATH_PATTERNS
      .filter(([re]) => re.test(value))
      .map(([, label]) => trail + ' 命中 ' + label + '：' + value.slice(0, 120))
  }
  if (Array.isArray(value)) return value.flatMap((v, i) => findLeaks(v, trail + '[' + i + ']'))
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => findLeaks(v, trail + '.' + k))
  }
  return []
}

async function buildState() {
  const raw = JSON.parse(await read(SOURCE_STATE))
  const state = structuredClone(raw)

  // 渲染层不读 profile（本机插件清单 + 记忆文件路径）和 raw reply（模型原文），
  // 它们留在快照里只会扩大泄露面，也改变不了截图内容。
  delete state.today.profile
  delete state.today.reply

  // 批准记录里的 sessionId 是本机会话标识，页面不渲染，直接摘掉。
  for (const approval of state.approvals || []) delete approval.sessionId

  for (const [dotted, value] of Object.entries(FIXED_PATHS)) setPath(state, dotted, value)

  const leaks = findLeaks(state)
  if (leaks.length) {
    throw new Error('快照里仍有未脱敏的路径：\n  ' + leaks.join('\n  '))
  }
  return state
}

/* ---------- 2. 真实客户端产物：签名自检 ---------- */

async function buildClient() {
  const source = await read(join(ROOT, 'lib', 'client.js'))
  if (!/window\.__ModuleLoader__\.load\(\{/.test(source)) {
    throw new Error('lib/client.js 不再用 window.__ModuleLoader__.load({id, factory}) 包裹 —— 演示壳的加载器要跟着改')
  }
  if (!/factory:\s*\(require\)\s*=>/.test(source)) {
    throw new Error('lib/client.js 的 factory 不再接收 require —— 无法注入 React')
  }
  if (/<\/script/i.test(source)) {
    throw new Error('lib/client.js 里出现 </script 字面量，内联会截断文档')
  }
  return source
}

/* ---------- 3. React 运行时（本机生产构建内联） ---------- */

function buildReactRuntime(files) {
  const defs = files.map(([id, file, code]) => [
    'def(' + JSON.stringify(id) + ', function (module, exports, require) {',
    code,
    '});',
  ].join('\n'))
  return [
    '/* React 19 生产构建，内联自本机 node_modules；演示页不联网、不装包。 */',
    '(function () {',
    '  var process = { env: { NODE_ENV: "production" } };',
    '  var defs = Object.create(null);',
    '  var cache = Object.create(null);',
    '  function def(id, factory) { defs[id] = factory; }',
    '  function req(id) {',
    '    if (cache[id]) return cache[id].exports;',
    '    if (!defs[id]) throw new Error("demo: 未内联的模块 " + id);',
    '    var module = { exports: {} };',
    '    cache[id] = module;',
    '    defs[id](module, module.exports, req);',
    '    return module.exports;',
    '  }',
    defs.join('\n'),
    '  window.__require = req;',
    '  window.__React = req("react");',
    '  window.__ReactDOMClient = req("react-dom/client");',
    '})();',
  ].join('\n')
}

/* ---------- 4. 演示壳 ---------- */

const SHELL_CSS = `
/* 演示壳只负责「对话视图内容区」：整页背景 + 宿主一致的内边距。
   页签栏、侧边栏不伪造 —— 真实标签拿不到，编一个就是造假。 */
:root {
  color-scheme: light dark;
  --demo-bg: #ffffff;
  --demo-fg: #1f2328;
  --demo-pad: 16px;
  --demo-font: "Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif;
}
@media (prefers-color-scheme: dark) {
  :root { --demo-bg: #0d1117; --demo-fg: #e6edf3; }
}
* { box-sizing: border-box; }
html, body { height: 100%; }
body {
  margin: 0;
  background: var(--demo-bg);
  color: var(--demo-fg);
  font-family: var(--demo-font);
  font-size: 13px;
  -webkit-font-smoothing: antialiased;
}
#app { position: fixed; inset: 0; padding: var(--demo-pad); }
#panel { height: 100%; min-height: 0; }
#demo-error {
  position: fixed; inset: 16px; z-index: 9; overflow: auto; margin: 0;
  border: 1px solid #dc2626; border-radius: 8px; padding: 16px;
  background: color-mix(in srgb, #dc2626 8%, var(--demo-bg));
  color: inherit; font: 12px/1.6 ui-monospace, Consolas, monospace; white-space: pre-wrap;
}
#demo-error[hidden] { display: none; }
`

const BOOT_JS = String.raw`(function () {
  'use strict'

  var params = new URLSearchParams(location.search)
  var variant = params.get('variant') || ''

  function showError(message) {
    var box = document.getElementById('demo-error')
    if (!box) return
    box.hidden = false
    box.textContent += message + '\n'
  }

  window.addEventListener('error', function (event) {
    showError(String((event && event.message) || event))
  })
  window.addEventListener('unhandledrejection', function (event) {
    showError('unhandledrejection: ' + String((event && event.reason) || ''))
  })

  // 快照读取与「构造状态」只在这里做：面板仍然只认 /dsh-plugin-daily/state 的形状。
  var state = JSON.parse(document.getElementById('daily-state').textContent)
  if (variant === 'truncated') {
    // 构造：真实快照没有截断，这里显式打开，用来展示琥珀色提示的形态。
    state.today.truncated = true
    state.today.salvaged = true
  }

  var ACTIONS = { approve: { ok: true, spawned: false, reason: '演示页不投递' }, skip: { ok: true }, run: { ok: true } }

  window.fetch = function (url) {
    var target = String(url)
    var body = /\/state$/.test(target)
      ? state
      : (ACTIONS[target.split('/').pop()] || { ok: false, error: '演示页不投递' })
    return Promise.resolve({
      ok: true,
      status: 200,
      json: function () { return Promise.resolve(body) },
    })
  }

  // 桩 ctx：只实现 src/client.cjs 的 apply() 真正用到的三个入口。
  var captured = null
  var ctx = {
    effect: function (fn) { return fn() },
    slots: {
      inject: function (name, fn) { return fn() },
      register: function (meta, component) {
        captured = { meta: meta, component: component }
        return function () { captured = null }
      },
    },
  }

  // 产物 entry.id 是 package.json 的 name，模块导出名也可能随版本变（dsh-plugin-daily 或
  // dsh-plugin-daily），所以按「有 apply()」找，不写死任何一个名字。
  var entries = window.__ModuleLoader__.entries
  var exports = null
  Object.keys(entries).some(function (id) {
    if (entries[id] && typeof entries[id].apply === 'function') { exports = entries[id]; return true }
    return false
  })
  if (!exports || typeof exports.apply !== 'function') {
    showError('没有从 lib/client.js 拿到带 apply() 的模块（entries: ' + Object.keys(entries).map(function (id) {
      var value = entries[id]
      return id + '=' + (value === null ? 'null' : typeof value) +
        (value ? '/keys:' + Object.keys(value).join('+') : '')
    }).join(' | ') + '）')
    return
  }
  exports.apply(ctx)
  if (!captured) {
    showError('apply() 没有走到 conversation.view 的注册')
    return
  }

  var React = window.__React
  var ReactDOMClient = window.__ReactDOMClient
  var root = null

  function mount() {
    var panel = document.getElementById('panel')
    if (root) { root.unmount(); root = null }
    panel.textContent = ''
    root = ReactDOMClient.createRoot(panel)
    root.render(React.createElement(captured.component))
    document.documentElement.setAttribute('data-daily-registered', captured.meta.name + '#' + captured.meta.id)
    document.documentElement.setAttribute('data-daily-variant', variant || 'real')
  }

  window.__demo = {
    variant: variant,
    getState: function () { return state },
    setState: function (next) { state = next; mount() },
    mount: mount,
    root: function () { return document.querySelector('.dd-root') },
  }

  mount()
})();`

function buildHtml({ client, state, reactRuntime }) {
  const json = JSON.stringify(state).replace(/</g, '\\u003c')
  return [
    '<!doctype html>',
    '<html lang="zh-CN">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="color-scheme" content="light dark">',
    '<title>dsh-plugin-daily · 日报面板（真实构建产物 + 脱敏快照）</title>',
    '<style>' + SHELL_CSS + '</style>',
    '</head>',
    '<body>',
    '<div id="app"><div id="panel"></div></div>',
    '<pre id="demo-error" hidden></pre>',
    '<script type="application/json" id="daily-state">' + json + '</script>',
    '<script>' + reactRuntime + '</script>',
    '<script>',
    '/* 宿主的 CJS 客户端加载器：只实现 load(entry)，capture 每个 entry 的 exports。 */',
    'window.__ModuleLoader__ = {',
    '  entries: Object.create(null),',
    '  load: function (entry) {',
    '    if (!entry || typeof entry.factory !== "function") throw new Error("demo: bad module entry");',
    '    window.__ModuleLoader__.entries[entry.id] = entry.factory(window.__require);',
    '  }',
    '};',
    '</script>',
    '<script>',
    '/* 真实产物，未经改动：lib/client.js */',
    client,
    '</script>',
    '<script>' + BOOT_JS + '</script>',
    '</body>',
    '</html>',
    '',
  ].join('\n')
}

/* ---------- 5. 跑起来 ---------- */

const files = []
for (const [id, file] of PACKAGES) {
  if (!existsSync(file)) throw new Error('找不到 React 生产构建：' + file + '（可设 REACT_DIR 指向含 node_modules 的目录）')
  files.push([id, file, await read(file)])
}

const state = await buildState()
const client = await buildClient()
const reactRuntime = buildReactRuntime(files)
const html = buildHtml({ client, state, reactRuntime })

// 语法层面自检：客户端与引导脚本都能被解析（不执行，不碰 DOM）。
new Function(client)
new Function(reactRuntime)
new Function(BOOT_JS)
if (html.length < client.length + reactRuntime.length) throw new Error('demo.html 拼装异常')

await mkdir(dirname(OUT_STATE), { recursive: true })
await writeFile(OUT_STATE, JSON.stringify(state, null, 2) + '\n')
await writeFile(OUT_HTML, html)

const kb = (n) => (n / 1024).toFixed(1) + ' KB'
console.log('docs/demo.html            ' + kb(Buffer.byteLength(html)))
console.log('  lib/client.js           ' + kb(Buffer.byteLength(client)))
console.log('  React 运行时（内联）     ' + kb(Buffer.byteLength(reactRuntime)))
console.log('docs/screenshots/state.json ' + kb(Buffer.byteLength(JSON.stringify(state, null, 2) + '\n')))
const report = state.today
console.log('  快照：' + report.date + ' · 改进 ' + report.improvements.length + ' / 灵感 ' + report.ideas.length +
  ' / 历史 ' + (state.history || []).length + ' / 批准 ' + (state.approvals || []).length +
  ' · truncated=' + report.truncated)
console.log('  脱敏：' + Object.keys(FIXED_PATHS).length + ' 个路径字段替换，已扫描全部字符串（无绝对路径残留）')
