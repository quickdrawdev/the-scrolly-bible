import { useEffect, useRef } from 'react'
import { useBookmarkActions } from '../lib/bookmarks'
import { formatVerse } from '../lib/refs'
import { BookmarkIcon, CopyIcon, NotesIcon, ShareIcon } from './icons'

export type VerseRef = { book: string; c: number; v: number }

type Props = {
  verse: VerseRef
  onClose: () => void
  onCopy: () => void
  onShare: () => void
  onNotes: () => void
}

/** Small action sheet shown after pressing and holding a verse. */
export function VerseActions({ verse, onClose, onCopy, onShare, onNotes }: Props) {
  const { isBookmarked, toggle } = useBookmarkActions()
  const key = `${verse.book}.${verse.c}.${verse.v}`
  const marked = isBookmarked(key)
  const firstRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    firstRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const act = (fn: () => void) => () => {
    fn()
    onClose()
  }

  return (
    <div className="actions-root">
      <div className="actions-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="actions" role="dialog" aria-modal="true" aria-label={`Actions for ${formatVerse(verse.book, verse.c, verse.v)}`}>
        <p className="actions-title">{formatVerse(verse.book, verse.c, verse.v)}</p>
        <button ref={firstRef} type="button" className="action" onClick={act(() => toggle(key))}>
          <BookmarkIcon filled={marked} />
          {marked ? 'Remove bookmark' : 'Bookmark'}
        </button>
        <button type="button" className="action" onClick={act(onCopy)}>
          <CopyIcon />
          Copy with reference
        </button>
        <button type="button" className="action" onClick={act(onShare)}>
          <ShareIcon />
          Share
        </button>
        <button type="button" className="action" onClick={act(onNotes)}>
          <NotesIcon />
          Study notes
        </button>
      </div>
    </div>
  )
}
