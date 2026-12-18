// Small key-value storage on the device. Capacitor Preferences uses Android
// SharedPreferences in the app and localStorage in a browser.

import { Preferences } from '@capacitor/preferences'

const POSITION = 'position'

/** The feed card the reader was on, e.g. "JHN.3.16". */
export async function getPosition(): Promise<string | null> {
  return (await Preferences.get({ key: POSITION })).value
}

export async function setPosition(key: string): Promise<void> {
  await Preferences.set({ key: POSITION, value: key })
}
