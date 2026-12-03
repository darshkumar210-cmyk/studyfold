import { useMemo, useState } from 'react'
import { Camera, FileDown, Flame, ImagePlus, Layers, ListChecks, MessageSquareText, NotebookPen, Search, Sparkles, Trash2, Upload } from 'lucide-react'

import { Badge } from '../../components/Badge'
import { Button, ButtonLink, IconButton } from '../../components/Button'
import { EmptyState } from '../../components/EmptyState'
import { FileIcon } from '../../components/FileIcon'
import { Modal } from '../../components/Modal'
import { NewNoteDialog } from '../../components/NewNoteDialog'
import { Segmented } from '../../components/Segmented'
import { useToast } from '../../components/Toast'
import { buildStudyPackHtml, printHtml } from '../../lib/pdf'
import {
  cardKey,
  dueCount,
  noteKind,
  noteTitle,
  quizAverage,
  streak,
  useAttempts,
  useCardStates,
  useDays,
  useNoteActions,
  useNotes,
  wordCount,
} from '../../lib/notes'
import type { Note } from '../../shared/types'
import { AppHeader } from './AppHeader'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

const DATE = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

export function LibraryPage() {
  const [notes] = useNotes()
  const [states] = useCardStates()
  const [attempts] = useAttempts()
  const [days] = useDays()
  const { remove } = useNoteActions()
  const [q, setQ] = useState('')
  const [subject, setSubject] = useState('all')
  const [newNote, setNewNote] = useState(false)
  const [doomed, setDoomed] = useState<Note | null>(null)
  const toast = useToast()

  const subjects = useMemo(() => [...new Set(notes.map((n) => n.subject || 'General'))].sort(), [notes])
  const shown = notes.filter((n) => {
    const hit = !q || `${n.title} ${n.subject} ${n.body}`.toLowerCase().includes(q.toLowerCase())
    return hit && (subject === 'all' || (n.subject || 'General') === subject)
  })
  const avg = quizAverage(attempts)
  const due = dueCount(notes, states)
  const withStudy = notes.filter((n) => n.study).length

  const exportNote = (note: Note) => {
    if (!note.body.trim() && !note.study) {
      toast('Add text or photos to this note before exporting.')
      return
    }
    printHtml(buildStudyPackHtml(note.title, [note], { notes: true, cards: true, quiz: true }), note.title)
    toast('Print dialog open: choose “Save as PDF”.')
  }

  return (
    <>
      <AppHeader title={`${greeting()}`} lede="Your notes, flashcards, quizzes and PDFs, in one place.">
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/app/pdf" variant="glass" icon={<Camera className="size-4" />}>
            Photo to PDF
          </ButtonLink>
          <Button variant="paper" icon={<NotebookPen className="size-4" />} onClick={() => setNewNote(true)}>
            New note
          </Button>
        </div>
      </AppHeader>

      <div className="grid gap-8 px-5 py-8 sm:px-8 lg:px-10">
        <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[
            { label: 'Notes', value: notes.length, icon: NotebookPen },
            { label: 'Cards due', value: due, icon: Layers },
            { label: 'Quiz average', value: avg === null ? 'None yet' : `${avg}%`, icon: ListChecks },
            { label: 'Day streak', value: streak(days), icon: Flame },
          ].map((s) => (
            <div key={s.label} className="panel rounded-[22px] p-5">
              <dt className="flex items-center gap-2 text-[13.5px] text-muted">
                <s.icon aria-hidden className="size-4 text-leaf-text" /> {s.label}
              </dt>
              <dd className="mt-3 text-[30px] font-normal leading-none tracking-[-0.04em]">{s.value}</dd>
            </div>
          ))}
        </dl>

        {notes.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-[300px]">
              <label htmlFor="lib-search" className="sr-only">
                Search notes
              </label>
              <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-faint" />
              <input id="lib-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes" className="field h-11 pl-11" />
            </div>
            <div className="max-w-full overflow-x-auto">
              <Segmented
                label="Subject"
                value={subject}
                onChange={setSubject}
                options={[{ value: 'all', label: 'All' }, ...subjects.map((s) => ({ value: s, label: s }))]}
              />
            </div>
          </div>
        )}

        {notes.length === 0 ? (
          <EmptyState
            icon={<Upload className="size-6" />}
            title="No notes yet"
            body="Photograph a page of notes and the app reads the handwriting, or start typing on a blank note."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <ButtonLink href="/app/pdf" variant="paper" icon={<ImagePlus className="size-4" />}>
                  Add photos
                </ButtonLink>
                <Button variant="glass" onClick={() => setNewNote(true)}>
                  New note
                </Button>
              </div>
            }
          />
        ) : shown.length === 0 ? (
          <EmptyState
            icon={<Search className="size-6" />}
            title="No notes match"
            body={`Nothing matches “${q}”${subject !== 'all' ? ` in ${subject}` : ''}.`}
            action={
              <Button
                variant="glass"
                onClick={() => {
                  setQ('')
                  setSubject('all')
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {shown.map((note) => {
              const cards = note.study?.cards ?? []
              const dueHere = cards.filter((c) => (states[cardKey(note.id, c.id)]?.due ?? 0) <= Date.now()).length
              const best = attempts
                .filter((a) => a.noteId === note.id)
                .reduce((m, a) => Math.max(m, a.total ? Math.round((a.score / a.total) * 100) : 0), -1)
              const words = wordCount(note)
              return (
                <li key={note.id} className="panel flex animate-pop flex-col rounded-[26px] p-6">
                  <div className="flex items-start justify-between gap-3">
                    <FileIcon kind={noteKind(note)} size="lg" />
                    <div className="flex items-center gap-1">
                      <IconButton label={`Export ${noteTitle(note)} as PDF`} variant="ghost" size="sm" onClick={() => exportNote(note)}>
                        <FileDown className="size-4" />
                      </IconButton>
                      <IconButton label={`Delete ${noteTitle(note)}`} variant="ghost" size="sm" onClick={() => setDoomed(note)}>
                        <Trash2 className="size-4" />
                      </IconButton>
                    </div>
                  </div>
                  <h2 className="mt-5 text-[18px] font-medium leading-snug tracking-[-0.02em]">
                    <a href={`/app/note?id=${note.id}`} className="hover:text-leaf-text">
                      {noteTitle(note)}
                    </a>
                  </h2>
                  <p className="mt-1 text-[13.5px] text-muted">
                    {words} words{note.images.length ? `, ${note.images.length} photo${note.images.length === 1 ? '' : 's'}` : ''}, updated {DATE(note.updatedAt)}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Badge>{note.subject || 'General'}</Badge>
                    {note.study ? (
                      <>
                        <Badge tone="leaf">{cards.length} cards</Badge>
                        {dueHere > 0 && <Badge tone="amber">{dueHere} due</Badge>}
                        {best >= 0 && <Badge tone="leaf">Best quiz {best}%</Badge>}
                      </>
                    ) : (
                      <Badge>No study pack yet</Badge>
                    )}
                  </div>
                  <div className="mt-6 grid grid-cols-3 gap-2 pt-1">
                    <ButtonLink href={`/app/chat?note=${note.id}`} variant="tint" size="sm" className="h-10 px-2" icon={<MessageSquareText className="size-4" />}>
                      Ask
                    </ButtonLink>
                    <ButtonLink href={`/app/flashcards?note=${note.id}`} variant="glass" size="sm" className="h-10 px-2" icon={<Layers className="size-4" />}>
                      Cards
                    </ButtonLink>
                    <ButtonLink href={`/app/quiz?note=${note.id}`} variant="glass" size="sm" className="h-10 px-2" icon={<ListChecks className="size-4" />}>
                      Quiz
                    </ButtonLink>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        {notes.length > 0 && withStudy < notes.length && (
          <p className="flex items-start gap-2 text-[13.5px] text-faint">
            <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0 text-leaf-text" />
            Notes without a study pack can build flashcards, a quiz and key points in one click from the note page.
          </p>
        )}
      </div>

      <NewNoteDialog open={newNote} onClose={() => setNewNote(false)} />
      <Modal
        open={!!doomed}
        onClose={() => setDoomed(null)}
        title="Delete this note?"
        description={doomed ? `${noteTitle(doomed)}, its photos, chat, card schedule and quiz scores will be removed from this browser.` : undefined}
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => setDoomed(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            icon={<Trash2 className="size-4" />}
            onClick={() => {
              if (!doomed) return
              remove(doomed.id)
              toast(`Deleted ${noteTitle(doomed)}`)
              setDoomed(null)
            }}
          >
            Delete note
          </Button>
        </div>
      </Modal>
    </>
  )
}
