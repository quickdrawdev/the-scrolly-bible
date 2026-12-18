import { useEffect, useState } from 'react'
import { BookmarkIcon, BooksIcon, MoreIcon, ProgressIcon, SettingsIcon } from './icons'

type Props = {
  onBooks: () => void
  onBookmarks: () => void
  onProgress: () => void
  onSettings: () => void
}

/** Floating buttons in the top corners of the feed. */
export function TopBar({ onBooks, onBookmarks, onProgress, onSettings }: Props) {
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const choose = (fn: () => void) => () => {
    setMenuOpen(false)
    fn()
  }

  return (
    <>
      <button type="button" className="icon-button topbar-button left" onClick={onBooks} aria-label="Choose book and chapter">
        <BooksIcon />
      </button>
      <button
        type="button"
        className="icon-button topbar-button right"
        onClick={() => setMenuOpen((o) => !o)}
        aria-label="Menu"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
      >
        <MoreIcon />
      </button>
      {menuOpen && (
        <>
          <div className="menu-backdrop" onClick={() => setMenuOpen(false)} aria-hidden="true" />
          <div className="menu" role="menu">
            <button type="button" role="menuitem" className="menu-item" onClick={choose(onProgress)}>
              <ProgressIcon />
              Reading progress
            </button>
            <button type="button" role="menuitem" className="menu-item" onClick={choose(onBookmarks)}>
              <BookmarkIcon size={20} />
              Bookmarks
            </button>
            <button type="button" role="menuitem" className="menu-item" onClick={choose(onSettings)}>
              <SettingsIcon />
              Settings
            </button>
          </div>
        </>
      )}
    </>
  )
}
