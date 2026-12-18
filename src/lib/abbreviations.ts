// Plain-language meanings of the manuscript abbreviations used in BSB
// footnotes, shown under a verse's translation notes when they appear.

export const FOOTNOTE_ABBREVIATIONS: Record<string, string> = {
  MT: 'Masoretic Text, the standard Hebrew text of the Old Testament',
  LXX: 'Septuagint, the ancient Greek translation of the Old Testament',
  DSS: 'Dead Sea Scrolls, Hebrew manuscripts found near Qumran',
  SP: 'Samaritan Pentateuch, an ancient Hebrew version of Genesis to Deuteronomy',
  BYZ: 'Byzantine text, the form of the Greek New Testament found in most later manuscripts',
  TR: 'Textus Receptus, the Greek New Testament text behind the King James Version',
  HF: 'Hodges–Farstad Majority Text, an edition of the Byzantine Greek text',
  PT: 'Patriarchal Text, the Greek New Testament of the Greek Orthodox Church',
  NA: 'Nestle–Aland, the standard modern critical edition of the Greek New Testament',
  NE: 'Nestle, an earlier edition of the Nestle–Aland Greek text',
  WH: 'Westcott and Hort, an influential 1881 edition of the Greek New Testament',
  SBL: 'Society of Biblical Literature Greek New Testament, a modern critical edition',
  ECM: 'Editio Critica Maior, a large modern critical edition of the Greek New Testament',
  YHWH: 'the personal name of God in Hebrew, usually written LORD in English Bibles',
}

/** Abbreviations that appear in the given footnotes, in order of first use. */
export function abbreviationsIn(texts: string[]): [string, string][] {
  const found = new Map<string, string>()
  for (const text of texts) {
    for (const [, abbr] of text.matchAll(/\b([A-Z]{2,4})\b/g)) {
      const meaning = FOOTNOTE_ABBREVIATIONS[abbr]
      if (meaning && !found.has(abbr)) found.set(abbr, meaning)
    }
  }
  return [...found]
}
