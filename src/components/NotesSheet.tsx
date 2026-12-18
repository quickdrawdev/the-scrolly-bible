import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { abbreviationsIn } from '../lib/abbreviations'
import { useBsb, useNotes, type Article, type Note } from '../lib/data'
import { useMyNotes } from '../lib/myNotes'
import { useSettings } from '../lib/settings'
import { useFit } from '../lib/useFit'
import { dataRefStart, formatCvRange, formatVerse, isRange, refName } from '../lib/refs'
import { sanitizeNoteHtml } from '../lib/sanitize'
import { BottomSheet, type BottomSheetHandle } from './BottomSheet'
import { VerseText } from './VerseText'

/** What the sheet shows: a verse's notes, or one linked note/article. */
export type SheetView = { kind: 'verse'; book: string; c: number; v: number } | { kind: 'item'; book: string; id: string }

type Props = {
  sheetRef: RefObject<BottomSheetHandle | null>
  /** Stack of views; the last one is shown. More than one shows a back arrow. */
  views: SheetView[]
  onBack: () => void
  onClose: () => void
  onClosed: () => void
  /** A Bible reference was tapped: "JHN.1.14". */
  onJump: (key: string) => void
  /** A link to another note, article or intro was tapped (its data-item id). */
  onItem: (linkId: string) => void
}

export function NotesSheet({ sheetRef, views, onBack, onClose, onClosed, onJump, onItem }: Props) {
  const view = views[views.length - 1]
  const notes = useNotes(view.book)
  const item = view.kind === 'item' && notes ? findItem(notes.notes, notes.articles, view.id) : undefined
  const title = view.kind === 'verse' ? formatVerse(view.book, view.c, view.v) : item ? itemTitle(view.book, item) : ''
  // The verse the notes were opened for stays in view above the sheet.
  const peek = views.find((v) => v.kind === 'verse')

  // One click handler for every link inside the notes.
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
    <BottomSheet
      ref={sheetRef}
      label={`Study notes: ${title}`}
      onClosed={onClosed}
      above={peek && <VersePeek book={peek.book} c={peek.c} v={peek.v} />}
      header={
        <div className="sheet-title-row">
          {views.length > 1 ? (
            <button type="button" className="icon-button" onClick={onBack} aria-label="Back">
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          ) : (
            <span className="icon-spacer" />
          )}
          <h2 className="sheet-title">{title}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close notes">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      }
    >
      <div onClick={onClick}>
        {!notes ? (
          <p className="muted">Loading…</p>
        ) : view.kind === 'verse' ? (
          <VerseNotes
            key={`${view.book}.${view.c}.${view.v}`}
            book={view.book}
            c={view.c}
            v={view.v}
            notes={notes.notes}
            articles={notes.articles}
            onWrite={() => sheetRef.current?.expand()}
          />
        ) : item ? (
          <ItemView book={view.book} item={item} onJump={onJump} />
        ) : (
          <p className="muted">This note could not be found.</p>
        )}
        <p className="credit">
          Study notes from the Tyndale Open Study Notes, © Tyndale House Publishers, CC BY-SA 4.0. Notes quote the New
          Living Translation, so their wording can differ from the BSB.
        </p>
      </div>
    </BottomSheet>
  )
}

// ---------------------------------------------------------------------------

type VerseNotesProps = {
  book: string
  c: number
  v: number
  notes: Note[]
  articles: Article[]
  /** The reader started writing their own note. */
  onWrite: () => void
}

function VerseNotes({ book, c, v, notes, articles, onWrite }: VerseNotesProps) {
  const bsb = useBsb(book)
  const text = bsb?.chapters[c - 1]?.[v - 1]
  const footnotes = bsb?.footnotes.filter(([fc, fv]) => fc === c && fv === v).map((f) => f[2]) ?? []
  const covering = notes.filter((n) => covers(n, c, v))
  const related = articles.filter((a) => covers(a, c, v))

  return (
    <>
      {/* The verse itself shows above the sheet; screen readers get it here. */}
      {text && <p className="sr-only">{text}</p>}

      {covering.length === 0 && <p className="muted">There are no study notes on this verse.</p>}
      {covering.map((n) => (
        <article className="note" key={n.id}>
          <RangeLabel start={n.start} end={n.end} />
          <NoteHtml html={n.html} />
        </article>
      ))}

      {footnotes.length > 0 && (
        <section className="sheet-section">
          <h3 className="sheet-section-title">Translation notes</h3>
          {footnotes.map((f, i) => (
            <p className="footnote" key={i}>
              {f}
            </p>
          ))}
          {abbreviationsIn(footnotes).map(([abbr, meaning]) => (
            <p className="abbreviation" key={abbr}>
              <strong>{abbr}</strong>: {meaning}
            </p>
          ))}
        </section>
      )}

      {related.length > 0 && (
        <section className="sheet-section">
          <h3 className="sheet-section-title">Themes and people</h3>
          {related.map((a) => (
            <details className="article" key={`${a.kind}:${a.id}`}>
              <summary>
                <span className="article-kind">{a.kind === 'theme' ? 'Theme' : 'Person'}</span>
                {a.title}
              </summary>
              <NoteHtml html={a.html} />
            </details>
          ))}
        </section>
      )}

      <MyNoteEditor noteKey={`${book}.${c}.${v}`} onFocus={onWrite} />
    </>
  )
}

