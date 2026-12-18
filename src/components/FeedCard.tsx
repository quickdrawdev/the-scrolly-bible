import { useLayoutEffect, useMemo, useRef } from 'react'
import { BOOK_BY_ID } from '../lib/books'
import { useBsb, useNotes } from '../lib/data'
import type { FeedItem } from '../lib/feed'
import { useBookmarks } from '../lib/bookmarks'
import { formatVerse } from '../lib/refs'
import { useSettings } from '../lib/settings'
import { useLongPress } from '../lib/useLongPress'
import { BookmarkIcon, NotesIcon } from './icons'

type Props = {
  item: FeedItem
  onReadIntro: (book: string) => void
  onOpenNotes: (book: string, c: number, v: number) => void
  /** Press and hold on a verse: bookmark, copy, share. */
  onVerseActions: (book: string, c: number, v: number) => void
}

export function FeedCard({ item, onReadIntro, onOpenNotes, onVerseActions }: Props) {
  if (item.kind === 'book') return <BookCard book={item.book} onReadIntro={onReadIntro} />
  if (item.kind === 'chapter') return <ChapterCard book={item.book} c={item.c} />
  return <VerseCard book={item.book} c={item.c} v={item.v} onOpenNotes={onOpenNotes} onVerseActions={onVerseActions} />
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

type VerseCardProps = {
  book: string
  c: number
  v: number
  onOpenNotes: Props['onOpenNotes']
  onVerseActions: Props['onVerseActions']
}

function VerseCard({ book, c, v, onOpenNotes, onVerseActions }: VerseCardProps) {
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
  const marked = useBookmarks().isBookmarked(`${book}.${c}.${v}`)
  const longPress = useLongPress(() => onVerseActions(book, c, v))
  const openNotes = () => {
    if (!longPress.consumeClick()) onOpenNotes(book, c, v)
  }
  const noteLabel = noteCount ? `${noteCount} study ${noteCount === 1 ? 'note' : 'notes'}` : 'No study notes'

  const cardRef = useRef<HTMLElement>(null)
  const bodyRef = useRef<HTMLButtonElement>(null)
  const { textScale } = useSettings().settings
  useFitToCard(cardRef, bodyRef, [text, headings.length, textScale])

  return (
    <section ref={cardRef} className="card verse-card" aria-label={reference}>
      <header className="verse-header">
        <p className="ref">
          {reference}
          {marked && (
            <span className="ref-bookmark" role="img" aria-label="Bookmarked">
              <BookmarkIcon filled size={12} />
            </span>
          )}
        </p>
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

      {/* The whole verse is a button that opens the study notes. Screen
          readers read its text, with the reference before and the note count
          after (visually hidden). */}
      <button ref={bodyRef} type="button" className="verse-body" onClick={openNotes} {...longPress.handlers}>
        <span className="sr-only">{reference}. </span>
        {headings.map((h) => (
          <span className="section-heading" key={h}>
            {h}
          </span>
        ))}
        {text !== undefined && <span className={`verse ${sizeClass(text ?? '')}`}>{text}</span>}
        <span className="sr-only"> ({noteLabel})</span>
      </button>

      {/* Press and hold is hard with a screen reader, so offer the same
          actions as a separate button that only screen readers find. */}
      <button type="button" className="sr-only" onClick={() => onVerseActions(book, c, v)}>
        Bookmark, copy or share {reference}
      </button>

      {noteCount > 0 && (
        <button type="button" className="note-badge" onClick={openNotes} tabIndex={-1} aria-hidden="true">
          <NotesIcon size={16} />
          {noteCount}
        </button>
      )}
    </section>
  )
}

/**
 * Shrinks a verse that would run off its card (very long verses at large text
 * sizes) by setting --fit on the body. Area grows with the square of the font
 * size, so scale by the square root of the overflow and re-measure.
 */
function useFitToCard(
  cardRef: React.RefObject<HTMLElement | null>,
  bodyRef: React.RefObject<HTMLElement | null>,
  deps: unknown[],
) {
  useLayoutEffect(() => {
    const card = cardRef.current
    const body = bodyRef.current
    if (!card || !body) return
    const fit = () => {
      const style = getComputedStyle(card)
      const available = card.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
      let scale = 1
      body.style.setProperty('--fit', '1')
      for (let i = 0; i < 4 && body.offsetHeight > available && scale > 0.45; i++) {
        scale *= Math.sqrt(available / body.offsetHeight) * 0.97
        body.style.setProperty('--fit', scale.toFixed(3))
      }
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(card)
    return () => observer.disconnect()
    // deps are passed in by the caller
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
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

