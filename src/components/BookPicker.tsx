import { useEffect, useRef, useState } from 'react'
import { BOOKS, BOOK_BY_ID, type Book } from '../lib/books'
import { percentRead, readFillStyle, useReading, type Stats } from '../lib/reading'
import { Panel } from './Panel'

type Props = {
  /** Book and chapter currently in the feed, highlighted in the grids. */
  currentBook: string
  currentChapter: number
  /** Whether the feed is away from the reading place (shows Continue reading). */
  awayFromPlace: boolean
  onClose: () => void
  /** Go to a card by key, e.g. "JHN.3.16". */
  onJump: (key: string) => void
  /** Go to the reading place. */
  onContinue: () => void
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
        />
        <button type="button" className="pill picker-intro" onClick={() => onReadIntro(book.id)}>
          Read the introduction to {book.name}
        </button>
      </Panel>
    )
  }

  return (
    <Panel title="Books" label="Choose a book" onClose={onClose}>
      <ProgressSummary {...props} />
      <BookGrid
        current={currentBook}
        scrollToCurrent={!props.awayFromPlace}
        onChoose={(id) => {
          const b = BOOK_BY_ID.get(id)!
          // One-chapter books go straight to the text.
          if (b.chapters === 1) onJump(reading.resumeKey(id, 1))
          else setBook(b)
        }}
      />
    </Panel>
  )
}

function ProgressSummary({ awayFromPlace, onContinue, onJump, labelFor }: Props) {
  const reading = useReading()
  const bible = reading.bibleStats()
  // The reading place is already the first thing offered, so leave it out here.
  const recent = reading.recent.filter((r) => r.key !== reading.place).slice(0, 12)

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
      {recent.length > 0 && (
        <>
          <h3 className="picker-heading">Recent</h3>
          <ul className="picker-recent">
            {recent.map((r) => (
              <li key={r.key}>
                <button type="button" className="pill" onClick={() => onJump(r.key)}>
                  {labelFor(r.key)}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function Bar({ stats }: { stats: Stats }) {
  return (
    <span className="progress-bar" aria-hidden="true">
      <span style={{ transform: `scaleX(${stats.total ? stats.read / stats.total : 0})` }} />
    </span>
  )
}

const readLabel = (stats: Stats) => (stats.read === 0 ? '' : `, ${percentRead(stats)} read`)

type BookGridProps = { current: string; scrollToCurrent: boolean; onChoose: (id: string) => void }

function BookGrid({ current, scrollToCurrent, onChoose }: BookGridProps) {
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
                <button
                  key={b.id}
                  ref={b.id === current ? currentRef : undefined}
                  type="button"
                  className={`picker-tile${b.id === current ? ' is-current' : ''}${stats.read ? ' has-read' : ''}`}
                  style={readFillStyle(stats)}
                  onClick={() => onChoose(b.id)}
                  aria-label={`${b.name}${readLabel(stats)}`}
                  aria-current={b.id === current ? 'true' : undefined}
                >
                  {b.name}
                  {stats.read > 0 && <span className="picker-tile-percent">{percentRead(stats)}</span>}
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </>
  )
}

function ChapterGrid({ book, current, onChoose }: { book: Book; current: number | null; onChoose: (c: number) => void }) {
  const reading = useReading()
  return (
    <div className="picker-grid chapters" role="list" aria-label={`${book.name} chapters`}>
      {Array.from({ length: book.chapters }, (_, i) => i + 1).map((c) => {
        const stats = reading.chapterStats(book.id, c)
        return (
          <button
            key={c}
            type="button"
            role="listitem"
            className={`picker-tile${c === current ? ' is-current' : ''}${stats.read ? ' has-read' : ''}`}
            style={readFillStyle(stats)}
            onClick={() => onChoose(c)}
            aria-label={`${book.id === 'PSA' ? 'Psalm' : 'Chapter'} ${c}${readLabel(stats)}`}
            aria-current={c === current ? 'true' : undefined}
          >
            {c}
          </button>
        )
      })}
    </div>
  )
}
