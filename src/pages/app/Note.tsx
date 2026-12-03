import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, FileDown, Layers, ListChecks, MessageSquareText, Sparkles, Trash2, Wand2 } from 'lucide-react'

import { Badge } from '../../components/Badge'
import { Button, ButtonLink, IconButton } from '../../components/Button'
import { Input, Textarea } from '../../components/Field'
import { Modal } from '../../components/Modal'
import { Notice } from '../../components/Notice'
import { useToast } from '../../components/Toast'
import { useBuildStudy } from '../../lib/generate'
import { noteTitle, useNoteActions, useNotes, wordCount } from '../../lib/notes'
import { buildStudyPackHtml, printHtml } from '../../lib/pdf'
import { Link, navigate, useLocation } from '../../lib/router'
import { useStorageFailure } from '../../lib/storage'
import type { Note } from '../../shared/types'
import { AppHeader } from './AppHeader'

/** The note named by `?id=`, or a friendly way back to the list. */
export function NotePage() {
  const { search } = useLocation()
  const id = new URLSearchParams(search).get('id')
  const [notes] = useNotes()
  const note = notes.find((n) => n.id === id) ?? null

  if (!note) {
    return (
      <div className="grid gap-4 px-5 py-16 text-center sm:px-8 lg:px-10">
        <h1 className="text-[26px] tracking-[-0.03em]">That note is not here</h1>
        <p className="text-[15px] text-muted">It may have been deleted, or the link is from another browser.</p>
        <div>
          <ButtonLink href="/app" variant="paper">
            Back to notes
          </ButtonLink>
        </div>
      </div>
    )
  }
  return <NoteEditor key={note.id} note={note} />
}

