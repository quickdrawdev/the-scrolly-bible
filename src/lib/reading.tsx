// Reading progress, stored on the device:
//
// - The reading place: your main thread through the Bible. It follows you as
//   you swipe, but not when you jump away (a reference, the picker, a
//   bookmark). Then you are "on a tangent" until you return or choose to read
//   from the new spot.
// - Which verses you have read: a verse counts once it has been on screen for
//   a couple of seconds. Kept as one bit per verse slot, per book.
// - Pins: up to 3 side threads (say, Psalms alongside Romans). Open a pin and
//   swipe on from it, and the pin moves with you; jump anywhere else and it
//   stays where you left it.
// - Recent places: the last 15 chapters you visited, newest first, each with
//   the last verse you were on there and when.

import { Preferences } from '@capacitor/preferences'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { BOOKS, BSB_OMITTED_VERSES } from './books'
import type { VerseCounts } from './data'

export type Recent = { key: string; at: number }
export type Pin = { id: string; key: string; at: number }
export type PlaceState = {
  place: string
  tangent: boolean
  recent: Recent[]
  /** The last day a verse was read, as "YYYY-MM-DD" in local time. */
  lastReadDay?: string
  pins?: Pin[]
  /** The pin you opened and are reading on from, which moves as you swipe. */
  following?: string | null
}
export type Stats = { read: number; total: number }

const PLACE_KEY = 'reading'
const READ_KEY = 'readVerses'
const MAX_RECENT = 15
export const MAX_PINS = 3

// ---------------------------------------------------------------------------
// Verse slots: each book's verses numbered 0..n-1 in order.

type BookSlots = {
  /** First slot of each chapter. */
  starts: number[]
  sizes: number[]
  size: number
  /** Slots the BSB leaves out, which never count. */
  omitted: Set<number>
}

function buildSlots(counts: VerseCounts): Map<string, BookSlots> {
  const slots = new Map<string, BookSlots>()
  for (const { id } of BOOKS) {
    const sizes = counts[id] ?? []
    const starts: number[] = []
    let size = 0
    for (const n of sizes) {
      starts.push(size)
      size += n
    }
    slots.set(id, { starts, sizes, size, omitted: new Set() })
  }
  for (const ref of BSB_OMITTED_VERSES) {
    const [id, cv] = ref.split(' ')
    const [c, v] = cv.split(':').map(Number)
    const s = slots.get(id)
    if (s) s.omitted.add(s.starts[c - 1] + v - 1)
  }
  return slots
}

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
const fromBase64 = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0))

// ---------------------------------------------------------------------------
// Loading

export type ReadingData = { place: PlaceState | null; read: Record<string, string> }

export async function loadReading(): Promise<ReadingData> {
  const [place, read] = await Promise.all([Preferences.get({ key: PLACE_KEY }), Preferences.get({ key: READ_KEY })])
  const parse = <T,>(raw: string | null, fallback: T): T => {
    try {
      return raw ? (JSON.parse(raw) as T) : fallback
    } catch {
      return fallback
    }
  }
  return { place: parse<PlaceState | null>(place.value, null), read: parse<Record<string, string>>(read.value, {}) }
}

// ---------------------------------------------------------------------------
// Context

type ReadingContextValue = PlaceState & {
  /** Swiped to (or settled on) a card: moves the place unless on a tangent. */
  arrive: (key: string) => void
  /** Jumped away from the reading place. */
  startTangent: () => void
  /** Make the given card the reading place and end the tangent. */
  readFrom: (key: string) => void
  markRead: (book: string, c: number, v: number) => void
  /** Mark a whole chapter (or, with no chapter, a whole book) read or unread. */
  setRead: (book: string, c: number | null, read: boolean) => void
  /** Clear all read verses, for a new read-through. The reading place stays. */
  resetProgress: () => void
  isRead: (book: string, c: number, v: number) => boolean
  chapterStats: (book: string, c: number) => Stats
  bookStats: (book: string) => Stats
  bibleStats: () => Stats
  /** Where to pick up a chapter: its first unread verse, or verse 1 if all are read. */
  resumeKey: (book: string, c: number) => string
  /** Changes whenever a verse is marked read, for memoizing on. */
  readVersion: number
  pins: Pin[]
  /** Pin a recent place, keeping its time. */
  pin: (key: string, at: number) => void
  unpin: (id: string) => void
  /** Drop a chapter from the recent list. */
  removeRecent: (key: string) => void
  follow: (id: string | null) => void
}

