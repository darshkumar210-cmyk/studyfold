import { useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import { Camera, FileDown, ImagePlus, LoaderCircle, Sparkles, Trash2, Wand2, X } from 'lucide-react'

import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { Checkbox, Input } from '../../components/Field'
import { Notice } from '../../components/Notice'
import { useToast } from '../../components/Toast'
import { cx } from '../../lib/cx'
import { scanPhotos } from '../../lib/generate'
import { readPhotos } from '../../lib/image'
import { blankNote, noteTitle, useNoteActions, useNotes, wordCount } from '../../lib/notes'
import { buildStudyPackHtml, printHtml } from '../../lib/pdf'
import { Link } from '../../lib/router'
import type { NoteImage, PdfParts } from '../../shared/types'
import { MAX_PHOTOS } from '../../shared/validate'
import { AppHeader } from './AppHeader'

type Problem = { message: string; code?: string }

/**
 * The PDF maker. Two sources: photos of your notes (read into text by the
 * vision model) and notes already in your workspace. Pick what goes in, then
 * print to PDF.
 */
export function PdfMakerPage() {
  const [notes] = useNotes()
  const { save } = useNoteActions()
  const toast = useToast()

  const [selected, setSelected] = useState<string[] | null>(null)
  const [title, setTitle] = useState('My study pack')
  const [parts, setParts] = useState<PdfParts>({ notes: true, cards: true, quiz: true })
  const [photos, setPhotos] = useState<NoteImage[]>([])
  const [reading, setReading] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [drag, setDrag] = useState(false)

  const chosen = selected ?? notes.map((n) => n.id)
  const chosenNotes = notes.filter((n) => chosen.includes(n.id))
  const allChosen = notes.length > 0 && chosen.length === notes.length
  const noParts = !parts.notes && !parts.cards && !parts.quiz

  const toggle = (id: string) => {
    const next = chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]
    setSelected(next)
  }

  async function addPhotos(files: File[]) {
    setProblem(null)
    const room = MAX_PHOTOS - photos.length
    if (room <= 0) return setProblem({ message: `A scan can hold up to ${MAX_PHOTOS} photos. Read these first, or remove one.` })
    const fresh = await readPhotos(files, room)
    if (!fresh.length) return setProblem({ message: 'Those files could not be read as images. Try JPG or PNG photos.' })
    setPhotos((p) => [...p, ...fresh])
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDrag(false)
    void addPhotos(Array.from(e.dataTransfer.files ?? []))
  }

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    void addPhotos(Array.from(e.target.files ?? []))
    e.target.value = ''
  }

  async function readThem() {
    if (!photos.length) return
    setReading(true)
    setProblem(null)
    const res = await scanPhotos(photos)
    setReading(false)
    if (!res.ok) return setProblem({ message: res.error, code: res.code })

    const note = blankNote({
      title: res.data.scan.title || 'Scanned notes',
      subject: res.data.scan.subject || 'General',
      body: res.data.scan.text,
      images: photos,
    })
    save(note)
    setSelected((s) => [...(s ?? notes.map((n) => n.id)), note.id])
    setPhotos([])
    setTitle((t) => (t === 'My study pack' ? note.title : t))
    toast(`Added “${note.title}” to your notes.`)
  }

  function exportPdf() {
    if (!chosenNotes.length) return setProblem({ message: 'Choose at least one note to put in the PDF.' })
    if (noParts) return setProblem({ message: 'Choose at least one thing to include: notes, flashcards or the quiz.' })
    setProblem(null)
    printHtml(buildStudyPackHtml(title.trim() || 'Study pack', chosenNotes, parts), title)
    toast('Print dialog open: choose “Save as PDF”.')
  }

  const cards = chosenNotes.reduce((n, note) => n + (note.study?.cards.length ?? 0), 0)
  const questions = chosenNotes.reduce((n, note) => n + (note.study?.quiz.length ?? 0), 0)
  const words = chosenNotes.reduce((n, note) => n + wordCount(note), 0)

  return (
    <>
      <AppHeader title="PDF maker" lede="Turn photos of your notes, or notes you have written, into one printable study pack.">
        <Badge tone="leaf">A4 · print or save as PDF</Badge>
      </AppHeader>

      <div className="grid gap-6 px-5 py-8 sm:px-8 lg:px-10 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid content-start gap-6">
          <section aria-labelledby="photos-title" className="panel rounded-[28px] p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="photos-title" className="flex items-center gap-2 text-[18px] font-medium tracking-[-0.02em]">
                  <Camera aria-hidden className="size-4.5 text-leaf-text" /> Photos of your notes
                </h2>
                <p className="mt-1 text-[13.5px] text-muted">Snap a page, a whiteboard or a handout. The AI reads the text so it can be searched, turned into cards and printed.</p>
              </div>
              <span className="text-[12.5px] text-faint">
                {photos.length}/{MAX_PHOTOS}
              </span>
            </div>

            <label
              onDragOver={(e) => {
                e.preventDefault()
                setDrag(true)
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={onDrop}
              className={cx(
                'mt-5 grid cursor-pointer place-items-center gap-2 rounded-[24px] border border-dashed px-6 py-9 text-center transition-colors focus-within:border-leaf',
                drag ? 'border-leaf bg-leaf-soft' : 'border-line-strong bg-white/3 hover:border-leaf/50 hover:bg-white/5',
              )}
            >
              <span className="grid size-12 place-items-center rounded-2xl bg-leaf-soft text-leaf-text">
                <ImagePlus aria-hidden className="size-5" />
              </span>
              <span className="text-[15.5px] font-medium">Drop photos here, or choose files</span>
              <span className="text-[13px] text-muted">JPG, PNG or WebP. Up to {MAX_PHOTOS} pages per scan. Photos stay in your browser except when a scan sends them to Gemini.</span>
              <input type="file" accept="image/*" multiple className="sr-only" onChange={onPick} />
            </label>

            {photos.length > 0 && (
              <>
                <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {photos.map((p) => (
                    <li key={p.id} className="relative overflow-hidden rounded-2xl border border-line">
                      <img src={p.dataUrl} alt={p.name} className="h-28 w-full object-cover" />
                      <button
                        type="button"
                        aria-label={`Remove ${p.name}`}
                        onClick={() => setPhotos((list) => list.filter((x) => x.id !== p.id))}
                        className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-black/70 text-fg transition-colors hover:bg-black"
                      >
                        <X className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="leaf" size="lg" icon={reading ? <LoaderCircle className="size-4 animate-spin-slow" /> : <Wand2 className="size-4" />} loading={reading} onClick={() => void readThem()}>
                    {reading ? 'Reading the pages…' : 'Read the text'}
                  </Button>
                  <Button variant="ghost" icon={<Trash2 className="size-4" />} onClick={() => setPhotos([])}>
                    Remove all
                  </Button>
                </div>
              </>
            )}
          </section>

          <section aria-labelledby="notes-title" className="panel rounded-[28px] p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="notes-title" className="text-[18px] font-medium tracking-[-0.02em]">
                  Notes in this PDF
                </h2>
                <p className="mt-1 text-[13.5px] text-muted">Choose which notes go in, in the order they appear in your list.</p>
              </div>
              {notes.length > 0 && (
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setSelected(allChosen ? [] : notes.map((n) => n.id))}>
                    {allChosen ? 'Clear all' : 'Select all'}
                  </Button>
                </div>
              )}
            </div>

            {notes.length === 0 ? (
              <p className="mt-5 rounded-2xl border border-dashed border-line-strong px-5 py-8 text-center text-[14px] text-muted">
                No notes yet. Add photos above, or <Link href="/app" className="text-leaf-text hover:underline">write a note</Link>.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-line">
                {notes.map((note) => (
                  <li key={note.id}>
                    <label className="flex cursor-pointer items-center gap-3 py-3.5">
                      <input
                        type="checkbox"
                        checked={chosen.includes(note.id)}
                        onChange={() => toggle(note.id)}
                        className="size-5 shrink-0 appearance-none rounded-[7px] border border-line-strong bg-white/4 checked:border-leaf checked:bg-leaf focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14.5px] font-medium">{noteTitle(note)}</span>
                        <span className="block truncate text-[12.5px] text-muted">
                          {note.subject || 'General'} · {wordCount(note)} words
                          {note.study ? ` · ${note.study.cards.length} cards` : ''}
                          {note.images.length ? ` · ${note.images.length} photo${note.images.length === 1 ? '' : 's'}` : ''}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="grid content-start gap-4">
          <div className="glass rounded-[28px] p-6">
            <h2 className="text-[16px] font-medium">What goes in</h2>
            <Input label="Pack title" value={title} className="mt-3" onChange={(e) => setTitle(e.target.value)} maxLength={120} />
            <div className="mt-4 grid gap-3">
              <Checkbox label="Your notes and photos" checked={parts.notes} onChange={(e) => setParts((p) => ({ ...p, notes: e.target.checked }))} />
              <Checkbox
                label={`Flashcards (${cards})`}
                checked={parts.cards}
                disabled={!cards}
                onChange={(e) => setParts((p) => ({ ...p, cards: e.target.checked }))}
              />
              <Checkbox
                label={`Practice quiz and answer key (${questions})`}
                checked={parts.quiz}
                disabled={!questions}
                onChange={(e) => setParts((p) => ({ ...p, quiz: e.target.checked }))}
              />
            </div>

            <dl className="mt-5 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
              {[
                { label: 'Notes', value: chosenNotes.length },
                { label: 'Words', value: words },
                { label: 'Items', value: chosenNotes.length + cards + questions },
              ].map((x) => (
                <div key={x.label}>
                  <dd className="text-[19px] tracking-[-0.03em]">{x.value}</dd>
                  <dt className="text-[11.5px] uppercase tracking-wider text-faint">{x.label}</dt>
                </div>
              ))}
            </dl>

            <Button variant="paper" size="lg" className="mt-5 w-full" icon={<FileDown className="size-4" />} onClick={exportPdf}>
              Export PDF
            </Button>
            <p className="mt-2 text-[12.5px] leading-snug text-faint">
              Opens your browser’s print dialog. Choose “Save as PDF” as the destination.
            </p>

            {problem && (
              <Notice tone="error" className="mt-4">
                {problem.message}
                {problem.code === 'no-key' && (
                  <span className="mt-2 block text-[12.5px]">
                    Photos are read by Gemini: get a free key at aistudio.google.com, add{' '}
                    <code className="rounded bg-white/10 px-1">GEMINI_API_KEY=…</code> to <code className="rounded bg-white/10 px-1">.env</code> and restart{' '}
                    <code className="rounded bg-white/10 px-1">bun run dev</code>. Study packs and the tutor use{' '}
                    <code className="rounded bg-white/10 px-1">openai/gpt-oss-120b</code>, set up with{' '}
                    <code className="rounded bg-white/10 px-1">MODAL_BASE_URL</code> and <code className="rounded bg-white/10 px-1">MODAL_API_KEY</code>.
                  </span>
                )}
              </Notice>
            )}
          </div>

          <div className="panel rounded-[26px] p-6">
            <h2 className="flex items-center gap-2 text-[15px] font-medium">
              <Sparkles aria-hidden className="size-4 text-leaf-text" /> After the scan
            </h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
              A scan becomes a normal note: editable, searchable, and one click from flashcards, a quiz and a chat.
            </p>
          </div>
        </aside>
      </div>
    </>
  )
}
