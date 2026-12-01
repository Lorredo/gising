import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
const { version } = JSON.parse(readFileSync('./package.json', 'utf8')) as {
  version: string
}

export default defineConfig(({ mode }) => ({
  define: {
    // Shown in the diagnostics panel.
    __APP_VERSION__: JSON.stringify(version),
  },
  plugins: [
    react(),
    tailwindcss(),
    // Para Po used to be an installable PWA. It's an Android app now, and
    // the website is only a preview. This ships a service worker that
    // unregisters itself and deletes its caches, so phones that installed
    // the old PWA load the current site instead of a stale cached copy.
    // (Remove once old installs have had time to pick it up.)
    VitePWA({
      disable: mode === 'android',
      selfDestroying: true,
      injectRegister: false,
      manifest: false,
    }),
  ],
  build: {
    // The map library is most of the download and changes rarely: its own
    // chunk stays cached across app updates.
    chunkSizeWarningLimit: 1100,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'map',
              test: /node_modules[\\/](maplibre-gl|pmtiles|@protomaps)[\\/]/,
            },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // tests/unit: checks on project config that run in plain Node.
    include: ['src/**/*.test.{ts,tsx}', 'tests/unit/**/*.test.ts'],
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx'],
      thresholds: {
        // The geometry and "when to ring" logic must stay fully tested.
        'src/lib/geo/**/*.ts': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100,
        },
      },
    },
  },
}))
