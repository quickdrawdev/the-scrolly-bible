// Checks the converted data in public/data/ and exits non-zero on errors.
//
//   npm run data:validate
//
// Errors (fail the run):
//   - any of the 66 BSB books missing, or a chapter count that is off
//   - empty verses, or empty slots anywhere other than the known BSB omissions
//   - total verse slots different from standard English versification
//   - a study note, intro, theme or profile range that points outside the text
//   - HTML containing anything outside the allow-list the converter emits
//   - an item link target that does not exist
// Warnings (reported only):
//   - cross-reference links inside notes that point past the end of a chapter

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { BOOKS, BSB_OMITTED_VERSES, STANDARD_VERSE_COUNT } from '../src/lib/books.ts'

const DATA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/data')

type BsbBook = {
  book: string
  chapters: (string | null)[][]
  headings: [number, number, string][]
  red: [number, number, number, number][]
}
type Entry = { id: string; start: string; end: string; html: string }
type NotesBook = { book: string; intro: string; introSummary: string; notes: Entry[]; articles: (Entry & { kind: string; title: string })[] }

const errors: string[] = []
const warnings: string[] = []
const readJson = async <T>(file: string): Promise<T> => JSON.parse(await readFile(path.join(DATA, file), 'utf8'))

// --- BSB ---------------------------------------------------------------------

const bsb = new Map<string, BsbBook>()
const omitted = new Set(BSB_OMITTED_VERSES)
let slots = 0
let redRanges = 0
let verses = 0

for (const meta of BOOKS) {
  let book: BsbBook
  try {
    book = await readJson<BsbBook>(`bsb/${meta.id}.json`)
  } catch {
    errors.push(`bsb/${meta.id}.json is missing or unreadable`)
    continue
  }
  bsb.set(meta.id, book)
  if (book.book !== meta.id) errors.push(`bsb/${meta.id}.json says book "${book.book}"`)
  if (book.chapters.length !== meta.chapters) {
    errors.push(`${meta.id}: ${book.chapters.length} chapters, expected ${meta.chapters}`)
  }
  book.chapters.forEach((chapter, ci) => {
    if (!chapter?.length) errors.push(`${meta.id} ${ci + 1}: chapter is empty`)
    chapter?.forEach((text, vi) => {
      const ref = `${meta.id} ${ci + 1}:${vi + 1}`
      slots++
      if (text === null) {
        if (!omitted.has(ref)) errors.push(`${ref}: missing verse (not a known BSB omission)`)
      } else if (!text.trim()) {
        errors.push(`${ref}: empty text`)
      } else if (/[\uE000\uE001]/.test(text)) {
        errors.push(`${ref}: red-letter marker left in the text`)
      } else {
        verses++
      }
    })
  })
  if (!Array.isArray(book.red)) errors.push(`${meta.id}: red-letter ranges missing`)
  for (const [c, v, start, end] of book.red ?? []) {
    const text = book.chapters[c - 1]?.[v - 1]
    if (!text || start < 0 || end > text.length || start >= end) errors.push(`${meta.id} ${c}:${v}: bad red-letter range ${start}-${end}`)
  }
  redRanges += book.red?.length ?? 0
}
if (redRanges < 1000) errors.push(`only ${redRanges} red-letter ranges, expected the words of Jesus to be marked`)

for (const ref of omitted) {
  const [id, cv] = ref.split(' ')
  const [c, v] = cv.split(':').map(Number)
  if (bsb.get(id)?.chapters[c - 1]?.[v - 1] !== null) errors.push(`${ref}: expected an empty slot for this BSB omission`)
}
if (slots !== STANDARD_VERSE_COUNT) errors.push(`${slots} verse slots, expected ${STANDARD_VERSE_COUNT}`)

const counts = await readJson<Record<string, number[]>>('bsb/counts.json')
for (const [id, book] of bsb) {
  if (JSON.stringify(counts[id]) !== JSON.stringify(book.chapters.map((c) => c.length))) {
    errors.push(`bsb/counts.json does not match bsb/${id}.json`)
  }
}

const lastVerse = (id: string, c: number) => bsb.get(id)?.chapters[c - 1]?.length ?? 0
const exists = (id: string, c: number, v: number) => v >= 1 && v <= lastVerse(id, c)
const parseCv = (s: string) => s.split(':').map(Number) as [number, number]
const before = (a: [number, number], b: [number, number]) => a[0] < b[0] || (a[0] === b[0] && a[1] <= b[1])

