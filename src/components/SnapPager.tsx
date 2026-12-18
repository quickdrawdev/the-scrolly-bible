import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

type Props = {
  count: number
  index: number
  onIndexChange: (index: number) => void
  /** Called once the pager has landed on a page (after any animation). */
  onSettle?: (index: number) => void
  renderPage: (index: number) => ReactNode
  /** Pages rendered on each side of the current one. Everything else is unmounted. */
  overscan?: number
  /** Ignore swipes, wheel and keys (e.g. while a sheet is open). */
  disabled?: boolean
}

// Tuning. A release counts as a page turn if the finger travelled far enough
// or was moving fast enough at the moment it lifted.
const DISTANCE_RATIO = 0.18 // fraction of screen height
const FLICK_VELOCITY = 0.35 // px per ms
const SNAP_MS = 200
const SNAP_EASE = 'cubic-bezier(0.22, 0.9, 0.3, 1)' // quick start, firm stop
const EDGE_RESISTANCE = 0.35 // drag dampening past the first/last page
const MAX_ANIMATED_JUMP = 3 // further jumps (e.g. from the picker) snap instantly

/**
 * Full-screen vertical pager. One page per screen, moved with a single
 * transform on a track so drags run on the compositor. We handle the gesture
 * ourselves instead of using native scroll snapping, because Android's fling
 * momentum makes the page glide slowly before it settles.
 *
 * Pages are positioned relative to `base`, the page the pager last settled
 * on, so transforms stay small even 30,000 pages into the feed.
 */
export function SnapPager({ count, index, onIndexChange, onSettle, renderPage, overscan = 2, disabled = false }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(() => window.innerHeight)
  const [baseState, setBase] = useState(index)
  // A long jump (picker, bookmark) never animates, so position everything
  // around the destination straight away. Otherwise the render before the
  // effect below catches up would span every page between the two points.
  const base = Math.abs(index - baseState) > MAX_ANIMATED_JUMP ? index : baseState
  const reducedMotion = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  // Drag state lives in refs so pointer moves never trigger a React render.
  const drag = useRef<{ id: number; startY: number; lastY: number; lastT: number; velocity: number } | null>(null)
  const animating = useRef(false)
  const settled = useRef<number | null>(null)

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setHeight(el.clientHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const setOffset = useCallback(
    (offset: number, animate: boolean) => {
      const track = trackRef.current
      if (!track) return
      track.style.transition = animate ? `transform ${SNAP_MS}ms ${SNAP_EASE}` : 'none'
      track.style.transform = `translate3d(0, ${(base - index) * height + offset}px, 0)`
      animating.current = animate
    },
    [base, index, height],
  )

  // Single place that moves the track whenever the target page changes.
  useLayoutEffect(() => {
    if (baseState !== base) {
      setBase(base) // long jump: catch the stored base up
      return
    }
    if (index === base) {
      setOffset(0, false)
      if (settled.current !== index) {
        settled.current = index
        onSettle?.(index)
      }
    } else if (reducedMotion.current) {
      setBase(index)
    } else {
      setOffset(0, true) // the transitionend handler then moves base up to index
    }
  }, [index, base, baseState, height, setOffset, onSettle])

  const go = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(count - 1, next))
      if (clamped !== index) onIndexChange(clamped)
      else setOffset(0, true) // spring back
    },
    [count, index, onIndexChange, setOffset],
  )

  const onPointerDown = (e: React.PointerEvent) => {
    if (disabled || drag.current) return
    drag.current = { id: e.pointerId, startY: e.clientY, lastY: e.clientY, lastT: e.timeStamp, velocity: 0 }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dt = e.timeStamp - d.lastT
    if (dt > 0) {
      // Smoothed velocity, weighted toward the latest movement.
      const v = (e.clientY - d.lastY) / dt
      d.velocity = d.velocity * 0.3 + v * 0.7
    }
    d.lastY = e.clientY
    d.lastT = e.timeStamp
    let offset = e.clientY - d.startY
    if (Math.abs(offset) > 6 && !rootRef.current?.hasPointerCapture(e.pointerId)) {
      rootRef.current?.setPointerCapture(e.pointerId)
    }
    const pastStart = index === 0 && offset > 0
    const pastEnd = index === count - 1 && offset < 0
    if (pastStart || pastEnd) offset *= EDGE_RESISTANCE
    setOffset(offset, false)
  }

  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    const offset = e.clientY - d.startY
    if (offset === 0) return // a tap: leave it to the page's own click handlers
    // A finger that paused before lifting has no flick.
    const velocity = e.timeStamp - d.lastT > 80 ? 0 : d.velocity
    const flicked = Math.abs(velocity) > FLICK_VELOCITY
    const far = Math.abs(offset) > height * DISTANCE_RATIO
    if (flicked || far) {
      const dir = flicked ? -Math.sign(velocity) : -Math.sign(offset)
      go(index + dir)
    } else {
      setOffset(0, true)
    }
  }

  // Mouse wheel / trackpad: one page per gesture, ignored while animating.
  useEffect(() => {
    const el = rootRef.current
    if (!el || disabled) return
    let acc = 0
    let reset: number | undefined
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (animating.current) return
      acc += e.deltaY
      window.clearTimeout(reset)
      reset = window.setTimeout(() => (acc = 0), 150)
      if (Math.abs(acc) > 40) {
        go(index + Math.sign(acc))
        acc = 0
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [go, index, disabled])

  useEffect(() => {
    if (disabled) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') go(index + 1)
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') go(index - 1)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, index, disabled])

  const pages = []
  const first = Math.max(0, Math.min(base, index) - overscan)
  const last = Math.min(count - 1, Math.max(base, index) + overscan)
  for (let i = first; i <= last; i++) {
    pages.push(
      <div
        className="pager-page"
        key={i}
        aria-hidden={i !== index}
        style={{ transform: `translate3d(0, ${(i - base) * height}px, 0)` }}
      >
        {renderPage(i)}
      </div>,
    )
  }

  return (
    <div
      className="pager"
      ref={rootRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div
        className="pager-track"
        ref={trackRef}
        onTransitionEnd={(e) => {
          if (e.target !== trackRef.current || !animating.current) return
          animating.current = false
          setBase(index)
        }}
      >
        {pages}
      </div>
    </div>
  )
}
