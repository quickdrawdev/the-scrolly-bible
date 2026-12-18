import { useEffect, useRef, type ReactNode } from 'react'
import { BackIcon, CloseIcon } from './icons'

type Props = {
  title: string
  /** Accessible name for the dialog, if different from the title. */
  label?: string
  onClose: () => void
  /** Shows a back arrow on the left when set. */
  onBack?: () => void
  children: ReactNode
}

/** Full-screen panel that slides up over the feed. Escape closes it. */
export function Panel({ title, label, onClose, onBack, children }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (onBack ?? onClose)()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, onBack])

  return (
    <div className="panel" role="dialog" aria-modal="true" aria-label={label ?? title}>
      <header className="panel-header">
        {onBack ? (
          <button type="button" className="icon-button" onClick={onBack} aria-label="Back">
            <BackIcon />
          </button>
        ) : (
          <span className="icon-spacer" />
        )}
        <h2>{title}</h2>
        <button ref={closeRef} type="button" className="icon-button" onClick={onClose} aria-label="Close">
          <CloseIcon />
        </button>
      </header>
      <div className="panel-body">{children}</div>
    </div>
  )
}
