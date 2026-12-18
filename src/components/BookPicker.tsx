import { useEffect, useRef, useState } from 'react'
import { BOOKS, BOOK_BY_ID, type Book } from '../lib/books'
import { percentRead, readFillStyle, useReading, type Stats } from '../lib/reading'
import { Panel } from './Panel'

type Props = {
  /** Book and chapter currently in the feed, highlighted in the grids. */
  currentBook: string
  currentChapter: number
  onClose: () => void
  /** Jump to verse 1 of the chosen chapter. */
  onChoose: (book: string, chapter: number) => void
  onReadIntro: (book: string) => void
}

/** Two steps: a grid of books by testament, then a grid of chapter numbers. */
export function BookPicker({ currentBook, currentChapter, onClose, onChoose, onReadIntro }: Props) {
  const [book, setBook] = useState<Book | null>(null)

  if (book) {
    return (
      <Panel title={book.name} label={`Choose a chapter of ${book.name}`} onClose={onClose} onBack={() => setBook(null)}>
        <ChapterGrid
          book={book}
          current={book.id === currentBook ? currentChapter : null}
          onChoose={(c) => onChoose(book.id, c)}
        />
        <button type="button" className="pill picker-intro" onClick={() => onReadIntro(book.id)}>
          Read the introduction to {book.name}
        </button>
      </Panel>
    )
  }

  return (
    <Panel title="Books" label="Choose a book" onClose={onClose}>
      <BookGrid
        current={currentBook}
        onChoose={(id) => {
          const b = BOOK_BY_ID.get(id)!
          // One-chapter books go straight to the text.
          if (b.chapters === 1) onChoose(id, 1)
          else setBook(b)
        }}
      />
    </Panel>
  )
}

/** Tiles fill from the left as you read. */
const readFill = readFillStyle

const readLabel = (stats: Stats) => (stats.read === 0 ? '' : `, ${percentRead(stats)} read`)

function BookGrid({ current, onChoose }: { current: string; onChoose: (id: string) => void }) {
  const currentRef = useRef<HTMLButtonElement>(null)
  const reading = useReading()

  // Start with the current book in view.
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'center' })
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
                  style={readFill(stats)}
                  onClick={() => onChoose(b.id)}
                  aria-label={`${b.name}${readLabel(stats)}`}
                  aria-current={b.id === current ? 'true' : undefined}
                >
                  {b.name}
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
            style={readFill(stats)}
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
