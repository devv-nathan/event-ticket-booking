export function EventSkeletonGrid({ count = 6 }) {
  return (
    <div
      role="status"
      aria-label="Loading upcoming events"
      className="events-grid"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="ticket-stub animate-pulse"
        >
          <div>
            <div
              className="flex h-24 items-start justify-between border-b px-5 py-4"
              style={{ backgroundColor: 'var(--color-paper-2)', borderColor: 'var(--color-rule)' }}
            >
              <div className="h-5 w-20 rounded-full" style={{ backgroundColor: 'var(--color-surface)' }} />
              <div className="h-5 w-16 rounded-md" style={{ backgroundColor: 'var(--color-surface)' }} />
            </div>

            <div className="p-5 pb-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 space-y-2">
                  <div className="h-6 w-4/5 rounded" style={{ backgroundColor: 'var(--color-paper-2)' }} />
                  <div className="h-4 w-3/5 rounded" style={{ backgroundColor: 'var(--color-paper-2)' }} />
                </div>
                <div className="h-16 w-16 shrink-0 rounded-xl" style={{ backgroundColor: 'var(--color-paper-2)' }} />
              </div>
            </div>
          </div>

          <div className="ticket-perforation" />

          <div className="p-5 pt-4">
            <div className="flex items-baseline justify-between gap-2">
              <div className="h-7 w-28 rounded" style={{ backgroundColor: 'var(--color-paper-2)' }} />
              <div className="h-5 w-20 rounded-full" style={{ backgroundColor: 'var(--color-paper-2)' }} />
            </div>
            <div className="mt-4 h-11 w-full rounded-lg" style={{ backgroundColor: 'var(--color-paper-2)' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function BookingSkeletonList({ count = 3 }) {
  return (
    <div
      role="status"
      aria-label="Loading your bookings"
      className="space-y-4"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="ticket-stub animate-pulse"
        >
          <div className="p-5">
            <div className="flex gap-2">
              <div className="h-5 w-20 rounded" style={{ backgroundColor: 'var(--color-paper-2)' }} />
              <div className="h-5 w-20 rounded-full" style={{ backgroundColor: 'var(--color-paper-2)' }} />
            </div>
            <div className="mt-3 h-6 w-2/3 rounded" style={{ backgroundColor: 'var(--color-paper-2)' }} />
            <div className="mt-2 h-4 w-1/2 rounded" style={{ backgroundColor: 'var(--color-paper-2)' }} />
          </div>
          <div className="ticket-perforation" />
          <div className="flex items-center justify-between gap-4 p-5">
            <div className="h-7 w-28 rounded" style={{ backgroundColor: 'var(--color-paper-2)' }} />
            <div className="h-11 w-32 rounded-lg" style={{ backgroundColor: 'var(--color-paper-2)' }} />
          </div>
        </div>
      ))}
    </div>
  )
}
