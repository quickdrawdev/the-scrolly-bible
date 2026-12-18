import { App as NativeApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AboutPanel } from './components/AboutPanel'
import type { BottomSheetHandle } from './components/BottomSheet'
import { BookmarksPanel } from './components/BookmarksPanel'
import { BookPicker } from './components/BookPicker'
import { ChapterProgress } from './components/ChapterProgress'
import { FeedCard } from './components/FeedCard'
import { BackIcon, CloseIcon } from './components/icons'
import { IntroPanel } from './components/IntroPanel'
import { NotesSheet, type SheetView } from './components/NotesSheet'
import { SettingsPanel } from './components/SettingsPanel'
import { SnapPager } from './components/SnapPager'
import { TopBar } from './components/TopBar'
import { VerseActions, type VerseRef } from './components/VerseActions'
import { loadBsb, loadItems } from './lib/data'
import { findIndex, itemKey, type Feed } from './lib/feed'
import { tick } from './lib/haptics'
import { BOOK_BY_ID } from './lib/books'
import { formatVerse, refName } from './lib/refs'
import { useSettings } from './lib/settings'
import { copyText, shareText, verseWithReference } from './lib/share'
import { setPosition } from './lib/storage'
import type { FeedItem } from './lib/feed'

/** Full-screen panels. About opens on top of Settings. */
type PanelName = 'picker' | 'bookmarks' | 'settings' | 'about'

/** Where to go back to after following a reference out of the notes. */
type ReturnTo = { key: string; label: string }

type Props = { feed: Feed; initialIndex: number }

export default function App({ feed, initialIndex }: Props) {
  const { settings } = useSettings()
  const [index, setIndex] = useState(initialIndex)
  const [panels, setPanels] = useState<PanelName[]>([])
  const [introBook, setIntroBook] = useState<string | null>(null)
  const [sheetViews, setSheetViews] = useState<SheetView[] | null>(null)
  const [actionsFor, setActionsFor] = useState<VerseRef | null>(null)
  const [returnTo, setReturnTo] = useState<ReturnTo | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const settledOnce = useRef(false)
  const sheetRef = useRef<BottomSheetHandle>(null)

  const panel = panels[panels.length - 1] ?? null
  const overlayOpen = panel !== null || introBook !== null || sheetViews !== null || actionsFor !== null
  const here = feed.items[index]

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
      if (actionsFor) setActionsFor(null)
      else if (sheetViews && sheetViews.length > 1) setSheetViews(sheetViews.slice(0, -1))
      else if (sheetViews) closeSheet()
      else if (introBook) setIntroBook(null)
      else if (panels.length) setPanels(panels.slice(0, -1))
      else void NativeApp.exitApp()
    })
    return () => void listener.then((l) => l.remove())
  }, [actionsFor, sheetViews, introBook, panels, closeSheet])

  const onSettle = useCallback(
    (i: number) => {
      void setPosition(itemKey(feed.items[i]))
      if (settings.haptics) void tick(settings.hapticStrength)
      // Screen readers hear each new card. Skip the first one on launch.
      if (settledOnce.current) void describeItem(feed.items[i]).then(setAnnouncement)
      settledOnce.current = true
    },
    [feed, settings.haptics, settings.hapticStrength],
  )

  /** Jump the feed to a "JHN.3.16" key and close whatever is open. */
  const goTo = useCallback(
    (key: string, { remember = false } = {}) => {
      if (remember && here.kind === 'verse') {
        setReturnTo({ key: itemKey(here), label: formatVerse(here.book, here.c, here.v) })
      }
      closeSheet()
      setIntroBook(null)
      setPanels([])
      setIndex(findIndex(feed, key))
    },
    [feed, here, closeSheet],
  )

  /** Following a reference out of the notes keeps a way back. */
  const followReference = useCallback((key: string) => goTo(key, { remember: true }), [goTo])

  const goBack = () => {
    if (!returnTo) return
    setIndex(findIndex(feed, returnTo.key))
    setReturnTo(null)
  }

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

  const openVerseActions = useCallback(
    (book: string, c: number, v: number) => {
      if (settings.haptics) void tick('medium')
      setActionsFor({ book, c, v })
    },
    [settings.haptics],
  )

  const verseText = async ({ book, c, v }: VerseRef) => {
    const text = (await loadBsb(book)).chapters[c - 1]?.[v - 1] ?? ''
    return verseWithReference(text, formatVerse(book, c, v))
  }

  const copyVerse = async (verse: VerseRef) => {
    showToast((await copyText(await verseText(verse))) ? 'Copied' : 'Could not copy')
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
            onReadIntro={setIntroBook}
            onOpenNotes={openNotes}
            onVerseActions={openVerseActions}
          />
        )}
      />

      {here.kind !== 'book' && !sheetViews && (
        <ChapterProgress book={here.book} c={here.c} v={here.kind === 'verse' ? here.v : 0} />
      )}

      {!overlayOpen && (
        <TopBar
          onBooks={() => openPanel('picker')}
          onBookmarks={() => openPanel('bookmarks')}
          onSettings={() => openPanel('settings')}
        />
      )}

      {returnTo && !overlayOpen && (
        <div className="back-chip">
          <button type="button" className="back-chip-main" onClick={goBack}>
            <BackIcon size={16} />
            Back to {returnTo.label}
          </button>
          <button type="button" className="back-chip-close" onClick={() => setReturnTo(null)} aria-label="Dismiss">
            <CloseIcon />
          </button>
        </div>
      )}

      {panel === 'picker' && (
        <BookPicker
          currentBook={currentBook}
          currentChapter={currentChapter}
          onClose={closePanels}
          onChoose={(book, c) => goTo(`${book}.${c}.1`)}
          onReadIntro={(book) => {
            closePanels()
            setIntroBook(book)
          }}
        />
      )}
      {panel === 'bookmarks' && <BookmarksPanel onClose={closePanels} onJump={(key) => goTo(key)} />}
      {panel === 'settings' && <SettingsPanel onClose={closePanels} onAbout={() => openPanel('about')} />}
      {panel === 'about' && <AboutPanel onClose={closePanels} onBack={popPanel} />}

      {introBook && (
        <IntroPanel book={introBook} onClose={() => setIntroBook(null)} onJump={followReference} onItem={openItem} />
      )}

      {sheetViews && (
        <NotesSheet
          sheetRef={sheetRef}
          views={sheetViews}
          onBack={() => setSheetViews(sheetViews.slice(0, -1))}
          onClose={closeSheet}
          onClosed={() => setSheetViews(null)}
          onJump={followReference}
          onItem={openItem}
        />
      )}

      {actionsFor && (
        <VerseActions
          verse={actionsFor}
          onClose={() => setActionsFor(null)}
          onCopy={() => void copyVerse(actionsFor)}
          onShare={() => void shareVerse(actionsFor)}
          onNotes={() => openNotes(actionsFor.book, actionsFor.c, actionsFor.v)}
        />
      )}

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
