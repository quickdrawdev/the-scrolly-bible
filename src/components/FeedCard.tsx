import { useMemo } from 'react'
import { BOOK_BY_ID } from '../lib/books'
import { useBsb, useNotes } from '../lib/data'
import type { FeedItem } from '../lib/feed'
import { formatVerse } from '../lib/refs'

type Props = {
  item: FeedItem
  onReadIntro: (book: string) => void
  onOpenNotes: (book: string, c: number, v: number) => void
}

export function FeedCard({ item, onReadIntro, onOpenNotes }: Props) {
  if (item.kind === 'book') return <BookCard book={item.book} onReadIntro={onReadIntro} />
  if (item.kind === 'chapter') return <ChapterCard book={item.book} c={item.c} />
  return <VerseCard book={item.book} c={item.c} v={item.v} onOpenNotes={onOpenNotes} />
}

// ---------------------------------------------------------------------------

function BookCard({ book, onReadIntro }: { book: string; onReadIntro: (book: string) => void }) {
  const meta = BOOK_BY_ID.get(book)!
  const notes = useNotes(book)
  const purpose = useMemo(() => (notes ? summaryField(notes.introSummary, 'Purpose') : ''), [notes])

  return (
    <section className="card book-card">
      <p className="eyebrow">{meta.testament === 'OT' ? 'Old Testament' : 'New Testament'}</p>
      <h1 className="book-title">{meta.name}</h1>
      <p className="book-purpose">{purpose}</p>
      <button type="button" className="pill" onClick={() => onReadIntro(book)}>
        Read intro
      </button>
      <p className="swipe-hint" aria-hidden="true">
        Swipe up for chapter 1
      </p>
    </section>
  )
}

/** Plain text of one section of a book's intro summary, e.g. "Purpose". */
function summaryField(html: string, heading: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const h = [...doc.querySelectorAll('h3')].find((el) => el.textContent?.trim() === heading)
  return h?.nextElementSibling?.textContent?.trim() ?? ''
}

// ---------------------------------------------------------------------------

function ChapterCard({ book, c }: { book: string; c: number }) {
  const meta = BOOK_BY_ID.get(book)!
  const bsb = useBsb(book)
  // Section heading and, in Psalms, the Psalm's title ("A Psalm of David.")
  const headings = bsb?.headings.filter(([hc, hv]) => hc === c && hv === 1).map((h) => h[2]) ?? []

  return (
    <section className="card chapter-card">
      <p className="eyebrow">{meta.name}</p>
      <h2 className="chapter-title">{book === 'PSA' ? `Psalm ${c}` : `Chapter ${c}`}</h2>
      {headings.map((h) => (
        <p className="chapter-heading" key={h}>
          {h}
        </p>
      ))}
    </section>
  )
}

// ---------------------------------------------------------------------------

type VerseCardProps = { book: string; c: number; v: number; onOpenNotes: Props['onOpenNotes'] }

function VerseCard({ book, c, v, onOpenNotes }: VerseCardProps) {
  const bsb = useBsb(book)
  const notes = useNotes(book)
  const text = bsb?.chapters[c - 1]?.[v - 1]
  const chapterLength = bsb?.chapters[c - 1]?.length ?? 0
  // Chapter cards already show a chapter's first heading. Chapter 1 has no
  // chapter card (the book card replaces it), so its verse 1 shows it.
  const showHeadings = v > 1 || c === 1
  const headings = showHeadings ? (bsb?.headings.filter(([hc, hv]) => hc === c && hv === v).map((h) => h[2]) ?? []) : []
  const noteCount = notes?.noteCounts[c - 1]?.[v - 1] ?? 0
  const reference = formatVerse(book, c, v)
  const openNotes = () => onOpenNotes(book, c, v)

  return (
    <section className="card verse-card" aria-label={reference}>
      <header className="verse-header">
        <p className="ref">{reference}</p>
        <div
          className="progress"
          role="progressbar"
          aria-label={`Verse ${v} of ${chapterLength}`}
          aria-valuemin={1}
          aria-valuemax={chapterLength || 1}
          aria-valuenow={v}
        >
          <div className="progress-fill" style={{ transform: `scaleX(${chapterLength ? v / chapterLength : 0})` }} />
        </div>
      </header>

      {/* The whole verse is a button that opens the study notes. */}
      <button
        type="button"
        className="verse-body"
        onClick={openNotes}
        aria-label={`${reference}. ${noteCount ? `${noteCount} study ${noteCount === 1 ? 'note' : 'notes'}. ` : ''}Open study notes`}
      >
        {headings.map((h) => (
          <span className="section-heading" key={h}>
            {h}
          </span>
        ))}
        {text !== undefined && <span className={`verse ${sizeClass(text ?? '')}`}>{text}</span>}
      </button>

      {noteCount > 0 && (
        <button type="button" className="note-badge" onClick={openNotes} tabIndex={-1} aria-hidden="true">
          <NotesIcon />
          {noteCount}
        </button>
      )}
    </section>
  )
}

/** Long verses get a smaller size so they fit one screen without scrolling. */
function sizeClass(text: string): string {
  const n = text.length
  if (n <= 140) return 'size-xl'
  if (n <= 240) return 'size-l'
  if (n <= 360) return 'size-m'
  if (n <= 480) return 'size-s'
  return 'size-xs'
}

function NotesIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path
        d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  )
}
