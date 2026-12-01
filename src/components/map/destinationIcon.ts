import { copy } from '../../content/copy'

/**
 * The stop pin: amber (the one accent colour) with a near-black bell and a
 * white outline, so it stands out on the grey map in light and dark mode.
 * Its tip is at the bottom centre, where the stop is.
 */
const pinSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="36" height="48" viewBox="0 0 36 48" aria-hidden="true">
  <path d="M18 1C8.6 1 1 8.5 1 17.8 1 30.4 18 47 18 47s17-16.6 17-29.2C35 8.5 27.4 1 18 1z"
        fill="#FFB703" stroke="#ffffff" stroke-width="2"/>
  <path d="M18 8.6c-.9 0-1.6.7-1.6 1.6v.5c-3.2.7-5.4 3.5-5.4 6.8v3.8l-1.8 2.2v1h17.6v-1L25 21.3v-3.8c0-3.3-2.2-6.1-5.4-6.8v-.5c0-.9-.7-1.6-1.6-1.6z"
        fill="#111111"/>
  <circle cx="18" cy="26.6" r="1.9" fill="#111111"/>
</svg>`

/** The pin's element, for a MapLibre marker anchored at its bottom. */
export function createPinElement(): HTMLElement {
  const el = document.createElement('div')
  el.className = 'para-po-pin'
  el.innerHTML = pinSvg
  el.title = copy.map.destinationMarker
  el.setAttribute('role', 'img')
  el.setAttribute('aria-label', copy.map.destinationMarker)
  return el
}

/** The familiar blue "you are here" dot (styled in index.css). */
export function createUserDotElement(): HTMLElement {
  const el = document.createElement('div')
  el.className = 'para-po-user-dot'
  el.setAttribute('aria-hidden', 'true')
  return el
}
