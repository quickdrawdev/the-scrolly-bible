// Downloads the Berean Standard Bible and the Tyndale Open Study Notes,
// converts them into compact per-book JSON under public/data/, and writes the
// license file next to the converted notes.
//
//   npm run data            build + validate
//   npm run data:build      build only (uses cached downloads)
//   npm run data:build -- --refresh   re-download the sources first
//
// Raw downloads are cached in scripts/.cache/ (git-ignored). Only the
// converted output is committed.

import { existsSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { strFromU8, unzipSync } from 'fflate'
import { BOOKS, BOOK_BY_ID, BOOK_BY_TYNDALE, type Book } from '../src/lib/books.ts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CACHE = path.join(ROOT, 'scripts/.cache')
const OUT = path.join(ROOT, 'public/data')

export const SOURCES = {
  bsb: {
    // Free Use Bible API (bible.helloao.org): the whole BSB in one JSON file.
    url: 'https://bible.helloao.org/api/BSB/complete.json',
    file: 'bsb_complete.json',
  },
  tosn: {
    // Tyndale's own, unadapted release from tyndaleopenresources.com.
    url: 'https://tyndaleopenresources.com/wp-content/themes/tyndale-openresources/files/tyndale_open-studynotes.zip',
    file: 'tyndale_open-studynotes.zip',
  },
}

// ---------------------------------------------------------------------------
// Downloading

async function download(url: string, file: string, refresh: boolean): Promise<Buffer> {
  const dest = path.join(CACHE, file)
  if (!refresh && existsSync(dest)) {
    console.log(`  cached  ${file}`)
    return readFile(dest)
  }
  console.log(`  fetch   ${url}`)
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Download failed (${res.status}) for ${url}`)
  const buf = Buffer.from(await res.arrayBuffer())
  await mkdir(CACHE, { recursive: true })
  await writeFile(dest, buf)
  return buf
}

// ---------------------------------------------------------------------------
// BSB

type BsbBookOut = {
  book: string
  name: string
  /** chapters[c-1][v-1] is the verse text, or null for a verse the BSB omits. */
  chapters: (string | null)[][]
  /** [chapter, verse it comes before, heading text] */
  headings: [number, number, string][]
  /** [chapter, verse, footnote text] */
  footnotes: [number, number, string][]
  /** Words of Jesus: [chapter, verse, start, end] character ranges in the verse text. */
  red: [number, number, number, number][]
}

type HelloaoVerseItem =
  | string
  | { text: string; poem?: number; wordsOfJesus?: boolean; descriptive?: boolean }
  | { noteId: number }
  | { lineBreak: true; paragraph?: string }
  | { heading: string }

type HelloaoChapterItem =
  | { type: 'verse'; number: number; content: HelloaoVerseItem[] }
  | { type: 'heading'; content: string[] }
  | { type: 'hebrew_subtitle'; content: (string | { text: string } | { noteId: number })[] }
  | { type: 'line_break' }

type HelloaoComplete = {
  books: {
    id: string
    chapters: {
      chapter: {
        number: number
        content: HelloaoChapterItem[]
        footnotes: { text: string; reference?: { chapter: number; verse: number } }[]
      }
    }[]
  }[]
}

const tidy = (s: string) => s.replace(/\s+/g, ' ').trim()

/**
 * Footnotes quoting a verse the BSB leaves out glue its number to the text:
 * "TR includes 34Silas, however..." -> "TR includes verse 34: Silas, however..."
 */
const footnoteText = (s: string) => tidy(s).replace(/(\s)(\d{1,3})(?=[A-Z“‘])/g, '$1verse $2: ')

/**
 * Verse text arrives in pieces (split around footnote markers and red-letter
 * spans) that we join with spaces. Undo the spaces that joining adds before
 * closing punctuation, after opening brackets and quotes, and around em
 * dashes, which the BSB sets closed: "Cush—writing".
 */
const tidyVerse = (s: string) =>
  tidy(s)
    .replace(/\s+([\uE000\uE001]?[)\],.;:!?’”])/g, '$1')
    .replace(/([([“‘][\uE000\uE001]?)\s+/g, '$1')
    .replace(/\s*([\uE000\uE001]?)\s*—\s*([\uE000\uE001]?)\s*/g, '$1—$2')

/** Marks the words of Jesus while a verse is assembled, removed by splitRed. */
const RED_START = '\uE000'
const RED_END = '\uE001'

/** Removes the red-letter marks, returning the plain text and merged ranges. */
function splitRed(marked: string): { text: string; ranges: [number, number][] } {
  let text = ''
  const ranges: [number, number][] = []
  let start = -1
  for (const ch of marked) {
    if (ch === RED_START) start = text.length
    else if (ch === RED_END) {
      const last = ranges[ranges.length - 1]
      // Join spans separated only by spaces or line breaks.
      if (last && text.slice(last[1], start).trim() === '') last[1] = text.length
      else if (text.length > start) ranges.push([start, text.length])
    } else text += ch
  }
  // Leave spaces at either end of a range uncolored.
  for (const r of ranges) {
    while (r[0] < r[1] && /\s/.test(text[r[0]])) r[0]++
    while (r[1] > r[0] && /\s/.test(text[r[1] - 1])) r[1]--
  }
  return { text, ranges: ranges.filter(([start, end]) => end > start) }
}

/**
 * Flattens one verse to plain text. Poetry lines and explicit line breaks
 * become "\n" so the feed can show poetry as lines.
 */
function verseText(items: HelloaoVerseItem[], onHeading: (text: string, kind: 'title' | 'heading') => void): string {
  const lines: string[] = ['']
  const newLine = () => {
    if (lines[lines.length - 1].trim() !== '') lines.push('')
  }
  for (const item of items) {
    if (typeof item === 'string') {
      lines[lines.length - 1] += ' ' + item
    } else if ('noteId' in item) {
      continue
    } else if ('lineBreak' in item) {
      newLine()
    } else if ('heading' in item) {
      onHeading(item.heading, 'heading')
    } else if (item.descriptive) {
      // Psalm titles such as "A Psalm of David." are not part of the verse.
      onHeading(item.text, 'title')
    } else {
      if (item.poem) newLine()
      lines[lines.length - 1] += ' ' + (item.wordsOfJesus ? RED_START + item.text + RED_END : item.text)
    }
  }
  return (
    lines
      .map(tidyVerse)
      .filter(Boolean)
      .join('\n')
      // A closing quote mark alone on the last line belongs to the line before.
      .replace(/\n([\uE000\uE001]*[”’]+[\uE000\uE001]*)$/, '$1')
  )
}

/**
 * The source drops the words-of-Jesus flag on text split off by a footnote
 * marker or a poetry line, e.g. John 3:16 "His one and only Son, that...".
 * Flag unmarked text that sits between two flagged pieces of the same
 * quotation: the piece before has not closed its quote, and the gap holds no
 * quote marks of its own (narration such as "said Jesus," always does).
 * Returns how many pieces were filled in.
 */
function fillRedLetterGaps(content: HelloaoChapterItem[]): number {
  type Piece = { verse: HelloaoVerseItem[]; i: number; text: string; red: boolean }
  const pieces: Piece[] = []
  for (const item of content) {
    if (item.type !== 'verse') continue
    item.content.forEach((x, i) => {
      if (typeof x === 'string') pieces.push({ verse: item.content, i, text: x, red: false })
      else if ('text' in x && !x.descriptive) pieces.push({ verse: item.content, i, text: x.text, red: !!x.wordsOfJesus })
    })
  }
  let filled = 0
  const fill = (k: number, upTo?: number) => {
    const { verse, i, text } = pieces[k]
    if (upTo === undefined) {
      const x = verse[i]
      verse[i] = typeof x === 'string' ? { text: x, wordsOfJesus: true } : { ...(x as object), wordsOfJesus: true } as HelloaoVerseItem
    } else {
      // Color the start of the piece, up to its closing quote mark.
      const marked = RED_START + text.slice(0, upTo) + RED_END + text.slice(upTo)
      const x = verse[i]
      verse[i] = typeof x === 'string' ? marked : { ...(x as object), text: marked } as HelloaoVerseItem
    }
    filled++
  }
  for (let a = 0; a < pieces.length; a++) {
    if (!pieces[a].red || /(”|’’)$/.test(pieces[a].text.trim())) continue
    let b = a + 1
    while (b < pieces.length && !pieces[b].red && !/[“”]|’’/.test(pieces[b].text)) b++
    if (b >= pieces.length) continue
    if (pieces[b].red) {
      for (let k = a + 1; k < b; k++) fill(k)
      a = b - 1 // b may start the next gap
      continue
    } else {
      // The quotation closes inside this piece (and no new one opens first).
      const close = /”|’’/.exec(pieces[b].text)
      if (!close || pieces[b].text.slice(0, close.index).includes('“')) continue
      for (let k = a + 1; k < b; k++) fill(k)
      fill(b, close.index + close[0].length)
    }
    a = b
  }
  return filled
}

let redGapsFilled = 0

function convertBsb(raw: HelloaoComplete): Map<string, BsbBookOut> {
  const out = new Map<string, BsbBookOut>()
  for (const b of raw.books) {
    const meta = BOOK_BY_ID.get(b.id)
    if (!meta) throw new Error(`Unknown BSB book id ${b.id}`)
    const book: BsbBookOut = { book: b.id, name: meta.name, chapters: [], headings: [], footnotes: [], red: [] }
    for (const { chapter } of b.chapters) {
      const c = chapter.number
      const verses: (string | null)[] = []
      let pendingHeadings: string[] = []
      redGapsFilled += fillRedLetterGaps(chapter.content)
      for (const item of chapter.content) {
        if (item.type === 'heading') {
          pendingHeadings.push(tidy(item.content.join(' ')))
        } else if (item.type === 'hebrew_subtitle') {
          const text = item.content.map((x) => (typeof x === 'string' ? x : 'text' in x ? x.text : '')).join(' ')
          pendingHeadings.push(tidy(text))
        } else if (item.type === 'verse') {
          for (const h of pendingHeadings) book.headings.push([c, item.number, h])
          pendingHeadings = []
          // A Psalm title belongs before its verse; a heading found inside a
          // verse belongs before the next one.
          const { text, ranges } = splitRed(
            verseText(item.content, (h, kind) =>
              book.headings.push([c, kind === 'title' ? item.number : item.number + 1, tidy(h)]),
            ),
          )
          for (const [start, end] of ranges) book.red.push([c, item.number, start, end])
          while (verses.length < item.number - 1) verses.push(null) // omitted verse(s)
          verses[item.number - 1] = text
        }
      }
      book.chapters[c - 1] = verses
      for (const f of chapter.footnotes) {
        if (f.reference) book.footnotes.push([f.reference.chapter, f.reference.verse, footnoteText(f.text)])
      }
    }
    out.set(b.id, book)
  }
  return out
}

// ---------------------------------------------------------------------------
// Bible references in Tyndale's format, e.g. "Gen.1.1", "Gen.1.3-13",
// "Gen.1.1-2.3", "1Sam.16.1-2Sam.5.25", "Ps.23".

type Point = { book: Book; c: number; v: number }
type Range = { start: Point; end: Point }

/** Last verse number of a chapter, from the converted BSB. */
type VerseCounter = (bookId: string, chapter: number) => number

const REF_RE = /^([1-3]?[A-Za-z]+)\.(\d+)(?:\.(\d+))?(?:-(?:([1-3]?[A-Za-z]+)\.)?(\d+)(?:\.(\d+))?)?$/

// Where Tyndale's notes (NLT numbering) have a verse the BSB folds into the
// previous one. Notes and links to these verses are moved to the BSB verse.
const VERSIFICATION: Record<string, number> = {
  'REV.12.18': 17, // BSB 12:17 ends with "And the dragon stood on the shore of the sea."
  '3JN.1.15': 14, // BSB 1:14 includes the closing greetings
}

const toBsb = (p: Point): Point => {
  const v = VERSIFICATION[`${p.book.id}.${p.c}.${p.v}`]
  return v ? { ...p, v } : p
}

const cmp = (a: Point, b: Point) =>
  a.book === b.book ? a.c - b.c || a.v - b.v : BOOKS.indexOf(a.book) - BOOKS.indexOf(b.book)

function parseRef(ref: string, lastVerse: VerseCounter, linkText = ''): Range | null {
  const m = REF_RE.exec(ref.trim())
  if (!m) return null
  const [, b1, c1s, v1s, b2, xs, ys] = m
  const book = BOOK_BY_TYNDALE.get(b1)
  if (!book) return null
  const c1 = Number(c1s)
  const start: Point = { book, c: c1, v: v1s ? Number(v1s) : 1 }
  let end: Point

  if (!v1s) {
    // Whole chapter(s): "Ps.23" or "Gen.1-3"
    const c2 = xs ? Number(xs) : c1
    end = { book, c: c2, v: ys ? Number(ys) : lastVerse(book.id, c2) }
  } else if (xs === undefined) {
    end = start
  } else if (b2) {
    const book2 = BOOK_BY_TYNDALE.get(b2)
    if (!book2 || ys === undefined) return null
    end = { book: book2, c: Number(xs), v: Number(ys) }
  } else if (ys !== undefined) {
    end = { book, c: Number(xs), v: Number(ys) }
  } else {
    end = { book, c: c1, v: Number(xs) }
  }

  if (cmp(end, start) < 0) {
    // A few links are truncated, e.g. "Gen.1.3-2" for "1:3–2:3". The link
    // text still has the full range, so recover the end point from it.
    const t = /(\d+):(\d+)\s*[–—-]\s*(\d+):(\d+)/.exec(linkText)
    if (t && Number(t[1]) === start.c && Number(t[2]) === start.v) {
      end = { book, c: Number(t[3]), v: Number(t[4]) }
    }
    if (cmp(end, start) < 0) return null
  }
  return { start: toBsb(start), end: toBsb(end) }
}

const pointKey = (p: Point) => `${p.book.id}.${p.c}.${p.v}`
const rangeKey = (r: Range) =>
  cmp(r.start, r.end) === 0 ? pointKey(r.start) : `${pointKey(r.start)}-${pointKey(r.end)}`

// ---------------------------------------------------------------------------
// Tyndale XML → clean HTML
//
// The source uses only <p>, <span> and <a>, with class names documented in
// the release's _classes.txt. We rebuild the HTML from a small allow-list:
// every text node is re-escaped and every attribute we emit is one we
// generate, so nothing from the source is passed through verbatim. The app
// still sanitizes again before rendering.

type ConvertStats = { badRefs: Map<string, number>; unknownClasses: Map<string, number> }

const bump = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1)

const decode = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
const escapeText = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const escapeAttr = (s: string) => escapeText(s).replace(/"/g, '&quot;')

// [opening tags, closing tags] for each paragraph class. null = drop the
// paragraph (titles, which we show from <title> instead).
function paragraphTags(cls: string): [string, string] | null {
  if (/-refs-title$/.test(cls)) return ['<h4>', '</h4>']
  if (/-title$/.test(cls)) return null
  if (/-h1$|-h2$/.test(cls)) return ['<h3>', '</h3>']
  if (/-refs$/.test(cls)) return ['<p class="refs">', '</p>']
  if (/list/.test(cls)) return ['<p class="list">', '</p>']
  if (/poetry|extract/.test(cls)) return ['<p class="indent">', '</p>']
  return ['<p>', '</p>']
}

const SPAN_TAGS: Record<string, [string, string]> = {
  'sn-ref': ['<b class="lead">', '</b>'],
  'sn-excerpt': ['<strong>', '</strong>'],
  'intro-h2': ['<strong>', '</strong>'],
  bold: ['<strong>', '</strong>'],
  ital: ['<em>', '</em>'],
  'ital-bold': ['<strong><em>', '</em></strong>'],
  hebrew: ['<em>', '</em>'],
  greek: ['<em>', '</em>'],
  aramaic: ['<em>', '</em>'],
  latin: ['<em>', '</em>'],
  sup: ['<sup>', '</sup>'],
  sub: ['<sub>', '</sub>'],
  sc: ['<span class="sc">', '</span>'],
  'sn-sc': ['<span class="sc">', '</span>'],
  'sn-ref-sc': ['<span class="sc">', '</span>'],
  'sn-excerpt-sc': ['<span class="sc">', '</span>'],
  'intro-h2-sc': ['<span class="sc">', '</span>'],
  'divine-name': ['<span class="sc">', '</span>'],
  'sn-excerpt-divine-name': ['<span class="sc">', '</span>'],
  era: ['<span class="sc">', '</span>'],
  'intro-h2-era': ['<span class="sc">', '</span>'],
  'divine-name-ital': ['<em class="sc">', '</em>'],
  'sc-ital': ['<em class="sc">', '</em>'],
  'bold-era': ['<strong class="sc">', '</strong>'],
  'bold-sc': ['<strong class="sc">', '</strong>'],
  // Hebrew script and roman-within-excerpt need no extra styling.
  'sn-hebrew-chars': ['', ''],
  'sn-excerpt-roman': ['', ''],
}

/**
 * Links name their target as "<item name>_<type>_Filament", e.g.
 * "Gen.2.9_StudyNote_Filament" or "TheCreation_ThemeNote_Filament".
 * Book intros are linked inconsistently ("2Cor_BookIntro_Filament",
 * "AmosIntro_BookIntro_Filament") and named with Roman numerals
 * ("IICorIntro"), so they all become "intro:<USFM id>".
 */
function normalizeItemId(raw: string): string {
  const m = /^(.*)_(StudyNote|ThemeNote|Profile|BookIntro|BookIntroSummary)_[A-Za-z]+$/.exec(raw)
  if (!m) return ITEM_ALIASES[raw] ?? raw
  if (m[2] === 'BookIntro') return introId(m[1])
  return ITEM_ALIASES[m[1]] ?? m[1]
}

/** Links whose target is misspelled in the source. */
const ITEM_ALIASES: Record<string, string> = {
  TheMessiahsBanquet: 'TheMessianicBanquet',
}

/** "IICorIntro", "2Cor", "AmosIntro" -> "intro:2CO". Unknown names pass through. */
function introId(name: string): string {
  const code = name
    .replace(/(Intro)+$/, '')
    .replace(/^III(?=[A-Z])/, '3')
    .replace(/^II(?=[A-Z])/, '2')
    .replace(/^I(?=[A-Z][a-z])/, '1')
  const book = BOOK_BY_TYNDALE.get(code)
  return book ? `intro:${book.id}` : name
}

/** Fixes typos seen in a handful of links: en dashes, colons, doubled or extra hyphens. */
function normalizeRef(ref: string): string {
  const r = ref.replace(/[–—]/g, '-').replace(/:/g, '.').replace(/-{2,}/g, '-')
  return r.replace(/^([^-]+-[^-]+)-.*$/, '$1') // "John.2.13-16-20" -> "John.2.13-16"
}

function convertHtml(body: string, lastVerse: VerseCounter, stats: ConvertStats, itemLinks: Set<string>): string {
  const out: string[] = []
  const closers: string[] = []
  let skipDepth = 0 // >0 while inside a dropped paragraph

  // Tokens: tags or text. Text for links is needed for repairs, so collect
  // the raw inner text of each <a> by looking ahead.
  const TOKEN = /<(\/?)([a-zA-Z]+)([^>]*)>|([^<]+)/g
  let m: RegExpExecArray | null
  while ((m = TOKEN.exec(body))) {
    const [, slash, tagRaw, attrs, text] = m
    if (text !== undefined) {
      if (skipDepth) continue
      // Tyndale runs several short notes together in one paragraph, separated
      // by " • ". At the top level of a plain paragraph, start a new
      // paragraph at each bullet instead, which is much easier to read.
      const parts = closers.length === 1 && closers[0] === '</p>' ? decode(text).split(/\s*•\s*/) : [decode(text)]
      out.push(parts.map(escapeText).join('</p><p>'))
      continue
    }
    const tag = tagRaw.toLowerCase()
    if (attrs.trim().endsWith('/')) {
      // Stray self-closing tag, e.g. <x2002/> (an en space). Keep a space.
      if (!skipDepth) out.push(' ')
      continue
    }
    if (slash) {
      const closer = closers.pop() ?? ''
      if (skipDepth) {
        if (tag === 'p') skipDepth--
        continue
      }
      out.push(closer)
      continue
    }
    if (skipDepth) {
      if (tag === 'p') skipDepth++
      closers.push('')
      continue
    }
    const cls = /class="([^"]*)"/.exec(attrs)?.[1] ?? ''
    if (tag === 'p') {
      const tags = paragraphTags(cls)
      if (!tags) {
        skipDepth = 1
        closers.push('')
        continue
      }
      out.push(tags[0])
      closers.push(tags[1])
    } else if (tag === 'span') {
      const tags = SPAN_TAGS[cls]
      if (!tags) bump(stats.unknownClasses, cls)
      out.push(tags?.[0] ?? '')
      closers.push(tags?.[1] ?? '')
    } else if (tag === 'a') {
      const href = decode(/href="([^"]*)"/.exec(attrs)?.[1] ?? '')
      const innerText = decode(body.slice(TOKEN.lastIndex, body.indexOf('</a>', TOKEN.lastIndex)).replace(/<[^>]+>/g, ''))
      const target = href.replace(/^\s*\\?\?/, '')
      let opener = ''
      if (target.startsWith('item=') || /_Filament$/.test(target)) {
        const id = normalizeItemId(target.replace(/^(item|bref)=/, ''))
        itemLinks.add(id)
        opener = `<a data-item="${escapeAttr(id)}">`
      } else {
        const ref = target.replace(/^bref=/, '')
        const range = parseRef(ref, lastVerse, innerText) ?? parseRef(normalizeRef(ref), lastVerse, innerText)
        if (range) opener = `<a data-ref="${rangeKey(range)}">`
        else bump(stats.badRefs, ref)
      }
      out.push(opener)
      closers.push(opener ? '</a>' : '')
    } else {
      bump(stats.unknownClasses, `<${tag}> near "${body.slice(Math.max(0, m.index - 40), m.index + 40)}"`)
      closers.push('')
    }
  }
  return out.join('').replace(/\s*\n\s*/g, ' ').replace(/<p>\s*<\/p>/g, '').trim()
}

// ---------------------------------------------------------------------------
// Tyndale items

type RawItem = { name: string; type: string; title: string; refs: string; body: string }

function parseItems(xml: string): RawItem[] {
  const items: RawItem[] = []
  const ITEM = /<item name="([^"]+)" typename="([^"]+)"[^>]*>([\s\S]*?)<\/item>/g
  let m: RegExpExecArray | null
  while ((m = ITEM.exec(xml))) {
    const inner = m[3]
    items.push({
      name: m[1],
      type: m[2],
      title: decode(/<title>([\s\S]*?)<\/title>/.exec(inner)?.[1] ?? '').trim(),
      refs: /<refs>([\s\S]*?)<\/refs>/.exec(inner)?.[1].trim() ?? '',
      body: /<body>([\s\S]*?)<\/body>/.exec(inner)?.[1] ?? '',
    })
  }
  return items
}

type Note = { id: string; start: string; end: string; html: string }
type Article = { id: string; kind: 'theme' | 'profile'; title: string; start: string; end: string; html: string }
type NotesBookOut = {
  book: string
  /** Short sidebar: purpose, author, date, setting. */
  introSummary: string
  /** Full book introduction. */
  intro: string
  /** Verse and range notes, in source order. start/end are "chapter:verse". */
  notes: Note[]
  /** Theme articles and people profiles whose passage overlaps this book. */
  articles: Article[]
}

const cv = (p: Point) => `${p.c}:${p.v}`

function covers(n: { start: string; end: string }, c: number, v: number): boolean {
  const [sc, sv] = n.start.split(':').map(Number)
  const [ec, ev] = n.end.split(':').map(Number)
  return (c > sc || (c === sc && v >= sv)) && (c < ec || (c === ec && v <= ev))
}

function convertNotes(files: Record<string, string>, lastVerse: VerseCounter) {
  const stats: ConvertStats = { badRefs: new Map(), unknownClasses: new Map() }
  const itemLinks = new Set<string>()
  const books = new Map<string, NotesBookOut>(
    BOOKS.map((b) => [b.id, { book: b.id, introSummary: '', intro: '', notes: [], articles: [] }]),
  )
  /** Every item id → the book file that holds it, for ?item= links. */
  const itemHome = new Map<string, string>()
  const problems: string[] = []

  const html = (body: string) => convertHtml(body, lastVerse, stats, itemLinks)
  const rangeOf = (item: RawItem) => {
    const r = parseRef(item.refs, lastVerse)
    if (!r) problems.push(`${item.name}: cannot parse refs "${item.refs}"`)
    return r
  }

  for (const item of parseItems(files['StudyNotes.xml'])) {
    const r = rangeOf(item)
    if (!r) continue
    let end = r.end
    if (end.book !== r.start.book) {
      problems.push(`${item.name}: range crosses books, clamped to ${r.start.book.id}`)
      const lastC = r.start.book.chapters
      end = { book: r.start.book, c: lastC, v: lastVerse(r.start.book.id, lastC) }
    }
    books.get(r.start.book.id)!.notes.push({ id: item.name, start: cv(r.start), end: cv(end), html: html(item.body) })
    itemHome.set(item.name, r.start.book.id)
  }

  for (const [file, field] of [
    ['BookIntros.xml', 'intro'],
    ['BookIntroSummaries.xml', 'introSummary'],
  ] as const) {
    for (const item of parseItems(files[file])) {
      const r = rangeOf(item)
      if (!r) continue
      books.get(r.start.book.id)![field] = html(item.body)
      if (field === 'intro') itemHome.set(`intro:${r.start.book.id}`, r.start.book.id)
    }
  }

  for (const [file, kind] of [
    ['ThemeNotes.xml', 'theme'],
    ['Profiles.xml', 'profile'],
  ] as const) {
    for (const item of parseItems(files[file])) {
      const r = rangeOf(item)
      if (!r) continue
      const body = html(item.body)
      itemHome.set(item.name, r.start.book.id)
      // Add the article to every book its passage touches, clamped to that book.
      const from = BOOKS.indexOf(r.start.book)
      const to = BOOKS.indexOf(r.end.book)
      for (let i = from; i <= to; i++) {
        const b = BOOKS[i]
        const start = i === from ? r.start : { book: b, c: 1, v: 1 }
        const end = i === to ? r.end : { book: b, c: b.chapters, v: lastVerse(b.id, b.chapters) }
        books.get(b.id)!.articles.push({ id: item.name, kind, title: item.title, start: cv(start), end: cv(end), html: body })
      }
    }
  }

  // Where each linked item lives. A few links name a single verse whose note
  // is actually a range note ("2Tim.1.12" -> "2Tim.1.12-14"), so fall back
  // to the first note covering that verse.
  const items: Record<string, { book: string; id: string }> = {}
  for (const id of [...itemLinks].sort()) {
    const home = itemHome.get(id)
    if (home) {
      items[id] = { book: home, id }
      continue
    }
    const r = /^[1-3]?[A-Za-z]+\.\d+\.\d+$/.test(id) ? parseRef(id, lastVerse) : null
    const covering = r && books.get(r.start.book.id)!.notes.find((n) => covers(n, r.start.c, r.start.v))
    if (covering) items[id] = { book: r.start.book.id, id: covering.id }
    else problems.push(`link to unknown item "${id}", left as plain text`)
  }

  return { books, items, stats, problems }
}

// ---------------------------------------------------------------------------
// License text written next to the converted notes

const LICENSE_NOTES = `Tyndale Open Study Notes (converted)
====================================

The files in this folder are converted from the Tyndale Open Study Notes,
release 1.25, downloaded from https://tyndaleopenresources.com

  Tyndale Open Study Notes
  Copyright (C) 2022 by Tyndale House Publishers.
  Licensed under the Creative Commons Attribution-ShareAlike 4.0
  International License (CC BY-SA 4.0).
  https://creativecommons.org/licenses/by-sa/4.0/

Adapted from Tyndale Open Study Notes. The original work by Tyndale House
Publishers is available for free at http://www.tyndaleopenresources.com.

Changes made in this conversion (see scripts/build-data.ts):
- Split from Tyndale's XML into one JSON file per Bible book.
- Rebuilt the markup as simplified HTML (paragraph and span classes mapped to
  plain HTML elements; titles moved out of the body).
- Converted Bible reference links into data-ref attributes using USFM book
  codes, and repaired a small number of truncated references using the
  link's own text.
- Runs of short notes separated by bullets (•) are split into separate
  paragraphs.
- Theme articles and profiles are attached to each book their passage
  covers.
- Notes and links for Revelation 12:18 and 3 John 1:15 point to Revelation
  12:17 and 3 John 1:14, where the Berean Standard Bible places that text.
- The wording of the notes is unchanged.

These converted files are shared under the same license, CC BY-SA 4.0.
`

const LICENSE_BSB = `Berean Standard Bible (BSB)
===========================

The Holy Bible, Berean Standard Bible, BSB is produced in cooperation with
Bible Hub, Discovery Bible, OpenBible.com, and the Berean Bible Translation
Committee. This text of God's Word has been dedicated to the public domain.

Public domain since April 30, 2023: https://berean.bible/terms.htm

Converted from https://bible.helloao.org/api/BSB/complete.json by
scripts/build-data.ts. Verse wording is unchanged. Spacing around
punctuation is normalized, footnotes and section headings are kept
separately, and Psalm titles are moved to the headings.
`

// ---------------------------------------------------------------------------

async function main() {
  const refresh = process.argv.includes('--refresh')
  console.log('Downloading sources')
  const bsbRaw = JSON.parse((await download(SOURCES.bsb.url, SOURCES.bsb.file, refresh)).toString('utf8'))
  const zip = unzipSync(new Uint8Array(await download(SOURCES.tosn.url, SOURCES.tosn.file, refresh)))

  const files: Record<string, string> = {}
  for (const [name, bytes] of Object.entries(zip)) {
    const base = path.basename(name)
    if (base.endsWith('.xml')) files[base] = strFromU8(bytes)
  }
  for (const f of ['StudyNotes.xml', 'BookIntros.xml', 'BookIntroSummaries.xml', 'ThemeNotes.xml', 'Profiles.xml']) {
    if (!files[f]) throw new Error(`Tyndale zip is missing ${f}. The release format may have changed.`)
  }
  const release = /<items release="([^"]+)"/.exec(files['StudyNotes.xml'])?.[1] ?? 'unknown'

  console.log('Converting BSB')
  const bsb = convertBsb(bsbRaw)
  console.log(`Red letters: filled ${redGapsFilled} unflagged pieces inside quotations of Jesus`)
  const lastVerse: VerseCounter = (bookId, c) => bsb.get(bookId)?.chapters[c - 1]?.length ?? 0

  console.log('Converting Tyndale Open Study Notes')
  const notes = convertNotes(files, lastVerse)

  await rm(OUT, { recursive: true, force: true })
  await mkdir(path.join(OUT, 'bsb'), { recursive: true })
  await mkdir(path.join(OUT, 'notes'), { recursive: true })
  for (const [id, book] of bsb) await writeFile(path.join(OUT, 'bsb', `${id}.json`), JSON.stringify(book))
  for (const [id, book] of notes.books) await writeFile(path.join(OUT, 'notes', `${id}.json`), JSON.stringify(book))
  await writeFile(path.join(OUT, 'notes', 'items.json'), JSON.stringify(notes.items))
  // Verse slots per chapter for every book, so the app can lay out the whole
  // feed at launch without loading all 66 books: { "GEN": [31, 25, ...] }
  const counts = Object.fromEntries([...bsb].map(([id, b]) => [id, b.chapters.map((c) => c.length)]))
  await writeFile(path.join(OUT, 'bsb', 'counts.json'), JSON.stringify(counts))
  await writeFile(path.join(OUT, 'notes', 'LICENSE-NOTES'), LICENSE_NOTES)
  await writeFile(path.join(OUT, 'bsb', 'LICENSE-BSB'), LICENSE_BSB)
  await writeFile(
    path.join(OUT, 'manifest.json'),
    JSON.stringify(
      {
        bsb: { source: SOURCES.bsb.url, license: 'Public domain' },
        tosn: { source: SOURCES.tosn.url, release, license: 'CC BY-SA 4.0' },
      },
      null,
      2,
    ) + '\n',
  )

  const noteCount = [...notes.books.values()].reduce((n, b) => n + b.notes.length, 0)
  console.log(`Wrote ${bsb.size} BSB books and ${notes.books.size} notes books (${noteCount} notes, release ${release})`)
  if (notes.problems.length) {
    console.log(`\n${notes.problems.length} conversion notes:`)
    for (const p of notes.problems) console.log(`  - ${p}`)
  }
  if (notes.stats.badRefs.size) {
    console.log(`\nUnparseable reference links, left as plain text:`)
    for (const [r, n] of notes.stats.badRefs) console.log(`  - "${r}" x${n}`)
  }
  if (notes.stats.unknownClasses.size) {
    console.log(`\nUnmapped markup, text kept without styling:`)
    for (const [c, n] of notes.stats.unknownClasses) console.log(`  - ${c} x${n}`)
  }
}

await main()
