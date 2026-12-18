import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  // Kept from the app's first name: changing it would install a separate app
  // and leave the reader's bookmarks, notes and progress behind.
  appId: 'com.scrollyspirit.app',
  appName: 'The Scrolly Bible',
  webDir: 'dist',
  android: {
    // The app talks to api.anthropic.com and api.scripture.api.bible over HTTPS only.
    allowMixedContent: false,
  },
}

export default config
