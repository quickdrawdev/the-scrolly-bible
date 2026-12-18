# Scrolly Spirit

A personal Android Bible reader. One verse per screen, swiped vertically like Shorts, with a light haptic tick on each verse. Tap a verse for study notes, and ask Claude to explain it in plain language.

Personal, non-commercial use. No accounts, no backend, no analytics.

> Status: milestone 5 (navigation and settings). Book and chapter picker, press-and-hold to bookmark, copy or share a verse, a bookmarks list, and settings for theme, text size and haptics. "Explain this" (AI) comes in milestone 6.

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
3. Tap Install. Later builds install over it, as long as the stable signing key below is set up.

With USB debugging on, `adb install -r app-debug.apk` also works.

### Stable signing key (so updates install over the old version)

Android only installs an update if it is signed with the same key as the installed app. The workflow signs with a key stored in the repo secret `ANDROID_DEBUG_KEYSTORE` (a base64-encoded debug keystore, store and key password `android`, alias `androiddebugkey`). If that secret is missing, every build gets a new key and you have to uninstall first, which also erases the app's saved data.

To make your own key:

```bash
keytool -genkeypair -keystore debug.keystore -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
```

```bash
base64 -w0 debug.keystore
```

Paste the output into Settings → Secrets and variables → Actions → New repository secret, named `ANDROID_DEBUG_KEYSTORE`. Never commit the keystore.

## Web version (optional)

The **Deploy web build to GitHub Pages** workflow runs manually. Pages on a private repo needs a paid GitHub plan, and the site it publishes is public.

## Bible and notes data

All Bible text and study notes ship inside the app under `public/data/`, so reading works offline.

```
public/data/
  manifest.json          sources and versions
  bsb/{BOOK}.json        Berean Standard Bible, one file per book
  bsb/LICENSE-BSB
  notes/{BOOK}.json      Tyndale Open Study Notes, one file per book
  notes/items.json       where each linked note/article lives
  notes/LICENSE-NOTES
```

Book codes are USFM (`GEN`, `JHN`, `1CO` ...), listed in `src/lib/books.ts`.

**`bsb/{BOOK}.json`**

```json
{
  "book": "JHN",
  "name": "John",
  "chapters": [["In the beginning was the Word...", "..."], ["..."]],
  "headings": [[1, 1, "The Beginning"]],
  "footnotes": [[1, 5, "Or comprehended"]]
}
```

`chapters[c-1][v-1]` is the verse text. Poetry lines are separated by `\n`. A `null` marks one of the 16 verses the BSB leaves out of the main text (for example Matthew 17:21), so verse numbers line up with every other English Bible. `headings` are `[chapter, before verse, text]` and include Psalm titles. `footnotes` are `[chapter, verse, text]`.

**`notes/{BOOK}.json`**

```json
{
  "book": "JHN",
  "introSummary": "<h3>Purpose</h3><p>...</p>",
  "intro": "<p>...</p>",
  "notes": [{ "id": "John.3.16-21", "start": "3:16", "end": "3:21", "html": "<p>...</p>" }],
  "articles": [{ "id": "TheWord", "kind": "theme", "title": "The Word", "start": "1:1", "end": "1:18", "html": "..." }]
}
```

A note applies to every verse from `start` to `end`. `articles` are theme articles and people profiles for the passage they cover. Note HTML uses a small fixed set of tags. Bible references are `<a data-ref="JHN.1.14">` or `<a data-ref="JHN.1.14-JHN.1.18">`, and links to other notes are `<a data-item="...">`, resolved through `notes/items.json`.

### Rebuilding the data

```bash
npm run data
```

This downloads the sources into `scripts/.cache/` (git-ignored), converts them, and validates the result. Use `npm run data:build -- --refresh` to download again. `npm run data:validate` checks that all 66 books, every chapter and the standard 31,102 verse slots are present, that every note range points at real verses, and that the note HTML contains only the expected markup. CI runs the validation on every push.

Sources:
- BSB: `https://bible.helloao.org/api/BSB/complete.json` (the official downloads on bereanbible.com would also work)
- Tyndale Open Study Notes release 1.25, Tyndale's original unadapted zip from `https://tyndaleopenresources.com`

## Content credits

- **Berean Standard Bible (BSB)**: The Holy Bible, Berean Standard Bible, BSB is produced in cooperation with Bible Hub, Discovery Bible, OpenBible.com, and the Berean Bible Translation Committee. This text of God's Word has been dedicated to the public domain.
- **Tyndale Open Study Notes**: Copyright © 2022 Tyndale House Publishers, licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Adapted from Tyndale Open Study Notes. The original work by Tyndale House Publishers is available for free at http://www.tyndaleopenresources.com. The converted note files in `public/data/notes/` are shared under the same license. See `public/data/notes/LICENSE-NOTES` for the list of changes.
- **Christian Standard Bible (CSB)**: optional, fetched at runtime through API.Bible with your own key. Never bundled or committed.
