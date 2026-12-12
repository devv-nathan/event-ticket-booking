import { CATEGORY_BADGE_CLASSES } from '../utils/categories'
import { formatDateTime } from '../utils/date'
import { formatPaise } from '../utils/price'

export function EventCard({ event, children }) {
  const badgeClass = CATEGORY_BADGE_CLASSES[event.category] || CATEGORY_BADGE_CLASSES.other
  const isSoldOut = event.seats_available <= 0

  return (
    <article className="card-interactive flex flex-col justify-between rounded-2xl p-5 shadow-xs">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeClass}`}>
            {event.category}
          </span>
          <span className="font-mono text-xs font-medium text-slate-500">{event.event_code}</span>
        </div>

        <h2 className="mt-3 text-lg font-bold text-slate-900">{event.name}</h2>
        <p className="mt-1 text-sm text-slate-600">{event.venue}</p>
        <p className="mt-1 text-xs font-medium text-slate-500">{formatDateTime(event.date_time)}</p>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xl font-extrabold text-slate-900">
            {formatPaise(event.ticket_price)}
          </span>
          <span
            className={`text-xs font-semibold ${
              isSoldOut ? 'text-rose-600' : 'text-emerald-700'
            }`}
          >
            {isSoldOut ? 'Sold out' : `${event.seats_available} seats left`}
          </span>
        </div>
        {children && <div className="mt-4">{children}</div>}
      </div>
    </article>
  )
}
