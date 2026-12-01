import { expect, type Page, test } from '@playwright/test'

/** Real audio and the real demo ride; only the network is stubbed. */
async function prepare(page: Page) {
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.abort(),
  )
}

/** Sets Ayala as the stop, starts the trip, and jumps to ~1 km before it. */
async function rideToAyala(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Set stop: Ayala' }).click()
  await page.getByRole('button', { name: 'Start trip' }).click()
  await expect(page.getByRole('button', { name: 'End trip' })).toBeVisible()
  // Then ride in at 10× (110 m per second).
  await page.getByRole('slider', { name: 'Ride progress' }).fill('12000')
}

test('demo ride: the alarm rings by itself at Ayala', async ({ page }) => {
  await prepare(page)
  await rideToAyala(page)

  // Follow mode: the map moves with the ride, so the dot stays on screen.
  const map = page.locator('.leaflet-container')
  const dot = page.locator('.para-po-user-dot')
  await expect
    .poll(async () => {
      const [m, d] = await Promise.all([map.boundingBox(), dot.boundingBox()])
      if (!m || !d) return false
      return (
        d.x >= m.x &&
        d.x + d.width <= m.x + m.width &&
        d.y >= m.y &&
        d.y + d.height <= m.y + m.height
      )
    })
    .toBe(true)
  // During a trip the card is just the distance and End trip.
  await expect(page.getByTestId('distance-readout')).toContainText('to go')
  await expect(page.getByRole('searchbox')).toHaveCount(0)
  await expect(
    page.getByRole('group', { name: 'Alert me within' }),
  ).toHaveCount(0)

  const alarm = page.getByRole('alertdialog', { name: 'Para po!' })
  await expect(alarm).toBeVisible({ timeout: 20_000 })
  await expect(alarm).toContainText("You're near your stop.")
  await expect(alarm).toContainText(/Ayala · \d+ m away/)

  await alarm.getByRole('button', { name: "I'm getting off" }).click()
  await expect(alarm).toHaveCount(0)
  await expect(page.getByText('Ingat! Safe travels.')).toBeVisible()

  await page.getByRole('button', { name: 'Plan another trip' }).click()
  await expect(
    page.getByRole('heading', { name: 'Where are you getting off?' }),
  ).toBeVisible()
})

test('snooze, then End trip: it stays quiet', async ({ page }) => {
  await prepare(page)
  await rideToAyala(page)

  const alarm = page.getByRole('alertdialog', { name: 'Para po!' })
  await expect(alarm).toBeVisible({ timeout: 20_000 })
  await alarm.getByRole('button', { name: 'Snooze 1 min' }).click()
  await expect(
    page.getByText(/Snoozed\. Ringing again in \d+ s\./),
  ).toBeVisible()

  await page.getByRole('button', { name: 'End trip' }).click()
  await expect(page.getByText(/Snoozed/)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Start trip' })).toBeEnabled()
})
