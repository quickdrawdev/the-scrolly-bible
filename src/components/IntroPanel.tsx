import { useEffect, useMemo, useRef } from 'react'
import { BOOK_BY_ID } from '../lib/books'
import { useNotes } from '../lib/data'
import { dataRefStart } from '../lib/refs'
import { sanitizeNoteHtml } from '../lib/sanitize'

type Props = {
  book: string
  onClose: () => void
  /** Called with a "JHN.1.14" key when a Bible reference is tapped. */
  onJump: (key: string) => void
  /** Called with a data-item id when a link to a note or article is tapped. */
  onItem: (linkId: string) => void
}

/** Full-screen, scrollable book introduction from the Tyndale notes. */
export function IntroPanel({ book, onClose, onJump, onItem }: Props) {
  const meta = BOOK_BY_ID.get(book)!
  const notes = useNotes(book)
  const closeRef = useRef<HTMLButtonElement>(null)

  const summary = useMemo(() => (notes ? sanitizeNoteHtml(notes.introSummary) : ''), [notes])
  const intro = useMemo(() => (notes ? sanitizeNoteHtml(notes.intro) : ''), [notes])

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const onClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement
    const ref = target.closest('a[data-ref]')
    const linked = target.closest('a[data-item]')
    if (ref) {
      e.preventDefault()
      onJump(dataRefStart(ref.getAttribute('data-ref')!))
    } else if (linked) {
      e.preventDefault()
      onItem(linked.getAttribute('data-item')!)
    }
  }

  return (
    <div className="panel" role="dialog" aria-modal="true" aria-label={`Introduction to ${meta.name}`}>
      <header className="panel-header">
        <h2>{meta.name}</h2>
        <button ref={closeRef} type="button" className="icon-button" onClick={onClose} aria-label="Close introduction">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      </header>
      <div className="panel-body note-html" onClick={onClick}>
        {notes ? (
          <>
            <section className="intro-summary" aria-label="At a glance">
              <p className="intro-summary-title">At a glance</p>
              <div dangerouslySetInnerHTML={{ __html: summary }} />
            </section>
            <div dangerouslySetInnerHTML={{ __html: intro }} />
          </>
        ) : (
          <p className="muted">Loading…</p>
        )}
        <p className="credit">
          From the Tyndale Open Study Notes, © Tyndale House Publishers, CC BY-SA 4.0.
        </p>
      </div>
    </div>
  )
}
