import type { ButtonHTMLAttributes } from 'react'
import { FOCUS_RING } from './focus'

export type ButtonVariant = 'primary' | 'secondary' | 'quiet'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /**
   * - `primary`: amber, for the one main action on a screen.
   * - `secondary`: grey, for a second choice.
   * - `quiet`: text only, for "Not now", "End trip" and the like.
   */
  variant?: ButtonVariant
  /** Full width. */
  block?: boolean
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent active:brightness-95',
  secondary: 'bg-surface text-fg active:brightness-95',
  quiet: 'text-fg hover:bg-surface active:bg-surface',
}

export function Button({
  variant = 'primary',
  block = false,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 text-base font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${VARIANTS[variant]} ${block ? 'w-full' : ''} ${FOCUS_RING} ${className}`}
      {...props}
    />
  )
}
