import { Capacitor } from '@capacitor/core'
import { TextZoom } from '@capacitor/text-zoom'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { BookmarksProvider, loadBookmarks } from './lib/bookmarks'
import { BSB_OMITTED_VERSES } from './lib/books'
import { ConfirmProvider } from './lib/confirm'
import { loadCounts } from './lib/data'
import { buildFeed, findIndex, itemKey } from './lib/feed'
import { applyTextScale, applyTheme, loadSettings, SettingsProvider } from './lib/settings'
import { loadMyNotes, MyNotesProvider } from './lib/myNotes'
import { loadReactions, ReactionsProvider } from './lib/reactions'
import { loadReading, ReadingProvider } from './lib/reading'
import { loadReadNotes, ReadNotesProvider } from './lib/readNotes'
import { getPosition } from './lib/storage'

const root = createRoot(document.getElementById('root')!)

/**
 * Android's WebView ignores the system font size by default. Apply it, so
 * the app follows Settings > Display > Font size like other apps do. The
 * in-app text size setting multiplies on top of this.
 */
async function followSystemFontSize() {
  if (!Capacitor.isNativePlatform()) return
  try {
    const { value } = await TextZoom.getPreferred()
    await TextZoom.set({ value })
  } catch {
    // Not fatal: the app just keeps the default size.
  }
}

// Everything the first screen needs is loaded before the first render, so
// the theme, text size and reading position are right from the start.
Promise.all([loadCounts(), getPosition(), loadSettings(), loadBookmarks(), loadMyNotes(), loadReactions(), loadReading(), loadReadNotes(), followSystemFontSize()]).then(
  ([counts, position, settings, bookmarks, myNotes, reactions, reading, readNotes]) => {
    const feed = buildFeed(counts, BSB_OMITTED_VERSES)
    const start = findIndex(feed, position)
    applyTheme(settings.theme)
    applyTextScale(settings.textScale)
    root.render(
      <StrictMode>
        <SettingsProvider initial={settings}>
          <ConfirmProvider>
            <BookmarksProvider initial={bookmarks}>
              <MyNotesProvider initial={myNotes}>
                <ReactionsProvider initial={reactions}>
                  <ReadingProvider counts={counts} initial={reading} startKey={itemKey(feed.items[start])}>
                    <ReadNotesProvider initial={readNotes}>
                      <App feed={feed} initialIndex={start} />
                    </ReadNotesProvider>
                  </ReadingProvider>
                </ReactionsProvider>
              </MyNotesProvider>
            </BookmarksProvider>
          </ConfirmProvider>
        </SettingsProvider>
      </StrictMode>,
    )
  },
  (err) => {
    root.render(<p className="app-message">Could not load the Bible text. {String(err)}</p>)
  },
)
