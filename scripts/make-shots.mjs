#!/usr/bin/env node
/**
 * README 用的真实渲染截图（dsh-daily 日报面板）。
 *
 * 为什么用 docs/demo.html 而不是真实宿主页：真实页面里有会话标题、cwd、命令和
 * 对话正文，那些是使用者的私有数据。demo.html 由 scripts/make-demo.mjs 从当前
 * lib/client.js 生成，只替换取数与启动逻辑——截出来的是**当前实现**渲染的界面。
 *
 * 做法：真 Chrome headless + CDP（--remote-debugging-port=0 + DevToolsActivePort），
 * DPR2。每张图都断言：页面无横向溢出、无破图、面板内没有文字被横向切断、
 * 目标区块确实在视口内；失败直接非 0 退出，不留下「看起来能用」的图。
 *
 * 深浅色走 prefers-color-scheme（截图前先设，页面打开就是目标配色，避免换肤
 * 过渡抓到半截）。panel-truncated 是构造状态：真实快照没有截断，由 demo.html
 * 的 ?variant=truncated 打开 today.truncated/salvaged，只用于展示该提示的形态。
 *
 * 用法：node scripts/make-shots.mjs
 * 输出：docs/screenshots/current/*.png
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DEMO = join(ROOT, 'docs', 'demo.html')
const OUT = join(ROOT, 'docs', 'screenshots', 'current')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Users\\123\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
]
const chrome = CHROME_CANDIDATES.find((p) => p && existsSync(p))
if (!chrome) {
  console.error('找不到 Chrome：设置 CHROME_PATH 后重试')
  process.exit(2)
}

// Chrome 刚写完 DevToolsActivePort 时文件可能还被锁着（Windows 上读会 EBUSY）；
// 存在 != 可读，所以「暂时读不到」返回 null，让 waitPort 继续等。
function readDevToolsPort(file) {
  let raw = ''
  try {
    raw = readFileSync(file, 'utf8')
  } catch (e) {
    if (e.code === 'EBUSY' || e.code === 'EPERM' || e.code === 'ENOENT') return null
    throw e
  }
  return raw.split(/\r?\n/).filter(Boolean)[0] || null
}

class Cdp {
  static async connect(url) {
    const ws = new WebSocket(url)
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('CDP connect timeout')), 8000)
      ws.onopen = () => { clearTimeout(t); resolve() }
      ws.onerror = (e) => { clearTimeout(t); reject(e) }
    })
    return new Cdp(ws)
  }
  constructor(ws) {
    this.ws = ws
    this.seq = 0
    this.pending = new Map()
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data)
      if (!msg.id || !this.pending.has(msg.id)) return
      const { resolve, reject } = this.pending.get(msg.id)
      this.pending.delete(msg.id)
      if (msg.error) reject(new Error(JSON.stringify(msg.error)))
      else resolve(msg.result)
    }
  }
  send(method, params = {}) {
    const id = ++this.seq
    this.ws.send(JSON.stringify({ id, method, params }))
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('CDP timeout: ' + method)) }, 20000)
      this.pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v) },
        reject: (e) => { clearTimeout(timer); reject(e) },
      })
    })
  }
  close() { try { this.ws.close() } catch { /* 已断开 */ } }
}

async function waitPort(profile, child) {
  const deadline = Date.now() + 15000
  const file = join(profile, 'DevToolsActivePort')
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error('Chrome 启动即退出，code=' + child.exitCode)
    const port = readDevToolsPort(file)
    if (port) return Number(port)
    await sleep(100)
  }
  throw new Error('等不到 DevToolsActivePort')
}

