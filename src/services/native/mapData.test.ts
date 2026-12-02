import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  AppMapSource,
  type MapDataPlugin,
  OFFLINE_MAP_KEY,
  base64ToBytes,
} from './mapData'

const FILE = new Uint8Array([
  0x50, 0x4d, 0x54, 0x69, 0x6c, 0x65, 0x73, 3, 0, 255,
])
const URL = 'https://para-po-alpha.vercel.app/tiles/mega-manila.pmtiles'

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))

/** The APK's map reader, faked over FILE (or with no file at all). */
function fakePlugin({ available = true, infoFails = false } = {}) {
  return {
    info: vi.fn(async () => {
      if (infoFails) throw new Error('"MapData" plugin is not implemented')
      return { available, bytes: available ? FILE.length : 0 }
    }),
    read: vi.fn(async ({ offset, length }) => ({
      data: toBase64(FILE.slice(offset, offset + length)),
    })),
  } satisfies MapDataPlugin
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('base64ToBytes', () => {
  it('decodes every byte value', () => {
    const all = Uint8Array.from({ length: 256 }, (_, i) => i)
    expect(new Uint8Array(base64ToBytes(toBase64(all)))).toEqual(all)
  })

  it('decodes nothing to an empty buffer', () => {
    expect(base64ToBytes('').byteLength).toBe(0)
  })
})

describe('AppMapSource', () => {
  it('reads the map built into the APK, without the network', async () => {
    const plugin = fakePlugin()
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    const source = new AppMapSource(plugin, URL)

    const { data } = await source.getBytes(2, 5)

    expect(new Uint8Array(data)).toEqual(FILE.slice(2, 7))
    expect(plugin.read).toHaveBeenCalledWith({ offset: 2, length: 5 })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('asks once whether the APK has the map', async () => {
    const plugin = fakePlugin()
    const source = new AppMapSource(plugin, URL)
    await Promise.all([source.getBytes(0, 4), source.getBytes(4, 4)])
    await source.getBytes(8, 2)
    expect(plugin.info).toHaveBeenCalledTimes(1)
    expect(plugin.read).toHaveBeenCalledTimes(3)
  })

  it.each([
    ['the APK was built without it', { available: false }],
    ['the reader is missing', { infoFails: true }],
  ])('streams the map from the website when %s', async (_, options) => {
    const plugin = fakePlugin(options)
    const fetch = vi.fn(
      async () =>
        new Response(FILE.slice(0, 4), {
          status: 206,
          headers: { 'Content-Length': '4' },
        }),
    )
    vi.stubGlobal('fetch', fetch)
    const source = new AppMapSource(plugin, URL)

    const { data } = await source.getBytes(0, 4)

    expect(new Uint8Array(data)).toEqual(FILE.slice(0, 4))
    expect(plugin.read).not.toHaveBeenCalled()
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(URL)
    expect(new Headers(init.headers).get('range')).toBe('bytes=0-3')
  })

  it('is the file the map style points at', () => {
    expect(new AppMapSource(fakePlugin(), URL).getKey()).toBe(OFFLINE_MAP_KEY)
  })
})
