import { vi } from 'vitest'
import type { NativeStatus, ParaPoPlugin } from '../services/native/paraPo'

export const ALL_GOOD_STATUS: NativeStatus = {
  notificationsGranted: true,
  batteryUnrestricted: true,
  fullScreenIntentAllowed: true,
  offlineMap: true,
  sdk: 35,
  release: '15',
  manufacturer: 'samsung',
  model: 'SM-A556E',
}

/** Para Po's Android plugin, faked: every permission granted by default. */
export function createFakeNativeApi(status: Partial<NativeStatus> = {}) {
  return {
    requestNotifications: vi.fn(async () => ({ granted: true })),
    status: vi.fn(async () => ({ ...ALL_GOOD_STATUS, ...status })),
    openAppSettings: vi.fn(async () => {}),
    startAlarm: vi.fn(async () => {}),
    stopAlarm: vi.fn(async () => {}),
    openFullScreenIntentSettings: vi.fn(async () => {}),
  } satisfies ParaPoPlugin
}