let server = null
let child = null
let profile = ''
try {
  if (!existsSync(DEMO)) throw new Error('docs/demo.html 不存在：先跑 node scripts/make-demo.mjs')
  mkdirSync(OUT, { recursive: true })
  const html = readFileSync(DEMO, 'utf8')

  server = createServer((req, res) => {
    const path = new URL(req.url, 'http://127.0.0.1').pathname
    if (path === '/demo.html' || path === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
      res.end(html)
      return
    }
    res.writeHead(404)
    res.end('not found')
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const base = 'http://127.0.0.1:' + server.address().port

  profile = mkdtempSync(join(tmpdir(), 'dd-shots-chrome-'))
  child = spawn(chrome, [
    '--headless=new', '--disable-gpu', '--disable-extensions', '--no-first-run',
    '--no-default-browser-check', '--hide-scrollbars', '--mute-audio',
    '--force-device-scale-factor=2',
    '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank',
  ], { stdio: 'ignore', windowsHide: true })
  const port = await waitPort(profile, child)
  const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()
  const browser = await Cdp.connect(version.webSocketDebuggerUrl)

  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' })
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  const info = targets.find((t) => t.id === targetId)
  if (!info) throw new Error('找不到 target')
  const cdp = await Cdp.connect(info.webSocketDebuggerUrl)
  await cdp.send('Page.enable')
  await cdp.send('Runtime.enable')
  await cdp.send('Network.enable')

  const evalJs = async (expression) => {
    const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails))
    return r.result && r.result.value
  }

  async function waitFor(label, expression, timeout = 10000) {
    const deadline = Date.now() + timeout
    let last
    while (Date.now() < deadline) {
      last = await evalJs(expression)
      if (last) return last
      await sleep(100)
    }
    throw new Error('等不到 ' + label + '（最后一次 ' + JSON.stringify(last) + '）')
  }

  const failures = []

  // 滚到某个元素，让它离 .dd-root 顶边 pad 像素。返回该区块的视口位置，供断言用。
  const scrollTo = async (selector, pad = 16, contains = '') => {
    const result = await evalJs(`(function () {
      var root = document.querySelector('.dd-root')
      if (!root) return JSON.stringify({ ok: false, why: 'no .dd-root' })
      var el = null
      if (${JSON.stringify(contains || '')}) {
        el = [].slice.call(document.querySelectorAll(${JSON.stringify(selector)})).filter(function (n) {
          return n.textContent.indexOf(${JSON.stringify(contains)}) >= 0
        })[0] || null
      } else {
        el = document.querySelector(${JSON.stringify(selector)})
      }
      if (!el) return JSON.stringify({ ok: false, why: 'not found ' + ${JSON.stringify(selector)} })
      root.scrollTop += el.getBoundingClientRect().top - root.getBoundingClientRect().top - ${pad}
      var r = el.getBoundingClientRect()
      var rootRect = root.getBoundingClientRect()
      return JSON.stringify({
        ok: true,
        top: Math.round(r.top), bottom: Math.round(r.bottom),
        rootTop: Math.round(rootRect.top), rootBottom: Math.round(rootRect.bottom),
        scrollTop: Math.round(root.scrollTop), scrollHeight: root.scrollHeight, clientHeight: root.clientHeight,
      })
    })()`)
    const parsed = JSON.parse(result)
    await sleep(250)
    return parsed
  }

  const auditJs = `JSON.stringify((function () {
    var root = document.querySelector('.dd-root')
    var imgs = [].slice.call(document.images)
    var broken = imgs.filter(function (i) { return !(i.complete && i.naturalWidth > 0) })
      .map(function (i) { return String(i.src).slice(0, 80) })
    var clipped = []
    if (root) {
      [].slice.call([root].concat([].slice.call(root.querySelectorAll('*')))).forEach(function (el) {
        var cs = getComputedStyle(el)
        if (cs.display === 'inline' || cs.display === 'contents') return
        if (el.clientWidth <= 0) return
        // 没有省略号样式的横向溢出 = 文字被切断，正是要抓的
        if (el.scrollWidth > el.clientWidth + 1) {
          clipped.push((el.className || el.tagName) + ' ' + el.clientWidth + '<' + el.scrollWidth)
        }
      })
    }
    // .dd-warn 同时是「未经证实」badge 的类名，截断提示要排除 badge 再找。
    var warn = document.querySelector('.dd-warn:not(.dd-badge)')
    var ideasHead = null
    ;[].slice.call(document.querySelectorAll('.dd-sec h4')).forEach(function (h) {
      if (h.textContent.indexOf('灵感') >= 0) ideasHead = h
    })
    var typeLine = null
    ;[].slice.call(document.querySelectorAll('.dd-line.dd-k')).forEach(function (p) {
      if (p.textContent.indexOf('类型分布') === 0) typeLine = p
    })
    function box(el) {
      if (!el) return null
      var r = el.getBoundingClientRect()
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }
    }
    return {
      docW: document.documentElement.scrollWidth,
      bodyW: document.body.scrollWidth,
      viewW: window.innerWidth,
      viewH: window.innerHeight,
      dpr: window.devicePixelRatio,
      imgs: imgs.length,
      broken: broken,
      clipped: clipped.slice(0, 8),
      registered: document.documentElement.getAttribute('data-daily-registered'),
      variant: document.documentElement.getAttribute('data-daily-variant'),
      error: (function () { var e = document.getElementById('demo-error'); return e && !e.hidden ? e.textContent.slice(0, 400) : '' })(),
      cards: document.querySelectorAll('.dd-card').length,
      improve: document.querySelectorAll('.dd-card.dd-improve').length,
      idea: document.querySelectorAll('.dd-card.dd-idea').length,
      unverified: [].slice.call(document.querySelectorAll('.dd-badge.dd-warn')).filter(function (b) {
        var r = b.getBoundingClientRect()
        return r.height > 0 && r.top >= 0 && r.bottom <= window.innerHeight
      }).length,
      title: (document.querySelector('.dd-title') || {}).textContent || '',
      sub: (document.querySelector('.dd-sub') || {}).textContent || '',
      ideasHead: box(ideasHead),
      typeLine: box(typeLine),
      warn: box(warn),
      warnVisible: !!warn && warn.getBoundingClientRect().top >= 0 && warn.getBoundingClientRect().bottom <= window.innerHeight,
      scroll: root ? { top: root.scrollTop, height: root.scrollHeight, client: root.clientHeight } : null,
    }
  })())`

  async function shot(name, { width, height, scheme = 'light', variant = '', scroll = null, expectCards = 13 } = {}) {
    await cdp.send('Emulation.setDeviceMetricsOverride',
      { width, height, deviceScaleFactor: 2, mobile: false })
    await cdp.send('Emulation.setEmulatedMedia',
      { features: [{ name: 'prefers-color-scheme', value: scheme }] })

    const url = base + '/demo.html?shot=' + name + '&theme=' + scheme + (variant ? '&variant=' + variant : '')
    await cdp.send('Page.navigate', { url })
    try {
      await waitFor('面板渲染出卡片', `document.querySelectorAll('.dd-card').length === ${expectCards} && !!document.querySelector('.dd-head .dd-title')`)
    } catch (error) {
      // 渲染没起来时，把页面自己报的错带出来，而不是只说「等不到」。
      const diag = await evalJs(`JSON.stringify({
        error: (document.getElementById('demo-error') || {}).textContent || '',
        hasRoot: !!document.querySelector('.dd-root'),
        cards: document.querySelectorAll('.dd-card').length,
        body: document.body ? document.body.innerHTML.slice(0, 500) : '',
      })`)
      throw new Error(error.message + '\n页面诊断：' + diag)
    }
    await sleep(250)

    let target = null
    if (scroll === 'ideas') target = await scrollTo('.dd-sec h4', 16, '灵感')
    if (scroll === 'warn') target = await scrollTo('.dd-warn:not(.dd-badge)', 48)
    if (scroll && target && !target.ok) failures.push(name + '：滚动目标找不到 ' + JSON.stringify(target))

    const audit = JSON.parse(await evalJs(auditJs))

    if (audit.error) failures.push(name + '：页面报错 ' + audit.error)
    if (audit.docW > audit.viewW + 1 || audit.bodyW > audit.viewW + 1) {
      failures.push(name + '：横向溢出 doc=' + audit.docW + ' body=' + audit.bodyW + ' view=' + audit.viewW)
    }
    if (audit.imgs > 0 && audit.broken.length) failures.push(name + '：破图 ' + audit.broken.join(' | '))
    if (audit.clipped.length) failures.push(name + '：文字被横向切断 ' + audit.clipped.join(' | '))
    if (audit.cards !== expectCards) failures.push(name + '：卡片数 ' + audit.cards + ' != ' + expectCards)
    if (!audit.registered) failures.push(name + '：conversation.view 没有注册成功')
    if (audit.dpr !== 2) failures.push(name + '：DPR=' + audit.dpr + '，要求 2')
    if (audit.title !== '日报') failures.push(name + '：标题不是「日报」')

    if (scroll === 'ideas') {
      // 「灵感」在文档末尾附近，800 高的视口滚到底也无法把它顶到最上面（还差约 180px），
      // 所以只要求它在首屏上半区，并且整段灵感 + 类型分布都在视口内。
      if (!audit.ideasHead || audit.ideasHead.top < 0 || audit.ideasHead.top > 240) {
        failures.push(name + '：「灵感」标题没到首屏上半区（' + JSON.stringify(audit.ideasHead) + '）')
      }
      if (!audit.typeLine || audit.typeLine.bottom > audit.viewH || audit.typeLine.top < 0) {
        failures.push(name + '：类型分布不在视口内（' + JSON.stringify(audit.typeLine) + '）')
      }
      if (audit.unverified < 1) failures.push(name + '：看不到「未经证实」标记')
      if (audit.idea !== 3) failures.push(name + '：灵感卡 ' + audit.idea + ' != 3')
    }
    if (scroll === 'warn' && !audit.warnVisible) {
      failures.push(name + '：截断提示不在视口内（' + JSON.stringify(audit.warn) + '）')
    }

    const png = await cdp.send('Page.captureScreenshot', { format: 'png' })
    const buf = Buffer.from(png.data, 'base64')
    const pngW = buf.readUInt32BE(16)
    const pngH = buf.readUInt32BE(20)
    if (pngW !== width * 2 || pngH !== height * 2) {
      failures.push(name + '：PNG ' + pngW + 'x' + pngH + ' != ' + width * 2 + 'x' + height * 2)
    }
    writeFileSync(join(OUT, name + '.png'), buf)
    console.log('  ' + name + '.png  ' + pngW + 'x' + pngH + '  ' + (buf.length / 1024).toFixed(1) + ' KB' +
      '  doc=' + audit.docW + '/' + audit.viewW + '  cards=' + audit.cards +
      '（改进 ' + audit.improve + ' / 灵感 ' + audit.idea + '）' +
      (audit.scroll ? '  scroll=' + Math.round(audit.scroll.top) + '/' + Math.round(audit.scroll.height - audit.scroll.client) : '') +
      (audit.warnVisible ? '  truncation-banner=visible' : '') +
      (audit.unverified ? '  unverified-visible=' + audit.unverified : ''))
  }

  console.log('生成 docs/screenshots/current/（真 Chrome headless，DPR2）：')
  await shot('panel-light', { width: 1280, height: 800, scheme: 'light' })
  await shot('panel-dark', { width: 1280, height: 800, scheme: 'dark' })
  await shot('panel-ideas', { width: 1280, height: 800, scheme: 'light', scroll: 'ideas' })
  await shot('phone-light', { width: 390, height: 844, scheme: 'light' })
  await shot('panel-truncated', { width: 1280, height: 800, scheme: 'light', variant: 'truncated', scroll: 'warn' })

  cdp.close()
  await browser.send('Target.closeTarget', { targetId }).catch(() => {})
  browser.close()

  if (failures.length) {
    console.error('\n截图自检失败：\n  ' + failures.join('\n  '))
    process.exitCode = 1
  } else {
    console.log('\n全部截图通过：无横向溢出、无破图、无文字截断，目标区块都在视口内。')
  }
} finally {
  if (child) { try { child.kill() } catch { /* 已退出 */ } }
  if (server) { try { server.close() } catch { /* 已关闭 */ } }
  if (profile) { try { rmSync(profile, { recursive: true, force: true }) } catch { /* 文件被占用就下次再删 */ } }
}
