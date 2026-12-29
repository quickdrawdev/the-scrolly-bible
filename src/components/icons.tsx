// Small line icons. All are decorative: buttons carry their own labels.

const base = { width: 22, height: 22, viewBox: '0 0 24 24', 'aria-hidden': true } as const
const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const CloseIcon = () => (
  <svg {...base}>
    <path d="M6 6l12 12M18 6L6 18" {...stroke} />
  </svg>
)

export const BackIcon = ({ size = 22 }: { size?: number }) => (
  <svg {...base} width={size} height={size}>
    <path d="M15 5l-7 7 7 7" {...stroke} />
  </svg>
)

export const BooksIcon = () => (
  <svg {...base}>
    <path d="M4 4.5h4v15H4zM10 4.5h4v15h-4zM16.2 5.3l3.8-1 3 14.5-3.8 1z" {...stroke} />
  </svg>
)

export const SearchIcon = ({ size = 22 }: { size?: number }) => (
  <svg {...base} width={size} height={size}>
    <circle cx="10.5" cy="10.5" r="6.5" {...stroke} />
    <path d="M15.5 15.5L20.5 20.5" {...stroke} />
  </svg>
)

export const MoreIcon = () => (
  <svg {...base}>
    <circle cx="5" cy="12" r="1.6" fill="currentColor" />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    <circle cx="19" cy="12" r="1.6" fill="currentColor" />
  </svg>
)

export const BookmarkIcon = ({ filled = false, size = 22 }: { filled?: boolean; size?: number }) => (
  <svg {...base} width={size} height={size}>
    <path d="M6 3.5h12v17l-6-4.2-6 4.2z" {...stroke} fill={filled ? 'currentColor' : 'none'} />
  </svg>
)

export const CopyIcon = () => (
  <svg {...base}>
    <rect x="8" y="8" width="12" height="12" rx="2" {...stroke} />
    <path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" {...stroke} />
  </svg>
)

export const ShareIcon = ({ size = 22 }: { size?: number }) => (
  <svg {...base} width={size} height={size}>
    <path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12v7.5h14V12" {...stroke} />
  </svg>
)

export const NotesIcon = ({ size = 22 }: { size?: number }) => (
  <svg {...base} width={size} height={size}>
    <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5z" {...stroke} />
  </svg>
)

export const SettingsIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="3" {...stroke} />
    <path
      d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"
      {...stroke}
    />
  </svg>
)

export const InfoIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="9" {...stroke} />
    <path d="M12 11v5.5M12 7.6v.2" {...stroke} />
  </svg>
)

export const PencilIcon = ({ size = 22 }: { size?: number }) => (
  <svg {...base} width={size} height={size}>
    <path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10zM13.5 7.5l3 3" {...stroke} />
  </svg>
)

/** A smiley with a small plus: add a reaction. */
export const ReactIcon = ({ size = 24 }: { size?: number }) => (
  <svg {...base} width={size} height={size}>
    <path d="M20.6 11.2A8.6 8.6 0 1 1 12.8 3.4" {...stroke} />
    <path d="M8.5 14.2c.9 1.2 2.1 1.8 3.5 1.8s2.6-.6 3.5-1.8" {...stroke} />
    <circle cx="9" cy="10" r="1.1" fill="currentColor" />
    <circle cx="15" cy="10" r="1.1" fill="currentColor" />
    <path d="M19 2.5v5M16.5 5h5" {...stroke} />
  </svg>
)

/** A push pin, filled when pinned. */
export const PinIcon = ({ filled = false, size = 20 }: { filled?: boolean; size?: number }) => (
  <svg {...base} width={size} height={size}>
    <path d="M9 3.5h6l-1 5.5 3.5 3.5v1.5h-11V12.5L10 9z" {...stroke} fill={filled ? 'currentColor' : 'none'} />
    <path d="M12 14v6.5" {...stroke} />
  </svg>
)

/** A down arrow: jump ahead to where you were. */
export const JumpDownIcon = ({ size = 16 }: { size?: number }) => (
  <svg {...base} width={size} height={size}>
    <path d="M12 4.5v15M6 13.5l6 6 6-6" {...stroke} />
  </svg>
)
