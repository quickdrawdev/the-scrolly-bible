// The 66 books in canonical order. `id` is the USFM code used everywhere in
// the app and in public/data file names. `tyndale` is the code Tyndale's XML
// uses in its references. `chapters` is the standard English chapter count,
// used by the data validator and the book/chapter picker.

export type Testament = 'OT' | 'NT'

export type Book = {
  id: string
  name: string
  tyndale: string
  chapters: number
  testament: Testament
}

const OT: [string, string, string, number][] = [
  ['GEN', 'Genesis', 'Gen', 50],
  ['EXO', 'Exodus', 'Exod', 40],
  ['LEV', 'Leviticus', 'Lev', 27],
  ['NUM', 'Numbers', 'Num', 36],
  ['DEU', 'Deuteronomy', 'Deut', 34],
  ['JOS', 'Joshua', 'Josh', 24],
  ['JDG', 'Judges', 'Judg', 21],
  ['RUT', 'Ruth', 'Ruth', 4],
  ['1SA', '1 Samuel', '1Sam', 31],
  ['2SA', '2 Samuel', '2Sam', 24],
  ['1KI', '1 Kings', '1Kgs', 22],
  ['2KI', '2 Kings', '2Kgs', 25],
  ['1CH', '1 Chronicles', '1Chr', 29],
  ['2CH', '2 Chronicles', '2Chr', 36],
  ['EZR', 'Ezra', 'Ezra', 10],
  ['NEH', 'Nehemiah', 'Neh', 13],
  ['EST', 'Esther', 'Esth', 10],
  ['JOB', 'Job', 'Job', 42],
  ['PSA', 'Psalms', 'Ps', 150],
  ['PRO', 'Proverbs', 'Pr', 31],
  ['ECC', 'Ecclesiastes', 'Eccl', 12],
  ['SNG', 'Song of Songs', 'Song', 8],
  ['ISA', 'Isaiah', 'Isa', 66],
  ['JER', 'Jeremiah', 'Jer', 52],
  ['LAM', 'Lamentations', 'Lam', 5],
  ['EZK', 'Ezekiel', 'Ezek', 48],
  ['DAN', 'Daniel', 'Dan', 12],
  ['HOS', 'Hosea', 'Hos', 14],
  ['JOL', 'Joel', 'Joel', 3],
  ['AMO', 'Amos', 'Amos', 9],
  ['OBA', 'Obadiah', 'Obad', 1],
  ['JON', 'Jonah', 'Jon', 4],
  ['MIC', 'Micah', 'Mic', 7],
  ['NAM', 'Nahum', 'Nah', 3],
  ['HAB', 'Habakkuk', 'Hab', 3],
  ['ZEP', 'Zephaniah', 'Zeph', 3],
  ['HAG', 'Haggai', 'Hagg', 2],
  ['ZEC', 'Zechariah', 'Zech', 14],
  ['MAL', 'Malachi', 'Mal', 4],
]

const NT: [string, string, string, number][] = [
  ['MAT', 'Matthew', 'Matt', 28],
  ['MRK', 'Mark', 'Mark', 16],
  ['LUK', 'Luke', 'Luke', 24],
  ['JHN', 'John', 'John', 21],
  ['ACT', 'Acts', 'Acts', 28],
  ['ROM', 'Romans', 'Rom', 16],
  ['1CO', '1 Corinthians', '1Cor', 16],
  ['2CO', '2 Corinthians', '2Cor', 13],
  ['GAL', 'Galatians', 'Gal', 6],
  ['EPH', 'Ephesians', 'Eph', 6],
  ['PHP', 'Philippians', 'Phil', 4],
  ['COL', 'Colossians', 'Col', 4],
  ['1TH', '1 Thessalonians', '1Thes', 5],
  ['2TH', '2 Thessalonians', '2Thes', 3],
  ['1TI', '1 Timothy', '1Tim', 6],
  ['2TI', '2 Timothy', '2Tim', 4],
  ['TIT', 'Titus', 'Titus', 3],
  ['PHM', 'Philemon', 'Phlm', 1],
  ['HEB', 'Hebrews', 'Heb', 13],
  ['JAS', 'James', 'Jas', 5],
  ['1PE', '1 Peter', '1Pet', 5],
  ['2PE', '2 Peter', '2Pet', 3],
  ['1JN', '1 John', '1Jn', 5],
  ['2JN', '2 John', '2Jn', 1],
  ['3JN', '3 John', '3Jn', 1],
  ['JUD', 'Jude', 'Jude', 1],
  ['REV', 'Revelation', 'Rev', 22],
]

export const BOOKS: Book[] = [
  ...OT.map(([id, name, tyndale, chapters]) => ({ id, name, tyndale, chapters, testament: 'OT' as const })),
  ...NT.map(([id, name, tyndale, chapters]) => ({ id, name, tyndale, chapters, testament: 'NT' as const })),
]

export const BOOK_BY_ID = new Map(BOOKS.map((b) => [b.id, b]))
export const BOOK_BY_TYNDALE = new Map(BOOKS.map((b) => [b.tyndale, b]))

/**
 * Verses the BSB omits from its main text (they appear only in footnotes),
 * following the critical Greek text. The data keeps an empty slot (null) for
 * each so verse numbers stay aligned with every other English Bible.
 */
export const BSB_OMITTED_VERSES = [
  'MAT 17:21', 'MAT 18:11', 'MAT 23:14',
  'MRK 7:16', 'MRK 9:44', 'MRK 9:46', 'MRK 11:26', 'MRK 15:28',
  'LUK 17:36', 'LUK 23:17',
  'JHN 5:4',
  'ACT 8:37', 'ACT 15:34', 'ACT 24:7', 'ACT 28:29',
  'ROM 16:24',
]

/** Total verse slots in standard English versification (KJV numbering). */
export const STANDARD_VERSE_COUNT = 31102
