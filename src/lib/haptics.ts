import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle } from '@capacitor/haptics'

export type HapticStrength = 'light' | 'medium'

/**
 * One short tick. Uses the native haptics engine inside the Android app and
 * falls back to navigator.vibrate when running as a plain web page.
 */
export async function tick(strength: HapticStrength = 'light'): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const style = strength === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light
    try {
      await Haptics.impact({ style })
    } catch {
      // Haptics are a nicety. Never let them break the feed.
    }
    return
  }
  if ('vibrate' in navigator) navigator.vibrate(strength === 'medium' ? 15 : 8)
}
