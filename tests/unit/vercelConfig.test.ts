// @vitest-environment node
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { pathToRegexp } from 'path-to-regexp'
import { describe, expect, it } from 'vitest'

/**
 * Vercel rejects the whole deployment if any `source` in vercel.json isn't
 * valid path-to-regexp (v6), and the failure only shows up after pushing.
 * (It happened once: a nested capture group in a header source.)
 */
const config = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../vercel.json', import.meta.url)),
    'utf8',
  ),
) as {
  headers?: Array<{
    source: string
    headers: Array<{ key: string; value: string }>
  }>
}

const sources = (config.headers ?? []).map((h) => h.source)

/** The headers Vercel sends for a path (later rules win, like Vercel). */
function headersFor(path: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const rule of config.headers ?? []) {
    if (!pathToRegexp(rule.source).test(path)) continue
    for (const { key, value } of rule.headers) out[key.toLowerCase()] = value
  }
  return out
}

describe('vercel.json', () => {
  it.each(sources)('route source %s is valid for Vercel', (source) => {
    expect(() => pathToRegexp(source)).not.toThrow()
  })

  it.each([
    // Never cached, so old PWA installs pick up the self-destroying worker.
    ['/sw.js', true],
    ['/assets/index-abc123.js', true],
    ['/tiles/mega-manila.pmtiles', true],
    ['/map/fonts/Noto Sans Regular/0-255.pbf', true],
    ['/index.html', false],
  ])('%s gets a cache header rule: %s', (path, expected) => {
    const matched = sources.some((source) => pathToRegexp(source).test(path))
    expect(matched).toBe(expected)
  })

  it('lets the Android app (another origin) read the map data in pieces', () => {
    const headers = headersFor('/tiles/mega-manila.pmtiles')
    expect(headers['access-control-allow-origin']).toBe('*')
    expect(headers['access-control-allow-headers']).toMatch(/\bRange\b/)
    expect(headers['access-control-expose-headers']).toMatch(/Content-Range/)
    expect(headers['access-control-expose-headers']).toMatch(/ETag/)
    // Short cache: refreshing the map replaces the file at the same path.
    expect(headers['cache-control']).not.toMatch(/immutable/)
  })
})
