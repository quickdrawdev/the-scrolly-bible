import { useLayoutEffect, type RefObject } from 'react'

/**
 * Shrinks text that would overflow its box (very long verses at large text
 * sizes) by setting --fit on the content: 1 is full size. Area grows with the
 * square of the font size, so scale by the square root of the overflow and
 * re-measure. Re-runs when the box resizes or when deps change.
 */
export function useFit(
  boxRef: RefObject<HTMLElement | null>,
  contentRef: RefObject<HTMLElement | null>,
  deps: unknown[],
  minScale = 0.45,
) {
  useLayoutEffect(() => {
    const box = boxRef.current
    const content = contentRef.current
    if (!box || !content) return
    const fit = () => {
      const style = getComputedStyle(box)
      const available = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
      let scale = 1
      content.style.setProperty('--fit', '1')
      for (let i = 0; i < 4 && content.offsetHeight > available && scale > minScale; i++) {
        scale = Math.max(minScale, scale * Math.sqrt(available / content.offsetHeight) * 0.97)
        content.style.setProperty('--fit', scale.toFixed(3))
      }
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    return () => observer.disconnect()
    // deps are passed in by the caller
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
