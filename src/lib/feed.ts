// The feed is one flat list of cards across the whole Bible:
//
//   [Genesis title] [1:1] [1:2] ... [Chapter 2] [2:1] ... [Exodus title] ...
//
// A book's title card stands in for its first chapter divider. Verses the BSB
// leaves out (null slots) are skipped. Only the cards near the current one
// are ever rendered, so ~32,000 entries is fine.

import { BOOKS } from './books'
import type { VerseCounts } from './data'

export type FeedItem =
  | { kind: 'book'; book: string }
  | { kind: 'chapter'; book: string; c: number }
  | { kind: 'verse'; book: string; c: number; v: number }

export type Feed = {
  items: FeedItem[]
  /** "JHN.3.16" or "JHN.3" (chapter card) or "JHN" (book card) -> index */
  indexOf: Map<string, number>
}

/** Stable key for a card, used for saving the reading position. */
export function itemKey(item: FeedItem): string {
  if (item.kind === 'book') return item.book
  if (item.kind === 'chapter') return `${item.book}.${item.c}`
  return `${item.book}.${item.c}.${item.v}`
}

/**
 * Builds the feed. `omitted` lists "BOOK C:V" slots to skip; the BSB's own
 * null slots are known only once a book is loaded, so the list comes from
 * books.ts.
 */
export function buildFeed(counts: VerseCounts, omitted: string[]): Feed {
  const skip = new Set(omitted)
  const items: FeedItem[] = []
  const indexOf = new Map<string, number>()
  const push = (item: FeedItem) => {
    indexOf.set(itemKey(item), items.length)
    items.push(item)
  }

  for (const { id } of BOOKS) {
    const chapters = counts[id] ?? []
    push({ kind: 'book', book: id })
    chapters.forEach((verses, ci) => {
      const c = ci + 1
      if (c > 1) push({ kind: 'chapter', book: id, c })
      else indexOf.set(`${id}.1`, items.length - 1) // chapter 1 -> the book card
      for (let v = 1; v <= verses; v++) {
        if (!skip.has(`${id} ${c}:${v}`)) push({ kind: 'verse', book: id, c, v })
      }
    })
  }
  return { items, indexOf }
}

/**
 * Index for a saved key or a reference, falling back to the nearest card:
 * an omitted verse lands on the next verse, an unknown key on the start.
 */
export function findIndex(feed: Feed, key: string | null | undefined): number {
  if (!key) return 0
  const exact = feed.indexOf.get(key)
  if (exact !== undefined) return exact
  const [book, c, v] = key.split('.')
  if (v) {
    for (let next = Number(v) + 1; next < Number(v) + 5; next++) {
      const i = feed.indexOf.get(`${book}.${c}.${next}`)
      if (i !== undefined) return i
    }
  }
  return feed.indexOf.get(c ? `${book}.${c}` : book) ?? feed.indexOf.get(book) ?? 0
}
