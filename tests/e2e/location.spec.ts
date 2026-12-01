import { expect, type Page, test } from '@playwright/test'

/**
 * The browser preview has no real GPS: location comes from the demo ride.
 * (Real GPS in the Android app is covered by unit tests with a fake plugin,
 * and by testing the APK on an emulator.)
 */
async function mockNetwork(page: Page) {
  await page.route('**/tiles/*.pmtiles', (route) => route.abort())
}

/** The distance readout as meters, e.g. "850 m" → 850, "1.2 km" → 1200. */
async function readDistanceM(page: Page): Promise<number> {
  const text = await page.getByTestId('distance-readout').innerText()
  const match = /([\d.]+)\s*(km|m)\b/.exec(text)
  if (!match) throw new Error(`No distance in "${text}"`)
  return Number(match[1]) * (match[2] === 'km' ? 1000 : 1)
}

test('the locate button shows where the demo rider is', async ({ page }) => {
  await mockNetwork(page)
  await page.goto('/')

  await page.getByRole('button', { name: 'Show my location' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.para-po-user-dot')).toBeVisible()
  // The accuracy halo is drawn on the canvas; the map flags it.
  await expect(page.getByTestId('map')).toHaveAttribute('data-accuracy', '1')
  await expect(
    page.getByRole('button', { name: 'Center on my location' }),
  ).toBeVisible()
})

test('demo ride moves the dot towards the stop', async ({ page }) => {
  await mockNetwork(page)
  await page.goto('/?sim=edsa&speed=50')

  await page.getByRole('button', { name: 'Set stop: Ayala' }).click()
  await page.getByRole('button', { name: 'Start trip' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.para-po-user-dot')).toBeVisible()

  const start = await readDistanceM(page)
  expect(start).toBeGreaterThan(10_000) // North Avenue is ~12 km from Ayala

  // At 50× (550 m per second) the gap closes quickly.
  await expect
    .poll(() => readDistanceM(page), { timeout: 8000 })
    .toBeLessThan(start - 1500)

  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible()
})
