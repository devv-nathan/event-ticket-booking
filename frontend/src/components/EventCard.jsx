import { CATEGORY_BADGE_STYLES } from '../utils/categories'
import { formatDateTime } from '../utils/date'
import { formatPaise } from '../utils/price'
import { CalendarIcon, MapPinIcon } from './Icons'

export function EventCard({ event, children }) {
  const badgeStyle = CATEGORY_BADGE_STYLES[event.category] || CATEGORY_BADGE_STYLES.other
  const isSoldOut = event.seats_available <= 0

  return (
    <article className="card-interactive flex flex-col justify-between rounded-xl p-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className="rounded-full px-2.5 py-0.5 text-xs font-medium capitalize"
            style={badgeStyle}
          >
            {event.category}
          </span>
          <span className="font-mono text-xs font-medium" style={{ color: 'var(--color-ink-2)' }}>
            {event.event_code}
          </span>
        </div>

        <h2 className="mt-3 text-lg font-bold" style={{ color: 'var(--color-ink)' }}>
          {event.name}
        </h2>

        <dl className="mt-2 space-y-1.5 text-sm" style={{ color: 'var(--color-ink-2)' }}>
          <div className="flex items-center gap-2">
            <MapPinIcon className="h-4 w-4 shrink-0" />
            <dd className="min-w-0 truncate">{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <CalendarIcon className="h-4 w-4 shrink-0" />
            <dd className="tabular-nums">{formatDateTime(event.date_time)}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 border-t pt-4" style={{ borderColor: 'var(--color-rule)' }}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="tabular-nums text-xl font-bold" style={{ color: 'var(--color-ink)' }}>
            {formatPaise(event.ticket_price)}
          </span>
          <span
            className="tabular-nums text-xs font-semibold"
            style={{
              color: isSoldOut ? 'var(--color-error-ink)' : 'var(--color-success-ink)',
            }}
          >
            {isSoldOut ? 'Sold out' : `${event.seats_available} seats left`}
          </span>
        </div>
        {children && <div className="mt-4">{children}</div>}
      </div>
    </article>
  )
}
