import { CloseIcon } from './icons'
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react'

export type BottomSheetHandle = {
  /** Animate the sheet away, then call onClosed. */
  close: () => void
  /** Open the sheet to full height. */
  expand: () => void
}

type Props = {
  ref?: Ref<BottomSheetHandle>
  label: string
  /** Drag handle area: drag it up for full height, down to dismiss. */
  header: ReactNode
  children: ReactNode
  /** Called after the closing animation has finished. */
  onClosed: () => void
}

type Snap = 'half' | 'full' | 'closed'

const HALF_RATIO = 0.14 // half-open sheet leaves the top 14% of the screen visible
const ANIM_MS = 280
// A flick down on the notes, while they're at the top, offers a Close button.
const FLICK_MIN_PX = 50
const FLICK_MAX_MS = 350
const EASE = 'cubic-bezier(0.22, 0.9, 0.3, 1)'

/**
 * Bottom sheet that opens to most of the screen (86%). Drag the header up for
 * full height or down to dismiss; tap the backdrop or press Escape to close.
 * The body scrolls on its own, so only the header is a drag handle.
 *
 * For one-handed use, a quick flick down on the body while it's scrolled to
 * the top shows a Close button near the bottom of the screen. Tapping
 * anywhere else hides it again, so a stray flick never closes the sheet.
 */
export function BottomSheet({ ref, label, header, children, onClosed }: Props) {
  const sheetRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(() => window.innerHeight)
  const [snap, setSnap] = useState<Snap>('closed')
  const reducedMotion = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  // Keep the latest onClosed without re-running the placement effect.
  const onClosedRef = useRef(onClosed)
  useLayoutEffect(() => {
    onClosedRef.current = onClosed
  })
  const bodyRef = useRef<HTMLDivElement>(null)
  const [offerClose, setOfferClose] = useState(false)
  const flick = useRef<{ x: number; y: number; t: number } | null>(null)
  const drag = useRef<{ id: number; startY: number; baseY: number; lastY: number; lastT: number; velocity: number } | null>(null)

  const yFor = useCallback(
    (s: Snap) => (s === 'full' ? 0 : s === 'half' ? Math.round(height * HALF_RATIO) : height),
    [height],
  )

  const place = useCallback(
    (y: number, animate: boolean) => {
      const sheet = sheetRef.current
      const backdrop = backdropRef.current
      if (!sheet || !backdrop) return
      const t = animate && !reducedMotion.current ? `${ANIM_MS}ms ${EASE}` : 'none'
      sheet.style.transition = t === 'none' ? 'none' : `transform ${t}`
      sheet.style.transform = `translate3d(0, ${y}px, 0)`
      backdrop.style.transition = t === 'none' ? 'none' : `opacity ${t}`
      backdrop.style.opacity = String(Math.max(0, Math.min(1, 1 - y / height)))
    },
    [height],
  )

  useEffect(() => {
    const onResize = () => setHeight(window.innerHeight)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Open: start off-screen, then slide to half height on the next frame.
  useLayoutEffect(() => {
    place(height, false)
    const raf = requestAnimationFrame(() => setSnap('half'))
    return () => cancelAnimationFrame(raf)
    // Only on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useLayoutEffect(() => {
    place(yFor(snap), true)
    if (snap === 'closed') {
      const done = window.setTimeout(() => onClosedRef.current(), reducedMotion.current ? 0 : ANIM_MS)
      return () => window.clearTimeout(done)
    }
  }, [snap, yFor, place])

  const close = useCallback(() => setSnap('closed'), [])
  const expand = useCallback(() => setSnap('full'), [])
  useImperativeHandle(ref, () => ({ close, expand }), [close, expand])

  useEffect(() => {
    sheetRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])

  // Touch events rather than pointer events: the browser cancels pointer
  // events once it decides a touch is a scroll, but touch events keep coming.
  const onBodyTouchStart = (e: React.TouchEvent) => {
    const typing = (e.target as HTMLElement).closest('textarea, input')
    const atTop = (bodyRef.current?.scrollTop ?? 0) <= 0
    const touch = e.touches[0]
    flick.current = e.touches.length === 1 && atTop && !typing ? { x: touch.clientX, y: touch.clientY, t: e.timeStamp } : null
  }

  const onBodyTouchEnd = (e: React.TouchEvent) => {
    const start = flick.current
    flick.current = null
    const touch = e.changedTouches[0]
    if (!start || !touch) return
    const dy = touch.clientY - start.y
    const dx = Math.abs(touch.clientX - start.x)
    if (dy >= FLICK_MIN_PX && dx < dy && e.timeStamp - start.t <= FLICK_MAX_MS) setOfferClose(true)
  }

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a')) return
    drag.current = { id: e.pointerId, startY: e.clientY, baseY: yFor(snap), lastY: e.clientY, lastT: e.timeStamp, velocity: 0 }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dt = e.timeStamp - d.lastT
    if (dt > 0) d.velocity = d.velocity * 0.3 + ((e.clientY - d.lastY) / dt) * 0.7
    d.lastY = e.clientY
    d.lastT = e.timeStamp
    let y = d.baseY + (e.clientY - d.startY)
    if (y < 0) y *= 0.25 // resist above full height
    place(y, false)
  }

  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    const moved = e.clientY - d.startY
    if (Math.abs(moved) < 4) {
      // A tap on the handle toggles between half and full.
      setSnap((s) => (s === 'half' ? 'full' : 'half'))
      return
    }
    const velocity = e.timeStamp - d.lastT > 80 ? 0 : d.velocity
    // Where the sheet would come to rest if it kept moving briefly.
    const projected = d.baseY + moved + velocity * 180
    const candidates: Snap[] = ['full', 'half', 'closed']
    const nearest = candidates.reduce((best, s) =>
      Math.abs(yFor(s) - projected) < Math.abs(yFor(best) - projected) ? s : best,
    )
    if (nearest === snap) place(yFor(snap), true)
    else setSnap(nearest)
  }

  return (
    <div className="sheet-root">
      <div ref={backdropRef} className="sheet-backdrop" onClick={close} aria-hidden="true" />
      <div
        ref={sheetRef}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        style={{ height }}
      >
        <div
          className="sheet-header"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="sheet-handle" aria-hidden="true" />
          {header}
        </div>
        {/* At half height the bottom of the sheet is off-screen, so pad
            the body by that much to keep its end reachable. */}
        <div
          ref={bodyRef}
          className="sheet-body"
          onTouchStart={onBodyTouchStart}
          onTouchEnd={onBodyTouchEnd}
          style={{ paddingBottom: `calc(var(--safe-bottom) + 2rem + ${snap === 'full' ? 0 : yFor('half')}px)` }}
        >
          {children}
        </div>
      </div>

      {offerClose && snap !== 'closed' && (
        <>
          {/* Catches a tap anywhere else, which hides the button. */}
          <div className="flick-close-away" onClick={() => setOfferClose(false)} aria-hidden="true" />
          <button type="button" className="flick-close" onClick={close}>
            <CloseIcon />
            Close notes
          </button>
        </>
      )}
    </div>
  )
}
