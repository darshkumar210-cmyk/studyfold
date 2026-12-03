import { useCallback, useEffect, useMemo, useState } from 'react'
import { Layers, PartyPopper, RotateCw, Shuffle, Sparkles } from 'lucide-react'

import { Button, ButtonLink, IconButton } from '../../components/Button'
import { EmptyState } from '../../components/EmptyState'
import { Kbd } from '../../components/Kbd'
import { Notice } from '../../components/Notice'
import { ProgressBar } from '../../components/Progress'
import { Segmented } from '../../components/Segmented'
import { useToast } from '../../components/Toast'
import { useBuildStudy } from '../../lib/generate'
import { cardKey, markStudied, nextState, noteTitle, useCardStates } from '../../lib/notes'
import type { Grade } from '../../lib/notes'
import type { Card } from '../../shared/types'
import { AppHeader } from './AppHeader'
import { NotePicker } from './NotePicker'
import { NoNotes } from './NoNotes'
import { useActiveNote } from './useActiveNote'

const GRADES: { grade: Grade; label: string; key: string; hint: string; variant: 'danger' | 'glass' | 'tint' | 'leaf' }[] = [
  { grade: 'again', label: 'Again', key: '1', hint: 'now', variant: 'danger' },
  { grade: 'hard', label: 'Hard', key: '2', hint: '1 day', variant: 'glass' },
  { grade: 'good', label: 'Good', key: '3', hint: 'few days', variant: 'tint' },
  { grade: 'easy', label: 'Easy', key: '4', hint: 'a week+', variant: 'leaf' },
]

