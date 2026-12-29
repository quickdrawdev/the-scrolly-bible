import { App as NativeApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AboutPanel } from './components/AboutPanel'
import type { BottomSheetHandle } from './components/BottomSheet'
import { BookmarksPanel } from './components/BookmarksPanel'
import { BookPicker } from './components/BookPicker'
import { ChapterProgress } from './components/ChapterProgress'
import { FeedCard } from './components/FeedCard'
import { BackIcon, JumpDownIcon } from './components/icons'
import { IntroPanel } from './components/IntroPanel'
import { NotesSheet, type SheetView } from './components/NotesSheet'
import { SearchPanel, type SearchState } from './components/SearchPanel'
import { SettingsPanel } from './components/SettingsPanel'
import { SnapPager } from './components/SnapPager'
import { TopBar } from './components/TopBar'
import { ReactionPicker } from './components/ReactionPicker'
import { VersePreview } from './components/VersePreview'
import { NoteEditor } from './components/NoteEditor'
import { loadBsb, loadItems } from './lib/data'
import { findIndex, itemKey, type Feed } from './lib/feed'
import { tick } from './lib/haptics'
import { BOOK_BY_ID } from './lib/books'
import { formatVerse, refName, type VerseRef } from './lib/refs'
import { useReminderSync } from './lib/useReminderSync'
import { useReading } from './lib/reading'
import { useSettings } from './lib/settings'
import { copyText, shareText, verseWithReference } from './lib/share'
import { setPosition } from './lib/storage'
import type { FeedItem } from './lib/feed'

/** Full-screen panels. About opens on top of Settings. */
type PanelName = 'picker' | 'search' | 'bookmarks' | 'settings' | 'about'

type Props = { feed: Feed; initialIndex: number }

const READ_AFTER_MS = 2000
/** How many cards back the Back to pill still shows. */
const MAX_BEHIND = 10

