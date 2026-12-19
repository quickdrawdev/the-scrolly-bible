// How a verse made you feel: one reaction per verse, stored on the device.
// Keys are feed keys ("JHN.3.16"). Reacting also bookmarks the verse, so the
// Bookmarks screen can filter by feeling.

import { Preferences } from '@capacitor/preferences'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useBookmarks } from './bookmarks'

/**
 * The reactions on offer, in the picker's order: one row each of uplifted,
 * steady and searching, and hard feelings. Ids are what's stored, so keep
 * them stable. Labels are for screen readers and the Bookmarks filter.
 */
export const REACTIONS = [
  // Uplifted
  { id: 'happy', emoji: '😊', label: 'Happy' },
  { id: 'loved', emoji: '🥰', label: 'Loved' },
  { id: 'grateful', emoji: '🙏', label: 'Grateful' },
  { id: 'amazed', emoji: '😮', label: 'Amazed' },
  // Steady and searching
  { id: 'calm', emoji: '😌', label: 'Calm' },
  { id: 'strong', emoji: '💪', label: 'Strong' },
  { id: 'confused', emoji: '😕', label: 'Confused' },
  { id: 'convicted', emoji: '😔', label: 'Convicted' },
  // Hard
  { id: 'sad', emoji: '😢', label: 'Sad' },
  { id: 'worried', emoji: '😟', label: 'Worried' },
  { id: 'afraid', emoji: '😨', label: 'Afraid' },
  { id: 'angry', emoji: '😠', label: 'Angry' },
] as const

export type ReactionId = (typeof REACTIONS)[number]['id']
export type Reaction = (typeof REACTIONS)[number]
export type Reactions = Record<string, { id: ReactionId; at: number }>

const BY_ID = new Map<string, Reaction>(REACTIONS.map((r) => [r.id, r]))
export const reactionById = (id: string | undefined) => (id ? BY_ID.get(id) : undefined)

const KEY = 'reactions'

export async function loadReactions(): Promise<Reactions> {
  const raw = (await Preferences.get({ key: KEY })).value
  try {
    const all = raw ? JSON.parse(raw) : {}
    if (!all || typeof all !== 'object') return {}
    // Drop any reaction this version doesn't know.
    return Object.fromEntries(Object.entries(all as Reactions).filter(([, r]) => BY_ID.has(r?.id)))
  } catch {
    return {}
  }
}

type ReactionsContextValue = {
  reactions: Reactions
  /** Set the verse's reaction, or clear it with null. */
  react: (key: string, id: ReactionId | null) => void
}

const ReactionsContext = createContext<ReactionsContextValue | null>(null)

export function ReactionsProvider({ initial, children }: { initial: Reactions; children: ReactNode }) {
  const [reactions, setReactions] = useState(initial)
  const { add: addBookmark } = useBookmarks()

  const react = useCallback(
    (key: string, id: ReactionId | null) => {
      if (id) addBookmark(key)
      setReactions((all) => {
        const next = { ...all }
        if (id) next[key] = { id, at: Date.now() }
        else delete next[key]
        void Preferences.set({ key: KEY, value: JSON.stringify(next) })
        return next
      })
    },
    [addBookmark],
  )

  const value = useMemo(() => ({ reactions, react }), [reactions, react])
  return <ReactionsContext.Provider value={value}>{children}</ReactionsContext.Provider>
}

export function useReactions(): ReactionsContextValue {
  const ctx = useContext(ReactionsContext)
  if (!ctx) throw new Error('useReactions must be used inside ReactionsProvider')
  return ctx
}
