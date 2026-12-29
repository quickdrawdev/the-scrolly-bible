// Back up and restore everything the app saves on the phone, as one small
// JSON file. Backing up hands the file to Android's share sheet (save it to
// Drive, email it to yourself...); restoring reads a file you pick.

import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Preferences } from '@capacitor/preferences'
import { Share } from '@capacitor/share'

/** Every Preferences key the app writes. */
const KEYS = ['position', 'settings', 'bookmarks', 'myNotes', 'reactions', 'reading', 'readVerses', 'readTyndaleNotes'] as const

const APP = 'the-scrolly-bible'
const VERSION = 1

type BackupFile = { app: string; version: number; created: string; data: Partial<Record<(typeof KEYS)[number], string>> }

export async function createBackup(): Promise<{ name: string; json: string }> {
  const data: BackupFile['data'] = {}
  for (const key of KEYS) {
    const { value } = await Preferences.get({ key })
    if (value !== null) data[key] = value
  }
  const backup: BackupFile = { app: APP, version: VERSION, created: new Date().toISOString(), data }
  const day = new Date().toISOString().slice(0, 10)
  return { name: `scrolly-bible-backup-${day}.json`, json: JSON.stringify(backup) }
}

/** Saves a backup: the share sheet on a phone, a download in a browser. */
export async function shareBackup(): Promise<'shared' | 'downloaded'> {
  const { name, json } = await createBackup()
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({ path: name, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 })
    await Share.share({ title: 'The Scrolly Bible backup', files: [uri], dialogTitle: 'Save your backup' })
    return 'shared'
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  link.download = name
  link.click()
  URL.revokeObjectURL(link.href)
  return 'downloaded'
}

/** What a backup holds, for the confirmation message. */
export type BackupSummary = { created: Date; bookmarks: number; notes: number; versesRead: number }

/** Reads and checks a backup file. Throws with a readable message if it isn't one. */
export function readBackup(text: string): { backup: BackupFile; summary: BackupSummary } {
  let backup: BackupFile
  try {
    backup = JSON.parse(text)
  } catch {
    throw new Error('That file isn’t a Scrolly Bible backup.')
  }
  if (backup?.app !== APP || typeof backup.data !== 'object') throw new Error('That file isn’t a Scrolly Bible backup.')
  if (backup.version > VERSION) throw new Error('That backup is from a newer version of the app. Update the app first.')

  const parse = (key: (typeof KEYS)[number]) => {
    try {
      return backup.data[key] ? JSON.parse(backup.data[key]!) : null
    } catch {
      return null
    }
  }
  let versesRead = 0
  for (const base64 of Object.values((parse('readVerses') ?? {}) as Record<string, string>)) {
    for (const ch of atob(base64)) {
      let byte = ch.charCodeAt(0)
      while (byte) {
        versesRead += byte & 1
        byte >>= 1
      }
    }
  }
  return {
    backup,
    summary: {
      created: new Date(backup.created),
      bookmarks: (parse('bookmarks') ?? []).length,
      notes: Object.keys(parse('myNotes') ?? {}).length,
      versesRead,
    },
  }
}

/** Replaces everything saved on this phone with the backup. Reload afterwards. */
export async function restoreBackup(backup: BackupFile): Promise<void> {
  for (const key of KEYS) {
    const value = backup.data[key]
    if (value === undefined) await Preferences.remove({ key })
    else await Preferences.set({ key, value })
  }
}
