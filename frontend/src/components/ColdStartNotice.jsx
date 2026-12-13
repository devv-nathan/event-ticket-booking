import { useEffect, useState } from 'react'
import { subscribeSlowRequests } from '../api/client'
import { Spinner } from './Icons'

export function ColdStartNotice() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    return subscribeSlowRequests(setVisible)
  }, [])

  if (!visible) {
    return null
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex max-w-sm items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium"
      style={{
        backgroundColor: 'var(--color-warn-bg)',
        borderColor: 'var(--color-warn-border)',
        color: 'var(--color-warn-ink)',
        boxShadow: 'var(--shadow-modal)',
      }}
    >
      <Spinner className="h-4 w-4 shrink-0" />
      <span>Waking up the server, this can take up to a minute</span>
    </div>
  )
}
