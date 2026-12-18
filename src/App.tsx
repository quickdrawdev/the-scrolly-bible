import { App as NativeApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useCallback, useEffect, useState } from 'react'
import { FeedCard } from './components/FeedCard'
import { IntroPanel } from './components/IntroPanel'
import { SnapPager } from './components/SnapPager'
import { BSB_OMITTED_VERSES } from './lib/books'
import { loadCounts } from './lib/data'
import { buildFeed, findIndex, itemKey, type Feed } from './lib/feed'
import { getPosition, setPosition } from './lib/storage'

export default function App() {
  const [feed, setFeed] = useState<Feed | null>(null)
  const [index, setIndex] = useState(0)
  const [introBook, setIntroBook] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Lay out the feed and reopen at the saved position.
  useEffect(() => {
    Promise.all([loadCounts(), getPosition()]).then(
      ([counts, saved]) => {
        const f = buildFeed(counts, BSB_OMITTED_VERSES)
        setIndex(findIndex(f, saved))
        setFeed(f)
      },
      (err) => setError(String(err)),
    )
  }, [])

  // Android back button: close an open panel first, otherwise leave the app.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const listener = NativeApp.addListener('backButton', () => {
      if (introBook) setIntroBook(null)
      else void NativeApp.exitApp()
    })
    return () => void listener.then((l) => l.remove())
  }, [introBook])

  const onSettle = useCallback(
    (i: number) => {
      if (feed) void setPosition(itemKey(feed.items[i]))
    },
    [feed],
  )

  const jumpTo = useCallback(
    (key: string) => {
      if (!feed) return
      setIntroBook(null)
      setIndex(findIndex(feed, key))
    },
    [feed],
  )

  if (error) return <p className="app-message">Could not load the Bible text. {error}</p>
  if (!feed) return <div className="app-message" aria-busy="true" />

  return (
    <>
      <SnapPager
        count={feed.items.length}
        index={index}
        onIndexChange={setIndex}
        onSettle={onSettle}
        disabled={introBook !== null}
        renderPage={(i) => <FeedCard item={feed.items[i]} onReadIntro={setIntroBook} />}
      />
      {introBook && <IntroPanel book={introBook} onClose={() => setIntroBook(null)} onJump={jumpTo} />}
    </>
  )
}
