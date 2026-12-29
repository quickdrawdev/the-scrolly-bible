# The Scrolly Bible

A personal Android Bible reader. One verse per screen, swiped vertically like Shorts. Tap a verse for study notes. The Bible text is the Berean Standard Bible and the notes are the Tyndale Open Study Notes, both bundled so the app works offline.

Personal, non-commercial use. No accounts, no backend, no analytics.

> Status: milestones 1 to 5 and 8 are done. "Explain this" (AI, milestone 6) and the CSB option (milestone 7) are on hold.

## Using the app

- **Swipe up or down** to move one verse at a time. Each book opens with a card showing its purpose, and each chapter has a divider card.
- **Your reading place** follows you as you swipe. Jumping somewhere else (a reference in the notes, the book picker, a bookmark) is a tangent: a **Return to…** pill stays at the bottom, even after closing the app, until you return or tap **Read from here** to make the new spot your reading place. The app always reopens where you left off.
- **Read verses**: a verse counts as read once it has been on screen for 2 seconds. The column on the left has one segment per verse in the chapter, filled for verses you've read, so skipped verses show as gaps.
- **Books** (top left) is where you find your way and see your progress: **Continue reading** (when you're away from your reading place), how much of the Bible you've read, your recent places, then every book. **Recent** keeps your last 15 chapters, each with the last verse you were on and when ("Yesterday, 9:15 PM"). It shows 5 at first, with **Show all** for the rest. Tap the pin on a Recent row to **pin** it (up to 3), for side readings such as a Psalm a day alongside your main book. Pinned places sit at the top of Books with how far through that book you are. A pin moves with you: open it and swipe on, and it follows. Jump anywhere else and it stays where you stopped. With pins, Books opens at the top. **Press and hold** a Pinned or Recent place to remove it. Removing a pin takes it off Recent too. Book and chapter tiles fill from the left as you read and show a percentage. Tapping a chapter picks up at its first unread verse. **Press and hold** a book or chapter tile to mark it read or unread, for passages you read elsewhere.
- **Search** (at the top of Books, or in the ⋯ menu) looks through the whole Bible, or the study notes, themes, profiles and introductions, all offline. Words can be in any order, and the beginning of a word is enough. Put words in quotes for an exact phrase. Verses with your words side by side come first. Type a place ("rom 8 28", "1cor13", "ps 23") to go straight there. Your last search stays until you close the app.
- **Tap a verse**, or the notes button at the bottom, to open the Tyndale study notes. The verse stays where it is, and a copy is pinned at the top of the notes so you can refer back to it while you scroll. Drag the sheet up for full screen. To close with one hand, swipe down quickly on the notes while they're at the top. A slow drag, or a swipe from further down, only scrolls. There's also a **Close notes** button at the end of the notes. Small text below the notes button shows which verses the notes cover ("vv. 16–18"): the note that fits the verse most closely, then "+1", "+2" and so on for other notes on it, usually about a wider passage. On the last verse of a passage, the button lifts as you arrive, then every 10 seconds while you stay: you've read everything that note is about. Once you've had the note open for 2 seconds it counts as read, and the button stays still there for good (or until you start a new read-through). Notes on a single verse don't do this. Tap a reference in the notes to read the passage in a pop-up without losing your place. **Go there** jumps to it, and the **Return to…** pill brings you back.
- **My notes**: the pencil at the bottom left of a verse opens your own note on it, on a page of its own with the verse at the top and large text. Tap **Save** to keep it. Closing with unsaved changes asks first, and **Delete note** removes it. The pencil turns gold with a dot on verses you've written on. Saving a note also bookmarks the verse.
- **Bookmark icon** (top right of each verse) saves the verse. Removing a bookmark always asks first. The **share icon** beside it opens the share sheet with the verse and its reference.
- **Back to:** look back a few verses and a **Back to 13:7** pill appears above the notes button, with that verse marked red on the progress line. It points to the furthest verse you actually read (on screen for 2 seconds), not ones you flicked past, and shows while you're up to 10 swipes behind. Tap it to return. Jumping somewhere else (Books, a bookmark, a reference) starts fresh.
- **Reactions**: the smiley at the bottom right opens a small picker to say how a verse made you feel: 12 emojis in three rows: uplifted (joyful, loved, grateful, praise), steady and searching (amazed, peaceful, strengthened, questioning), and hard (convicted, sad, anxious, angry). The card then shows your emoji. Tap your reaction again to remove it. Reacting also bookmarks the verse.
- **Words of Jesus in red**, which can be turned off in Settings.
- **⋯** (top right) has Search, Bookmarks and Settings.
- **Bookmarks**: search by reference, verse text, your note or reaction, show only verses with notes, filter by reaction (chips for each feeling you've used, with counts), and sort newest first or in Bible order (grouped by book).
- **Settings** has three groups. **Reading**: dark, light or system theme, text size and red letters. **Feel**: optional haptic ticks (off by default). **Reminder**: a daily notification to read (off by default), with a time, the days of the week, and an option to skip days you've already read. It names your reading place ("Pick up at John 3:17"). Turning it on asks Android for permission to show notifications. **Your data**: back up, restore, and start a new read-through (clears reading progress and which passage notes you've read, keeps bookmarks and your own notes).
- Reminders are set on the phone for the next four weeks and topped up each time you leave the app, so they keep naming your latest place. They can arrive a few minutes late, because exact timing would need Android's "Alarms & reminders" permission, which a reading nudge doesn't need.
- Your place, reading progress, bookmarks, notes and settings are saved on the phone only. Everything works offline. Uninstalling the app deletes them, so use **Back up** now and then. It makes one small JSON file and opens the share menu so you can save it to Drive, email it and so on. **Restore from a backup** reads that file back and replaces what's on the phone.

## Accessibility

- Text follows Android's font size setting, on top of the app's own text size slider.
- Long verses shrink to fit the screen at large text sizes instead of being cut off.
- With TalkBack, each verse is read in full with its reference and note count. Hidden "Previous verse" and "Next verse" buttons stand in for swipes, and each new verse is announced as it appears.
- Light and dark themes meet WCAG AA contrast (4.5:1) for all text.
- Animations are skipped when Android's "Remove animations" setting is on. The notes button gets a brighter outline instead of lifting.

## Stack

- Vite + React + TypeScript
- Capacitor 9 for the Android app, with the official plugins for app (back button), clipboard, filesystem (to write the backup file before sharing it), haptics, local notifications (daily reminders, scheduled on the phone), preferences, share and text zoom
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

https://github.com/quickdrawdev/the-scrolly-bible/releases/download/latest/the-scrolly-bible-debug.apk

The same APK is also attached to each workflow run as the `the-scrolly-bible-debug-apk` artifact (needs a GitHub sign-in to download).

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
  "footnotes": [[1, 5, "Or comprehended"]],
  "red": []
}
```

`chapters[c-1][v-1]` is the verse text. Poetry lines are separated by `\n`. A `null` marks one of the 16 verses the BSB leaves out of the main text (for example Matthew 17:21), so verse numbers line up with every other English Bible. `headings` are `[chapter, before verse, text]` and include Psalm titles. `footnotes` are `[chapter, verse, text]`. `red` marks the words of Jesus as `[chapter, verse, start, end]` character ranges in the verse text (for John 3:16, `[3, 16, 0, 135]`). The source marks these, but drops the mark on words split off by a footnote or a poetry line. The build script fills those gaps only inside a quotation of Jesus that is still open, so narration such as "said Jesus," stays black.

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

## App icon

A gold cross with a soft glow on warm charcoal. The design lives in `assets/icon.svg` (full icon) and `assets/icon-foreground.svg` (the adaptive-icon foreground layer). The launcher PNGs in `android/app/src/main/res/mipmap-*`, the splash screens and `public/favicon.svg` were rendered from it.

## Content credits

- **Berean Standard Bible (BSB)**: The Holy Bible, Berean Standard Bible, BSB is produced in cooperation with Bible Hub, Discovery Bible, OpenBible.com, and the Berean Bible Translation Committee. This text of God's Word has been dedicated to the public domain.
- **Tyndale Open Study Notes**: Copyright © 2022 Tyndale House Publishers, licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Adapted from Tyndale Open Study Notes. The original work by Tyndale House Publishers is available for free at http://www.tyndaleopenresources.com. The converted note files in `public/data/notes/` are shared under the same license. See `public/data/notes/LICENSE-NOTES` for the list of changes.
- **Christian Standard Bible (CSB)**: optional, fetched at runtime through API.Bible with your own key. Never bundled or committed.
