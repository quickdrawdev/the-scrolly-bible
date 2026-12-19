import { useEffect, useMemo, useState } from 'react'
import { useBookmarkActions, useBookmarks, type Bookmark } from '../lib/bookmarks'
import { BOOKS, BOOK_BY_ID } from '../lib/books'
import { loadBsb, useBsb } from '../lib/data'
import { useMyNotes } from '../lib/myNotes'
import { REACTIONS, reactionById, useReactions, type ReactionId } from '../lib/reactions'
import { formatVerse } from '../lib/refs'
import { CloseIcon, PencilIcon } from './icons'
import { Panel } from './Panel'
import { Segmented } from './Segmented'

type Props = {
  onClose: () => void
  onJump: (key: string) => void
}

type Filter = 'all' | 'notes'
type Order = 'newest' | 'bible'

const BOOK_ORDER = new Map(BOOKS.map((b, i) => [b.id, i]))

const parseKey = (key: string) => {
  const [book, c, v] = key.split('.')
  return { book, c: Number(c), v: Number(v) }
}

/** Sort key for Bible order: book, then chapter, then verse. */
const bibleOrder = (key: string) => {
  const { book, c, v } = parseKey(key)
  return (BOOK_ORDER.get(book) ?? 99) * 1e6 + c * 1e3 + v
}

/**
 * Bookmarks with search, a "with notes" filter, a filter by reaction, and
 * newest-first or Bible order (grouped by book). Writing a note or reacting
 * bookmarks the verse, so this is also where those are listed.
 */
export function BookmarksPanel({ onClose, onJump }: Props) {
  const { bookmarks } = useBookmarks()
  const { notes } = useMyNotes()
  const { reactions } = useReactions()
  const [filter, setFilter] = useState<Filter>('all')
  const [feeling, setFeeling] = useState<ReactionId | null>(null)
  const [order, setOrder] = useState<Order>('newest')
  const [query, setQuery] = useState('')
  const texts = useVerseTexts(bookmarks, query !== '')

  const withNotes = bookmarks.filter((b) => b.key in notes)
  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    let list = filter === 'notes' ? bookmarks.filter((b) => b.key in notes) : bookmarks
    if (feeling) list = list.filter((b) => reactions[b.key]?.id === feeling)
    if (words.length) {
      list = list.filter((b) => {
        const { book, c, v } = parseKey(b.key)
        const haystack = [formatVerse(book, c, v), texts.get(b.key) ?? '', notes[b.key]?.text ?? '', reactionById(reactions[b.key]?.id)?.label ?? ''].join(' ').toLowerCase()
        return words.every((w) => haystack.includes(w))
      })
    }
    return order === 'bible' ? [...list].sort((a, b) => bibleOrder(a.key) - bibleOrder(b.key)) : list
  }, [bookmarks, notes, reactions, filter, feeling, order, query, texts])

  // Reactions found on bookmarked verses, with counts, in the picker's order.
  const feelings = REACTIONS.map((r) => ({ ...r, count: bookmarks.filter((b) => reactions[b.key]?.id === r.id).length })).filter(
    (r) => r.count > 0,
  )

  if (bookmarks.length === 0) {
    return (
      <Panel title="Bookmarks" onClose={onClose}>
        <p className="empty-state">
          No bookmarks yet. Tap the bookmark at the top right of a verse, or press and hold a verse and choose{' '}
          <strong>Bookmark</strong>. Writing a note or reacting to a verse bookmarks it too.
        </p>
      </Panel>
    )
  }

  return (
    <Panel title="Bookmarks" onClose={onClose}>
      <div className="bookmark-tools">
        <input
          type="search"
          className="bookmark-search"
          placeholder="Search verses and notes"
          aria-label="Search bookmarks"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Segmented<Filter>
          labelledBy="bookmark-filter-label"
          value={filter}
          options={[
            ['all', `All (${bookmarks.length})`],
            ['notes', `With notes (${withNotes.length})`],
          ]}
          onChange={setFilter}
        />
        <span id="bookmark-filter-label" className="sr-only">
          Show
        </span>
        {feelings.length > 0 && (
          <div className="feeling-chips" role="group" aria-label="Filter by reaction">
            {feelings.map((r) => (
              <button
                key={r.id}
                type="button"
                className="feeling-chip"
                aria-pressed={feeling === r.id}
                aria-label={`${r.label}, ${r.count}`}
                onClick={() => setFeeling(feeling === r.id ? null : r.id)}
              >
                <span aria-hidden="true">{r.emoji}</span>
                <span aria-hidden="true">{r.label}</span>
                <span aria-hidden="true" className="feeling-count">
                  {r.count}
                </span>
              </button>
            ))}
          </div>
        )}
        <div className="bookmark-order">
          <span id="bookmark-order-label">Order</span>
          <Segmented<Order>
            labelledBy="bookmark-order-label"
            value={order}
            options={[
              ['newest', 'Newest'],
              ['bible', 'Bible order'],
            ]}
            onChange={setOrder}
          />
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="empty-state">
          {query
            ? 'Nothing matches your search.'
            : feeling
              ? 'No bookmarks match both filters.'
              : 'No notes yet. Write one at the bottom of a verse’s study notes.'}
        </p>
      ) : (
        <ul className="bookmark-list">
          {shown.map((b, i) => {
            const book = parseKey(b.key).book
            const newBook = order === 'bible' && (i === 0 || parseKey(shown[i - 1].key).book !== book)
            return (
              <BookmarkRow key={b.key} verseKey={b.key} heading={newBook ? BOOK_BY_ID.get(book)?.name : undefined} onOpen={() => onJump(b.key)} />
            )
          })}
        </ul>
      )}
    </Panel>
  )
}

