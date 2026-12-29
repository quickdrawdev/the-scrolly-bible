import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { BOOK_BY_ID } from '../lib/books'
import { loadCounts, useBsb, useData } from '../lib/data'
import { formatCvRange, formatVerse, refName } from '../lib/refs'
import {
  buildMatcher,
  findReferences,
  searchNotes,
  searchVerses,
  snippet,
  type Matcher,
  type NoteHit,
  type RefMatch,
  type VerseHit,
} from '../lib/search'
import { Panel } from './Panel'
import { Segmented } from './Segmented'

export type SearchIn = 'verses' | 'notes'
export type SearchState = { query: string; searchIn: SearchIn }

type Props = {
  /** Kept by the app, so the last search is still there when you come back. */
  state: SearchState
  onChange: (state: SearchState) => void
  onClose: () => void
  /** Go to a card by key: "ROM.8.28", "ROM.8" or "ROM". */
  onJump: (key: string) => void
  onOpenNote: (hit: NoteHit) => void
}

const PAGE = 50
const KIND: Record<NoteHit['kind'], string> = { note: 'Note', intro: 'Introduction', theme: 'Theme', profile: 'Person' }

type Results = { matcher: Matcher; searchIn: SearchIn; hits: (VerseHit | NoteHit)[] }

/** Search the Bible or the study notes, or type a reference to go there. */
export function SearchPanel({ state, onChange, onClose, onJump, onOpenNote }: Props) {
  const { query, searchIn } = state
  const inputRef = useRef<HTMLInputElement>(null)
  const counts = useData('bsb/counts.json', loadCounts)
  const refs = useMemo(() => (counts ? findReferences(query, counts) : []), [query, counts])
  const deferred = useDeferredValue(query)
  const matcher = useMemo(() => buildMatcher(deferred), [deferred])
  const [results, setResults] = useState<Results | null>(null)
  const [failed, setFailed] = useState(false)
  const [limit, setLimit] = useState(PAGE)

  useEffect(() => {
    if (!matcher) return
    let live = true
    // A short pause, so a fast typist doesn't search on every letter.
    const t = window.setTimeout(() => {
      const find: Promise<(VerseHit | NoteHit)[]> = searchIn === 'verses' ? searchVerses(matcher) : searchNotes(matcher)
      find.then(
        (hits) => {
          if (!live) return
          setResults({ matcher, searchIn, hits })
          setLimit(PAGE)
          setFailed(false)
        },
        () => live && setFailed(true),
      )
    }, 150)
    return () => {
      live = false
      window.clearTimeout(t)
    }
  }, [matcher, searchIn])

  const goTo = (r: RefMatch) => onJump([r.book, r.c, r.v].filter((x) => x !== null).join('.'))
  // Results for the other tab, or from before the box was cleared, don't show.
  const shown = matcher && results?.searchIn === searchIn ? results : null
  const what = searchIn === 'verses' ? 'verse' : 'result'
  const status = !matcher
    ? ''
    : failed
      ? 'Search didn’t work. Close it and try again.'
      : !shown
        ? 'Searching…'
        : shown.hits.length
          ? `${shown.hits.length.toLocaleString('en-US')} ${what}${shown.hits.length === 1 ? '' : 's'}`
          : refs.length
            ? ''
            : `No ${what}s with ${shown.matcher.all.length > 1 ? 'all of those words' : 'that'}.`

  return (
    <Panel title="Search" onClose={onClose} initialFocus={inputRef}>
      <form
        className="search-tools"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          if (refs.length) goTo(refs[0])
          else inputRef.current?.blur() // put the keyboard away
        }}
      >
        <input
          ref={inputRef}
          type="search"
          className="bookmark-search"
          placeholder="Words, or a place like John 3:16"
          aria-label="Search the Bible and study notes"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          value={query}
          onFocus={(e) => e.target.select()}
          onChange={(e) => onChange({ ...state, query: e.target.value })}
        />
        <span id="search-in-label" className="sr-only">
          Search in
        </span>
        <Segmented<SearchIn>
          labelledBy="search-in-label"
          value={searchIn}
          options={[
            ['verses', 'Bible'],
            ['notes', 'Study notes'],
          ]}
          onChange={(next) => onChange({ ...state, searchIn: next })}
        />
      </form>

      {refs.length > 0 && (
        <ul className="bookmark-list search-refs" aria-label="Go to">
          {refs.map((r) => (
            <ReferenceRow key={r.book} place={r} onOpen={() => goTo(r)} />
          ))}
        </ul>
      )}

      {!query.trim() && (
        <p className="empty-state">
          Search for words in any order. Put them in quotes, like “love is patient”, to find an exact phrase.
        </p>
      )}

      <p className="search-status" role="status" aria-live="polite">
        {status}
      </p>

      {shown && (
        <ul className="bookmark-list">
          {shown.hits.slice(0, limit).map((hit) => (
            <li className="bookmark-row" key={hit.key}>
              <button type="button" className="bookmark-open" onClick={() => ('kind' in hit ? onOpenNote(hit) : onJump(hit.key))}>
                <span className="bookmark-ref">{'kind' in hit ? noteLabel(hit) : formatVerse(hit.book, hit.c, hit.v)}</span>
                <span className="search-text">
                  <Marked text={'kind' in hit ? snippet(hit.text, shown.matcher) : hit.text} matcher={shown.matcher} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {shown && shown.hits.length > limit && (
        <button type="button" className="pill search-more" onClick={() => setLimit((n) => n + PAGE)}>
          Show more
        </button>
      )}
    </Panel>
  )
}

function noteLabel(hit: NoteHit): string {
  if (hit.kind === 'intro') return hit.title
  const passage = `${refName(hit.book)} ${formatCvRange(hit.start, hit.end)}`
  return hit.kind === 'note' ? passage : `${KIND[hit.kind]}: ${hit.title} (${passage})`
}

/** "Go to Romans 8:28", with the verse itself when one is named. */
function ReferenceRow({ place: { book, c, v }, onOpen }: { place: RefMatch; onOpen: () => void }) {
  const text = useBsb(v === null ? null : book)?.chapters[c! - 1]?.[v! - 1]
  const name = c === null ? BOOK_BY_ID.get(book)!.name : v === null ? `${refName(book)} ${c}` : formatVerse(book, c, v)
  return (
    <li className="bookmark-row">
      <button type="button" className="bookmark-open" onClick={onOpen}>
        <span className="bookmark-ref">Go to {name}</span>
        {text && <span className="bookmark-text">{text.replace(/\n/g, ' ')}</span>}
      </button>
    </li>
  )
}

function Marked({ text, matcher }: { text: string; matcher: Matcher }) {
  const parts = []
  let at = 0
  for (const m of text.matchAll(matcher.marks)) {
    if (m.index > at) parts.push(text.slice(at, m.index))
    parts.push(<mark key={m.index}>{m[0]}</mark>)
    at = m.index + m[0].length
  }
  parts.push(text.slice(at))
  return <>{parts}</>
}
