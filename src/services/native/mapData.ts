import { registerPlugin } from '@capacitor/core'
import { FetchSource, type RangeResponse, type Source } from 'pmtiles'

/** The offline map's reader in the APK (android/app/.../MapDataPlugin.java). */
export type MapDataPlugin = {
  info(): Promise<{ available: boolean; bytes: number }>
  /** Up to `length` bytes from `offset`, base64 (shorter at the file's end). */
  read(options: { offset: number; length: number }): Promise<{ data: string }>
}

export const MapData = registerPlugin<MapDataPlugin>('MapData')

/** What the map style calls the built-in map file (pmtiles://<key>). */
export const OFFLINE_MAP_KEY = 'app/mega-manila.pmtiles'

export function base64ToBytes(base64: string): ArrayBuffer {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes.buffer
}

/**
 * The street map inside the app: read from the map file built into the APK,
 * so it works with no data. An APK built without the file (CI can skip the
 * download) streams the same file from `fallbackUrl` instead.
 */
export class AppMapSource implements Source {
  private fallback?: Promise<Source | null>
  private readonly plugin: MapDataPlugin
  private readonly fallbackUrl: string

  constructor(plugin: MapDataPlugin, fallbackUrl: string) {
    this.plugin = plugin
    this.fallbackUrl = fallbackUrl
  }

  getKey(): string {
    return OFFLINE_MAP_KEY
  }

  /** Null while the built-in file is there; the streaming source otherwise. */
  private streaming(): Promise<Source | null> {
    this.fallback ??= this.plugin.info().then(
      ({ available }) => (available ? null : new FetchSource(this.fallbackUrl)),
      () => new FetchSource(this.fallbackUrl),
    )
    return this.fallback
  }

  async getBytes(
    offset: number,
    length: number,
    signal?: AbortSignal,
    etag?: string,
  ): Promise<RangeResponse> {
    const stream = await this.streaming()
    if (stream) return stream.getBytes(offset, length, signal, etag)
    const { data } = await this.plugin.read({ offset, length })
    return { data: base64ToBytes(data) }
  }
}
