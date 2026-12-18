// The reader's own notes on verses, stored on the device. Keys are feed keys
// ("JHN.3.16"). Notes stay on this phone: uninstalling the app removes them.

import { Preferences } from '@capacitor/preferences'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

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

  const save = useCallback((key: string, text: string) => {
    setNotes((all) => {
      const next = { ...all }
      if (text.trim()) next[key] = { text, updated: Date.now() }
      else delete next[key]
      void Preferences.set({ key: KEY, value: JSON.stringify(next) })
      return next
    })
  }, [])

  const value = useMemo(() => ({ notes, save }), [notes, save])
  return <MyNotesContext.Provider value={value}>{children}</MyNotesContext.Provider>
}

export function useMyNotes(): MyNotesContextValue {
  const ctx = useContext(MyNotesContext)
  if (!ctx) throw new Error('useMyNotes must be used inside MyNotesProvider')
  return ctx
}
