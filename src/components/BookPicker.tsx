import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { BOOKS, BOOK_BY_ID, type Book } from '../lib/books'
import { chapterOf, MAX_PINS, percentRead, readFillStyle, useReading, type Pin, type Stats } from '../lib/reading'
import { PinIcon, SearchIcon } from './icons'
import { useLongPress } from '../lib/useLongPress'
import { ActionSheet } from './ActionSheet'
import { Panel } from './Panel'

type Props = {
  /** Book and chapter currently in the feed, highlighted in the grids. */
  currentBook: string
  currentChapter: number
  /** Whether the feed is away from the reading place (shows Continue reading). */
  awayFromPlace: boolean
  onClose: () => void
  onSearch: () => void
  /** Go to a card by key, e.g. "JHN.3.16". */
  onJump: (key: string) => void
  /** Go to the reading place. */
  onContinue: () => void
  /** Open a pin, which then follows you as you read on. */
  onOpenPin: (pin: Pin) => void
  onReadIntro: (book: string) => void
  labelFor: (key: string) => string
}

/**
 * The one place for finding your way: your reading place and overall
 * progress on top, then books by testament, then a book's chapters. Tiles fill
 * from the left as you read, and a chapter opens at its first unread verse.
 */
export function BookPicker(props: Props) {
  const { currentBook, currentChapter, onClose, onJump, onReadIntro } = props
  const reading = useReading()
  const [book, setBook] = useState<Book | null>(null)
  // Press and hold a tile to mark a whole book or chapter read or unread.
  const [marking, setMarking] = useState<{ book: Book; c: number | null } | null>(null)
  const markSheet = marking && (
    <MarkSheet book={marking.book} c={marking.c} onClose={() => setMarking(null)} />
  )

  if (book) {
    const stats = reading.bookStats(book.id)
    return (
      <Panel title={book.name} label={`Choose a chapter of ${book.name}`} onClose={onClose} onBack={() => setBook(null)}>
        <p className="picker-book-progress">
          {stats.read ? `${percentRead(stats)} read` : 'Not started'}
          {stats.read > 0 && <Bar stats={stats} />}
        </p>
        <ChapterGrid
          book={book}
          current={book.id === currentBook ? currentChapter : null}
          onChoose={(c) => onJump(reading.resumeKey(book.id, c))}
          onHold={(c) => setMarking({ book, c })}
        />
        <p className="picker-hint">Press and hold a chapter to mark it read or unread.</p>
        <button type="button" className="pill picker-intro" onClick={() => onReadIntro(book.id)}>
          Read the introduction to {book.name}
        </button>
        {markSheet}
      </Panel>
    )
  }

  return (
    <Panel title="Books" label="Choose a book" onClose={onClose}>
      <button type="button" className="search-open" onClick={props.onSearch}>
        <SearchIcon size={18} />
        Search the Bible and notes
      </button>
      <ProgressSummary {...props} />
      <BookGrid
        current={currentBook}
        // Open at the top when there are pins to pick from.
        scrollToCurrent={!props.awayFromPlace && reading.pins.length === 0}
        onChoose={(id) => {
          const b = BOOK_BY_ID.get(id)!
          // One-chapter books go straight to the text.
          if (b.chapters === 1) onJump(reading.resumeKey(id, 1))
          else setBook(b)
        }}
        onHold={(id) => setMarking({ book: BOOK_BY_ID.get(id)!, c: null })}
      />
      <p className="picker-hint">Press and hold a book to mark it read or unread.</p>
      {markSheet}
    </Panel>
  )
}

