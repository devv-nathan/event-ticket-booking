import { CATEGORY_BADGE_STYLES, CATEGORY_COVER_STYLES } from '../utils/categories'

function CategoryPatternSvg({ category }) {
  switch (category) {
    case 'concert':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 320 96"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
        >
          <circle cx="268" cy="48" r="54" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="268" cy="48" r="36" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
          <circle cx="268" cy="48" r="18" stroke="currentColor" strokeWidth="1.5" />
          <g fill="currentColor">
            <rect x="24" y="42" width="5" height="34" rx="2.5" />
            <rect x="36" y="26" width="5" height="50" rx="2.5" />
            <rect x="48" y="34" width="5" height="42" rx="2.5" />
            <rect x="60" y="18" width="5" height="58" rx="2.5" />
            <rect x="72" y="38" width="5" height="38" rx="2.5" />
            <rect x="84" y="48" width="5" height="28" rx="2.5" />
          </g>
        </svg>
      )
    case 'conference':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 320 96"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
        >
          <path
            d="M0 72h320M0 48h320M0 24h320M64 0v96M160 0v96M256 0v96"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="3 5"
          />
          <circle cx="160" cy="48" r="8" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="256" cy="24" r="5" fill="currentColor" />
          <circle cx="64" cy="72" r="5" fill="currentColor" />
          <path d="M64 72L160 48l96-24" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      )
    case 'sports':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 320 96"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
        >
          <path d="M-20 84C70 28 250 28 340 84" stroke="currentColor" strokeWidth="2" />
          <path d="M-20 68C70 12 250 12 340 68" stroke="currentColor" strokeWidth="1.4" strokeDasharray="6 4" />
          <line x1="160" y1="8" x2="160" y2="88" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="160" cy="48" r="22" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      )
    case 'theatre':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 320 96"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
        >
          <path d="M40 96C65 36 105 16 160 16s95 20 120 80" stroke="currentColor" strokeWidth="1.8" />
          <path d="M76 96C96 52 126 34 160 34s64 18 84 62" stroke="currentColor" strokeWidth="1.4" strokeDasharray="4 4" />
          <path d="M16 0l96 96M304 0l-96 96" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      )
    default:
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 320 96"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
        >
          <path
            d="M32 96L96 0M96 96L160 0M160 96L224 0M224 96L288 0"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <rect x="230" y="22" width="44" height="44" rx="8" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      )
  }
}

export function CategoryCover({ category, eventCode }) {
  const coverStyle = CATEGORY_COVER_STYLES[category] || CATEGORY_COVER_STYLES.other
  const badgeStyle = CATEGORY_BADGE_STYLES[category] || CATEGORY_BADGE_STYLES.other

  return (
    <div
      className="relative flex h-24 items-start justify-between gap-2 overflow-hidden border-b px-5 py-4"
      style={{
        backgroundImage: coverStyle.backgroundImage,
        borderColor: 'var(--color-rule)',
        color: coverStyle.accentColor,
      }}
    >
      <CategoryPatternSvg category={category} />

      <span
        className="relative z-10 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize"
        style={badgeStyle}
      >
        {category}
      </span>

      <span
        className="relative z-10 rounded-md border px-2 py-0.5 font-mono text-xs font-semibold"
        style={{
          backgroundColor: 'var(--color-pill-backdrop)',
          borderColor: 'var(--color-rule)',
          color: 'var(--color-ink)',
        }}
      >
        {eventCode}
      </span>
    </div>
  )
}
