/**
 * Records the README's demo GIF from the browser preview (a real
 * production build of the same app, playing the demo ride).
 *
 *   npm run media
 *
 * - Builds the app and serves it with `vite preview`.
 * - The map is the real Protomaps file, served by `vite preview` from
 *   dist/tiles/ (the build downloads it; see scripts/tiles/README.md).
 *
 * Writes docs/demo.gif. The screenshots in docs/screenshots/ are of the
 * Android app itself, taken on an emulator with `adb exec-out screencap`.
 */
import { execSync, spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import gifenc from 'gifenc'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'

const { GIFEncoder, quantize, applyPalette } = gifenc
const ROOT = fileURLToPath(new URL('..', import.meta.url))
const OUT = fileURLToPath(new URL('../docs/', import.meta.url))
const PORT = 4174
const BASE = `http://localhost:${PORT}`

async function settle(page, ms = 1500) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(ms)
}

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(BASE)
      if (res.ok) return
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error('preview server did not start')
}

async function demoGif(browser) {
  const width = 360
  const height = 720
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  })
  const page = await context.newPage()
  const gif = GIFEncoder()
  const frames = []
  const capture = async (delayMs, count = 1) => {
    for (let i = 0; i < count; i++) {
      frames.push({ png: await page.screenshot(), delayMs })
      if (count > 1) await page.waitForTimeout(delayMs)
    }
  }

  await page.goto(BASE)
  await settle(page)
  await capture(1200)
  await page.getByRole('button', { name: 'Set stop: Ayala' }).click()
  await settle(page, 1200)
  await capture(1200)
  await page.getByRole('button', { name: 'Start trip' }).click()
  await page.getByRole('slider', { name: 'Ride progress' }).fill('11700')
  await settle(page, 1500)
  // The ride: one frame every ~0.4 s until the alarm goes off.
  for (let i = 0; i < 40; i++) {
    await capture(400)
    await page.waitForTimeout(400)
    if (await page.getByRole('alertdialog').isVisible()) break
  }
  await page.waitForTimeout(500)
  await capture(2400)
  await page.getByRole('button', { name: "I'm getting off" }).click()
  await page.waitForTimeout(500)
  await capture(2400)
  await context.close()

  for (const { png, delayMs } of frames) {
    const { data } = PNG.sync.read(png)
    const palette = quantize(data, 256)
    gif.writeFrame(applyPalette(data, palette), width, height, {
      palette,
      delay: delayMs,
    })
  }
  gif.finish()
  await writeFile(`${OUT}demo.gif`, gif.bytes())
  return frames.length
}

await mkdir(OUT, { recursive: true })
execSync('npm run build', { cwd: ROOT, stdio: 'inherit' })
const server = spawn(
  'npx',
  ['vite', 'preview', '--port', String(PORT), '--strictPort'],
  {
    cwd: ROOT,
    stdio: 'ignore',
  },
)
// MapLibre draws with WebGL: allow headless Chromium's software renderer.
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader'],
})
try {
  await waitForServer()
  const count = await demoGif(browser)
  console.log(`✓ docs/demo.gif (${count} frames)`)
} finally {
  await browser.close()
  server.kill()
}
