import { expect, test } from '@playwright/test'

/**
 * Para Po used to be an installable PWA with a caching service worker at
 * /sw.js. The production build now ships a worker at the same address that
 * unregisters itself and deletes the caches, so old installs load the
 * current site. Runs against `vite preview` (a production build).
 */
test('an old PWA install cleans itself up', async ({ page }) => {
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.abort(),
  )
  await page.goto('/')

  // Pretend to be an old install: a precache, and the worker registered.
  await page.evaluate(async () => {
    const cache = await caches.open('workbox-precache-v2-old')
    await cache.put('/stale.html', new Response('stale'))
    await navigator.serviceWorker.register('/sw.js')
  })

  // On activation it unregisters, reloads the page, and clears the caches.
  await expect
    .poll(
      () =>
        page.evaluate(async () => ({
          registrations: (await navigator.serviceWorker.getRegistrations())
            .length,
          caches: (await caches.keys()).length,
        })),
      { timeout: 10_000 },
    )
    .toEqual({ registrations: 0, caches: 0 })
  await expect(page.getByRole('button', { name: 'Start trip' })).toBeVisible()
})
