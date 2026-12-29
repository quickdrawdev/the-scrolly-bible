import { useEffect, useMemo, useRef } from 'react'
import { useBsb, type BsbBook } from '../lib/data'
import { dataRefStart, formatCvRange, refName } from '../lib/refs'
import { VerseText } from './VerseText'

type Props = {
  /** A note link's data-ref: "JHN.1.14" or "JHN.1.14-JHN.1.18". */
  dataRef: string
  onClose: () => void
  /** Go to the passage's first verse, e.g. "JHN.1.14". */
  onJump: (key: string) => void
}

/** Longer passages stop here: past this you'd rather go and read it there. */
const MAX_VERSES = 40

/**
 * A linked passage in a pop-up at the bottom, so looking up a reference
 * doesn't lose your place in the notes.
 */
export function VersePreview({ dataRef, onClose, onJump }: Props) {
  const goRef = useRef<HTMLButtonElement>(null)
  const start = dataRefStart(dataRef)
  const [book, sc, sv] = start.split('.')
  const [, ec, ev] = (dataRef.split('-')[1] ?? start).split('.')
  const bsb = useBsb(book)
  const verses = useMemo(() => (bsb ? passage(bsb, +sc, +sv, +ec, +ev) : []), [bsb, sc, sv, ec, ev])
  const title = `${refName(book)} ${formatCvRange(`${sc}:${sv}`, `${ec}:${ev}`)}`
  const single = start === (dataRef.split('-')[1] ?? start)

  // Put focus back on the tapped link afterwards.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    goRef.current?.focus({ preventScroll: true })
    return () => before?.focus?.({ preventScroll: true })
  }, [])

  // Escape closes only this, not the notes underneath.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  return (
    <div className="actions-root">
      <div className="actions-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="actions preview" role="dialog" aria-modal="true" aria-label={title}>
        <p className="preview-title">{title}</p>
        <div className="preview-text" tabIndex={0}>
          {!bsb && <p className="muted">Loading…</p>}
          {verses.slice(0, MAX_VERSES).map(({ c, v, text }, i) => (
            <p key={`${c}:${v}`}>
              {!single && <sup>{i === 0 || v === 1 ? `${c}:${v}` : v}</sup>}
              <VerseText text={text} red={bsb!.redByVerse[`${c}:${v}`]} />
            </p>
          ))}
          {bsb && verses.length === 0 && <p className="muted">The BSB leaves this verse out of its main text.</p>}
          {verses.length > MAX_VERSES && <p className="muted">Go there to read the rest.</p>}
        </div>
        <div className="preview-buttons">
          <button type="button" className="action action-cancel" onClick={onClose}>
            Close
          </button>
          <button ref={goRef} type="button" className="action preview-go" onClick={() => onJump(start)}>
            Go there
          </button>
        </div>
      </div>
    </div>
  )
}

function passage(bsb: BsbBook, sc: number, sv: number, ec: number, ev: number) {
  const out: { c: number; v: number; text: string }[] = []
  for (let c = sc; c <= ec && out.length <= MAX_VERSES; c++) {
    const chapter = bsb.chapters[c - 1] ?? []
    const last = c === ec ? Math.min(ev, chapter.length) : chapter.length
    for (let v = c === sc ? sv : 1; v <= last; v++) {
      const text = chapter[v - 1]
      if (text) out.push({ c, v, text })
    }
  }
  return out
}
