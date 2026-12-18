import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.scrollyspirit.app',
  appName: 'Scrolly Spirit',
  webDir: 'dist',
  android: {
    // The app talks to api.anthropic.com and api.scripture.api.bible over HTTPS only.
    allowMixedContent: false,
  },
}

export default config
