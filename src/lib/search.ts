// Offline search. References ("rom 8 28") are recognised as you type, and
// words are looked up in the verse text or the study notes, both read from
// the files that ship with the app.
//
// Every word has to appear, in any order, at the start of a word: "lov"
// finds "love" and "loved". Text in "quotes" has to appear exactly.

import { BOOKS, type Book } from './books'
import { loadBsb, loadNotesFile, type Article, type VerseCounts } from './data'

// ---------------------------------------------------------------------------
// References

export type RefMatch = { book: string; c: number | null; v: number | null }

/** Short names, on top of any beginning of a book's name ("rom", "gene"). */
const ALIASES: Record<string, string> = {
  gn: 'GEN', ex: 'EXO', lv: 'LEV', nm: 'NUM', nb: 'NUM', dt: 'DEU', jos: 'JOS', jsh: 'JOS', jdg: 'JDG', jgs: 'JDG', ru: 'RUT',
  '1sm': '1SA', '2sm': '2SA', '1kg': '1KI', '2kg': '2KI', '1kgs': '1KI', '2kgs': '2KI', '1chr': '1CH', '2chr': '2CH',
  jb: 'JOB', ps: 'PSA', pss: 'PSA', psalm: 'PSA', pr: 'PRO', prv: 'PRO', ec: 'ECC', qoh: 'ECC', sg: 'SNG', sos: 'SNG', songofsolomon: 'SNG',
  is: 'ISA', jr: 'JER', lm: 'LAM', ezk: 'EZK', dn: 'DAN', hs: 'HOS', jl: 'JOL', am: 'AMO', ob: 'OBA', jnh: 'JON', mc: 'MIC', na: 'NAM', hb: 'HAB',
  zph: 'ZEP', hg: 'HAG', zch: 'ZEC', ml: 'MAL', mt: 'MAT', mk: 'MRK', mrk: 'MRK', lk: 'LUK', jn: 'JHN', jhn: 'JHN', ac: 'ACT', rm: 'ROM',
  '1co': '1CO', '2co': '2CO', gl: 'GAL', phil: 'PHP', php: 'PHP', phlm: 'PHM', phm: 'PHM', '1ts': '1TH', '2ts': '2TH', '1tm': '1TI', '2tm': '2TI',
  ti: 'TIT', jas: 'JAS', jms: 'JAS', jm: 'JAS', '1pt': '1PE', '2pt': '2PE', '1jn': '1JN', '2jn': '2JN', '3jn': '3JN', '1jhn': '1JN', '2jhn': '2JN',
  '3jhn': '3JN', jd: 'JUD', jude: 'JUD', rv: 'REV',
}

const ORDINALS: [RegExp, string][] = [
  [/^(first|1st|i)\s+/, '1'],
  [/^(second|2nd|ii)\s+/, '2'],
  [/^(third|3rd|iii)\s+/, '3'],
]

function booksNamed(raw: string, exactOnly: boolean): Book[] {
  let name = raw.toLowerCase().trim()
  for (const [re, n] of ORDINALS) name = name.replace(re, n)
  name = name.replace(/[^a-z0-9]/g, '')
  if (!/[a-z]/.test(name)) return []
  const flat = (b: Book) => b.name.toLowerCase().replace(/ /g, '')
  const exact = BOOKS.filter((b) => flat(b) === name || ALIASES[name] === b.id)
  if (exact.length || exactOnly) return exact
  return BOOKS.filter((b) => flat(b).startsWith(name))
}

/** Places the query could mean: "rom 8 28", "1cor13", "John 3:16-18", "psalm 23". */
export function findReferences(query: string, counts: VerseCounts): RefMatch[] {
  const m = /^\s*((?:[1-3]\s*)?[a-z][a-z. ]*?)[.\s]*(?:(\d+)(?:\s*[:.,\s]\s*(\d+))?(?:\s*[-–—]\s*[\d:]*)?)?\s*$/i.exec(query)
  if (!m) return []
  const [, name, first, second] = m
  // Without a number, only offer a book once the name is clear ("is" and "am" are also words).
  const letters = name.replace(/[^a-z]/gi, '').length
  if (!first && letters < 3) return []
  const out: RefMatch[] = []
  for (const book of booksNamed(name, false)) {
    const sizes = counts[book.id] ?? []
    let c = first ? Number(first) : null
    let v = second ? Number(second) : null
    if (sizes.length === 1 && c !== null && v === null) [c, v] = [1, c] // "Jude 5"
    if (c !== null && (c < 1 || c > sizes.length)) continue
    if (v !== null && (v < 1 || v > sizes[c! - 1])) v = null
    out.push({ book: book.id, c, v })
  }
  return out.slice(0, 5)
}

// ---------------------------------------------------------------------------
// Words

export type Matcher = {
  /** Each has to be found. */
  all: RegExp[]
  /** The words together in order, listed first. */
  phrase: RegExp | null
  /** Finds what to highlight. */
  marks: RegExp
}

