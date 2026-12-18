import { useEffect, useRef } from 'react'
import { tick } from './lib/haptics'

// Milestone 1 placeholder: proves the scaffold, snapping and the haptic tick
// work on a real phone. The real verse feed replaces this in milestone 3.
const SAMPLE = [
  { ref: 'John 1:1', text: 'In the beginning was the Word, and the Word was with God, and the Word was God.' },
  { ref: 'John 1:2', text: 'He was with God in the beginning.' },
  { ref: 'John 1:3', text: 'Through Him all things were made, and without Him nothing was made that has been made.' },
]

export default function App() {
  const feedRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const feed = feedRef.current
    if (!feed) return
    let last = 0
    let timer: number | undefined
    // Fire once when scrolling settles on a new card, not during the drag.
    const onScroll = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        const index = Math.round(feed.scrollTop / feed.clientHeight)
        if (index !== last) {
          last = index
          void tick('light')
        }
      }, 90)
    }
    feed.addEventListener('scroll', onScroll, { passive: true })
    return () => feed.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <div className="feed" ref={feedRef}>
      {SAMPLE.map((v) => (
        <section className="card" key={v.ref}>
          <p className="ref">{v.ref}</p>
          <p className="verse">{v.text}</p>
        </section>
      ))}
    </div>
  )
}
