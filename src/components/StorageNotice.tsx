import { useEffect, useState } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

import { Button } from './Button'
import { useToast } from './Toast'
import { retryPersist, useStorageFailure } from '../lib/storage'

/**
 * A persistent bar for a save that did not reach localStorage. The edit is
 * still in memory, so the app keeps working; this makes clear that a reload
 * would lose it, and warns on the way out.
 */
export function StorageNotice() {
  const failure = useStorageFailure()
  const toast = useToast()
  const [tried, setTried] = useState(false)

  // Leaving now would drop the change: let the browser ask first.
  useEffect(() => {
    if (!failure) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [failure])

  if (!failure) return null

  const quota = failure.reason === 'quota'

  return (
    <div role="alert" className="border-b border-amber/30 bg-amber-soft px-5 py-3 sm:px-8 lg:px-10">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13.5px] leading-snug text-amber">
        <AlertTriangle aria-hidden className="size-4 shrink-0" />
        <p className="min-w-0 flex-1">
          <strong className="font-semibold">{quota ? 'Your browser storage is full.' : 'This browser is blocking storage.'}</strong>{' '}
          Your latest change is open in this tab but is not saved to this device, so a reload would lose it.
          {quota
            ? ' Notes with photos are usually what fills the space: remove a photo or delete an old note, then try again.'
            : ' Allow site data for this page, then try again.'}
        </p>
        <Button
          size="sm"
          variant="glass"
          icon={<RefreshCw className="size-3.5" />}
          onClick={() => {
            setTried(true)
            if (retryPersist()) toast('Saved to this browser.')
          }}
        >
          Try again
        </Button>
        {tried && (
          <span className="w-full text-[12.5px] text-amber/80">
            Still no room. Nothing is lost yet — remove a photo from the note, or delete a note you no longer need, then try again.
          </span>
        )}
      </div>
    </div>
  )
}
