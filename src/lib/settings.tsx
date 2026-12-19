// App settings, stored on the device as one JSON value. Read once at launch
// (before the first render, so the theme never flashes) and saved on change.

import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { HapticStrength } from './haptics'

export type ThemeSetting = 'dark' | 'light' | 'system'

export type Settings = {
  theme: ThemeSetting
  /** Multiplier for verse and note text, 0.8 to 1.6. */
  textScale: number
  /** Tick on each verse. Off by default. */
  haptics: boolean
  hapticStrength: HapticStrength
  /** Show the words of Jesus in red. */
  redLetters: boolean
  /** Daily reading reminder. Off by default. */
  reminder: boolean
  /** "HH:MM", 24-hour, local time. */
  reminderTime: string
  /** Days to remind on, 0 = Sunday to 6 = Saturday. */
  reminderDays: number[]
  /** No reminder on a day you've already read. */
  reminderSkipRead: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  textScale: 1,
  haptics: false,
  hapticStrength: 'light',
  redLetters: true,
  reminder: false,
  reminderTime: '07:00',
  reminderDays: [0, 1, 2, 3, 4, 5, 6],
  reminderSkipRead: true,
}

export const TEXT_SCALE_MIN = 0.8
export const TEXT_SCALE_MAX = 1.6

const KEY = 'settings'

export async function loadSettings(): Promise<Settings> {
  const raw = (await Preferences.get({ key: KEY })).value
  try {
    return { ...DEFAULT_SETTINGS, ...(raw ? JSON.parse(raw) : {}) }
  } catch {
    return DEFAULT_SETTINGS
  }
}

type SettingsContextValue = {
  settings: Settings
  update: (change: Partial<Settings>) => void
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

export function SettingsProvider({ initial, children }: { initial: Settings; children: ReactNode }) {
  const [settings, setSettings] = useState(initial)

  const update = useCallback((change: Partial<Settings>) => {
    setSettings((s) => {
      const next = { ...s, ...change }
      void Preferences.set({ key: KEY, value: JSON.stringify(next) })
      return next
    })
  }, [])

  useApplySettings(settings)

  return <SettingsContext.Provider value={{ settings, update }}>{children}</SettingsContext.Provider>
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider')
  return ctx
}

const systemLight = () => window.matchMedia('(prefers-color-scheme: light)')

/** Theme and text size live on <html> as a data attribute and a CSS variable. */
export function applyTheme(setting: ThemeSetting) {
  const theme = setting === 'system' ? (systemLight().matches ? 'light' : 'dark') : setting
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f6f1e7' : '#121110')
  // Status and navigation bar icons: dark icons on the light theme, light on dark.
  if (Capacitor.isNativePlatform()) {
    void SystemBars.setStyle({ style: theme === 'light' ? SystemBarsStyle.Light : SystemBarsStyle.Dark }).catch(() => {})
  }
}

export function applyTextScale(scale: number) {
  document.documentElement.style.setProperty('--verse-scale', String(scale))
}

function useApplySettings(settings: Settings) {
  useEffect(() => {
    applyTheme(settings.theme)
    if (settings.theme !== 'system') return
    const media = systemLight()
    const onChange = () => applyTheme('system')
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [settings.theme])

  useEffect(() => applyTextScale(settings.textScale), [settings.textScale])
}
