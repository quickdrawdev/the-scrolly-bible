import { useBsb } from '../lib/data'

type Props = {
  book: string
  c: number
  /** 0 on a chapter card, before verse 1. */
  v: number
  /** Where you were reading, marked when you look back a little. 0 for none. */
  spot?: number
  isRead: (book: string, c: number, v: number) => boolean
}

/**
 * A column of segments down the left edge, one per verse in the chapter.
 * Verses you have read are filled and the current one is highlighted, so
 * skipped verses show as gaps.
 */
export function ChapterProgress({ book, c, v, spot = 0, isRead }: Props) {
  const total = useBsb(book)?.chapters[c - 1]?.length ?? 0
  if (!total) return null
  // Long chapters (Psalm 119 has 176 verses) get thinner gaps.
  const gap = total > 90 ? 1 : 2
  return (
    <div className="chapter-progress" style={{ gap }} aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={[i + 1 === v ? 'current' : isRead(book, c, i + 1) ? 'done' : '', i + 1 === spot ? 'spot' : ''].join(' ').trim() || undefined}
        />
      ))}
    </div>
  )
}
