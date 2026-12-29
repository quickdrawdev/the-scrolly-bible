import { useEffect, useMemo, type RefObject } from 'react'
import { abbreviationsIn } from '../lib/abbreviations'
import { useBsb, useNotes, type Article, type Note } from '../lib/data'
import { formatCvRange, formatVerse, isRange, refName } from '../lib/refs'
import { useReadNotes } from '../lib/readNotes'
import { sanitizeNoteHtml } from '../lib/sanitize'
import { BottomSheet, type BottomSheetHandle } from './BottomSheet'
import { VerseText } from './VerseText'

/** What the sheet shows: a verse's notes, or one linked note/article. */
export type SheetView = { kind: 'verse'; book: string; c: number; v: number } | { kind: 'item'; book: string; id: string }

/** Notes on screen this long count as read, like verses. A stray tap doesn't. */
const READ_AFTER_MS = 2000

type Props = {
  sheetRef: RefObject<BottomSheetHandle | null>
  /** Stack of views; the last one is shown. More than one shows a back arrow. */
  views: SheetView[]
  onBack: () => void
  onClose: () => void
  onClosed: () => void
  /** Go to a verse: "JHN.1.14". */
  onJump: (key: string) => void
  /** A Bible reference was tapped: "JHN.1.14" or "JHN.1.14-JHN.1.18". */
  onRef: (dataRef: string) => void
  /** A link to another note, article or intro was tapped (its data-item id). */
  onItem: (linkId: string) => void
}

export function NotesSheet({ sheetRef, views, onBack, onClose, onClosed, onJump, onRef, onItem }: Props) {
  const view = views[views.length - 1]
  const notes = useNotes(view.book)
  const item = view.kind === 'item' && notes ? findItem(notes.notes, notes.articles, view.id) : undefined
  const title = view.kind === 'verse' ? formatVerse(view.book, view.c, view.v) : item ? itemTitle(view.book, item) : ''

  const { markNotesRead } = useReadNotes()
  useEffect(() => {
    if (!notes) return
    const shown =
      view.kind === 'verse' ? notes.notes.filter((n) => covers(n, view.c, view.v)) : notes.notes.filter((n) => n.id === view.id)
    const t = window.setTimeout(() => markNotesRead(view.book, shown), READ_AFTER_MS)
    return () => window.clearTimeout(t)
  }, [notes, view, markNotesRead])

  // One click handler for every link inside the notes.
  const onClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement
    const ref = target.closest('a[data-ref]')
    const linked = target.closest('a[data-item]')
    if (ref) {
      e.preventDefault()
      onRef(ref.getAttribute('data-ref')!)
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
        {/* Within thumb's reach once you've read to the end. */}
        <button type="button" className="pill sheet-end-close" onClick={onClose}>
          Close notes
        </button>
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
}

function VerseNotes({ book, c, v, notes, articles }: VerseNotesProps) {
  const bsb = useBsb(book)
  const text = bsb?.chapters[c - 1]?.[v - 1]
  const footnotes = bsb?.footnotes.filter(([fc, fv]) => fc === c && fv === v).map((f) => f[2]) ?? []
  const covering = notes.filter((n) => covers(n, c, v))
  const related = articles.filter((a) => covers(a, c, v))

  return (
    <>
      {/* The verse stays pinned at the top while the notes scroll under it. */}
      {text && (
        <blockquote className={`sheet-verse${text.length > 260 ? ' long' : ''}`}>
          <VerseText text={text} red={bsb?.redByVerse[`${c}:${v}`]} />
        </blockquote>
      )}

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
    </>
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

