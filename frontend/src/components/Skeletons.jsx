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
          className="animate-pulse rounded-xl border p-5"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-rule)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="h-5 w-20 rounded-full" style={{ backgroundColor: 'var(--color-paper-2)' }} />
            <div className="h-4 w-16 rounded" style={{ backgroundColor: 'var(--color-paper-2)' }} />
          </div>
          <div className="mt-4 h-6 w-3/4 rounded" style={{ backgroundColor: 'var(--color-paper-2)' }} />
          <div className="mt-2 h-4 w-1/2 rounded" style={{ backgroundColor: 'var(--color-paper-2)' }} />
          <div className="mt-2 h-4 w-2/3 rounded" style={{ backgroundColor: 'var(--color-paper-2)' }} />
          <div className="mt-6 flex items-center justify-between border-t pt-4" style={{ borderColor: 'var(--color-rule)' }}>
            <div className="h-6 w-24 rounded" style={{ backgroundColor: 'var(--color-paper-2)' }} />
            <div className="h-4 w-20 rounded" style={{ backgroundColor: 'var(--color-paper-2)' }} />
          </div>
          <div className="mt-4 h-10 w-full rounded-lg" style={{ backgroundColor: 'var(--color-paper-2)' }} />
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
          className="animate-pulse rounded-xl border p-5"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-rule)',
          }}
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex-1 space-y-2.5">
              <div className="flex gap-2">
                <div className="h-5 w-20 rounded" style={{ backgroundColor: 'var(--color-paper-2)' }} />
                <div className="h-5 w-20 rounded-full" style={{ backgroundColor: 'var(--color-paper-2)' }} />
              </div>
              <div className="h-6 w-2/3 rounded" style={{ backgroundColor: 'var(--color-paper-2)' }} />
              <div className="h-4 w-1/2 rounded" style={{ backgroundColor: 'var(--color-paper-2)' }} />
            </div>
            <div className="h-9 w-28 rounded-lg" style={{ backgroundColor: 'var(--color-paper-2)' }} />
          </div>
        </div>
      ))}
    </div>
  )
}
