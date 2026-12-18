// Copy and share a verse. Native plugins in the Android app, browser APIs
// on the web (their web implementations wrap navigator.clipboard/share).

import { Clipboard } from '@capacitor/clipboard'
import { Share } from '@capacitor/share'

/** Verse text with its reference, as it is copied or shared. */
export const verseWithReference = (text: string, reference: string) => `${text.replace(/\n/g, ' ')}\n${reference} (BSB)`

export async function copyText(text: string): Promise<boolean> {
  try {
    await Clipboard.write({ string: text })
    return true
  } catch {
    return false
  }
}

/** Opens the system share sheet. Returns false if sharing isn't available. */
export async function shareText(text: string, title: string): Promise<boolean> {
  try {
    if (!(await Share.canShare()).value) return false
    await Share.share({ text, title, dialogTitle: `Share ${title}` })
    return true
  } catch (err) {
    // Closing the share sheet without choosing an app also lands here.
    return String(err).includes('cancel')
  }
}
