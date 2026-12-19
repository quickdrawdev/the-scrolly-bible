import { useEffect, useRef, type ReactNode } from 'react'

export type SheetAction = {
  label: string
  icon?: ReactNode
  /** Shown in red, for actions that remove something. */
  danger?: boolean
  onSelect: () => void
}

type Props = {
  title: string
  /** Optional explanation under the title. */
  message?: ReactNode
  actions: SheetAction[]
  /** Label for the button that just closes the sheet. */
  cancelLabel?: string
  onClose: () => void
  /** Stack above other sheets (for confirmations). */
  onTop?: boolean
}

/** A small sheet of choices at the bottom of the screen. */
export function ActionSheet({ title, message, actions, cancelLabel = 'Cancel', onClose, onTop }: Props) {
  const firstRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    firstRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className={`actions-root${onTop ? ' on-top' : ''}`}>
      <div className="actions-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="actions" role="alertdialog" aria-modal="true" aria-label={title}>
        <p className="actions-title">{title}</p>
        {message && <p className="actions-message">{message}</p>}
        {actions.map((a, i) => (
          <button
            key={a.label}
            ref={i === 0 ? firstRef : undefined}
            type="button"
            className={`action${a.danger ? ' danger' : ''}`}
            onClick={() => {
              // Act first: for confirmations, closing counts as Cancel.
              a.onSelect()
              onClose()
            }}
          >
            {a.icon}
            {a.label}
          </button>
        ))}
        <button type="button" className="action action-cancel" onClick={onClose}>
          {cancelLabel}
        </button>
      </div>
    </div>
  )
}
