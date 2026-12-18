import { Panel } from './Panel'

type Props = {
  onClose: () => void
  onBack: () => void
}

/** Licenses and attributions. The Tyndale wording is required by CC BY-SA 4.0. */
export function AboutPanel({ onClose, onBack }: Props) {
  return (
    <Panel title="About & Credits" onClose={onClose} onBack={onBack}>
      <div className="about">
        <p>
          The Scrolly Bible is a personal Bible reader: one verse at a time, with study notes for each verse. It has no
          accounts, ads or analytics, and the Bible text and notes are stored on this device.
        </p>

        <h3>Berean Standard Bible</h3>
        <p>
          The Holy Bible, Berean Standard Bible, BSB is produced in cooperation with Bible Hub, Discovery Bible,
          OpenBible.com, and the Berean Bible Translation Committee. This text of God’s Word has been dedicated to the
          public domain.
        </p>
        <p className="about-links">
          <a href="https://berean.bible/" target="_blank" rel="noreferrer">berean.bible</a>
          <a href="https://berean.bible/terms.htm" target="_blank" rel="noreferrer">Terms</a>
        </p>

        <h3>Tyndale Open Study Notes</h3>
        <p>
          Tyndale Open Study Notes, copyright © 2022 by Tyndale House Publishers. Licensed under the Creative Commons
          Attribution-ShareAlike 4.0 International License.
        </p>
        <p>
          Adapted from Tyndale Open Study Notes. The original work by Tyndale House Publishers is available for free at{' '}
          <a href="http://www.tyndaleopenresources.com" target="_blank" rel="noreferrer">www.tyndaleopenresources.com</a>.
        </p>
        <p>
          Changes made for this app: the notes were converted from Tyndale’s XML into one file per Bible book, their
          formatting was simplified, notes run together with bullets were split into paragraphs, and Bible references
          were turned into links. Notes for Revelation 12:18 and 3 John 1:15 are shown on Revelation 12:17 and 3 John
          1:14, where the Berean Standard Bible places that text. The wording of the notes is unchanged.
        </p>
        <p>
          The converted note files are shared under the same license, CC BY-SA 4.0, in the app’s source code
          (public/data/notes, with a LICENSE-NOTES file). The notes quote the New Living Translation, so their wording
          can differ from the Berean Standard Bible.
        </p>
        <p className="about-links">
          <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0 license</a>
          <a href="http://www.tyndaleopenresources.com" target="_blank" rel="noreferrer">Tyndale Open Resources</a>
        </p>

        <h3>Data source</h3>
        <p>
          Berean Standard Bible text and footnotes were downloaded from the Free Use Bible API (bible.helloao.org).
        </p>
      </div>
    </Panel>
  )
}
