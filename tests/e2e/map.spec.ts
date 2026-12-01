import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  // Tests never download the map file: the map draws without it.
  await page.route('**/tiles/*.pmtiles', (route) => route.abort())
  await page.goto('/')
})

test('shows the map with Protomaps and OpenStreetMap attribution', async ({
  page,
}) => {
  await expect(page.locator('[data-testid=map]')).toBeVisible()
  await expect(page.getByRole('link', { name: 'OpenStreetMap' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Protomaps' })).toBeVisible()
})

test('tap sets the stop, the chips resize the circle, clear removes it', async ({
  page,
}) => {
  const map = page.locator('[data-testid=map]')
  const pin = page.locator('.para-po-pin')
  // The circle is drawn on the map's canvas; the map reports its size.
  const circleWidth = async () =>
    2 * Number((await map.getAttribute('data-radius-px')) ?? 0)

  // Tap positions relative to the map's real size, so layout changes
  // elsewhere can't push them onto the panel.
  const box = (await map.boundingBox())!
  const at = (fx: number, fy: number) => ({
    position: { x: box.width * fx, y: box.height * fy },
  })

  await expect(pin).toHaveCount(0)
  await map.click(at(0.35, 0.5))

  await expect(pin).toBeVisible()
  await expect(map).toHaveAttribute('data-radius-px', /\d+/)
  await expect(page.getByRole('heading', { name: 'Dropped pin' })).toBeVisible()

  const before = await circleWidth()
  await page.getByRole('button', { name: '1 km' }).click()
  await expect(page.getByRole('button', { name: '1 km' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect.poll(circleWidth).toBeGreaterThan(before * 3)

  // Tapping somewhere else moves the pin rather than adding a second one.
  await map.click(at(0.65, 0.45))
  await expect(pin).toHaveCount(1)

  await page.getByRole('button', { name: 'Clear stop' }).click()
  await expect(pin).toHaveCount(0)
  await expect(map).not.toHaveAttribute('data-radius-px')
})

test('uses the brand font', async ({ page }) => {
  const fontFamily = await page.evaluate(
    () => getComputedStyle(document.body).fontFamily,
  )
  expect(fontFamily).toContain('Plus Jakarta Sans Variable')
  await expect
    .poll(() =>
      page.evaluate(() =>
        document.fonts.check('16px "Plus Jakarta Sans Variable"'),
      ),
    )
    .toBe(true)
})

test('loads without console errors', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await expect(page.getByRole('searchbox')).toBeVisible()
  await page.waitForTimeout(1000)
  // The map file request is aborted on purpose in these tests; ignore that.
  expect(errors.filter((e) => !e.includes('ERR_FAILED'))).toEqual([])
})
