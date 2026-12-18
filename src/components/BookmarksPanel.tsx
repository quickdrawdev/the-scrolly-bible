import { useBookmarks } from '../lib/bookmarks'
import { useBsb } from '../lib/data'
import { formatVerse } from '../lib/refs'
import { CloseIcon } from './icons'
import { Panel } from './Panel'

type Props = {
  onClose: () => void
  onJump: (key: string) => void
}

export function BookmarksPanel({ onClose, onJump }: Props) {
  const { bookmarks, remove } = useBookmarks()

  return (
    <Panel title="Bookmarks" onClose={onClose}>
      {bookmarks.length === 0 ? (
        <p className="empty-state">
          No bookmarks yet. Tap the bookmark at the top right of a verse, or press and hold a verse and choose <strong>Bookmark</strong>.
        </p>
      ) : (
        <ul className="bookmark-list">
          {bookmarks.map((b) => (
            <BookmarkRow key={b.key} verseKey={b.key} onOpen={() => onJump(b.key)} onRemove={() => remove(b.key)} />
          ))}
        </ul>
      )}
    </Panel>
  )
}

function BookmarkRow({ verseKey, onOpen, onRemove }: { verseKey: string; onOpen: () => void; onRemove: () => void }) {
  const [book, c, v] = verseKey.split('.')
  const bsb = useBsb(book)
  const text = bsb?.chapters[Number(c) - 1]?.[Number(v) - 1] ?? ''
  const reference = formatVerse(book, Number(c), Number(v))

  return (
    <li className="bookmark-row">
      <button type="button" className="bookmark-open" onClick={onOpen}>
        <span className="bookmark-ref">{reference}</span>
        <span className="bookmark-text">{text.replace(/\n/g, ' ')}</span>
      </button>
      <button type="button" className="icon-button" onClick={onRemove} aria-label={`Remove bookmark ${reference}`}>
        <CloseIcon />
      </button>
    </li>
  )
}