// Accents and long marks in Greek and Hebrew words can be left out.
const LETTERS: Record<string, string> = { a: 'aāáàâä', e: 'eēéèêë', i: 'iīíìîï', o: 'oōóòôö', u: 'uūúùûü', s: 'sšś', t: 'tṭ', h: 'hḥ', n: 'nñ' }
const wordPattern = (w: string) => [...w].map((ch) => (LETTERS[ch] ? `[${LETTERS[ch]}]` : ch)).join('[’\']?')
const START = '(?<![\\p{L}\\p{N}])'
const END = '(?![\\p{L}\\p{N}])'

const wordsIn = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}|[’'‘]/gu, '')
    .replace(/(\d),(?=\d{3})/g, '$1')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)

/** Null when there is too little to search for. */
export function buildMatcher(query: string): Matcher | null {
  const patterns: string[] = []
  const rest = query.replace(/["“”]([^"“”]+)["“”]/g, (_, quoted: string) => {
    const words = wordsIn(quoted)
    if (words.length) patterns.push(START + words.map(wordPattern).join('[^\\p{L}\\p{N}]+') + END)
    return ' '
  })
  const loose = [...new Set(wordsIn(rest))]
  if (!patterns.length && loose.join('').length < 2) return null
  // "144000" also finds "144,000".
  const pattern = (w: string) => START + (/^\d+$/.test(w) ? [...w].join(',?') : wordPattern(w))
  patterns.push(...loose.map(pattern))
  const inOrder = wordsIn(rest)
  return {
    all: patterns.map((p) => new RegExp(p, 'iu')),
    phrase: inOrder.length > 1 ? new RegExp(START + inOrder.map(wordPattern).join('[^\\p{L}\\p{N}]+'), 'iu') : null,
    marks: new RegExp(patterns.join('|'), 'giu'),
  }
}

/** Matching items in their own order, those with the words together first. */
function filterItems<T extends { text: string }>(items: T[], m: Matcher): T[] {
  const together: T[] = []
  const apart: T[] = []
  for (const item of items) {
    if (!m.all.every((re) => re.test(item.text))) continue
    if (m.phrase?.test(item.text)) together.push(item)
    else apart.push(item)
  }
  return together.concat(apart)
}

// ---------------------------------------------------------------------------
// What is searched. Built the first time it is needed, then kept.

export type VerseHit = { key: string; book: string; c: number; v: number; text: string }
export type NoteHit = {
  key: string
  book: string
  id: string
  kind: 'note' | 'intro' | Article['kind']
  title: string
  start: string
  end: string
  text: string
}

function once<T>(make: () => Promise<T>): () => Promise<T> {
  let p: Promise<T> | null = null
  return () => (p ??= make().catch((err) => {
    p = null // try again next time
    throw err
  }))
}

export const loadVerseIndex = once(async () => {
  const books = await Promise.all(BOOKS.map((b) => loadBsb(b.id)))
  const out: VerseHit[] = []
  for (const b of books) {
    b.chapters.forEach((verses, ci) =>
      verses.forEach((text, vi) => {
        if (text) out.push({ key: `${b.book}.${ci + 1}.${vi + 1}`, book: b.book, c: ci + 1, v: vi + 1, text: text.replace(/\n/g, ' ') })
      }),
    )
  }
  return out
})

const toText = (html: string) =>
  html
    .replace(/<b class="lead">.*?<\/b>/g, '') // the note's own reference, hidden in the app
    .replace(/<\/h[34]>/g, ': ')
    .replace(/<\/p>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()

export const loadNoteIndex = once(async () => {
  const out: NoteHit[] = []
  // One book at a time, so the app stays responsive while it reads them.
  for (const b of BOOKS) {
    const file = await loadNotesFile(b.id)
    const add = (id: string, kind: NoteHit['kind'], title: string, start: string, end: string, html: string) =>
      out.push({ key: `${b.id}/${id}`, book: b.id, id, kind, title, start, end, text: toText(html) })
    add(`intro:${b.id}`, 'intro', `Introduction to ${b.name}`, '1:1', '1:1', file.introSummary + file.intro)
    for (const n of file.notes) add(n.id, 'note', '', n.start, n.end, n.html)
    for (const a of file.articles) add(a.id, a.kind, a.title, a.start, a.end, `<p>${a.title}.</p>${a.html}`)
  }
  return out
})

export const searchVerses = async (m: Matcher) => filterItems(await loadVerseIndex(), m)
export const searchNotes = async (m: Matcher) => filterItems(await loadNoteIndex(), m)

/** The part of a long text around its first match. */
export function snippet(text: string, m: Matcher, before = 60, length = 220): string {
  if (text.length <= length) return text
  m.marks.lastIndex = 0
  const at = m.marks.exec(text)?.index ?? 0
  m.marks.lastIndex = 0
  let from = Math.max(0, Math.min(at - before, text.length - length))
  if (from > 0) from = text.indexOf(' ', from) + 1
  let to = Math.min(text.length, from + length)
  if (to < text.length) to = Math.max(from + 1, text.lastIndexOf(' ', to))
  return (from > 0 ? '… ' : '') + text.slice(from, to) + (to < text.length ? ' …' : '')
}