export default function App({ feed, initialIndex }: Props) {
  const { settings } = useSettings()
  const [index, setIndex] = useState(initialIndex)
  const [panels, setPanels] = useState<PanelName[]>([])
  const [introBook, setIntroBook] = useState<string | null>(null)
  const [sheetViews, setSheetViews] = useState<SheetView[] | null>(null)
  /** A reference tapped in the notes, shown in a pop-up. */
  const [previewRef, setPreviewRef] = useState<string | null>(null)
  const [search, setSearch] = useState<SearchState>({ query: '', searchIn: 'verses' })
  const [reactFor, setReactFor] = useState<VerseRef | null>(null)
  const [noteFor, setNoteFor] = useState<VerseRef | null>(null)
  const noteBack = useRef<(() => void) | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const settledOnce = useRef(false)
  // The furthest verse read (on screen for 2 seconds) since the last jump, so
  // the Back to pill can return you there after you look back a little.
  // Verses skimmed past quickly don't count. -1 until one is read.
  const [furthest, setFurthest] = useState(-1)
  const sheetRef = useRef<BottomSheetHandle>(null)

  const panel = panels[panels.length - 1] ?? null
  const overlayOpen = panel !== null || introBook !== null || sheetViews !== null || reactFor !== null || noteFor !== null
  const here = feed.items[index]
  const reading = useReading()
  useReminderSync()
  const { arrive, startTangent, readFrom, markRead, follow } = reading
  const placeIndex = findIndex(feed, reading.place)
  const onTangent = reading.tangent && placeIndex !== index
  // A little behind where you were reading: offer a jump straight back. Much
  // further back, you're browsing on purpose, and Books has Recent for that.
  const behind = furthest > index && furthest - index <= MAX_BEHIND

  const closeSheet = useCallback(() => sheetRef.current?.close(), [])
  const openPanel = (name: PanelName) => setPanels((p) => [...p, name])
  const closePanels = () => setPanels([])
  const popPanel = () => setPanels((p) => p.slice(0, -1))

  const showToast = useCallback((message: string) => {
    setToast(message)
    window.setTimeout(() => setToast((t) => (t === message ? null : t)), 1800)
  }, [])

  // Android back button: close the top-most layer, then leave the app.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const listener = NativeApp.addListener('backButton', () => {
      if (noteFor) noteBack.current?.()
      else if (reactFor) setReactFor(null)
      else if (previewRef) setPreviewRef(null)
      else if (sheetViews && sheetViews.length > 1) setSheetViews(sheetViews.slice(0, -1))
      else if (sheetViews) closeSheet()
      else if (introBook) setIntroBook(null)
      else if (panels.length) setPanels(panels.slice(0, -1))
      else void NativeApp.exitApp()
    })
    return () => void listener.then((l) => l.remove())
  }, [noteFor, reactFor, previewRef, sheetViews, introBook, panels, closeSheet])

  const onSettle = useCallback(
    (i: number) => {
      void setPosition(itemKey(feed.items[i]))
      arrive(itemKey(feed.items[i]))
      if (settings.haptics) void tick(settings.hapticStrength)
      // Screen readers hear each new card. Skip the first one on launch.
      if (settledOnce.current) void describeItem(feed.items[i]).then(setAnnouncement)
      settledOnce.current = true
    },
    [feed, arrive, settings.haptics, settings.hapticStrength],
  )

  // Cards leave room at the bottom for the Return pill.
  useEffect(() => {
    document.documentElement.classList.toggle('on-tangent', onTangent)
  }, [onTangent])
  // And for the Back to pill.
  useEffect(() => {
    document.documentElement.classList.toggle('behind', behind)
  }, [behind])

  // A verse counts as read once it has been on screen for 2 seconds.
  useEffect(() => {
    if (here.kind !== 'verse') return
    const t = window.setTimeout(() => {
      markRead(here.book, here.c, here.v)
      setFurthest((f) => Math.max(f, index))
    }, READ_AFTER_MS)
    return () => window.clearTimeout(t)
  }, [here, index, markRead])

  /**
   * Jump the feed to a "JHN.3.16" key and close whatever is open. Jumping
   * away from the reading place starts a tangent; the place stays put.
   */
  const goTo = useCallback(
    (key: string) => {
      const target = findIndex(feed, key)
      if (target !== placeIndex) startTangent()
      follow(null) // a jump leaves any pin you were reading on from
      closeSheet()
      setPreviewRef(null)
      setIntroBook(null)
      setPanels([])
      setIndex(target)
      setFurthest(-1)
    },
    [feed, placeIndex, startTangent, follow, closeSheet],
  )
  const closePreview = useCallback(() => setPreviewRef(null), [])

  /** Open a pin: like any jump, but the pin then moves as you swipe on. */
  const openPin = (pin: { id: string; key: string }) => {
    goTo(pin.key)
    follow(pin.id)
  }

  const returnToPlace = () => {
    follow(null)
    closeSheet()
    setPanels([])
    setIndex(placeIndex)
    setFurthest(-1)
  }

  const jumpAhead = () => setIndex(furthest)

  /** A link to another note, article or book intro (data-item in note HTML). */
  const openItem = useCallback(
    async (linkId: string) => {
      const target = (await loadItems())[linkId]
      if (!target) return
      if (target.id.startsWith('intro:')) {
        closeSheet()
        setIntroBook(target.book)
        return
      }
      setIntroBook(null)
      setSheetViews((views) => [...(views ?? []), { kind: 'item', book: target.book, id: target.id }])
    },
    [closeSheet],
  )

  const openNotes = useCallback((book: string, c: number, v: number) => {
    setSheetViews([{ kind: 'verse', book, c, v }])
    void loadItems() // warm up for links inside the notes
  }, [])

  const openReactions = useCallback((book: string, c: number, v: number) => setReactFor({ book, c, v }), [])
  const closeReactions = useCallback(() => setReactFor(null), [])
  const openNoteEditor = useCallback((book: string, c: number, v: number) => setNoteFor({ book, c, v }), [])
  const closeNoteEditor = useCallback(() => setNoteFor(null), [])

  const verseText = async ({ book, c, v }: VerseRef) => {
    const text = (await loadBsb(book)).chapters[c - 1]?.[v - 1] ?? ''
    return verseWithReference(text, formatVerse(book, c, v))
  }

  const shareVerse = async (verse: VerseRef) => {
    const text = await verseText(verse)
    if (!(await shareText(text, formatVerse(verse.book, verse.c, verse.v)))) {
      // No share sheet (e.g. a desktop browser): copy instead.
      showToast((await copyText(text)) ? 'Sharing isn’t available here, so it was copied' : 'Could not share')
    }
  }

  const currentBook = here.book
  const currentChapter = here.kind === 'book' ? 1 : here.c

  return (
    <>
      {/* Swiping is awkward with TalkBack, so screen readers get buttons. */}
      {!overlayOpen && (
        <div className="sr-nav">
          <button type="button" className="sr-only" onClick={() => setIndex((i) => Math.max(0, i - 1))}>
            Previous verse
          </button>
          <button
            type="button"
            className="sr-only"
            onClick={() => setIndex((i) => Math.min(feed.items.length - 1, i + 1))}
          >
            Next verse
          </button>
        </div>
      )}

      <SnapPager
        count={feed.items.length}
        index={index}
        onIndexChange={setIndex}
        onSettle={onSettle}
        disabled={overlayOpen}
        renderPage={(i) => (
          <FeedCard
            item={feed.items[i]}
            current={i === index}
            onReadIntro={setIntroBook}
            onOpenNotes={openNotes}
            onShare={(book, c, v) => void shareVerse({ book, c, v })}
            onReact={openReactions}
            onWriteNote={openNoteEditor}
          />
        )}
      />

      {here.kind !== 'book' && !sheetViews && (
        <ChapterProgress
          book={here.book}
          c={here.c}
          v={here.kind === 'verse' ? here.v : 0}
          spot={behind ? spotIn(feed.items[furthest], here) : 0}
          isRead={reading.isRead}
        />
      )}

      {!overlayOpen && (
        <TopBar
          onBooks={() => openPanel('picker')}
          onSearch={() => openPanel('search')}
          onBookmarks={() => openPanel('bookmarks')}
          onSettings={() => openPanel('settings')}
        />
      )}

      {onTangent && !overlayOpen && (
        <div className="back-chip" role="group" aria-label="Reading place">
          <button type="button" className="back-chip-main" onClick={returnToPlace}>
            <BackIcon size={16} />
            <span className="back-chip-label">Return to {labelFor(feed.items[placeIndex])}</span>
          </button>
          <button type="button" className="back-chip-alt" onClick={() => readFrom(itemKey(here))}>
            Read from here
          </button>
        </div>
      )}

      {behind && !overlayOpen && (
        <button
          type="button"
          className="jump-ahead"
          onClick={jumpAhead}
          aria-label={`Back to where you were reading, ${labelFor(feed.items[furthest])}`}
        >
          <JumpDownIcon />
          Back to {shortLabel(feed.items[furthest], here)}
        </button>
      )}

      {panel === 'picker' && (
        <BookPicker
          currentBook={currentBook}
          currentChapter={currentChapter}
          awayFromPlace={placeIndex !== index}
          onClose={closePanels}
          onSearch={() => setPanels(['search'])}
          onJump={goTo}
          onContinue={returnToPlace}
          onOpenPin={openPin}
          labelFor={(key) => labelFor(feed.items[findIndex(feed, key)])}
          onReadIntro={(book) => {
            closePanels()
            setIntroBook(book)
          }}
        />
      )}
      {panel === 'search' && (
        <SearchPanel
          state={search}
          onChange={setSearch}
          // Escape also reaches this panel when a note is open on top of it.
          onClose={() => !sheetViews && !introBook && closePanels()}
          onJump={goTo}
          onOpenNote={(hit) => {
            if (hit.kind === 'intro') setIntroBook(hit.book)
            else setSheetViews([{ kind: 'item', book: hit.book, id: hit.id }])
          }}
        />
      )}
      {panel === 'bookmarks' && <BookmarksPanel onClose={closePanels} onJump={(key) => goTo(key)} />}
      {panel === 'settings' && <SettingsPanel onClose={closePanels} onAbout={() => openPanel('about')} />}
      {panel === 'about' && <AboutPanel onClose={closePanels} onBack={popPanel} />}

      {introBook && (
        <IntroPanel book={introBook} onClose={() => setIntroBook(null)} onRef={setPreviewRef} onItem={openItem} />
      )}

      {sheetViews && (
        <NotesSheet
          sheetRef={sheetRef}
          views={sheetViews}
          onBack={() => setSheetViews(sheetViews.slice(0, -1))}
          onClose={closeSheet}
          onClosed={() => setSheetViews(null)}
          onJump={goTo}
          onRef={setPreviewRef}
          onItem={openItem}
        />
      )}

      {previewRef && <VersePreview key={previewRef} dataRef={previewRef} onClose={closePreview} onJump={goTo} />}

      {reactFor && <ReactionPicker verse={reactFor} onClose={closeReactions} />}

      {noteFor && <NoteEditor verse={noteFor} onClose={closeNoteEditor} onSaved={showToast} backRef={noteBack} />}

      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>

      {/* Always in the page so screen readers announce new messages. */}
      <div className="toast" role="status" aria-live="polite">
        {toast}
      </div>
    </>
  )
}

