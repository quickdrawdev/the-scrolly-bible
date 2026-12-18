import { useRef } from 'react'

const HOLD_MS = 450
const MOVE_TOLERANCE = 8 // px

/**
 * Press-and-hold detection that coexists with the feed's swipe gesture: any
 * movement beyond a few pixels cancels it. Also answers the context menu
 * (right click on desktop, long press in some WebViews).
 *
 * `consumeClick()` returns true once after a long press fired, so the click
 * that follows the lifted finger can be ignored.
 */
export function useLongPress(onLongPress: () => void) {
  const timer = useRef<number | undefined>(undefined)
  const start = useRef<{ x: number; y: number } | null>(null)
  const fired = useRef(false)

  const cancel = () => {
    window.clearTimeout(timer.current)
    start.current = null
  }

  const fire = () => {
    fired.current = true
    cancel()
    onLongPress()
  }

  return {
    handlers: {
      onPointerDown: (e: React.PointerEvent) => {
        fired.current = false
        start.current = { x: e.clientX, y: e.clientY }
        timer.current = window.setTimeout(fire, HOLD_MS)
      },
      onPointerMove: (e: React.PointerEvent) => {
        const s = start.current
        if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > MOVE_TOLERANCE) cancel()
      },
      onPointerUp: cancel,
      onPointerCancel: cancel,
      onContextMenu: (e: React.MouseEvent) => {
        e.preventDefault()
        if (!fired.current) fire()
      },
    },
    consumeClick: () => {
      const was = fired.current
      fired.current = false
      return was
    },
  }
}
