import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'
import { FOCUS_RING } from './focus'

type IconButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'children' | 'aria-label'
> & {
  /** Required: an icon alone has no name for screen readers. */
  label: string
  icon: ReactNode
  /** `floating` sits on the map with a shadow; `plain` sits inside a card. */
  look?: 'floating' | 'plain'
  ref?: Ref<HTMLButtonElement>
}

export function IconButton({
  label,
  icon,
  look = 'plain',
  className = '',
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-fg transition disabled:opacity-40 ${
        look === 'floating'
          ? 'bg-canvas shadow-float'
          : 'hover:bg-surface active:bg-surface'
      } ${FOCUS_RING} ${className}`}
      {...props}
    >
      {icon}
    </button>
  )
}
