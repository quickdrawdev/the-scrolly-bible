import { useEffect, useRef } from 'react'
import { REACTIONS, useReactions, type ReactionId } from '../lib/reactions'
import { formatVerse } from '../lib/refs'
import type { VerseRef } from './VerseActions'

type Props = {
  verse: VerseRef
  onClose: () => void
}

/**
 * Small popup above the reaction button: pick how the verse made you feel.
 * Tapping your current reaction again takes it off.
 */
export function ReactionPicker({ verse, onClose }: Props) {
  const { reactions, react } = useReactions()
  const key = `${verse.book}.${verse.c}.${verse.v}`
  const current = reactions[key]?.id
  const reference = formatVerse(verse.book, verse.c, verse.v)
  const firstRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    firstRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const pick = (id: ReactionId) => {
    react(key, id === current ? null : id)
    onClose()
  }

  return (
    <div className="actions-root">
      <div className="reaction-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="reaction-picker" role="dialog" aria-modal="true" aria-label={`How does ${reference} make you feel?`}>
        <p className="reaction-title">How does this verse make you feel?</p>
        <div className="reaction-grid">
          {REACTIONS.map((r, i) => (
            <button
              key={r.id}
              ref={i === 0 ? firstRef : undefined}
              type="button"
              className="reaction-choice"
              aria-pressed={r.id === current}
              onClick={() => pick(r.id)}
            >
              <span className="reaction-emoji" aria-hidden="true">
                {r.emoji}
              </span>
              <span className="reaction-label">{r.label}</span>
            </button>
          ))}
        </div>
        {current && <p className="reaction-hint">Tap your reaction again to remove it.</p>}
      </div>
    </div>
  )
}
