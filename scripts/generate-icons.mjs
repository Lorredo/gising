/**
 * Renders the Para Po logo to every icon the web app and the Android app
 * need. Uses Playwright's Chromium (already a dev dependency).
 *
 *   npm run icons
 *
 * Outputs are committed; re-run only when the logo changes.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import {
  iconSvg,
  notificationSvg,
  renderHtml,
  renderSvg,
  splashHtml,
} from './icon-art.mjs'

// fileURLToPath, not URL.pathname: the project folder name has a space in it.
const path = (relative) =>
  fileURLToPath(new URL(`../${relative}`, import.meta.url))
const RES = 'android/app/src/main/res'

/** Android density buckets and their scale from mdpi. */
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }

const browser = await chromium.launch()
const done = []
try {
  // --- Web -----------------------------------------------------------------
  await writeFile(
    path('public/favicon.svg'),
    iconSvg({ background: 'rounded', scale: 1 })
      .replace('<svg ', '<svg width="64" height="64" ')
      .replace(/\n\s*/g, '') + '\n',
  )
  done.push('public/favicon.svg')
  await mkdir(path('public/icons'), { recursive: true })
  const web = [
    ['icon-192.png', 192, { background: 'rounded', scale: 1 }],
    ['icon-512.png', 512, { background: 'rounded', scale: 1 }],
    // Maskable: full bleed; Android may crop to an 80% circle.
    ['maskable-512.png', 512, { background: 'square', scale: 0.78 }],
    // Apple touch icon: no transparency (iOS rounds the corners itself).
    ['apple-touch-icon-180.png', 180, { background: 'square', scale: 0.86 }],
  ]
  for (const [file, size, opts] of web) {
    await renderSvg(browser, iconSvg(opts), size, path(`public/icons/${file}`))
    done.push(`public/icons/${file}`)
  }

  // --- Android launcher icons ------------------------------------------------
  for (const [density, k] of Object.entries(DENSITIES)) {
    const dir = path(`${RES}/mipmap-${density}`)
    await mkdir(dir, { recursive: true })
    // Legacy icons (Android 7 and older).
    await renderSvg(
      browser,
      iconSvg({ background: 'rounded', scale: 1 }),
      48 * k,
      `${dir}/ic_launcher.png`,
    )
    await renderSvg(
      browser,
      iconSvg({ background: 'circle', scale: 0.82 }),
      48 * k,
      `${dir}/ic_launcher_round.png`,
    )
    // Adaptive foreground (Android 8+): 108dp canvas, only the middle 66dp is
    // guaranteed visible (a 33dp radius), so the artwork is shrunk to fit.
    // The yellow comes from @color/ic_launcher_background.
    await renderSvg(
      browser,
      iconSvg({ background: 'none', scale: 0.74 }),
      108 * k,
      `${dir}/ic_launcher_foreground.png`,
    )
  }
  done.push(`${RES}/mipmap-*/ic_launcher{,_round,_foreground}.png`)

  // --- Android status-bar (notification) icon: 24dp, white on transparent ---
  for (const [density, k] of Object.entries(DENSITIES)) {
    const dir = path(`${RES}/drawable-${density}`)
    await mkdir(dir, { recursive: true })
    await renderSvg(
      browser,
      notificationSvg(),
      24 * k,
      `${dir}/ic_stat_parapo.png`,
    )
  }
  done.push(`${RES}/drawable-*/ic_stat_parapo.png`)

  // --- Android splash ----------------------------------------------------------
  const splashes = [
    ['drawable', 480, 320],
    ['drawable-land-mdpi', 480, 320],
    ['drawable-land-hdpi', 800, 480],
    ['drawable-land-xhdpi', 1280, 720],
    ['drawable-land-xxhdpi', 1600, 960],
    ['drawable-land-xxxhdpi', 1920, 1280],
    ['drawable-port-mdpi', 320, 480],
    ['drawable-port-hdpi', 480, 800],
    ['drawable-port-xhdpi', 720, 1280],
    ['drawable-port-xxhdpi', 960, 1600],
    ['drawable-port-xxxhdpi', 1280, 1920],
  ]
  // Light, plus a dark version for when the phone is in dark mode.
  for (const [base, w, h] of splashes) {
    for (const theme of ['light', 'dark']) {
      // Android's qualifier order: orientation, then night, then density.
      const dir =
        theme === 'light'
          ? base
          : base.replace(/^drawable(-land|-port)?/, 'drawable$1-night')
      await mkdir(path(`${RES}/${dir}`), { recursive: true })
      await renderHtml(
        browser,
        splashHtml(w, h, theme),
        w,
        h,
        path(`${RES}/${dir}/splash.png`),
      )
    }
  }
  done.push(`${RES}/drawable*/splash.png (light and night)`)
} finally {
  await browser.close()
}
for (const line of done) console.log(`✓ ${line}`)
