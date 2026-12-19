import { tick, type HapticStrength } from '../lib/haptics'
import { TEXT_SCALE_MAX, TEXT_SCALE_MIN, useSettings, type ThemeSetting } from '../lib/settings'
import { useRef, useState } from 'react'
import { readBackup, restoreBackup, shareBackup } from '../lib/backup'
import { useBookmarks } from '../lib/bookmarks'
import { useConfirm } from '../lib/confirm'
import { useMyNotes } from '../lib/myNotes'
import { percentRead, useReading } from '../lib/reading'
import { Panel } from './Panel'
import { Segmented } from './Segmented'

type Props = {
  onClose: () => void
  onAbout: () => void
}

export function SettingsPanel({ onClose, onAbout }: Props) {
  const { settings, update } = useSettings()

  return (
    <Panel title="Settings" onClose={onClose}>
      <section className="settings-group">
        <h3 className="settings-heading">Reading</h3>

        <div className="setting">
          <span className="setting-label" id="theme-label">Theme</span>
          <Segmented<ThemeSetting>
            labelledBy="theme-label"
            value={settings.theme}
            options={[
              ['dark', 'Dark'],
              ['light', 'Light'],
              ['system', 'System'],
            ]}
            onChange={(theme) => update({ theme })}
          />
        </div>

        <div className="setting">
          <label className="setting-label" htmlFor="text-size">
            Text size <span className="setting-value">{Math.round(settings.textScale * 100)}%</span>
          </label>
          <div className="slider-row">
            <span aria-hidden="true" className="slider-a small">A</span>
            <input
              id="text-size"
              type="range"
              min={TEXT_SCALE_MIN}
              max={TEXT_SCALE_MAX}
              step={0.05}
              value={settings.textScale}
              onChange={(e) => update({ textScale: Number(e.target.value) })}
              aria-valuetext={`${Math.round(settings.textScale * 100)} percent`}
            />
            <span aria-hidden="true" className="slider-a large">A</span>
          </div>
          <p className="text-preview">In the beginning was the Word, and the Word was with God, and the Word was God.</p>
        </div>
        <div className="setting setting-row">
          <span className="setting-label" id="red-letters-label">
            Words of Jesus in red
          </span>
          <button
            type="button"
            role="switch"
            className="switch"
            aria-checked={settings.redLetters}
            aria-labelledby="red-letters-label"
            onClick={() => update({ redLetters: !settings.redLetters })}
          >
            <span className="switch-knob" />
          </button>
        </div>
      </section>

      <section className="settings-group">
        <h3 className="settings-heading">Feel</h3>
        <div className="setting setting-row">
          <span className="setting-label" id="haptics-label">
            Tick on each verse
          </span>
          <button
            id="haptics"
            type="button"
            role="switch"
            className="switch"
            aria-checked={settings.haptics}
            aria-labelledby="haptics-label"
            onClick={() => {
              update({ haptics: !settings.haptics })
              if (!settings.haptics) void tick(settings.hapticStrength)
            }}
          >
            <span className="switch-knob" />
          </button>
        </div>
        {settings.haptics && (
          <div className="setting">
            <span className="setting-label" id="strength-label">Strength</span>
            <Segmented<HapticStrength>
              labelledBy="strength-label"
              value={settings.hapticStrength}
              options={[
                ['light', 'Light'],
                ['medium', 'Medium'],
              ]}
              onChange={(hapticStrength) => {
                update({ hapticStrength })
                void tick(hapticStrength)
              }}
            />
          </div>
        )}
      </section>

      <DataSettings />

      <section className="settings-group">
        <button type="button" className="settings-link" onClick={onAbout}>
          About &amp; Credits
          <span aria-hidden="true">›</span>
        </button>
      </section>
    </Panel>
  )
}

/** Back up, restore, and start a new read-through. */
function DataSettings() {
  const confirm = useConfirm()
  const reading = useReading()
  const bookmarkCount = useBookmarks().bookmarks.length
  const noteCount = Object.keys(useMyNotes().notes).length
  const fileRef = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState('')

  const backUp = async () => {
    setStatus('')
    try {
      const how = await shareBackup()
      setStatus(how === 'downloaded' ? 'Backup downloaded.' : '')
    } catch (err) {
      // Closing the share sheet without choosing anything also lands here.
      if (!/cancel/i.test(String(err))) setStatus(`Could not make a backup. ${String(err)}`)
    }
  }

  const restore = async (file: File) => {
    setStatus('')
    try {
      const { backup, summary } = readBackup(await file.text())
      const date = summary.created.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
      const ok = await confirm({
        title: 'Restore this backup?',
        message: `Backup from ${date}: ${plural(summary.bookmarks, 'bookmark')}, ${plural(summary.notes, 'note')} and ${plural(summary.versesRead, 'verse')} read. It replaces everything saved on this phone now.`,
        confirmLabel: 'Restore',
      })
      if (!ok) return
      await restoreBackup(backup)
      window.location.reload()
    } catch (err) {
      setStatus(err instanceof Error ? err.message : String(err))
    }
  }

  const newReadThrough = async () => {
    const ok = await confirm({
      title: 'Start a new read-through?',
      message: 'This clears which verses you’ve read. Your reading place, bookmarks and notes stay. Back up first if you want to keep a record.',
      confirmLabel: 'Clear reading progress',
    })
    if (ok) reading.resetProgress()
  }

  return (
    <section className="settings-group">
      <h3 className="settings-heading">Your data</h3>
      <p className="settings-note">
        {plural(bookmarkCount, 'bookmark')}, {plural(noteCount, 'note')}, {percentRead(reading.bibleStats())} of the Bible
        read. Saved only on this phone, so back up now and then.
      </p>
      <button type="button" className="settings-link" onClick={() => void backUp()}>
        Back up
        <span className="settings-link-hint">Save a file to Drive, email and so on</span>
      </button>
      <button type="button" className="settings-link" onClick={() => fileRef.current?.click()}>
        Restore from a backup
        <span className="settings-link-hint">Replaces what’s on this phone</span>
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void restore(file)
        }}
      />
      <button type="button" className="settings-link danger" onClick={() => void newReadThrough()}>
        Start a new read-through
        <span className="settings-link-hint">Clears reading progress</span>
      </button>
      {status && (
        <p className="settings-status" role="status">
          {status}
        </p>
      )}
    </section>
  )
}

const plural = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`
