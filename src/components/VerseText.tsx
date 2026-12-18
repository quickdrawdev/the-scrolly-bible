import { useSettings } from '../lib/settings'

type Props = {
  text: string
  /** Words of Jesus as [start, end] character ranges. */
  red?: [number, number][]
}

/** Verse text with the words of Jesus in red (when that setting is on). */
export function VerseText({ text, red }: Props) {
  const { redLetters } = useSettings().settings
  if (!redLetters || !red?.length) return <>{text}</>
  const parts = []
  let at = 0
  for (const [start, end] of red) {
    if (start > at) parts.push(text.slice(at, start))
    parts.push(
      <span className="red-letter" key={start}>
        {text.slice(start, end)}
      </span>,
    )
    at = end
  }
  if (at < text.length) parts.push(text.slice(at))
  return <>{parts}</>
}
