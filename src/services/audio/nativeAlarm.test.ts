import { describe, expect, it, vi } from 'vitest'
import type { ParaPoPlugin } from '../native/paraPo'
import { createFakeAudio } from '../../test/fakeAlarm'
import { createNativeAlarm } from './nativeAlarm'

function setup({ failStart = false } = {}) {
  const plugin = {
    requestNotifications: vi.fn(),
    status: vi.fn(),
    openAppSettings: vi.fn(),
    openFullScreenIntentSettings: vi.fn(),
    startAlarm: vi.fn(async () => {
      if (failStart) throw new Error('no sound')
    }),
    stopAlarm: vi.fn(async () => {}),
    armTrip: vi.fn(),
    disarmTrip: vi.fn(),
    addListener: vi.fn(),
  } satisfies ParaPoPlugin
  const web = createFakeAudio()
  const native = createNativeAlarm(plugin, web.audio)
  return { plugin, web: web.audio, ...native }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('createNativeAlarm', () => {
  it('rings real alarms natively, with the notification text', () => {
    const { plugin, audio, web } = setup()
    audio.play('bell', {
      loop: true,
      crescendo: true,
      notification: {
        title: 'Gising!',
        body: 'You may have just passed your stop.',
      },
    })
    expect(plugin.startAlarm).toHaveBeenCalledWith({
      ringtone: 'bell',
      crescendo: true,
      title: 'Gising!',
      body: 'You may have just passed your stop.',
    })
    expect(web.play).not.toHaveBeenCalled()
    expect(audio.isPlaying()).toBe(true)
  })

  it('uses default wording when none is given', () => {
    const { plugin, audio } = setup()
    audio.play('jeepney')
    expect(plugin.startAlarm).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Gising!', crescendo: false }),
    )
  })

  it('plays one-shot previews with Web Audio', () => {
    const { plugin, audio, web } = setup()
    audio.play('chime', { loop: false })
    expect(web.play).toHaveBeenCalledWith('chime', { loop: false })
    expect(plugin.startAlarm).not.toHaveBeenCalled()
  })

  it('stops the native alarm (and only calls it when ringing)', () => {
    const { plugin, audio, web } = setup()
    audio.stop()
    expect(plugin.stopAlarm).not.toHaveBeenCalled()
    audio.play('bell')
    audio.stop()
    expect(plugin.stopAlarm).toHaveBeenCalledTimes(1)
    expect(web.stop).toHaveBeenCalled()
    expect(audio.isPlaying()).toBe(false)
  })

  it('falls back to Web Audio if the native sound fails', async () => {
    const { audio, web } = setup({ failStart: true })
    audio.play('bell', { loop: true })
    await flush()
    expect(web.play).toHaveBeenCalledWith('bell', { loop: true })
  })

  it('does not fall back if the alarm was already stopped', async () => {
    const { audio, web } = setup({ failStart: true })
    audio.play('bell', { loop: true })
    audio.stop()
    await flush()
    expect(web.play).not.toHaveBeenCalled()
  })

  it('unlocks Web Audio for previews, and leaves vibration to the plugin', async () => {
    const { audio, web, vibration } = setup()
    await audio.unlock()
    expect(web.unlock).toHaveBeenCalled()
    expect(audio.supported).toBe(true)
    expect(() => {
      vibration.start()
      vibration.stop()
    }).not.toThrow()
    expect(vibration.supported).toBe(true)
  })
})
