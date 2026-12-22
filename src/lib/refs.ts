// Formatting and parsing of Bible references used across the UI.

import { BOOK_BY_ID } from './books'

export type VerseRef = { book: string; c: number; v: number }

/** "Psalms" reads as "Psalm" in a single reference: "Psalm 23:1". */
export const refName = (bookId: string) => {
  const name = BOOK_BY_ID.get(bookId)?.name ?? bookId
  return name === 'Psalms' ? 'Psalm' : name
}

/** "John 3:16" */
export const formatVerse = (bookId: string, c: number, v: number) => `${refName(bookId)} ${c}:${v}`

/**
 * A chapter:verse range without the book: "3:16", "3:16–21", "1:1–2:3".
 * `start` and `end` are "chapter:verse" strings as stored in the notes data.
 */
export function formatCvRange(start: string, end: string): string {
  if (start === end) return start
  const [sc] = start.split(':')
  const [ec, ev] = end.split(':')
  return sc === ec ? `${start}–${ev}` : `${start}–${end}`
}

export const isRange = (start: string, end: string) => start !== end

/**
 * A note link's data-ref ("JHN.1.14" or "JHN.1.14-JHN.1.18") as the feed key
 * of its first verse ("JHN.1.14").
 */
export const dataRefStart = (dataRef: string) => dataRef.split('-')[0]
