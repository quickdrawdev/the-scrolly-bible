// Which passage notes the reader has read, so the notes button stops asking
// for attention at the end of those passages. Kept on the device as a list of
// "JHN.3:16-3:18". Notes on a single verse never ask, so they aren't kept.

import { Preferences } from '@capacitor/preferences'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { isRange } from './refs'

// Named for the notes it's about: other study notes cover other passages.
const KEY = 'readTyndaleNotes'

export async function loadReadNotes(): Promise<string[]> {
  const raw = (await Preferences.get({ key: KEY })).value
  try {
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

type Passage = { start: string; end: string }
const keyOf = (book: string, p: Passage) => `${book}.${p.start}-${p.end}`

type ReadNotesContextValue = {
  isNoteRead: (book: string, passage: Passage) => boolean
  markNotesRead: (book: string, passages: Passage[]) => void
  /** Forget them all, for a new read-through. */
  resetReadNotes: () => void
}

const ReadNotesContext = createContext<ReadNotesContextValue | null>(null)

export function ReadNotesProvider({ initial, children }: { initial: string[]; children: ReactNode }) {
  const [read, setRead] = useState(() => new Set(initial))

  const markNotesRead = useCallback((book: string, passages: Passage[]) => {
    setRead((all) => {
      const fresh = passages.filter((p) => isRange(p.start, p.end)).map((p) => keyOf(book, p)).filter((k) => !all.has(k))
      if (!fresh.length) return all
      const next = new Set([...all, ...fresh])
      void Preferences.set({ key: KEY, value: JSON.stringify([...next]) })
      return next
    })
  }, [])

  const resetReadNotes = useCallback(() => {
    void Preferences.remove({ key: KEY })
    setRead(new Set())
  }, [])

  const value = useMemo(
    () => ({ isNoteRead: (book: string, p: Passage) => read.has(keyOf(book, p)), markNotesRead, resetReadNotes }),
    [read, markNotesRead, resetReadNotes],
  )
  return <ReadNotesContext.Provider value={value}>{children}</ReadNotesContext.Provider>
}

export function useReadNotes(): ReadNotesContextValue {
  const ctx = useContext(ReadNotesContext)
  if (!ctx) throw new Error('useReadNotes must be used inside ReadNotesProvider')
  return ctx
}
