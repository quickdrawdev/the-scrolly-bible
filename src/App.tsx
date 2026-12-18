import { useState } from 'react'
import { SnapPager } from './components/SnapPager'
import { tick } from './lib/haptics'

// Placeholder verses until the real feed lands in milestone 3.
const SAMPLE = [
  { ref: 'John 1:1', text: 'In the beginning was the Word, and the Word was with God, and the Word was God.' },
  { ref: 'John 1:2', text: 'He was with God in the beginning.' },
  { ref: 'John 1:3', text: 'Through Him all things were made, and without Him nothing was made that has been made.' },
  { ref: 'John 1:4', text: 'In Him was life, and that life was the light of men.' },
  { ref: 'John 1:5', text: 'The Light shines in the darkness, and the darkness has not overcome it.' },
]

export default function App() {
  const [index, setIndex] = useState(0)

  return (
    <SnapPager
      count={SAMPLE.length}
      index={index}
      onIndexChange={setIndex}
      onSettle={() => void tick('light')}
      renderPage={(i) => (
        <section className="card">
          <p className="ref">{SAMPLE[i].ref}</p>
          <p className="verse">{SAMPLE[i].text}</p>
        </section>
      )}
    />
  )
}
