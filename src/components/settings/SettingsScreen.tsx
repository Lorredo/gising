import { ArrowLeft } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef } from 'react'
import { copy } from '../../content/copy'
import type { DiagnosticsInput } from '../../features/diagnostics/buildDiagnostics'
import type { AlarmAudio } from '../../services/audio/alarmAudio'
import type { RingtoneId } from '../../services/audio/ringtones'
import type { NativeStatus } from '../../services/native/paraPo'
import { IconButton } from '../ui/IconButton'
import { ListButton, ListGroup, ListRow } from '../ui/ListGroup'
import { Toggle } from '../ui/Toggle'
import { DiagnosticsPanel } from './DiagnosticsPanel'
import { PhoneSetup } from './PhoneSetup'
import { RadiusSlider } from './RadiusSlider'
import { SoundPicker } from './SoundPicker'

export type SettingsScreenProps = {
  onClose: () => void
  /** In the Android app; the preview has no phone setup or demo switch. */
  isApp: boolean
  audio: AlarmAudio
  ringtoneId: RingtoneId
  onRingtoneChange: (id: RingtoneId) => void
  onTestAlarm: () => void
  radiusM: number
  onRadiusChange: (meters: number) => void
  nativeStatus: NativeStatus | null
  onOpenAppSettings: () => void
  onOpenFullScreenSettings: () => void
  /** Running the demo ride right now (so offer the way back). */
  inDemo: boolean
  onDemo: () => void
  onExitDemo: () => void
  recordEnabled: boolean
  /** The log can't be switched on or off mid-trip. */
  recordLocked: boolean
  onRecordChange: (enabled: boolean) => void
  diagnostics: DiagnosticsInput
  version: string
  sourceUrl: string
}

/**
 * Everything that isn't needed on every trip lives here, so the main screen
 * can stay a map and one card. A full-screen page; the main screen behind it
 * is inert (see App).
 */
export function SettingsScreen(props: SettingsScreenProps) {
  const titleId = useId()
  const backRef = useRef<HTMLButtonElement>(null)
  const { onClose } = props

  useEffect(() => {
    backRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[1500] flex flex-col bg-canvas text-fg"
    >
      <header className="flex items-center gap-1 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
        <IconButton
          ref={backRef}
          label={copy.settings.back}
          icon={<ArrowLeft size={22} aria-hidden="true" />}
          onClick={onClose}
        />
        <h1 id={titleId} className="text-xl font-bold">
          {copy.settings.title}
        </h1>
      </header>

      <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <ListGroup title={copy.settings.alarm}>
          <SoundPicker
            audio={props.audio}
            ringtoneId={props.ringtoneId}
            onRingtoneChange={props.onRingtoneChange}
          />
          <ListButton
            label={copy.settings.test}
            description={copy.settings.testHint}
            onClick={props.onTestAlarm}
          />
          <RadiusSlider value={props.radiusM} onChange={props.onRadiusChange} />
        </ListGroup>

        {props.isApp && props.nativeStatus && (
          <ListGroup title={copy.settings.phone}>
            <PhoneSetup
              status={props.nativeStatus}
              onOpenAppSettings={props.onOpenAppSettings}
              onOpenFullScreenSettings={props.onOpenFullScreenSettings}
            />
          </ListGroup>
        )}

        {props.isApp && (
          <ListGroup title={copy.settings.tryIt}>
            {props.inDemo ? (
              <ListButton
                label={copy.settings.exitDemo}
                description={copy.settings.exitDemoHint}
                onClick={props.onExitDemo}
              />
            ) : (
              <ListButton
                label={copy.settings.demo}
                description={copy.settings.demoHint}
                onClick={props.onDemo}
              />
            )}
          </ListGroup>
        )}

        <ListGroup title={copy.settings.help}>
          <Toggle
            label={copy.record.label}
            description={copy.record.hint}
            checked={props.recordEnabled}
            disabled={props.recordLocked}
            onChange={props.onRecordChange}
          />
          <DiagnosticsPanel input={props.diagnostics} />
        </ListGroup>

        <ListGroup title={copy.settings.about}>
          <ListRow
            label={copy.settings.version(props.version)}
            description={copy.tagline}
          />
          <ExternalLink href={props.sourceUrl}>
            {copy.settings.source}
          </ExternalLink>
          <p className="px-4 py-3 text-sm text-muted">
            {copy.settings.credits}
          </p>
        </ListGroup>
      </div>
    </div>
  )
}

function ExternalLink({
  href,
  children,
}: {
  href: string
  children: ReactNode
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="flex min-h-14 items-center px-4 py-3 font-medium text-fg underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-fg focus-visible:outline-none focus-visible:ring-inset"
    >
      {children}
    </a>
  )
}
