import type { HTMLAttributes } from 'react'

/** The floating card at the bottom of the map: one job per trip state. */
export function Card({
  className = '',
  ...props
}: HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={`rounded-3xl bg-canvas p-5 text-fg shadow-float ${className}`}
      {...props}
    />
  )
}
