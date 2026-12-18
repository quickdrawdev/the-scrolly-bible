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
  /** Shown in the space above the half-open sheet (tapping it closes the sheet). */
  above?: ReactNode
  /** Called after the closing animation has finished. */
  onClosed: () => void
}

type Snap = 'half' | 'full' | 'closed'

const HALF_RATIO = 0.3 // half-open sheet leaves 30% of the screen visible: 70% tall
const ANIM_MS = 280
const EASE = 'cubic-bezier(0.22, 0.9, 0.3, 1)'

/**
 * Bottom sheet that opens to about 70% of the screen. Drag the header up for
 * full height or down to dismiss; tap the backdrop or press Escape to close.
 * The body scrolls on its own, so only the header is a drag handle.
 */
export function BottomSheet({ ref, label, header, children, above, onClosed }: Props) {
  const sheetRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const aboveRef = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(() => window.innerHeight)
  const [snap, setSnap] = useState<Snap>('closed')
  const reducedMotion = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  // Keep the latest onClosed without re-running the placement effect.
  const onClosedRef = useRef(onClosed)
  useLayoutEffect(() => {
    onClosedRef.current = onClosed
  })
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
      const aboveBox = aboveRef.current
      if (aboveBox) {
        // Fully shown from half height up; rises into place as the sheet opens.
        const half = yFor('half')
        const shown = Math.max(0, Math.min(1, (height - y) / (height - half)))
        aboveBox.style.transition = t === 'none' ? 'none' : `opacity ${t}, transform ${t}`
        aboveBox.style.opacity = String(shown)
        aboveBox.style.transform = `translate3d(0, ${Math.round((1 - shown) * height * 0.3)}px, 0)`
      }
    },
    [height, yFor],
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
      {above && (
        <div ref={aboveRef} className="sheet-above" style={{ height: yFor('half') }} onClick={close} aria-hidden="true">
          {above}
        </div>
      )}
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
        {/* At half height the bottom 30% of the sheet is off-screen, so pad
            the body by that much to keep its end reachable. */}
        <div
          className="sheet-body"
          style={{ paddingBottom: `calc(var(--safe-bottom) + 2rem + ${snap === 'full' ? 0 : yFor('half')}px)` }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}
