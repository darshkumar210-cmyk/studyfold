import { useState } from 'react'
import { ArrowRight, Camera, NotebookPen } from 'lucide-react'

import { Button } from './Button'
import { Input } from './Field'
import { Modal } from './Modal'
import { blankNote, useNoteActions } from '../lib/notes'
import { navigate } from '../lib/router'

/** Start a note from scratch, or jump to the photo-to-PDF screen. */
export function NewNoteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('')
  const [error, setError] = useState<string | null>(null)
  const { create } = useNoteActions()

  const close = () => {
    setTitle('')
    setSubject('')
    setError(null)
    onClose()
  }

  const start = () => {
    const clean = title.trim()
    if (!clean) return setError('Give this note a title, even a rough one.')
    const note = blankNote({ title: clean, subject: subject.trim() || 'General' })
    create(note)
    close()
    navigate(`/app/note?id=${note.id}`)
  }

  return (
    <Modal open={open} onClose={close} title="New note" description="A blank page you can type into, or start from photos of your notes.">
      <div className="grid gap-4">
        <Input
          label="Title"
          value={title}
          placeholder="BIO 201: cell division"
          error={error}
          autoFocus
          onChange={(e) => {
            setTitle(e.target.value)
            setError(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') start()
          }}
        />
        <Input label="Subject" hint="Used to group your notes and as a PDF heading." value={subject} placeholder="Biology" onChange={(e) => setSubject(e.target.value)} />
        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="leaf" size="lg" icon={<NotebookPen className="size-4" />} onClick={start}>
            Create note
          </Button>
          <Button
            variant="glass"
            size="lg"
            icon={<Camera className="size-4" />}
            iconRight={<ArrowRight className="size-4" />}
            onClick={() => {
              close()
              navigate('/app/pdf')
            }}
          >
            From photos
          </Button>
        </div>
      </div>
    </Modal>
  )
}