/** What a screen reader says when a card lands. */
async function describeItem(item: FeedItem): Promise<string> {
  const name = BOOK_BY_ID.get(item.book)?.name ?? item.book
  if (item.kind === 'book') return `${name}. Start of the book.`
  if (item.kind === 'chapter') return `${refName(item.book)} ${item.c}. Start of the chapter.`
  try {
    const bsb = await loadBsb(item.book)
    const text = bsb.chapters[item.c - 1]?.[item.v - 1] ?? ''
    return `${formatVerse(item.book, item.c, item.v)}. ${text}`
  } catch {
    return formatVerse(item.book, item.c, item.v)
  }
}

/** A short name for a card: "John 3:16", "John 3" or "John". */
function labelFor(item: FeedItem): string {
  if (item.kind === 'verse') return formatVerse(item.book, item.c, item.v)
  if (item.kind === 'chapter') return `${refName(item.book)} ${item.c}`
  return BOOK_BY_ID.get(item.book)?.name ?? item.book
}

/** The jump arrow's label: "3:20" within the same book, else "John 3:20". */
function shortLabel(target: FeedItem, here: FeedItem): string {
  if (target.book !== here.book) return labelFor(target)
  if (target.kind === 'verse') return `${target.c}:${target.v}`
  if (target.kind === 'chapter') return `Chapter ${target.c}`
  return labelFor(target)
}

/** The verse number of your spot when it is in the chapter on screen, else 0. */
function spotIn(spot: FeedItem, here: FeedItem): number {
  return spot.kind === 'verse' && here.kind !== 'book' && spot.book === here.book && spot.c === here.c ? spot.v : 0
}