/** The reader's own note on a verse. Saves itself shortly after typing stops. */
function MyNoteEditor({ noteKey, onFocus }: { noteKey: string; onFocus: () => void }) {
  const { notes, save } = useMyNotes()
  const stored = notes[noteKey]
  const [draft, setDraft] = useState(stored?.text ?? '')
  const [saving, setSaving] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Save after a pause in typing, and when the sheet closes mid-edit.
  const pending = useRef<string | null>(null)
  const flush = useCallback(() => {
    if (pending.current === null) return
    save(noteKey, pending.current)
    pending.current = null
    setSaving(false)
  }, [noteKey, save])
  const flushOnClose = useRef(flush)
  useLayoutEffect(() => {
    flushOnClose.current = flush
  })
  useEffect(() => () => flushOnClose.current(), [])
  useEffect(() => {
    if (!saving) return
    const t = window.setTimeout(flush, 600)
    return () => window.clearTimeout(t)
  }, [draft, saving, flush])

  // Grow with the text instead of scrolling inside the box.
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px`
  }, [draft])

  const status = saving
    ? 'Saving…'
    : stored
      ? `Saved ${new Date(stored.updated).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
      : 'Only on this phone'

  return (
    <section className="sheet-section my-note">
      <h3 className="sheet-section-title">
        <label htmlFor="my-note">My notes</label>
      </h3>
      <textarea
        ref={textareaRef}
        id="my-note"
        className="my-note-input"
        rows={3}
        value={draft}
        placeholder="Write your own thoughts on this verse…"
        onChange={(e) => {
          setDraft(e.target.value)
          pending.current = e.target.value
          setSaving(true)
        }}
        onFocus={() => {
          onFocus()
          // Keep the box in view once the keyboard is up.
          window.setTimeout(() => textareaRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 350)
        }}
        onBlur={flush}
      />
      <p className="my-note-status">
        {status}
      </p>
    </section>
  )
}

function ItemView({ book, item, onJump }: { book: string; item: Note | Article; onJump: (key: string) => void }) {
  const [c, v] = item.start.split(':')
  const passage = `${refName(book)} ${formatCvRange(item.start, item.end)}`
  return (
    <article className="note">
      {'kind' in item && <p className="article-kind">{item.kind === 'theme' ? 'Theme' : 'Person'}</p>}
      <RangeLabel start={item.start} end={item.end} />
      <NoteHtml html={item.html} />
      <button type="button" className="pill" onClick={() => onJump(`${book}.${c}.${v}`)}>
        Go to {passage}
      </button>
    </article>
  )
}

function RangeLabel({ start, end }: { start: string; end: string }) {
  const range = isRange(start, end)
  return (
    <p className={`range-label${range ? ' is-range' : ''}`}>
      {range ? `Verses ${formatCvRange(start, end)}` : `Verse ${start}`}
    </p>
  )
}

function NoteHtml({ html }: { html: string }) {
  const clean = useMemo(() => sanitizeNoteHtml(html), [html])
  return <div className="note-html" dangerouslySetInnerHTML={{ __html: clean }} />
}

// ---------------------------------------------------------------------------

function covers(n: { start: string; end: string }, c: number, v: number): boolean {
  const [sc, sv] = n.start.split(':').map(Number)
  const [ec, ev] = n.end.split(':').map(Number)
  return (c > sc || (c === sc && v >= sv)) && (c < ec || (c === ec && v <= ev))
}

function findItem(notes: Note[], articles: Article[], id: string): Note | Article | undefined {
  return notes.find((n) => n.id === id) ?? articles.find((a) => a.id === id)
}

function itemTitle(book: string, item: Note | Article): string {
  return 'title' in item ? item.title : `Note on ${refName(book)} ${formatCvRange(item.start, item.end)}`
}

/** The verse, shown in the space above the half-open sheet. */
function VersePeek({ book, c, v }: { book: string; c: number; v: number }) {
  const bsb = useBsb(book)
  const text = bsb?.chapters[c - 1]?.[v - 1]
  const boxRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLParagraphElement>(null)
  const { textScale } = useSettings().settings
  useFit(boxRef, textRef, [text, textScale], 0.4)
  if (!text) return null
  return (
    <div ref={boxRef} className="verse-peek">
      <p ref={textRef} className="verse-peek-text">
        <VerseText text={text} red={bsb?.redByVerse[`${c}:${v}`]} />
      </p>
    </div>
  )
}
