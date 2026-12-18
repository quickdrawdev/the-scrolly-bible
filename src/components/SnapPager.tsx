import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

type Props = {
  count: number
  index: number
  onIndexChange: (index: number) => void
  /** Called once the snap animation has landed on a new page. */
  onSettle?: (index: number) => void
  renderPage: (index: number) => ReactNode
  /** Pages rendered on each side of the current one. Everything else is unmounted. */
  overscan?: number
}

// Tuning. A release counts as a page turn if the finger travelled far enough
// or was moving fast enough at the moment it lifted.
const DISTANCE_RATIO = 0.18 // fraction of screen height
const FLICK_VELOCITY = 0.35 // px per ms
const SNAP_MS = 200
const SNAP_EASE = 'cubic-bezier(0.22, 0.9, 0.3, 1)' // quick start, firm stop
const EDGE_RESISTANCE = 0.35 // drag dampening past the first/last page

/**
 * Full-screen vertical pager. One page per screen, moved with a single
 * transform on a track so drags run on the compositor. We handle the gesture
 * ourselves instead of using native scroll snapping, because Android's fling
 * momentum makes the page glide slowly before it settles.
 */
export function SnapPager({ count, index, onIndexChange, onSettle, renderPage, overscan = 2 }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(() => window.innerHeight)
  const reducedMotion = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  // Drag state lives in refs so pointer moves never trigger a React render.
  const drag = useRef<{ id: number; startY: number; lastY: number; lastT: number; velocity: number } | null>(null)
  const animating = useRef(false)
  const settledIndex = useRef(index)

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setHeight(el.clientHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const land = useCallback(() => {
    animating.current = false
    if (settledIndex.current !== index) {
      settledIndex.current = index
      onSettle?.(index)
    }
  }, [index, onSettle])

  const setOffset = useCallback(
    (offset: number, animate: boolean) => {
      const track = trackRef.current
      if (!track) return
      const ms = reducedMotion.current ? 0 : SNAP_MS
      track.style.transition = animate && ms > 0 ? `transform ${ms}ms ${SNAP_EASE}` : 'none'
      track.style.transform = `translate3d(0, ${-index * height + offset}px, 0)`
      animating.current = animate && ms > 0
      if (animate && ms === 0) land()
    },
    [index, height, land],
  )

  // Whenever the index changes (swipe, wheel, key or external jump), snap to it.
  useEffect(() => {
    setOffset(0, settledIndex.current !== index)
  }, [index, height, setOffset])

  const go = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(count - 1, next))
      if (clamped !== index) onIndexChange(clamped)
      else setOffset(0, true) // spring back
    },
    [count, index, onIndexChange, setOffset],
  )

  const onPointerDown = (e: React.PointerEvent) => {
    if (drag.current) return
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
    if (!el) return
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
  }, [go, index])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') go(index + 1)
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') go(index - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, index])

  const pages = []
  for (let i = Math.max(0, index - overscan); i <= Math.min(count - 1, index + overscan); i++) {
    pages.push(
      <div className="pager-page" key={i} style={{ transform: `translate3d(0, ${i * height}px, 0)` }}>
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
      <div className="pager-track" ref={trackRef} onTransitionEnd={(e) => e.target === trackRef.current && land()}>
        {pages}
      </div>
    </div>
  )
}
