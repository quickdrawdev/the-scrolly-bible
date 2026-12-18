import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { BookmarksProvider, loadBookmarks } from './lib/bookmarks'
import { BSB_OMITTED_VERSES } from './lib/books'
import { loadCounts } from './lib/data'
import { buildFeed, findIndex } from './lib/feed'
import { applyTextScale, applyTheme, loadSettings, SettingsProvider } from './lib/settings'
import { getPosition } from './lib/storage'

const root = createRoot(document.getElementById('root')!)

// Everything the first screen needs is loaded before the first render, so
// the theme, text size and reading position are right from the start.
Promise.all([loadCounts(), getPosition(), loadSettings(), loadBookmarks()]).then(
  ([counts, position, settings, bookmarks]) => {
    const feed = buildFeed(counts, BSB_OMITTED_VERSES)
    applyTheme(settings.theme)
    applyTextScale(settings.textScale)
    root.render(
      <StrictMode>
        <SettingsProvider initial={settings}>
          <BookmarksProvider initial={bookmarks}>
            <App feed={feed} initialIndex={findIndex(feed, position)} />
          </BookmarksProvider>
        </SettingsProvider>
      </StrictMode>,
    )
  },
  (err) => {
    root.render(<p className="app-message">Could not load the Bible text. {String(err)}</p>)
  },
)
