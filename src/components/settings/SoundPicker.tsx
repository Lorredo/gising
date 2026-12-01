import { Check, Volume2 } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { copy } from '../../content/copy'
import type { AlarmAudio } from '../../services/audio/alarmAudio'
import { RINGTONE_IDS, type RingtoneId } from '../../services/audio/ringtones'
import { FOCUS_RING } from '../ui/focus'

type SoundPickerProps = {
  audio: AlarmAudio
  ringtoneId: RingtoneId
  onRingtoneChange: (id: RingtoneId) => void
}

/** Pick the alarm sound; choosing one plays it once so you can hear it. */
export function SoundPicker({
  audio,
  ringtoneId,
  onRingtoneChange,
}: SoundPickerProps) {
  const labelId = useId()
  const hintId = useId()
  const [playing, setPlaying] = useState<RingtoneId | null>(null)

  // Stop a preview if the picker goes away mid-sound.
  useEffect(
    () => () => {
      if (playing) audio.stop()
    },
    [audio, playing],
  )

  function choose(id: RingtoneId) {
    onRingtoneChange(id)
    if (!audio.supported) return
    // This tap is also what lets the browser play the alarm later.
    void audio.unlock()
    audio.stop()
    audio.play(id, { loop: false, onEnded: () => setPlaying(null) })
    setPlaying(id)
  }

  return (
    <div className="py-1">
      <p id={labelId} className="px-4 pt-2 pb-1 font-medium text-fg">
        {copy.sound.label}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-describedby={hintId}
      >
        {RINGTONE_IDS.map((id) => {
          const selected = id === ringtoneId
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => choose(id)}
              className={`flex min-h-12 w-full items-center gap-3 px-4 text-left active:bg-line ${FOCUS_RING} focus-visible:ring-inset focus-visible:ring-offset-0`}
            >
              <span className="flex w-5 justify-center">
                {selected && <Check size={18} aria-hidden="true" />}
              </span>
              <span className="flex-1">{copy.sound.ringtones[id]}</span>
              {playing === id && (
                <Volume2
                  size={18}
                  aria-label={copy.sound.playing}
                  className="text-muted motion-safe:animate-pulse"
                />
              )}
            </button>
          )
        })}
      </div>
      <p id={hintId} className="px-4 pt-1 pb-2 text-sm text-muted">
        {audio.supported ? copy.sound.volumeHint : copy.sound.unsupported}
      </p>
    </div>
  )
}
