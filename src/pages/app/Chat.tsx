import { useEffect, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { ArrowUp, Eraser, FileDown, Layers, ListChecks, Sparkles } from 'lucide-react'

import { Badge } from '../../components/Badge'
import { Button, ButtonLink, IconButton } from '../../components/Button'
import { ChatBubble } from '../../components/ChatBubble'
import { FileIcon } from '../../components/FileIcon'
import { Notice } from '../../components/Notice'
import { TypingDots } from '../../components/TypingDots'
import { postJson } from '../../lib/api'
import { markStudied, noteTitle, useChats, wordCount } from '../../lib/notes'
import type { ChatTurn } from '../../lib/notes'
import { buildStudyPackHtml, printHtml } from '../../lib/pdf'
import { useReducedMotion } from '../../lib/useReducedMotion'
import { validateQuestion } from '../../shared/validate'
import { AppHeader } from './AppHeader'
import { NotePicker } from './NotePicker'
import { NoNotes } from './NoNotes'
import { useActiveNote } from './useActiveNote'

const CHIPS = ['Explain this more simply', 'What would be on the exam?', 'What should I memorise first?']

const uid = () => Math.random().toString(36).slice(2, 10)

/**
 * The tutor. Questions go to POST /api/chat, which answers from this note
 * only; the reply is revealed word by word as it arrives.
 */
export function ChatPage() {
  const [note, notes, pick] = useActiveNote()
  const [chats, setChats] = useChats()
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [streaming, setStreaming] = useState<{ id: string; shown: string; full: string } | null>(null)
  const [blocked, setBlocked] = useState<string | null>(null)
  const end = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const reduce = useReducedMotion()

  const thread = note ? chats[note.id] ?? [] : []

  useEffect(() => {
    setDraft('')
    setError(null)
    setBlocked(null)
  }, [note?.id])

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end', behavior: reduce ? 'auto' : 'smooth' })
  }, [thread.length, pending, streaming?.shown, reduce])

  if (!note) return <NoNotes what="a tutor" />
  // Same threshold the Worker enforces, so the page never sends a doomed request.
  const canAsk = note.body.trim().length >= 10

  const append = (m: ChatTurn) => setChats((c) => ({ ...c, [note.id]: [...(c[note.id] ?? []), m] }))

  async function ask(text: string, retryOf?: string) {
    const problem = validateQuestion(text)
    if (problem) return setError(problem)
    if (!note) return
    if (!canAsk) return setBlocked('Add a little text to this note first, then the tutor has something to read.')
    setError(null)
    if (retryOf) setChats((c) => ({ ...c, [note.id]: (c[note.id] ?? []).filter((m) => m.id !== retryOf) }))
    else append({ id: uid(), from: 'you', text: text.trim() })
    setDraft('')
    setPending(true)
    const res = await postJson<{ reply: { text: string } }>('/api/chat', {
      note: { title: note.title, subject: note.subject, body: note.body },
      message: text.trim(),
      history: thread.slice(-6).map((m) => ({ role: m.from, text: m.text })),
    })
    setPending(false)
    if (!res.ok) {
      append({ id: uid(), from: 'tutor', text: res.error, error: true, retry: text })
      return
    }
    markStudied()
    const reply = res.data.reply.text
    const id = uid()
    if (reduce) {
      append({ id, from: 'tutor', text: reply })
      return
    }
    const words = reply.split(/(\s+)/)
    let i = 0
    setStreaming({ id, shown: '', full: reply })
    const timer = window.setInterval(() => {
      i += 3
      if (i >= words.length) {
        window.clearInterval(timer)
        setStreaming(null)
        append({ id, from: 'tutor', text: reply })
        box.current?.focus()
        return
      }
      setStreaming({ id, shown: words.slice(0, i).join(''), full: reply })
    }, 30)
  }

  const busy = pending || !!streaming
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!busy) void ask(draft)
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (!busy) void ask(draft)
    }
  }

  const cards = note.study?.cards.length ?? 0
  const quiz = note.study?.quiz.length ?? 0

  return (
    <div className="flex min-h-[calc(100svh-64px)] flex-col lg:h-svh lg:min-h-0">
      <AppHeader title="Ask about this note" lede="Answers come only from the note you pick, so nothing is invented from the internet.">
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <NotePicker note={note} notes={notes} onChange={pick} />
          <IconButton
            className="shrink-0"
            label="Clear conversation"
            disabled={!thread.length || busy}
            onClick={() => setChats((c) => ({ ...c, [note.id]: [] }))}
          >
            <Eraser className="size-4" />
          </IconButton>
        </div>
      </AppHeader>

      <div className="grid min-h-0 flex-1 xl:grid-cols-[1fr_340px]">
        <section aria-label="Conversation" className="flex min-h-0 flex-col">
          <div className="flex-1 overflow-y-auto px-5 py-8 sm:px-8 lg:px-10" aria-live="polite">
            <div className="mx-auto grid max-w-3xl gap-5">
              <ChatBubble
                from="tutor"
                text={`I have read **${noteTitle(note)}** (${wordCount(note)} words). Ask me about it, or tap a question below.`}
              />
              {thread.map((m) => (
                <ChatBubble
                  key={m.id}
                  from={m.from === 'you' ? 'you' : 'tutor'}
                  text={m.text}
                  error={m.error}
                  onRetry={m.error && m.retry ? () => void ask(m.retry as string, m.id) : undefined}
                />
              ))}
              {pending && (
                <ChatBubble from="tutor">
                  <TypingDots />
                </ChatBubble>
              )}
              {streaming && <ChatBubble from="tutor" text={streaming.shown + ' ▍'} />}
              <div ref={end} />
            </div>
          </div>

          <div className="border-t border-line bg-bg/80 px-5 pb-5 pt-4 backdrop-blur sm:px-8 lg:px-10">
            <div className="mx-auto max-w-3xl">
              {blocked && (
                <Notice tone="info" className="mb-3">
                  {blocked}{' '}
                  <ButtonLink href={`/app/note?id=${note.id}`} variant="ghost" size="sm" className="ml-1 h-8 px-2">
                    Open the note
                  </ButtonLink>
                </Notice>
              )}
              {!busy && !blocked && (
                <div className="mb-3 flex flex-wrap gap-2">
                  {CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => void ask(chip)}
                      className="min-h-10 rounded-full border border-line-strong bg-white/4 px-4 text-[13.5px] text-soft transition-colors hover:border-leaf/40 hover:text-fg"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              )}
              <form onSubmit={submit} className="glass flex items-end gap-2 rounded-[24px] p-2 pl-4">
                <label htmlFor="ask" className="sr-only">
                  Ask a question about {noteTitle(note)}
                </label>
                <textarea
                  id="ask"
                  ref={box}
                  rows={1}
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value)
                    setError(null)
                  }}
                  onKeyDown={onKey}
                  placeholder="Ask about this note…"
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'ask-err' : 'ask-hint'}
                  className="max-h-40 min-h-11 flex-1 resize-none bg-transparent py-2.5 text-[15px] outline-none placeholder:text-faint"
                />
                <IconButton type="submit" label="Send" variant="leaf" disabled={busy}>
                  <ArrowUp className="size-5" />
                </IconButton>
              </form>
              {error ? (
                <p id="ask-err" className="mt-2 text-[13px] text-danger">
                  {error}
                </p>
              ) : (
                <p id="ask-hint" className="mt-2 text-[12.5px] text-faint">
                  Enter to send, Shift and Enter for a new line. Powered by gpt-oss-120b, grounded in this note.
                </p>
              )}
            </div>
          </div>
        </section>

        <aside aria-label="About this note" className="hidden border-l border-line p-6 xl:block xl:overflow-y-auto">
          <div className="flex items-center gap-3">
            <FileIcon kind={note.images.length ? 'png' : 'pdf'} />
            <div className="min-w-0">
              <p className="truncate text-[14.5px] font-medium">{noteTitle(note)}</p>
              <p className="text-[12.5px] text-muted">{wordCount(note)} words</p>
            </div>
          </div>
          <Badge className="mt-5">{note.subject || 'General'}</Badge>

          <h2 className="mt-5 text-[15px] font-medium">Summary</h2>
          <p className="mt-2 text-[14px] leading-relaxed text-muted">
            {note.study?.summary || 'No study pack yet. Build one from the note to get a summary, cards and a quiz.'}
          </p>

          {note.study && note.study.keyPoints.length > 0 && (
            <>
              <h2 className="mt-6 text-[15px] font-medium">Key points</h2>
              <ul className="mt-3 grid gap-3">
                {note.study.keyPoints.map((k) => (
                  <li key={k} className="flex gap-2.5 text-[14px] leading-snug text-soft">
                    <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-leaf" />
                    {k}
                  </li>
                ))}
              </ul>
            </>
          )}

          <div className="mt-8 grid gap-2">
            {note.study ? (
              <>
                <ButtonLink href={`/app/flashcards?note=${note.id}`} variant="glass" icon={<Layers className="size-4" />}>
                  {cards} flashcards
                </ButtonLink>
                <ButtonLink href={`/app/quiz?note=${note.id}`} variant="glass" icon={<ListChecks className="size-4" />}>
                  {quiz}-question quiz
                </ButtonLink>
              </>
            ) : (
              <ButtonLink href={`/app/note?id=${note.id}`} variant="leaf" icon={<Sparkles className="size-4" />}>
                Build a study pack
              </ButtonLink>
            )}
            <Button
              variant="ghost"
              icon={<FileDown className="size-4" />}
              onClick={() => printHtml(buildStudyPackHtml(note.title, [note], { notes: true, cards: true, quiz: true }), note.title)}
            >
              Export this note
            </Button>
          </div>
        </aside>
      </div>
    </div>
  )
}