const ReadingContext = createContext<ReadingContextValue | null>(null)

type ProviderProps = { counts: VerseCounts; initial: ReadingData; startKey: string; children: ReactNode }

export function ReadingProvider({ counts, initial, startKey, children }: ProviderProps) {
  const slots = useMemo(() => buildSlots(counts), [counts])
  // First run: the reading place starts where the reader already is.
  const [state, setState] = useState<PlaceState>(() => initial.place ?? { place: startKey, tangent: false, recent: [] })

  // One bit per verse slot, per book. Changed in place; readVersion signals it.
  const [bits] = useState(() => {
    const map = new Map<string, Uint8Array>()
    for (const [id, s] of slots) {
      const saved = initial.read[id]
      const bytes = new Uint8Array(Math.ceil(s.size / 8))
      if (saved) bytes.set(fromBase64(saved).subarray(0, bytes.length))
      map.set(id, bytes)
    }
    return map
  })
  const [readVersion, setReadVersion] = useState(0)

  useEffect(() => {
    void Preferences.set({ key: PLACE_KEY, value: JSON.stringify(state) })
  }, [state])

  // Save read verses shortly after they change.
  useEffect(() => {
    if (readVersion === 0) return
    const t = window.setTimeout(() => {
      const out: Record<string, string> = {}
      for (const [id, bytes] of bits) if (bytes.some((b) => b)) out[id] = toBase64(bytes)
      void Preferences.set({ key: READ_KEY, value: JSON.stringify(out) })
    }, 1000)
    return () => window.clearTimeout(t)
  }, [readVersion, bits])

  const arrive = useCallback((key: string) => {
    setState((s) => {
      const recent = addRecent(s.recent, key)
      const pins = s.following ? s.pins?.map((p) => (p.id === s.following ? { ...p, key, at: Date.now() } : p)) : s.pins
      if (s.tangent) return key === s.place ? { ...s, tangent: false, recent, pins } : { ...s, recent, pins }
      return { ...s, place: key, recent, pins }
    })
  }, [])

  const pin = useCallback(
    (key: string, at: number) =>
      setState((s) => {
        const pins = s.pins ?? []
        if (pins.length >= MAX_PINS || pins.some((p) => chapterOf(p.key) === chapterOf(key))) return s
        return { ...s, pins: [...pins, { id: String(Date.now()), key, at }] }
      }),
    [],
  )
  const unpin = useCallback(
    (id: string) =>
      setState((s) => ({ ...s, pins: (s.pins ?? []).filter((p) => p.id !== id), following: s.following === id ? null : s.following })),
    [],
  )
  const removeRecent = useCallback(
    (key: string) => setState((s) => ({ ...s, recent: s.recent.filter((r) => chapterOf(r.key) !== chapterOf(key)) })),
    [],
  )
  /** Start following a pin (just opened it), or stop following (jumped elsewhere). */
  const follow = useCallback(
    (id: string | null) => setState((s) => ((s.following ?? null) === id ? s : { ...s, following: id })),
    [],
  )

  const startTangent = useCallback(() => setState((s) => (s.tangent ? s : { ...s, tangent: true })), [])
  const readFrom = useCallback((key: string) => setState((s) => ({ ...s, place: key, tangent: false })), [])

  const slotOf = useCallback(
    (book: string, c: number, v: number): [Uint8Array, number] | null => {
      const s = slots.get(book)
      const bytes = bits.get(book)
      if (!s || !bytes || c < 1 || c > s.sizes.length || v < 1 || v > s.sizes[c - 1]) return null
      return [bytes, s.starts[c - 1] + v - 1]
    },
    [slots, bits],
  )

  const setRead = useCallback(
    (book: string, c: number | null, read: boolean) => {
      const s = slots.get(book)
      const bytes = bits.get(book)
      if (!s || !bytes) return
      const from = c ? s.starts[c - 1] : 0
      const to = c ? from + s.sizes[c - 1] : s.size
      for (let i = from; i < to; i++) {
        if (read) bytes[i >> 3] |= 1 << (i % 8)
        else bytes[i >> 3] &= ~(1 << (i % 8))
      }
      setReadVersion((n) => n + 1)
    },
    [slots, bits],
  )

  const resetProgress = useCallback(() => {
    for (const bytes of bits.values()) bytes.fill(0)
    setReadVersion((n) => n + 1)
  }, [bits])

  const markRead = useCallback(
    (book: string, c: number, v: number) => {
      const at = slotOf(book, c, v)
      if (!at) return
      const [bytes, slot] = at
      const mask = 1 << (slot % 8)
      if (bytes[slot >> 3] & mask) return
      bytes[slot >> 3] |= mask
      setReadVersion((n) => n + 1)
      const day = localDay()
      setState((s) => (s.lastReadDay === day ? s : { ...s, lastReadDay: day }))
    },
    [slotOf],
  )

  const isRead = useCallback(
    (book: string, c: number, v: number) => {
      const at = slotOf(book, c, v)
      return !!at && !!(at[0][at[1] >> 3] & (1 << (at[1] % 8)))
    },
    [slotOf],
  )

  const countRange = useCallback(
    (book: string, from: number, to: number): Stats => {
      const s = slots.get(book)
      const bytes = bits.get(book)
      if (!s || !bytes) return { read: 0, total: 0 }
      let read = 0
      let total = 0
      for (let i = from; i < to; i++) {
        if (s.omitted.has(i)) continue
        total++
        if (bytes[i >> 3] & (1 << (i % 8))) read++
      }
      return { read, total }
    },
    [slots, bits],
  )

  const value = useMemo<ReadingContextValue>(() => {
    const chapterStats = (book: string, c: number) => {
      const s = slots.get(book)
      return s ? countRange(book, s.starts[c - 1], s.starts[c - 1] + s.sizes[c - 1]) : { read: 0, total: 0 }
    }
    const bookStats = (book: string) => countRange(book, 0, slots.get(book)?.size ?? 0)
    const bibleStats = () =>
      BOOKS.reduce((sum, b) => {
        const s = bookStats(b.id)
        return { read: sum.read + s.read, total: sum.total + s.total }
      }, { read: 0, total: 0 } as Stats)
    const resumeKey = (book: string, c: number) => {
      const s = slots.get(book)
      const size = s?.sizes[c - 1] ?? 0
      for (let v = 1; v <= size; v++) {
        if (!s!.omitted.has(s!.starts[c - 1] + v - 1) && !isRead(book, c, v)) return `${book}.${c}.${v}`
      }
      return `${book}.${c}.1`
    }
    return {
      ...state,
      pins: state.pins ?? [],
      arrive,
      startTangent,
      readFrom,
      markRead,
      setRead,
      resetProgress,
      isRead,
      chapterStats,
      bookStats,
      bibleStats,
      resumeKey,
      readVersion,
      pin,
      unpin,
      removeRecent,
      follow,
    }
    // readVersion makes the stats functions fresh after each change.
  }, [state, arrive, startTangent, readFrom, markRead, setRead, resetProgress, isRead, countRange, slots, readVersion, pin, unpin, removeRecent, follow])

  return <ReadingContext.Provider value={value}>{children}</ReadingContext.Provider>
}

