import { useId } from 'react'

type ToggleProps = {
  label: string
  description?: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}

/** An on/off switch row. A real checkbox underneath, announced as a switch. */
export function Toggle({
  label,
  description,
  checked,
  disabled = false,
  onChange,
}: ToggleProps) {
  const labelId = useId()
  const descriptionId = useId()
  return (
    <label
      className={`flex min-h-14 items-center gap-3 px-4 py-3 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}
    >
      <span className="min-w-0 flex-1">
        <span id={labelId} className="block font-medium text-fg">
          {label}
        </span>
        {description && (
          <span id={descriptionId} className="mt-0.5 block text-sm text-muted">
            {description}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-labelledby={labelId}
        checked={checked}
        disabled={disabled}
        aria-describedby={description ? descriptionId : undefined}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative h-7 w-12 shrink-0 rounded-full bg-line transition peer-checked:bg-fg peer-focus-visible:ring-2 peer-focus-visible:ring-fg peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-canvas after:absolute after:top-1 after:left-1 after:h-5 after:w-5 after:rounded-full after:bg-canvas after:shadow after:transition peer-checked:after:translate-x-5"
      />
    </label>
  )
}
