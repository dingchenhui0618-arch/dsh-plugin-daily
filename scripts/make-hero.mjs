#!/usr/bin/env node
/**
 * README 头图：把两张真实截图（panel-light / phone-light）按固定版式排进
 * docs/assets/hero.html，再用真 Chrome 无头渲染成 docs/assets/hero.png。
 *
 * 为什么要这一步：头图里没有任何新画的界面，只有真实渲染的截图 + 留白与描边，
 * 所以它不引入「气氛图」。版式改动改 hero.html，不要在这里拼字符串。
 *
 * 渲染走 Chrome 的命令行截图（--headless=new --screenshot），不走 CDP：这里只需要
 * 一张整页图，不需要逐张断言——断言在上游的 scripts/make-shots.mjs 里，那一步已经
 * 保证过图本身没有溢出、没有破图。
 *
 * 用法：node scripts/make-shots.mjs && node scripts/make-hero.mjs
 * 产物：docs/assets/hero.png（2560×1664，DPR2）；有 ffmpeg 时同时写 hero.webp
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PAGE = join(ROOT, 'docs', 'assets', 'hero.html')
const OUT_PNG = join(ROOT, 'docs', 'assets', 'hero.png')
const OUT_WEBP = join(ROOT, 'docs', 'assets', 'hero.webp')

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Users\\123\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
]
const FFMPEG_CANDIDATES = [
  process.env.FFMPEG_PATH,
  'ffmpeg',
  'C:\\Users\\123\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.0.1-full_build\\bin\\ffmpeg.exe',
]

const chrome = CHROME_CANDIDATES.find((p) => p && (p === 'ffmpeg' || existsSync(p)))
if (!chrome || !existsSync(chrome)) {
  console.error('找不到 Chrome：设置 CHROME_PATH 后重试')
  process.exit(2)
}
if (!existsSync(PAGE)) {
  console.error('docs/assets/hero.html 不存在')
  process.exit(2)
}
for (const shot of ['panel-light.png', 'phone-light.png']) {
  if (!existsSync(join(ROOT, 'docs', 'screenshots', 'current', shot))) {
    console.error(`缺 docs/screenshots/current/${shot}：先跑 node scripts/make-shots.mjs`)
    process.exit(2)
  }
}

const profile = mkdtempSync(join(tmpdir(), 'dsh-daily-hero-'))
try {
  execFileSync(chrome, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--force-device-scale-factor=2',
    '--allow-file-access-from-files',
    '--virtual-time-budget=4000',
    '--window-size=1280,832',
    `--user-data-dir=${profile}`,
    `--screenshot=${OUT_PNG}`,
    `file:///${PAGE.replace(/\\/g, '/')}`,
  ], { stdio: 'inherit', timeout: 90000 })
} finally {
  rmSync(profile, { recursive: true, force: true })
}

if (!existsSync(OUT_PNG) || statSync(OUT_PNG).size < 20000) {
  console.error('Chrome 没有产出 hero.png（或文件过小），检查 --headless=new 是否可用')
  process.exit(1)
}
const pngBytes = statSync(OUT_PNG).size

// webp 只是让仓库和克隆体积小一点；没有 ffmpeg 不影响产图。
const ffmpeg = FFMPEG_CANDIDATES.find((p) => {
  if (!p) return false
  if (p === 'ffmpeg') {
    try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return true } catch { return false }
  }
  return existsSync(p)
})
if (ffmpeg) {
  try {
    // 必须 -frames:v 1：否则 ffmpeg 走 libwebp_anim 动画封装，单帧输入会直接报
    // 「Nothing was written into output file」（2026-11-27 实测）。
    execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', OUT_PNG, '-frames:v', '1', '-c:v', 'libwebp', '-q:v', '88', OUT_WEBP], { timeout: 60000 })
    console.log(`hero.png ${(pngBytes / 1024).toFixed(0)} KB → hero.webp ${(statSync(OUT_WEBP).size / 1024).toFixed(0)} KB`)
  } catch (e) {
    console.warn('ffmpeg 转 webp 失败（保留 png）：' + e.message)
    console.log(`hero.png ${(pngBytes / 1024).toFixed(0)} KB`)
  }
} else {
  console.log(`hero.png ${(pngBytes / 1024).toFixed(0)} KB（没找到 ffmpeg，未生成 webp）`)
}