function ProgressSummary({ awayFromPlace, onContinue, onJump, onOpenPin, labelFor }: Props) {
  const reading = useReading()
  const bible = reading.bibleStats()
  const [showAll, setShowAll] = useState(false)
  // Press and hold a Pinned or Recent row to remove it.
  const [removing, setRemoving] = useState<{ key: string; pinId: string | null } | null>(null)
  const { pins } = reading
  const pinned = new Set(pins.map((p) => chapterOf(p.key)))
  const canPin = pins.length < MAX_PINS
  // A pinned chapter shows under Pinned, not again under Recent.
  const all = reading.recent.slice(0, MAX_RECENT_SHOWN).filter((r) => !pinned.has(chapterOf(r.key)))
  const recent = showAll ? all : all.slice(0, RECENT_FOLDED)

  return (
    <section className="picker-summary">
      {awayFromPlace && (
        <button type="button" className="pill picker-continue" onClick={onContinue}>
          Continue reading {labelFor(reading.place)}
        </button>
      )}
      <div className="picker-overall">
        <span className="picker-overall-percent">{percentRead(bible)}</span>
        <span className="picker-overall-detail">
          of the Bible read
          <Bar stats={bible} />
        </span>
      </div>
      {pins.length > 0 && (
        <>
          <h3 className="picker-heading">Pinned</h3>
          <ul className="picker-recent">
            {pins.map((p) => {
              const book = p.key.split('.')[0]
              const stats = reading.bookStats(book)
              return (
                <li key={p.id} className="picker-recent-item">
                  <PlaceRow pinned onChoose={() => onOpenPin(p)} onHold={() => setRemoving({ key: p.key, pinId: p.id })}>
                    <span className="picker-recent-ref">{labelFor(p.key)}</span>
                    <span className="picker-pin-progress">
                      {BOOK_BY_ID.get(book)?.name}, {stats.read ? `${percentRead(stats)} read` : 'not started'}
                    </span>
                    <time className="picker-recent-time" dateTime={new Date(p.at).toISOString()}>
                      {visitedAt(p.at)}
                    </time>
                  </PlaceRow>
                  <button
                    type="button"
                    className="icon-button picker-pin on"
                    onClick={() => reading.unpin(p.id)}
                    aria-label={`Unpin ${labelFor(p.key)}`}
                  >
                    <PinIcon filled />
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {recent.length > 0 && (
        <>
          <h3 className="picker-heading">Recent</h3>
          <ul className="picker-recent">
            {recent.map((r) => (
              <li key={r.key} className="picker-recent-item">
                <PlaceRow onChoose={() => onJump(r.key)} onHold={() => setRemoving({ key: r.key, pinId: null })}>
                  <span className="picker-recent-ref">{labelFor(r.key)}</span>
                  <time className="picker-recent-time" dateTime={new Date(r.at).toISOString()}>
                    {visitedAt(r.at)}
                  </time>
                </PlaceRow>
                {canPin && (
                  <button
                    type="button"
                    className="icon-button picker-pin"
                    onClick={() => reading.pin(r.key, r.at)}
                    aria-label={`Pin ${labelFor(r.key)}`}
                  >
                    <PinIcon />
                  </button>
                )}
              </li>
            ))}
          </ul>
          {pins.length === 0 && <p className="picker-pin-hint">Pin up to {MAX_PINS} places to keep side readings going.</p>}
          {!canPin && <p className="picker-pin-hint">You have {MAX_PINS} pins. Unpin one to pin another.</p>}
          {all.length > RECENT_FOLDED && (
            <button type="button" className="picker-recent-more" onClick={() => setShowAll(!showAll)} aria-expanded={showAll}>
              {showAll ? 'Show fewer' : `Show all ${all.length}`}
            </button>
          )}
        </>
      )}
      {(pins.length > 0 || recent.length > 0) && <p className="picker-pin-hint">Press and hold a place to remove it.</p>}
      {removing && (
        <ActionSheet
          title={labelFor(removing.key)}
          message={removing.pinId ? 'Removes it from Pinned and Recent.' : undefined}
          actions={[
            {
              label: removing.pinId ? 'Remove from Pinned' : 'Remove from Recent',
              danger: true,
              onSelect: () => {
                if (removing.pinId) reading.unpin(removing.pinId)
                reading.removeRecent(removing.key)
              },
            },
          ]}
          onClose={() => setRemoving(null)}
        />
      )}
    </section>
  )
}

type PlaceRowProps = { pinned?: boolean; onChoose: () => void; onHold: () => void; children: ReactNode }

/** A Pinned or Recent row: tap to open, press and hold to remove. */
function PlaceRow({ pinned, onChoose, onHold, children }: PlaceRowProps) {
  const longPress = useLongPress(onHold)
  return (
    <button
      type="button"
      className={`picker-recent-row${pinned ? ' pinned' : ''}`}
      onClick={() => !longPress.consumeClick() && onChoose()}
      {...longPress.handlers}
    >
      {children}
    </button>
  )
}

const MAX_RECENT_SHOWN = 15
/** Recent places shown before "Show all", so the books stay close. */
const RECENT_FOLDED = 5

/** "Today, 9:42 AM", "Yesterday, 8:15 PM", "Mon, Dec 14, 7:03 AM", "Dec 14, 2025, 7:03 AM". */
function visitedAt(at: number, now = new Date()): string {
  const date = new Date(at)
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  const days = Math.round((new Date(now.toDateString()).getTime() - new Date(date.toDateString()).getTime()) / 86_400_000)
  if (days === 0) return `Today, ${time}`
  if (days === 1) return `Yesterday, ${time}`
  const sameYear = date.getFullYear() === now.getFullYear()
  const day = date.toLocaleDateString(
    undefined,
    sameYear ? { weekday: 'short', month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' },
  )
  return `${day}, ${time}`
}

function Bar({ stats }: { stats: Stats }) {
  return (
    <span className="progress-bar" aria-hidden="true">
      <span style={{ transform: `scaleX(${stats.total ? stats.read / stats.total : 0})` }} />
    </span>
  )
}

const readLabel = (stats: Stats) => (stats.read === 0 ? '' : `, ${percentRead(stats)} read`)

type BookGridProps = { current: string; scrollToCurrent: boolean; onChoose: (id: string) => void; onHold: (id: string) => void }

function BookGrid({ current, scrollToCurrent, onChoose, onHold }: BookGridProps) {
  const currentRef = useRef<HTMLButtonElement>(null)
  const reading = useReading()

  // Start with the current book in view, unless Continue reading (at the top)
  // matters more.
  useEffect(() => {
    if (scrollToCurrent) currentRef.current?.scrollIntoView({ block: 'center' })
    // Only when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      {(['OT', 'NT'] as const).map((t) => (
        <section key={t} className="picker-section">
          <h3 className="picker-heading">{t === 'OT' ? 'Old Testament' : 'New Testament'}</h3>
          <div className="picker-grid books">
            {BOOKS.filter((b) => b.testament === t).map((b) => {
              const stats = reading.bookStats(b.id)
              return (
                <Tile
                  key={b.id}
                  tileRef={b.id === current ? currentRef : undefined}
                  current={b.id === current}
                  stats={stats}
                  label={`${b.name}${readLabel(stats)}`}
                  onChoose={() => onChoose(b.id)}
                  onHold={() => onHold(b.id)}
                >
                  {b.name}
                  {stats.read > 0 && <span className="picker-tile-percent">{percentRead(stats)}</span>}
                </Tile>
              )
            })}
          </div>
        </section>
      ))}
    </>
  )
}

type ChapterGridProps = { book: Book; current: number | null; onChoose: (c: number) => void; onHold: (c: number) => void }

function ChapterGrid({ book, current, onChoose, onHold }: ChapterGridProps) {
  const reading = useReading()
  return (
    <div className="picker-grid chapters" role="list" aria-label={`${book.name} chapters`}>
      {Array.from({ length: book.chapters }, (_, i) => i + 1).map((c) => {
        const stats = reading.chapterStats(book.id, c)
        return (
          <Tile
            key={c}
            role="listitem"
            current={c === current}
            stats={stats}
            label={`${book.id === 'PSA' ? 'Psalm' : 'Chapter'} ${c}${readLabel(stats)}`}
            onChoose={() => onChoose(c)}
            onHold={() => onHold(c)}
          >
            {c}
          </Tile>
        )
      })}
    </div>
  )
}

type TileProps = {
  current: boolean
  stats: Stats
  label: string
  role?: string
  tileRef?: Ref<HTMLButtonElement>
  onChoose: () => void
  onHold: () => void
  children: ReactNode
}

/** A book or chapter tile: tap to open, press and hold to mark read. */
function Tile({ current, stats, label, role, tileRef, onChoose, onHold, children }: TileProps) {
  const longPress = useLongPress(onHold)
  return (
    <button
      ref={tileRef}
      type="button"
      role={role}
      className={`picker-tile${current ? ' is-current' : ''}${stats.read ? ' has-read' : ''}`}
      style={readFillStyle(stats)}
      onClick={() => !longPress.consumeClick() && onChoose()}
      {...longPress.handlers}
      aria-label={label}
      aria-current={current ? 'true' : undefined}
    >
      {children}
    </button>
  )
}

/** The choices after pressing and holding a book or chapter tile. */
function MarkSheet({ book, c, onClose }: { book: Book; c: number | null; onClose: () => void }) {
  const reading = useReading()
  const stats = c ? reading.chapterStats(book.id, c) : reading.bookStats(book.id)
  const name = c ? `${book.id === 'PSA' ? 'Psalm' : book.name} ${c}` : book.name
  const actions = []
  if (stats.read < stats.total) actions.push({ label: `Mark ${name} as read`, onSelect: () => reading.setRead(book.id, c, true) })
  if (stats.read > 0) actions.push({ label: `Mark ${name} as unread`, onSelect: () => reading.setRead(book.id, c, false) })
  return (
    <ActionSheet
      title={name}
      message={stats.read ? `${percentRead(stats)} read` : 'Not started'}
      actions={actions}
      onClose={onClose}
    />
  )
}
