# Scrolly Spirit

A personal Android Bible reader. One verse per screen, swiped vertically like Shorts, with a light haptic tick on each verse. Tap a verse for study notes, and ask Claude to explain it in plain language.

Personal, non-commercial use. No accounts, no backend, no analytics.

> Status: milestone 1 (scaffold). The app currently shows a three-verse placeholder feed to prove snapping and haptics work on a real phone.

## Stack

- Vite + React + TypeScript
- Capacitor 9 for the Android app (`@capacitor/haptics`, `@capacitor/preferences`)
- Plain CSS, no UI framework

## Setup

Requires Node 24 or newer (Capacitor 9 CLI requirement).

```bash
npm install
```

## Run in a browser (development)

```bash
npm run dev
```

Open the printed URL. On a desktop browser, use device emulation for a phone-sized view. Haptics fall back to `navigator.vibrate`, which only does anything on Android Chrome.

## Build the APK

### Easiest: let GitHub build it

Every push to `main` runs the **Build debug APK** workflow and publishes the APK to a rolling "latest" release. On your phone, open:

https://github.com/quickdrawdev/scrolly-spirit/releases/download/latest/scrolly-spirit-debug.apk

The same APK is also attached to each workflow run as the `scrolly-spirit-debug-apk` artifact (needs a GitHub sign-in to download).

### Locally

Needs JDK 21 and the Android SDK (Android Studio installs both).

```bash
npm run sync
```

```bash
cd android && ./gradlew assembleDebug
```

The APK lands in `android/app/build/outputs/apk/debug/app-debug.apk`. You can also run `npx cap open android` to open the project in Android Studio.

## Install on your phone

1. Open the download link above in your phone's browser (or transfer an APK over USB).
2. Open it. Android asks you to allow installs from that source (your browser or file manager). Allow it.
3. Tap Install. Debug builds are signed with a debug key, so to upgrade later just install the new APK over the old one from the same build machine (GitHub Actions uses a fresh debug key each run, so you may need to uninstall first if Android refuses the update).

With USB debugging on, `adb install -r app-debug.apk` also works.

## Web version (optional)

The **Deploy web build to GitHub Pages** workflow runs manually. Pages on a private repo needs a paid GitHub plan, and the site it publishes is public.

## Content credits

Planned content sources (added in milestone 2):

- **Berean Standard Bible (BSB)**: public domain.
- **Tyndale Open Study Notes**: Tyndale House Publishers, CC BY-SA 4.0. Full attribution will live in the app's About & Credits screen and in `LICENSE-NOTES` next to the converted data.
- **Christian Standard Bible (CSB)**: optional, fetched at runtime through API.Bible with your own key. Never bundled or committed.