/** Today (or the given time) as "YYYY-MM-DD" in local time. */
export function localDay(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** "JHN.3.16" as "JHN.3". A book card ("JHN") is the start of chapter 1. */
export const chapterOf = (k: string) => (k.includes('.') ? k.split('.').slice(0, 2).join('.') : `${k}.1`)

/** Adds a visit to the recent list, keeping one entry per chapter. */
function addRecent(recent: Recent[], key: string): Recent[] {
  const rest = recent.filter((r) => chapterOf(r.key) !== chapterOf(key))
  return [{ key, at: Date.now() }, ...rest].slice(0, MAX_RECENT)
}

export function useReading(): ReadingContextValue {
  const ctx = useContext(ReadingContext)
  if (!ctx) throw new Error('useReading must be used inside ReadingProvider')
  return ctx
}

/** "37%", "<1%" for a start, and "100%" only when every verse is read. */
export function percentRead({ read, total }: Stats): string {
  if (!total || !read) return '0%'
  if (read >= total) return '100%'
  const p = Math.floor((read / total) * 100)
  return p < 1 ? '<1%' : `${p}%`
}

/** Style for a tile that fills from the left as it is read (at least a sliver). */
export function readFillStyle({ read, total }: Stats): React.CSSProperties | undefined {
  if (!read || !total) return undefined
  return { '--p': `${Math.max(4, Math.round((read / total) * 100))}%` } as React.CSSProperties
}
