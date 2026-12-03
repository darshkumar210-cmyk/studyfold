import { forwardRef } from 'react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { LoaderCircle } from 'lucide-react'

import { cx } from '../lib/cx'
import { Link } from '../lib/router'
import type { LinkProps } from '../lib/router'

export type Variant = 'paper' | 'leaf' | 'tint' | 'glass' | 'ghost' | 'danger'
export type Size = 'sm' | 'md' | 'lg' | 'xl'

type Common = { variant?: Variant; size?: Size; icon?: ReactNode; iconRight?: ReactNode }

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & Common & { loading?: boolean }

/** The one button. `loading` keeps the width and announces progress. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, icon, iconRight, loading, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx('btn', `btn-${variant ?? 'paper'}`, `btn-${size ?? 'md'}`, className)}
      {...rest}
    >
      {loading ? <LoaderCircle aria-hidden className="size-4 animate-spin-slow" /> : icon}
      {children}
      {!loading && iconRight}
    </button>
  )
})

export function ButtonLink({ variant = 'paper', size = 'md', icon, iconRight, className, children, ...rest }: LinkProps & Common) {
  return (
    <Link className={cx('btn', `btn-${variant}`, `btn-${size}`, className)} {...rest}>
      {icon}
      {children}
      {iconRight}
    </Link>
  )
}

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { label: string; variant?: Variant; size?: 'sm' | 'md' }

/** Square icon-only button; `label` is its accessible name. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, variant = 'glass', size = 'md', className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cx('btn', `btn-${variant}`, size === 'sm' ? 'size-10' : 'size-11', '!p-0', className)}
      {...rest}
    >
      {children}
    </button>
  )
})