/** Spaced-repetition review, built from the cards in one note. */
export function FlashcardsPage() {
  const [note, notes, pick] = useActiveNote()
  const [states, setStates] = useCardStates()
  const { building, build } = useBuildStudy()
  const toast = useToast()
  const [mode, setMode] = useState<'due' | 'all'>('due')
  const [queue, setQueue] = useState<Card[]>([])
  const [done, setDone] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [session, setSession] = useState(0)
  const [problem, setProblem] = useState<string | null>(null)

  const study = note?.study ?? null
  const cards = useMemo(() => study?.cards ?? [], [study])
  const dueCards = useMemo(
    () => (note ? cards.filter((c) => (states[cardKey(note.id, c.id)]?.due ?? 0) <= Date.now()) : []),
    [note, cards, states],
  )

  // Build the queue when the note, the deck or the session changes (not on every grade).
  useEffect(() => {
    setQueue(mode === 'all' ? cards : dueCards)
    setDone(0)
    setFlipped(false)
  }, [note?.id, study, mode, session])

  const card = queue[0]
  const total = done + queue.length

  const grade = useCallback(
    (g: Grade) => {
      if (!note || !card) return
      setStates((s) => ({ ...s, [cardKey(note.id, card.id)]: nextState(s[cardKey(note.id, card.id)], g) }))
      markStudied()
      setFlipped(false)
      if (g === 'again') setQueue((q) => [...q.slice(1), q[0]])
      else {
        setQueue((q) => q.slice(1))
        setDone((d) => d + 1)
      }
    },
    [note, card, setStates],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [role="dialog"]')) return
      if (!card) return
      if ((e.key === ' ' || e.key === 'Enter') && t.id !== 'flashcard' && !t.closest('button, a')) {
        e.preventDefault()
        setFlipped((f) => !f)
      }
      const g = GRADES.find((x) => x.key === e.key)
      if (g && flipped) grade(g.grade)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [card, flipped, grade])

  if (!note) return <NoNotes what="a flashcard deck" />

  if (!study || !cards.length) {
    return (
      <>
        <AppHeader title="Flashcards" lede="Spaced repetition from your own notes.">
          <NotePicker note={note} notes={notes} onChange={pick} />
        </AppHeader>
        <div className="mx-auto grid max-w-3xl gap-4 px-5 py-10 sm:px-8">
          {problem && <Notice tone="error">{problem}</Notice>}
          <EmptyState
            icon={<Sparkles className="size-6" />}
            title="No cards in this note yet"
            body={`Build a study pack from “${noteTitle(note)}” and the cards appear here, scheduled for review.`}
            action={
              <Button
                variant="paper"
                icon={<Sparkles className="size-4" />}
                loading={building}
                onClick={async () => {
                  const res = await build(note)
                  if (!res.ok) return setProblem(res.error)
                  setProblem(null)
                  toast(`Ready: ${res.study.cards.length} cards.`)
                }}
              >
                Build study pack
              </Button>
            }
          />
        </div>
      </>
    )
  }

  return (
    <>
      <AppHeader title="Flashcards" lede={`${cards.length} cards from ${noteTitle(note)}. ${dueCards.length} due now.`}>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <NotePicker note={note} notes={notes} onChange={pick} />
          <Segmented label="Cards to review" value={mode} onChange={setMode} options={[{ value: 'due', label: 'Due' }, { value: 'all', label: 'All' }]} />
        </div>
      </AppHeader>

      <div className="mx-auto grid max-w-3xl gap-6 px-5 py-8 sm:px-8 lg:py-12">
        {card ? (
          <>
            <div className="flex items-center gap-4">
              <ProgressBar label="Deck progress" value={done} max={total} className="flex-1" />
              <span className="text-[13.5px] tabular-nums text-muted">
                {done} of {total}
              </span>
              <IconButton
                label="Shuffle remaining cards"
                size="sm"
                onClick={() => {
                  setQueue((q) => [...q].sort(() => Math.random() - 0.5))
                  setFlipped(false)
                }}
              >
                <Shuffle className="size-4" />
              </IconButton>
            </div>

            <div className="[perspective:1600px]">
              <button
                id="flashcard"
                type="button"
                onClick={() => setFlipped((f) => !f)}
                data-flipped={flipped}
                className="flip relative grid h-[min(56vh,380px)] w-full cursor-pointer rounded-[32px] text-left"
              >
                <span aria-hidden={flipped} className="flip-face glass absolute inset-0 flex flex-col rounded-[32px] p-7 sm:p-10">
                  <span className="text-[13px] text-leaf-text">Question</span>
                  <span className="my-auto text-[clamp(24px,3.2vw,36px)] font-normal leading-tight tracking-[-0.035em]">{card.front}</span>
                  <span className="flex items-center gap-2 text-[13px] text-faint">
                    <RotateCw aria-hidden className="size-3.5" /> Tap or press <Kbd>Space</Kbd> to flip
                  </span>
                </span>
                <span
                  aria-hidden={!flipped}
                  className="flip-face flip-back absolute inset-0 flex flex-col rounded-[32px] border border-leaf/30 bg-gradient-to-br from-leaf-deep/70 to-panel p-7 shadow-float sm:p-10"
                >
                  <span className="text-[13px] text-leaf-text">Answer</span>
                  <span className="my-auto text-[clamp(22px,2.8vw,32px)] font-normal leading-snug tracking-[-0.03em]">{card.back}</span>
                  <span className="text-[13px] text-faint">{card.front}</span>
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-hidden={!flipped}>
              {GRADES.map((g) => (
                <Button key={g.grade} variant={g.variant} size="lg" className="h-16 flex-col !gap-0.5" disabled={!flipped} onClick={() => grade(g.grade)}>
                  <span>{g.label}</span>
                  <span className="text-[12px] font-normal opacity-75">{g.hint}</span>
                </Button>
              ))}
            </div>
            <p className="hidden items-center justify-center gap-2 text-[13px] text-faint sm:flex">
              Grade with <Kbd>1</Kbd> <Kbd>2</Kbd> <Kbd>3</Kbd> <Kbd>4</Kbd> once the answer shows
            </p>
          </>
        ) : (
          <EmptyState
            icon={<PartyPopper className="size-6" />}
            title={done ? 'Deck finished' : 'All caught up'}
            body={
              done
                ? `You reviewed ${done} card${done === 1 ? '' : 's'}. Each one comes back just before you would forget it.`
                : 'No cards are due in this note. Review the whole deck anyway, or test yourself with the quiz.'
            }
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  variant="glass"
                  icon={<Layers className="size-4" />}
                  onClick={() => {
                    setMode('all')
                    setSession((s) => s + 1)
                  }}
                >
                  Review all cards
                </Button>
                <ButtonLink href={`/app/quiz?note=${note.id}`} variant="paper">
                  Take the quiz
                </ButtonLink>
              </div>
            }
          />
        )}
      </div>
    </>
  )
}
