import { useCallback, useEffect, useRef, useState } from 'react'
import { useConfirm } from '../lib/confirm'
import { useBsb } from '../lib/data'
import { useMyNotes } from '../lib/myNotes'
import { formatVerse } from '../lib/refs'
import { CloseIcon } from './icons'
import type { VerseRef } from './VerseActions'
import { VerseText } from './VerseText'

type Props = {
  verse: VerseRef
  onClose: () => void
  /** Short confirmation, e.g. "Note saved". */
  onSaved: (message: string) => void
  /** Filled with this editor's close, so Android's back button asks first too. */
  backRef: { current: (() => void) | null }
}

/**
 * Your own note on a verse, on a page of its own: the verse at the top for
 * reference and a large box to write in. Nothing is kept until you tap Save,
 * and closing with unsaved changes asks first.
 */
export function NoteEditor({ verse, onClose, onSaved, backRef }: Props) {
  const { book, c, v } = verse
  const key = `${book}.${c}.${v}`
  const reference = formatVerse(book, c, v)
  const bsb = useBsb(book)
  const text = bsb?.chapters[c - 1]?.[v - 1]
  const { notes, save } = useMyNotes()
  const stored = notes[key]
  const [draft, setDraft] = useState(stored?.text ?? '')
  const changed = draft.trim() !== (stored?.text ?? '').trim()
  const confirm = useConfirm()
  const boxRef = useRef<HTMLTextAreaElement>(null)
  const pageRef = useRef<HTMLDivElement>(null)

  // A new note opens ready to type. An existing one opens to read first.
  useEffect(() => {
    if (!stored) boxRef.current?.focus()
    else pageRef.current?.focus()
    // Only when the editor opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const close = useCallback(async () => {
    if (
      changed &&
      !(await confirm({ title: 'Discard your changes?', message: 'Your edits to this note haven’t been saved.', confirmLabel: 'Discard', danger: true }))
    ) {
      return
    }
    onClose()
  }, [changed, confirm, onClose])

  const onSave = async () => {
    if (!draft.trim()) {
      if (stored && !(await confirm({ title: `Delete your note on ${reference}?`, confirmLabel: 'Delete note', danger: true }))) return
      save(key, '')
      onSaved('Note deleted')
    } else {
      save(key, draft)
      onSaved('Note saved')
    }
    onClose()
  }

  const onDelete = async () => {
    if (!(await confirm({ title: `Delete your note on ${reference}?`, confirmLabel: 'Delete note', danger: true }))) return
    save(key, '')
    onSaved('Note deleted')
    onClose()
  }

  useEffect(() => {
    backRef.current = () => void close()
    return () => {
      backRef.current = null
    }
  }, [backRef, close])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && void close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])

  return (
    <div ref={pageRef} tabIndex={-1} className="note-editor" role="dialog" aria-modal="true" aria-label={`Your note on ${reference}`}>
      <header className="note-editor-bar">
        <button type="button" className="icon-button" onClick={() => void close()} aria-label="Close">
          <CloseIcon />
        </button>
        <h2 className="note-editor-title">{reference}</h2>
        <button type="button" className="note-editor-save" onClick={() => void onSave()} disabled={!changed}>
          Save
        </button>
      </header>

      {text && (
        <blockquote className="note-editor-verse">
          <VerseText text={text} red={bsb?.redByVerse[`${c}:${v}`]} />
        </blockquote>
      )}

      <label htmlFor="note-editor-box" className="sr-only">
        Your note
      </label>
      <textarea
        ref={boxRef}
        id="note-editor-box"
        className="note-editor-box"
        value={draft}
        placeholder="Write your thoughts on this verse…"
        onChange={(e) => setDraft(e.target.value)}
      />

      <footer className="note-editor-foot">
        <span>
          {stored
            ? `Saved ${new Date(stored.updated).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
            : 'Only on this phone'}
        </span>
        {stored && (
          <button type="button" className="note-editor-delete" onClick={() => void onDelete()}>
            Delete note
          </button>
        )}
      </footer>
    </div>
  )
}
