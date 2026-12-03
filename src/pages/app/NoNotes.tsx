import { useState } from 'react'
import { Camera, NotebookPen } from 'lucide-react'

import { Button, ButtonLink } from '../../components/Button'
import { EmptyState } from '../../components/EmptyState'
import { NewNoteDialog } from '../../components/NewNoteDialog'

export function NoNotes({ what }: { what: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="p-5 sm:p-8 lg:p-10">
      <EmptyState
        icon={<NotebookPen className="size-6" />}
        title="Your workspace is empty"
        body={`Add a note first and ${what} appears here, built from your own material.`}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="paper" icon={<NotebookPen className="size-4" />} onClick={() => setOpen(true)}>
              New note
            </Button>
            <ButtonLink href="/app/pdf" variant="glass" icon={<Camera className="size-4" />}>
              From photos
            </ButtonLink>
          </div>
        }
      />
      <NewNoteDialog open={open} onClose={() => setOpen(false)} />
    </div>
  )
}