// --- Notes -------------------------------------------------------------------

// Only these tags and attributes are ever emitted by the converter.
const ALLOWED_TAG = /^<\/?(p|h3|h4|b|strong|em|span|sup|sub|a)(\s+(class="(lead|sc|refs|list|indent)"|data-ref="[0-9A-Z]{3}\.\d+\.\d+(-[0-9A-Z]{3}\.\d+\.\d+)?"|data-item="[^"<>&]+"))?>$/

const itemIds = new Set<string>()
let noteCount = 0
let articleCount = 0
let refLinks = 0

function checkHtml(where: string, html: string) {
  for (const tag of html.match(/<[^>]*>/g) ?? []) {
    if (!ALLOWED_TAG.test(tag)) errors.push(`${where}: unexpected markup ${tag}`)
  }
  for (const [, ref] of html.matchAll(/data-ref="([^"]+)"/g)) {
    refLinks++
    for (const point of ref.split('-')) {
      const [id, c, v] = point.split('.')
      if (!bsb.has(id)) errors.push(`${where}: link to unknown book in ${ref}`)
      else if (!exists(id, Number(c), Number(v))) warnings.push(`${where}: link to ${id} ${c}:${v}, past the end of the chapter`)
    }
  }
}

function checkRange(where: string, id: string, e: Entry) {
  const s = parseCv(e.start)
  const t = parseCv(e.end)
  if (!exists(id, ...s)) errors.push(`${where}: start ${e.start} is not a verse in ${id}`)
  if (!exists(id, ...t)) errors.push(`${where}: end ${e.end} is not a verse in ${id}`)
  if (!before(s, t)) errors.push(`${where}: start ${e.start} is after end ${e.end}`)
}

for (const meta of BOOKS) {
  let book: NotesBook
  try {
    book = await readJson<NotesBook>(`notes/${meta.id}.json`)
  } catch {
    errors.push(`notes/${meta.id}.json is missing or unreadable`)
    continue
  }
  if (!book.intro) errors.push(`${meta.id}: no book introduction`)
  if (!book.introSummary) errors.push(`${meta.id}: no intro summary`)
  checkHtml(`${meta.id} intro`, book.intro)
  checkHtml(`${meta.id} intro summary`, book.introSummary)
  itemIds.add(`intro:${meta.id}`)
  for (const n of book.notes) {
    noteCount++
    itemIds.add(n.id)
    checkRange(`${meta.id} note ${n.id}`, meta.id, n)
    checkHtml(`${meta.id} note ${n.id}`, n.html)
  }
  for (const a of book.articles) {
    articleCount++
    itemIds.add(a.id)
    checkRange(`${meta.id} ${a.kind} ${a.id}`, meta.id, a)
    checkHtml(`${meta.id} ${a.kind} ${a.id}`, a.html)
  }
}

const items = await readJson<Record<string, { book: string; id: string }>>('notes/items.json')
for (const [link, target] of Object.entries(items)) {
  if (!itemIds.has(target.id)) errors.push(`items.json: "${link}" points to missing item "${target.id}"`)
}

for (const file of ['bsb/LICENSE-BSB', 'notes/LICENSE-NOTES']) {
  try {
    await readFile(path.join(DATA, file))
  } catch {
    errors.push(`${file} is missing`)
  }
}

// --- Report ------------------------------------------------------------------

console.log(`BSB: ${bsb.size} books, ${verses} verses, ${slots} verse slots (${omitted.size} known omissions)`)
console.log(`Red letters: ${redRanges} ranges of the words of Jesus`)
console.log(`Notes: ${noteCount} study notes, ${articleCount} theme/profile placements, ${refLinks} reference links`)

if (warnings.length) {
  console.log(`\n${warnings.length} warnings:`)
  for (const w of warnings.slice(0, 40)) console.log(`  - ${w}`)
  if (warnings.length > 40) console.log(`  ... and ${warnings.length - 40} more`)
}
if (errors.length) {
  console.log(`\n${errors.length} errors:`)
  for (const e of errors.slice(0, 60)) console.log(`  - ${e}`)
  if (errors.length > 60) console.log(`  ... and ${errors.length - 60} more`)
  process.exit(1)
}
console.log('\nAll checks passed.')
