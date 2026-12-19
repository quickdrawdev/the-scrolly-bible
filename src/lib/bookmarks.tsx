// Bookmarked verses, stored on the device. Keys are feed keys ("JHN.3.16").

import { Preferences } from '@capacitor/preferences'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useConfirm } from './confirm'
import { useMyNotes } from './myNotes'
import { useReactions } from './reactions'
import { formatVerse } from './refs'

export type Bookmark = { key: string; added: number }

const KEY = 'bookmarks'

export async function loadBookmarks(): Promise<Bookmark[]> {
  const raw = (await Preferences.get({ key: KEY })).value
  try {
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

type BookmarksContextValue = {
  /** Newest first. */
  bookmarks: Bookmark[]
  isBookmarked: (key: string) => boolean
  toggle: (key: string) => void
  /** Adds the bookmark if it isn't there already. */
  add: (key: string) => void
  remove: (key: string) => void
}

const BookmarksContext = createContext<BookmarksContextValue | null>(null)

export function BookmarksProvider({ initial, children }: { initial: Bookmark[]; children: ReactNode }) {
  const [bookmarks, setBookmarks] = useState(initial)

  const save = useCallback((change: (list: Bookmark[]) => Bookmark[]) => {
    setBookmarks((list) => {
      const next = change(list)
      void Preferences.set({ key: KEY, value: JSON.stringify(next) })
      return next
    })
  }, [])

  const value = useMemo<BookmarksContextValue>(() => {
    const keys = new Set(bookmarks.map((b) => b.key))
    return {
      bookmarks,
      isBookmarked: (key) => keys.has(key),
      toggle: (key) =>
        save((list) => (list.some((b) => b.key === key) ? list.filter((b) => b.key !== key) : [{ key, added: Date.now() }, ...list])),
      add: (key) => save((list) => (list.some((b) => b.key === key) ? list : [{ key, added: Date.now() }, ...list])),
      remove: (key) => save((list) => list.filter((b) => b.key !== key)),
    }
  }, [bookmarks, save])

  return <BookmarksContext.Provider value={value}>{children}</BookmarksContext.Provider>
}

export function useBookmarks(): BookmarksContextValue {
  const ctx = useContext(BookmarksContext)
  if (!ctx) throw new Error('useBookmarks must be used inside BookmarksProvider')
  return ctx
}

/**
 * Bookmark actions for buttons: adding is instant, removing asks first (and
 * says that a note on the verse is kept).
 */
export function useBookmarkActions() {
  const bookmarks = useBookmarks()
  const confirm = useConfirm()
  const { notes } = useMyNotes()
  const { reactions } = useReactions()

  const remove = useCallback(
    async (key: string) => {
      const [book, c, v] = key.split('.')
      const ok = await confirm({
        title: `Remove bookmark on ${formatVerse(book, Number(c), Number(v))}?`,
        message: keptMessage(key in notes, key in reactions),
        confirmLabel: 'Remove bookmark',
      })
      if (ok) bookmarks.remove(key)
    },
    [bookmarks, confirm, notes, reactions],
  )

  const toggle = useCallback(
    (key: string) => (bookmarks.isBookmarked(key) ? void remove(key) : bookmarks.add(key)),
    [bookmarks, remove],
  )

  return { toggle, remove, isBookmarked: bookmarks.isBookmarked }
}

function keptMessage(note: boolean, reaction: boolean): string | undefined {
  if (note && reaction) return 'Your note and reaction on this verse are kept. You can find the note again in the study notes.'
  if (note) return 'Your note on this verse is kept. You can find it again in the study notes.'
  if (reaction) return 'Your reaction on this verse is kept.'
  return undefined
}
