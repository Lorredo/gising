import type { ButtonHTMLAttributes } from 'react'
import { FOCUS_RING } from './focus'

type ChipProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'aria-pressed'
> & {
  selected: boolean
}

/** A choice in a row of options (e.g. the alert distance). */
export function Chip({
  selected,
  className = '',
  type = 'button',
  ...props
}: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={`inline-flex min-h-11 items-center justify-center rounded-full px-4 text-sm font-semibold tabular-nums transition ${
        selected ? 'bg-fg text-canvas' : 'bg-surface text-fg'
      } ${FOCUS_RING} ${className}`}
      {...props}
    />
  )
}
