// Loads the bundled Bible text and study notes from public/data/. Each file is
// fetched once and kept in memory. Files are served locally by the Android
// WebView (or the dev server), so this works offline.

import { useEffect, useState } from 'react'

export type BsbBook = {
  book: string
  name: string
  /** chapters[c-1][v-1]; null marks a verse the BSB leaves out. */
  chapters: (string | null)[][]
  /** [chapter, before verse, text] */
  headings: [number, number, string][]
  /** [chapter, verse, text] */
  footnotes: [number, number, string][]
  /** Words of Jesus: [chapter, verse, start, end] character ranges in the verse text. */
  red: [number, number, number, number][]
  /** Added on load: the red ranges grouped by "c:v". */
  redByVerse: Record<string, [number, number][]>
}

export type Note = { id: string; start: string; end: string; html: string }
export type Article = Note & { kind: 'theme' | 'profile'; title: string }

/** The passage a note covers: "3:16" to "3:21". */
export type NoteRange = { start: string; end: string }

export type NotesBook = {
  book: string
  introSummary: string
  intro: string
  notes: Note[]
  articles: Article[]
  /** Added on load: noteRanges[c-1][v-1] = the notes covering that verse, shortest passage first. */
  noteRanges: NoteRange[][][]
}

/** Verse slots per chapter for every book: { GEN: [31, 25, ...] } */
export type VerseCounts = Record<string, number[]>

const cache = new Map<string, Promise<unknown>>()
const resolved = new Map<string, unknown>()

function load<T>(path: string, transform?: (raw: never) => T): Promise<T> {
  let p = cache.get(path) as Promise<T> | undefined
  if (!p) {
    p = fetch(`./data/${path}`)
      .then((res) => {
        if (!res.ok) throw new Error(`Could not load ${path} (${res.status})`)
        return res.json()
      })
      .then((raw) => {
        const value = transform ? transform(raw as never) : (raw as T)
        resolved.set(path, value)
        return value
      })
    // Let a failed load be retried next time instead of caching the error.
    p.catch(() => cache.delete(path))
    cache.set(path, p)
  }
  return p
}

/** Where each note/article that other notes link to lives: link id -> { book, id }. */
export type ItemIndex = Record<string, { book: string; id: string }>

export const loadCounts = () => load<VerseCounts>('bsb/counts.json')
export const loadItems = () => load<ItemIndex>('notes/items.json')
export const loadBsb = (book: string) =>
  load<BsbBook>(`bsb/${book}.json`, (raw: Omit<BsbBook, 'redByVerse'>) => {
    const redByVerse: BsbBook['redByVerse'] = {}
    for (const [c, v, start, end] of raw.red ?? []) (redByVerse[`${c}:${v}`] ??= []).push([start, end])
    return { ...raw, redByVerse }
  })
export const loadNotes = (book: string) =>
  load<NotesBook>(`notes/${book}.json`, (raw: Omit<NotesBook, 'noteRanges'>) => ({
    ...raw,
    noteRanges: rangesByVerse(raw.notes, raw.book),
  }))

/** A notes file straight from disk, for search. Not kept: all 66 are large. */
export async function loadNotesFile(book: string): Promise<Omit<NotesBook, 'noteRanges'>> {
  const res = await fetch(`./data/notes/${book}.json`)
  if (!res.ok) throw new Error(`Could not load notes/${book}.json (${res.status})`)
  return res.json()
}

/** "3:16" -> [3, 16] */
export const parseCv = (s: string) => s.split(':').map(Number) as [number, number]

function rangesByVerse(notes: Note[], book: string): NoteRange[][][] {
  const byVerse: (NoteRange & { size: number })[][][] = []
  const chapterSizes = (resolved.get('bsb/counts.json') as VerseCounts | undefined)?.[book] ?? []
  for (const n of notes) {
    const [sc, sv] = parseCv(n.start)
    const [ec, ev] = parseCv(n.end)
    let size = ev - sv
    for (let c = sc; c < ec; c++) size += chapterSizes[c - 1] ?? 0
    for (let c = sc; c <= ec; c++) {
      const first = c === sc ? sv : 1
      const last = c === ec ? ev : (chapterSizes[c - 1] ?? ev)
      const row = (byVerse[c - 1] ??= [])
      for (let v = first; v <= last; v++) (row[v - 1] ??= []).push({ start: n.start, end: n.end, size })
    }
  }
  for (const row of byVerse) row?.forEach((ranges) => ranges.sort((a, b) => a.size - b.size))
  return byVerse
}

/**
 * React hook: the loaded value, or undefined while it loads. Returns the
 * cached value immediately on later renders, so cards don't flash.
 */
export function useData<T>(path: string | null, loader: () => Promise<T>): T | undefined {
  const [value, setValue] = useState<T | undefined>(() => (path ? (resolved.get(path) as T | undefined) : undefined))
  const [loadedPath, setLoadedPath] = useState(path)

  // The path changed: show the cached value for the new path, if any.
  if (loadedPath !== path) {
    setLoadedPath(path)
    setValue(path ? (resolved.get(path) as T | undefined) : undefined)
  }

  useEffect(() => {
    if (!path || resolved.has(path)) return
    let live = true
    loader().then(
      (v) => live && setValue(v),
      (err) => console.error(err),
    )
    return () => {
      live = false
    }
    // loader is derived from path
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path])

  return value
}

export const useBsb = (book: string | null) => useData(book && `bsb/${book}.json`, () => loadBsb(book!))
export const useNotes = (book: string | null) => useData(book && `notes/${book}.json`, () => loadNotes(book!))
