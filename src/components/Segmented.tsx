/** A row of mutually exclusive options (a radio group styled as buttons). */
type SegmentedProps<T extends string> = {
  labelledBy: string
  value: T
  options: [T, string][]
  onChange: (value: T) => void
}

export function Segmented<T extends string>({ labelledBy, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div className="segmented" role="radiogroup" aria-labelledby={labelledBy}>
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={v === value}
          className={v === value ? 'is-selected' : ''}
          onClick={() => onChange(v)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
