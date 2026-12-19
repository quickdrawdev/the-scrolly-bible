// How a verse made you feel: one reaction per verse, stored on the device.
// Keys are feed keys ("JHN.3.16"). Reacting also bookmarks the verse, so the
// Bookmarks screen can filter by feeling.

import { Preferences } from '@capacitor/preferences'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useBookmarks } from './bookmarks'

/**
 * The reactions on offer, in the picker's order: one row each of uplifted,
 * steady and searching, and hard feelings. Ids are what's stored, so keep
 * them stable (some labels have changed since: happy is Joyful, calm is
 * Peaceful, strong is Strengthened). Labels are for screen readers and the
 * Bookmarks filter.
 */
export const REACTIONS = [
  // Uplifted
  { id: 'happy', emoji: '😊', label: 'Joyful' },
  { id: 'loved', emoji: '🥰', label: 'Loved' },
  { id: 'grateful', emoji: '🙏', label: 'Grateful' },
  { id: 'praise', emoji: '🙌', label: 'Praise' },
  // Steady and searching
  { id: 'amazed', emoji: '😮', label: 'Amazed' },
  { id: 'calm', emoji: '😌', label: 'Peaceful' },
  { id: 'strong', emoji: '💪', label: 'Strengthened' },
  { id: 'questioning', emoji: '🤔', label: 'Questioning' },
  // Hard
  { id: 'convicted', emoji: '😔', label: 'Convicted' },
  { id: 'sad', emoji: '😢', label: 'Sad' },
  { id: 'anxious', emoji: '😰', label: 'Anxious' },
  { id: 'angry', emoji: '😠', label: 'Angry' },
] as const

export type ReactionId = (typeof REACTIONS)[number]['id']
export type Reaction = (typeof REACTIONS)[number]
export type Reactions = Record<string, { id: ReactionId; at: number }>

const BY_ID = new Map<string, Reaction>(REACTIONS.map((r) => [r.id, r]))
export const reactionById = (id: string | undefined) => (id ? BY_ID.get(id) : undefined)

const KEY = 'reactions'

/** Reactions that were merged into another, so saved ones carry over. */
const RENAMED: Record<string, ReactionId> = { worried: 'anxious', afraid: 'anxious', confused: 'questioning' }

export async function loadReactions(): Promise<Reactions> {
  const raw = (await Preferences.get({ key: KEY })).value
  try {
    const all = raw ? JSON.parse(raw) : {}
    if (!all || typeof all !== 'object') return {}
    const out: Reactions = {}
    for (const [key, r] of Object.entries(all as Record<string, { id: string; at: number }>)) {
      const id = RENAMED[r?.id] ?? r?.id
      // Drop any reaction this version doesn't know.
      if (BY_ID.has(id)) out[key] = { id: id as ReactionId, at: r.at }
    }
    return out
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
