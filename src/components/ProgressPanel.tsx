import { useState } from 'react'
import { BOOKS, type Book } from '../lib/books'
import type { Feed } from '../lib/feed'
import { percentRead, readFillStyle, useReading, type Stats } from '../lib/reading'
import { Panel } from './Panel'

type Props = {
  feed: Feed
  onClose: () => void
  /** Go to the reading place. */
  onContinue: () => void
  /** Go to a card by key, e.g. "JHN.3.16". */
  onJump: (key: string) => void
  labelFor: (key: string) => string
}

/** Whole-Bible, per-book and per-chapter reading progress, plus recent places. */
export function ProgressPanel({ onClose, onContinue, onJump, labelFor }: Props) {
  const reading = useReading()
  const [openBook, setOpenBook] = useState<string | null>(null)
  const bible = reading.bibleStats()

  return (
    <Panel title="Reading progress" onClose={onClose}>
      <section className="progress-place">
        <p className="progress-label">Your reading place</p>
        <p className="progress-place-ref">{labelFor(reading.place)}</p>
        <button type="button" className="pill progress-continue" onClick={onContinue}>
          Continue reading
        </button>
      </section>

      <section className="progress-bible" aria-label="Whole Bible">
        <p className="progress-percent">{percent(bible)}</p>
        <Bar stats={bible} />
        <p className="progress-label">
          {bible.read.toLocaleString()} of {bible.total.toLocaleString()} verses read
        </p>
      </section>

      {(['OT', 'NT'] as const).map((t) => (
        <section key={t} className="progress-section">
          <h3 className="settings-heading">{t === 'OT' ? 'Old Testament' : 'New Testament'}</h3>
          <ul className="progress-books">
            {BOOKS.filter((b) => b.testament === t).map((b) => (
              <BookRow
                key={b.id}
                book={b}
                open={openBook === b.id}
                onToggle={() => setOpenBook((id) => (id === b.id ? null : b.id))}
                onJump={onJump}
              />
            ))}
          </ul>
        </section>
      ))}

      {reading.recent.length > 0 && (
        <section className="progress-section">
          <h3 className="settings-heading">Recent places</h3>
          <ul className="recent-list">
            {reading.recent.map((r) => (
              <li key={r.key}>
                <button type="button" className="recent-row" onClick={() => onJump(r.key)}>
                  <span>{labelFor(r.key)}</span>
                  <span className="recent-time">{timeAgo(r.at)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Panel>
  )
}

function BookRow({ book, open, onToggle, onJump }: { book: Book; open: boolean; onToggle: () => void; onJump: (key: string) => void }) {
  const reading = useReading()
  const stats = reading.bookStats(book.id)
  const chapters = Array.from({ length: book.chapters }, (_, i) => i + 1)

  /** The first verse of the chapter you haven't read, else its first verse. */
  const resume = (c: number) => {
    const { total } = reading.chapterStats(book.id, c)
    for (let v = 1; v <= total + 2; v++) if (!reading.isRead(book.id, c, v)) return `${book.id}.${c}.${v}`
    return `${book.id}.${c}.1`
  }

  return (
    <li className="progress-book">
      <button type="button" className="progress-book-row" onClick={onToggle} aria-expanded={open}>
        <span className="progress-book-name">{book.name}</span>
        <Bar stats={stats} />
        <span className="progress-book-percent">{percent(stats)}</span>
      </button>
      {open && (
        <div className="picker-grid chapters progress-chapters" role="list" aria-label={`${book.name} chapters`}>
          {chapters.map((c) => {
            const s = reading.chapterStats(book.id, c)
            const state = chapterState(s)
            return (
              <button
                key={c}
                type="button"
                role="listitem"
                className={`picker-tile${s.read ? ' has-read' : ''}`}
                style={readFillStyle(s)}
                onClick={() => onJump(resume(c))}
                aria-label={`Chapter ${c}, ${state === 'done' ? 'read' : state === 'partial' ? `${s.read} of ${s.total} verses read` : 'not read'}`}
              >
                {c}
              </button>
            )
          })}
        </div>
      )}
    </li>
  )
}

function Bar({ stats }: { stats: Stats }) {
  return (
    <span className="progress-bar" aria-hidden="true">
      <span style={{ transform: `scaleX(${stats.total ? stats.read / stats.total : 0})` }} />
    </span>
  )
}

function chapterState({ read, total }: Stats): 'done' | 'partial' | 'unread' {
  if (total > 0 && read >= total) return 'done'
  return read > 0 ? 'partial' : 'unread'
}

const percent = percentRead

function timeAgo(at: number): string {
  const minutes = Math.round((Date.now() - at) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  if (hours < 48) return 'yesterday'
  return new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