/** Verse texts for searching: loads the books the bookmarks are in, once searching starts. */
function useVerseTexts(bookmarks: Bookmark[], enabled: boolean): Map<string, string> {
  const [texts, setTexts] = useState(new Map<string, string>())
  const books = [...new Set(bookmarks.map((b) => parseKey(b.key).book))].join(',')
  useEffect(() => {
    if (!enabled) return
    let live = true
    Promise.all(books.split(',').filter(Boolean).map((id) => loadBsb(id).then((bsb) => [id, bsb] as const))).then((loaded) => {
      if (!live) return
      const byBook = new Map(loaded)
      const next = new Map<string, string>()
      for (const b of bookmarks) {
        const { book, c, v } = parseKey(b.key)
        next.set(b.key, byBook.get(book)?.chapters[c - 1]?.[v - 1] ?? '')
      }
      setTexts(next)
    })
    return () => {
      live = false
    }
    // bookmarks only matter through the list of books
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, books])
  return texts
}

function BookmarkRow({ verseKey, heading, onOpen }: { verseKey: string; heading?: string; onOpen: () => void }) {
  const { book, c, v } = parseKey(verseKey)
  const bsb = useBsb(book)
  const { remove } = useBookmarkActions()
  const note = useMyNotes().notes[verseKey]
  const reaction = reactionById(useReactions().reactions[verseKey]?.id)
  const text = bsb?.chapters[c - 1]?.[v - 1] ?? ''
  const reference = formatVerse(book, c, v)

  return (
    <>
      {heading && <li className="bookmark-book">{heading}</li>}
      <li className="bookmark-row">
        <button type="button" className="bookmark-open" onClick={onOpen}>
          <span className="bookmark-ref">
            {reference}
            {reaction && (
              <span className="bookmark-reaction" role="img" aria-label={`, ${reaction.label}`}>
                {reaction.emoji}
              </span>
            )}
          </span>
          <span className="bookmark-text">{text.replace(/\n/g, ' ')}</span>
          {note && (
            <span className="bookmark-note">
              <PencilIcon size={14} />
              <span>{note.text}</span>
            </span>
          )}
        </button>
        <button type="button" className="icon-button" onClick={() => void remove(verseKey)} aria-label={`Remove bookmark ${reference}`}>
          <CloseIcon />
        </button>
      </li>
    </>
  )
}