function NoteEditor({ note }: { note: Note }) {
  const [draft, setDraft] = useState<Note>(note)
  const [error, setError] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const { save, remove } = useNoteActions()
  const { building, build } = useBuildStudy()
  const toast = useToast()
  const failure = useStorageFailure()

  // The note as it is in storage, for the unmount flush below.
  const stored = useRef(note)
  stored.current = note
  const latest = useRef(draft)
  latest.current = draft
  const deleted = useRef(false)

  const update = (patch: Partial<Note>) => setDraft((d) => ({ ...d, ...patch }))

  // The parts this editor owns. Photos count too: removing one is a change.
  const dirty =
    draft.title !== note.title || draft.subject !== note.subject || draft.body !== note.body || draft.images !== note.images

  // Autosave shortly after an edit stops; the list updates as you go.
  useEffect(() => {
    if (!dirty) return
    const timer = window.setTimeout(() => save({ ...latest.current, updatedAt: new Date().toISOString() }), 600)
    return () => window.clearTimeout(timer)
  }, [draft, dirty, save])

  // Leaving the page mid-keystroke should not lose the sentence.
  useEffect(
    () => () => {
      if (deleted.current) return
      const d = latest.current
      const s = stored.current
      if (d.title !== s.title || d.subject !== s.subject || d.body !== s.body || d.images !== s.images) {
        save({ ...d, updatedAt: new Date().toISOString() })
      }
    },
    [save],
  )

  const onBuild = async () => {
    setError(null)
    const res = await build(latest.current)
    if (!res.ok) return setError(res.error)
    // Show the new pack straight away: this editor keeps its own draft, so the
    // saved note alone would not reach it until the page is reloaded.
    setDraft((d) => ({ ...d, study: res.study }))
    toast(`Study pack ready: ${res.study.cards.length} cards and ${res.study.quiz.length} questions.`)
  }

  const exportPdf = () => {
    if (!latest.current.body.trim() && !latest.current.study) return setError('Add some text before exporting this note.')
    setError(null)
    printHtml(buildStudyPackHtml(latest.current.title, [latest.current], { notes: true, cards: true, quiz: true }), latest.current.title)
    toast('Print dialog open: choose “Save as PDF”.')
  }

  const cards = draft.study?.cards ?? []
  const quiz = draft.study?.quiz ?? []
  const words = wordCount(draft)

  return (
    <>
      <AppHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            <Link href="/app" className="text-muted transition-colors hover:text-fg" aria-label="Back to notes">
              <ArrowLeft className="size-5" />
            </Link>
            <span className="max-w-[min(70vw,620px)] truncate">{noteTitle(draft)}</span>
          </span>
        }
        lede={
          <span className="flex flex-wrap items-center gap-2 text-[13.5px] text-muted">
            <span>{words} words</span>
            <span aria-hidden>·</span>
            <span>{dirty ? 'Saving…' : failure ? 'Not saved to this device' : 'Saved'}</span>
            {draft.images.length > 0 && (
              <>
                <span aria-hidden>·</span>
                <span>
                  {draft.images.length} photo{draft.images.length === 1 ? '' : 's'}
                </span>
              </>
            )}
          </span>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <ButtonLink href={`/app/chat?note=${draft.id}`} variant="tint" icon={<MessageSquareText className="size-4" />}>
            Ask
          </ButtonLink>
          <Button variant="glass" icon={<FileDown className="size-4" />} onClick={exportPdf}>
            Export PDF
          </Button>
          <IconButton label="Delete note" onClick={() => setConfirm(true)}>
            <Trash2 className="size-4" />
          </IconButton>
        </div>
      </AppHeader>

      <div className="grid gap-6 px-5 py-8 sm:px-8 lg:px-10 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section aria-label="Note" className="panel grid gap-5 rounded-[28px] p-5 sm:p-7">
          <Input
            label="Title"
            value={draft.title}
            onChange={(e) => update({ title: e.target.value })}
            maxLength={120}
          />
          <Input
            label="Subject"
            value={draft.subject}
            placeholder="Biology"
            hint="Groups your notes and labels the PDF header."
            maxLength={40}
            onChange={(e) => update({ subject: e.target.value })}
          />
          <Textarea
            label="Notes"
            value={draft.body}
            rows={18}
            placeholder={'Write in Markdown if you like:\n\n## Heading\n- a key point\n- another point'}
            hint="Paste from Word or Docs, or type. Headings and bullets keep their shape in the PDF."
            className="min-h-[46vh]"
            onChange={(e) => update({ body: e.target.value })}
          />

          {draft.images.length > 0 && (
            <div className="grid gap-3">
              <h2 className="text-[14px] font-medium text-soft">Photos in this note</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {draft.images.map((img) => (
                  <li key={img.id} className="group relative overflow-hidden rounded-2xl border border-line">
                    <img src={img.dataUrl} alt={img.name} className="h-40 w-full object-cover" />
                    <div className="flex items-center justify-between gap-2 bg-panel px-3 py-2">
                      <span className="truncate text-[12.5px] text-muted">{img.name}</span>
                      <button
                        type="button"
                        onClick={() => update({ images: draft.images.filter((x) => x.id !== img.id) })}
                        className="text-[12.5px] text-danger hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {failure && (
            <Notice tone="error">
              {failure.reason === 'quota'
                ? 'This note does not fit in your browser’s storage, so it is only open in this tab. Remove a photo below or delete another note, then press “Try again” in the bar above.'
                : 'This browser is blocking storage, so this note is only open in this tab. Allow site data, then press “Try again” in the bar above.'}
            </Notice>
          )}

          {error && <Notice tone="error">{error}</Notice>}
        </section>

        <aside className="grid content-start gap-4">
          <div className="glass rounded-[26px] p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[16px] font-medium">Study pack</h2>
              <Badge tone={draft.study ? 'leaf' : 'neutral'}>{draft.study ? 'Ready' : 'Not built'}</Badge>
            </div>

            {draft.study ? (
              <>
                <p className="mt-3 text-[14px] leading-relaxed text-muted">{draft.study.summary}</p>
                <ul className="mt-4 grid gap-2.5">
                  {draft.study.keyPoints.map((point) => (
                    <li key={point} className="flex gap-2.5 text-[13.5px] leading-snug text-soft">
                      <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-leaf" />
                      {point}
                    </li>
                  ))}
                </ul>
                <div className="mt-5 grid gap-2">
                  <ButtonLink href={`/app/flashcards?note=${draft.id}`} variant="glass" icon={<Layers className="size-4" />}>
                    Review {cards.length} flashcards
                  </ButtonLink>
                  <ButtonLink href={`/app/quiz?note=${draft.id}`} variant="glass" icon={<ListChecks className="size-4" />}>
                    Take the {quiz.length}-question quiz
                  </ButtonLink>
                  <Button variant="ghost" icon={<Wand2 className="size-4" />} loading={building} onClick={() => void onBuild()}>
                    Rebuild from the note
                  </Button>
                </div>
                <p className="mt-3 text-[12.5px] text-faint">Built {new Date(draft.study.builtAt).toLocaleDateString()} from this note.</p>
              </>
            ) : (
              <>
                <p className="mt-3 text-[14px] leading-relaxed text-muted">
                  Turn this note into key points, flashcards and a practice quiz. It reads only what you have written here.
                </p>
                <Button variant="leaf" size="lg" className="mt-5 w-full" icon={<Sparkles className="size-4" />} loading={building} onClick={() => void onBuild()}>
                  {building ? 'Reading your note…' : 'Build study pack'}
                </Button>
              </>
            )}
          </div>

          <div className="panel rounded-[26px] p-6">
            <h2 className="text-[15px] font-medium">Make a PDF</h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
              Print this note, its photos, the flashcards and the quiz answer key as one clean A4 document.
            </p>
            <Button variant="paper" className="mt-4 w-full" icon={<FileDown className="size-4" />} onClick={exportPdf}>
              Export this note
            </Button>
            <ButtonLink href="/app/pdf" variant="ghost" className="mt-2 w-full">
              Combine several notes
            </ButtonLink>
          </div>
        </aside>
      </div>

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete this note?"
        description="Its photos, chat, card schedule and quiz scores go with it."
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirm(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            icon={<Trash2 className="size-4" />}
            onClick={() => {
              deleted.current = true
              remove(note.id)
              toast('Note deleted')
              navigate('/app')
            }}
          >
            Delete note
          </Button>
        </div>
      </Modal>
    </>
  )
}
