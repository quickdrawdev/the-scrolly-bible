// The reader's own notes on verses, stored on the device. Keys are feed keys
// ("JHN.3.16"). Writing a note also bookmarks the verse, so notes are easy to
// find again from Bookmarks. Uninstalling the app removes them (back up first).

import { Preferences } from '@capacitor/preferences'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useBookmarks } from './bookmarks'

export type MyNote = { text: string; updated: number }
export type MyNotes = Record<string, MyNote>

const KEY = 'myNotes'

export async function loadMyNotes(): Promise<MyNotes> {
  const raw = (await Preferences.get({ key: KEY })).value
  try {
    const notes = raw ? JSON.parse(raw) : {}
    return notes && typeof notes === 'object' ? notes : {}
  } catch {
    return {}
  }
}

type MyNotesContextValue = {
  notes: MyNotes
  /** Saves the text, or deletes the note when the text is blank. */
  save: (key: string, text: string) => void
}

const MyNotesContext = createContext<MyNotesContextValue | null>(null)

export function MyNotesProvider({ initial, children }: { initial: MyNotes; children: ReactNode }) {
  const [notes, setNotes] = useState(initial)
  const { add: addBookmark } = useBookmarks()

  const save = useCallback((key: string, text: string) => {
    if (text.trim()) addBookmark(key)
    setNotes((all) => {
      const next = { ...all }
      if (text.trim()) next[key] = { text, updated: Date.now() }
      else delete next[key]
      void Preferences.set({ key: KEY, value: JSON.stringify(next) })
      return next
    })
  }, [addBookmark])

  const value = useMemo(() => ({ notes, save }), [notes, save])
  return <MyNotesContext.Provider value={value}>{children}</MyNotesContext.Provider>
}

export function useMyNotes(): MyNotesContextValue {
  const ctx = useContext(MyNotesContext)
  if (!ctx) throw new Error('useMyNotes must be used inside MyNotesProvider')
  return ctx
}
