/**
 * The Para Po logo, the "arrival ring": your ride's line reaching the amber
 * alert circle around your stop. Drawn on a 64×64 canvas; everything stays
 * within about 26 units of the centre so circle masks don't clip it.
 * (public/favicon.svg is written from this by `npm run icons`.)
 */
export const YELLOW = '#FFB703'
export const INK = '#111111' // --color-on-accent in src/index.css

const RING = { cx: 36, cy: 28, r: 14 }
const ROUTE = `M15 48C18 38.5 25 31.5 ${RING.cx} ${RING.cy}`

/** The artwork in one colour (ink on the amber tile, white for Android). */
function art(color, weight = 0) {
  return `
  <path d="${ROUTE}" stroke="${color}" stroke-width="${5.5 + weight}" stroke-linecap="round" fill="none"/>
  <circle cx="${RING.cx}" cy="${RING.cy}" r="${RING.r}" stroke="${color}" stroke-width="${5 + weight}" fill="none"/>
  <circle cx="${RING.cx}" cy="${RING.cy}" r="${5.5 + weight / 2}" fill="${color}"/>`
}

export const ARTWORK = art(INK)

/**
 * @param {object} o
 * @param {'rounded' | 'square' | 'circle' | 'none'} o.background
 * @param {number} o.scale  Artwork scale around the centre.
 */
export function iconSvg({ background, scale }) {
  const bg = {
    rounded: `<rect width="64" height="64" rx="14" fill="${YELLOW}"/>`,
    square: `<rect width="64" height="64" fill="${YELLOW}"/>`,
    circle: `<circle cx="32" cy="32" r="32" fill="${YELLOW}"/>`,
    none: '',
  }[background]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    ${bg}
    <g transform="translate(32 32) scale(${scale}) translate(-32 -32)">${ARTWORK}</g>
  </svg>`
}

/**
 * Android status-bar icon: one flat colour on transparent (Android tints
 * it), drawn a little bolder so it holds up at 24 dp.
 */
export function notificationSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <g transform="translate(32 32) scale(1.15) translate(-32 -32)">${art('white', 0.6)}</g>
  </svg>`
}

/** The app's background colours (the `canvas` token in src/index.css). */
export const CANVAS = { light: '#FFFFFF', dark: '#161618' }

/** Splash: the rounded icon centred on the app background, light or dark. */
export function splashHtml(width, height, theme = 'light') {
  const size = Math.round(Math.min(width, height) * 0.32)
  return `<html><body style="margin:0;width:${width}px;height:${height}px;background:${CANVAS[theme]};display:flex;align-items:center;justify-content:center">
    <div style="width:${size}px;height:${size}px">${iconSvg({ background: 'rounded', scale: 1 }).replace('<svg ', `<svg width="${size}" height="${size}" `)}</div>
  </body></html>`
}

/** Renders an SVG string to a PNG file of the given size. */
export async function renderSvg(browser, svg, size, path) {
  const page = await browser.newPage({
    viewport: { width: size, height: size },
  })
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${svg.replace(
      '<svg ',
      `<svg width="${size}" height="${size}" `,
    )}</body></html>`,
  )
  await page.screenshot({ path, omitBackground: true })
  await page.close()
}

/** Renders full-page HTML (e.g. a splash) to a PNG of the given size. */
export async function renderHtml(browser, html, width, height, path) {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.setContent(html)
  await page.screenshot({ path })
  await page.close()
}
