import { XIcon } from '@phosphor-icons/react/ssr'
import { forwardRef, type ButtonHTMLAttributes } from 'react'
import styles from './Button.module.css'

/**
 * primary    the next step; at most one on a screen or in a dialog
 * secondary  any other action
 * ghost      toolbars, menus and closing: quiet until pointed at
 * raised     floats over the canvas, such as help
 */
type Look = {
  variant?: 'primary' | 'secondary' | 'ghost' | 'raised'
  /** In the app: sm 28px in bars, md 30px by default, lg 34px for a dialog's main actions, fab 36px on its own over the canvas. xl is for landing pages, where all of them are larger. */
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'fab'
  /** As wide as it is tall. Needs an aria-label. */
  iconOnly?: boolean
  block?: boolean
  className?: string
}

/** The look on its own, for links that lead somewhere: `<Link className={buttonClass()}>`. */
export function buttonClass({ variant = 'secondary', size = 'md', iconOnly, block, className }: Look = {}): string {
  return [styles.button, styles[variant], styles[size], iconOnly && styles.iconOnly, block && styles.block, className]
    .filter(Boolean).join(' ')
}

export type ButtonProps = Look & ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Shows a spinner and ignores presses. */
  busy?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, iconOnly, block, className, busy = false, disabled, type = 'button', children, ...rest }, ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={buttonClass({ variant, size, iconOnly, block, className })}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...rest}
    >
      {busy && <span className={styles.spinner} aria-hidden="true" />}
      {busy && iconOnly ? null : children}
    </button>
  )
})

export const CloseButton = forwardRef<HTMLButtonElement, Omit<ButtonProps, 'variant' | 'iconOnly' | 'children'>>(
  function CloseButton(props, ref) {
    return (
      <Button ref={ref} variant="ghost" size="sm" iconOnly aria-label="Close" {...props}>
        <XIcon size={16} aria-hidden="true" />
      </Button>
    )
  },
)
