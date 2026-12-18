// Bookmarked verses, stored on the device. Keys are feed keys ("JHN.3.16").

import { Preferences } from '@capacitor/preferences'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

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
