/**
 * The Para Po bell-pin artwork, shared by the web and Android icon scripts.
 * The artwork, on a 64×64 canvas. (public/favicon.svg uses the same paths.)
 */
export const YELLOW = '#FFB703'
export const NAVY = '#0B3C5D'

const PIN =
  'M32 8c-9.9 0-18 8-18 17.8C14 39 32 56 32 56s18-17 18-30.2C50 16 41.9 8 32 8z'
const BELL =
  'M32 15.2c-1 0-1.8.8-1.8 1.8v.6c-3.7.8-6.2 4-6.2 7.8v4.3l-2 2.5v1.2h20v-1.2l-2-2.5v-4.3c0-3.8-2.5-7-6.2-7.8V17c0-1-.8-1.8-1.8-1.8z'
const WAVES = 'M10.5 19.5q-4 6.5 0 13M53.5 19.5q4 6.5 0 13'

export const ARTWORK = `
  <path d="${PIN}" fill="${NAVY}"/>
  <path d="${BELL}" fill="${YELLOW}"/>
  <circle cx="32" cy="35.6" r="2.2" fill="${YELLOW}"/>
  <path d="${WAVES}" stroke="${NAVY}" stroke-width="3" stroke-linecap="round" fill="none"/>`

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
 * it). The pin is white with the bell cut out.
 */
export function notificationSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <defs><mask id="m"><rect width="64" height="64" fill="white"/>
      <path d="${BELL}" fill="black"/><circle cx="32" cy="35.6" r="2.2" fill="black"/>
    </mask></defs>
    <g transform="translate(32 32) scale(1.15) translate(-32 -32)">
      <path d="${PIN}" fill="white" mask="url(#m)"/>
    </g>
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
