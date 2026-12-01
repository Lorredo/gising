import type { ParaPoPlugin } from '../native/paraPo'
import type { Vibration } from '../vibration'
import type { AlarmAudio, PlayOptions } from './alarmAudio'

/**
 * The Android app's alarm. Real alarms (and Test alarm) go to the native
 * plugin, which rings at alarm volume (even in silent mode), vibrates, and
 * wakes the screen over the lock screen. A one-shot Preview still uses Web
 * Audio, since the app is open on screen anyway.
 */
export function createNativeAlarm(
  plugin: ParaPoPlugin,
  web: AlarmAudio,
): { audio: AlarmAudio; vibration: Vibration } {
  let ringing = false

  const audio: AlarmAudio = {
    supported: true,
    unlock: () => web.unlock(),
    play(id, options: PlayOptions = {}) {
      const { loop = true, crescendo = false, notification } = options
      if (!loop) {
        web.play(id, options)
        return
      }
      web.stop()
      ringing = true
      void plugin
        .startAlarm({
          ringtone: id,
          crescendo,
          title: notification?.title ?? 'Para po!',
          body: notification?.body ?? "You're near your stop.",
        })
        .catch(() => {
          // The native sound failed: fall back to Web Audio rather than silence.
          if (ringing) web.play(id, options)
        })
    },
    stop() {
      web.stop()
      if (!ringing) return
      ringing = false
      void plugin.stopAlarm().catch(() => {})
    },
    isPlaying: () => ringing || web.isPlaying(),
  }

  // The plugin vibrates together with the sound.
  const vibration: Vibration = {
    supported: true,
    start: () => {},
    stop: () => {},
  }

  return { audio, vibration }
}
