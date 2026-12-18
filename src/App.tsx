import { App as NativeApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { BottomSheetHandle } from './components/BottomSheet'
import { FeedCard } from './components/FeedCard'
import { IntroPanel } from './components/IntroPanel'
import { NotesSheet, type SheetView } from './components/NotesSheet'
import { SnapPager } from './components/SnapPager'
import { BSB_OMITTED_VERSES } from './lib/books'
import { loadCounts, loadItems } from './lib/data'
import { buildFeed, findIndex, itemKey, type Feed } from './lib/feed'
import { formatVerse } from './lib/refs'
import { getPosition, setPosition } from './lib/storage'

/** Where to go back to after following a reference out of the notes. */
type ReturnTo = { key: string; label: string }

export default function App() {
  const [feed, setFeed] = useState<Feed | null>(null)
  const [index, setIndex] = useState(0)
  const [introBook, setIntroBook] = useState<string | null>(null)
  const [sheetViews, setSheetViews] = useState<SheetView[] | null>(null)
  const [returnTo, setReturnTo] = useState<ReturnTo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const sheetRef = useRef<BottomSheetHandle>(null)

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

  const closeSheet = useCallback(() => sheetRef.current?.close(), [])

  // Android back button: step back through open layers, then leave the app.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const listener = NativeApp.addListener('backButton', () => {
      if (sheetViews && sheetViews.length > 1) setSheetViews(sheetViews.slice(0, -1))
      else if (sheetViews) closeSheet()
      else if (introBook) setIntroBook(null)
      else void NativeApp.exitApp()
    })
    return () => void listener.then((l) => l.remove())
  }, [sheetViews, introBook, closeSheet])

  const onSettle = useCallback(
    (i: number) => {
      if (feed) void setPosition(itemKey(feed.items[i]))
    },
    [feed],
  )

  /** Jump the feed to a "JHN.3.16" key, remembering where we came from. */
  const jumpTo = useCallback(
    (key: string) => {
      if (!feed) return
      const here = feed.items[index]
      if (here.kind === 'verse') setReturnTo({ key: itemKey(here), label: formatVerse(here.book, here.c, here.v) })
      closeSheet()
      setIntroBook(null)
      setIndex(findIndex(feed, key))
    },
    [feed, index, closeSheet],
  )

  const goBack = useCallback(() => {
    if (!feed || !returnTo) return
    setIndex(findIndex(feed, returnTo.key))
    setReturnTo(null)
  }, [feed, returnTo])

  /** A link to another note, article or book intro (data-item in note HTML). */
  const openItem = useCallback(async (linkId: string) => {
    const target = (await loadItems())[linkId]
    if (!target) return
    if (target.id.startsWith('intro:')) {
      closeSheet()
      setIntroBook(target.book)
      return
    }
    setIntroBook(null)
    setSheetViews((views) => [...(views ?? []), { kind: 'item', book: target.book, id: target.id }])
  }, [closeSheet])

  const openNotes = useCallback((book: string, c: number, v: number) => {
    setSheetViews([{ kind: 'verse', book, c, v }])
    void loadItems() // warm up for links inside the notes
  }, [])

  if (error) return <p className="app-message">Could not load the Bible text. {error}</p>
  if (!feed) return <div className="app-message" aria-busy="true" />

  return (
    <>
      <SnapPager
        count={feed.items.length}
        index={index}
        onIndexChange={setIndex}
        onSettle={onSettle}
        disabled={introBook !== null || sheetViews !== null}
        renderPage={(i) => <FeedCard item={feed.items[i]} onReadIntro={setIntroBook} onOpenNotes={openNotes} />}
      />

      {returnTo && !sheetViews && !introBook && (
        <div className="back-chip">
          <button type="button" className="back-chip-main" onClick={goBack}>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Back to {returnTo.label}
          </button>
          <button type="button" className="back-chip-close" onClick={() => setReturnTo(null)} aria-label="Dismiss">
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}

      {introBook && (
        <IntroPanel book={introBook} onClose={() => setIntroBook(null)} onJump={jumpTo} onItem={openItem} />
      )}

      {sheetViews && (
        <NotesSheet
          sheetRef={sheetRef}
          views={sheetViews}
          onBack={() => setSheetViews(sheetViews.slice(0, -1))}
          onClose={closeSheet}
          onClosed={() => setSheetViews(null)}
          onJump={jumpTo}
          onItem={openItem}
        />
      )}
    </>
  )
}
