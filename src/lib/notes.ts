import { useCallback } from 'react'

import { SEED_NOTES } from '../shared/seed'
import type { DocKind, Note } from '../shared/types'
import { readStore, useStored, writeStore } from './storage'

/*
  The workspace, all in localStorage (see storage.ts): notes, flashcard
  progress, quiz attempts, chat threads and the days you studied. Photos are
  stored as compressed data URLs on the note itself, so everything survives a
  reload without a backend or an account.
*/

export type ChatTurn = { id: string; from: 'you' | 'tutor'; text: string; error?: boolean; retry?: string }
export type CardState = { box: number; due: number; reviews: number }
export type Attempt = { noteId: string; score: number; total: number; at: string }

const KEYS = { notes: 'notes', cards: 'cards', attempts: 'attempts', chats: 'chats', days: 'days' }

export const useNotes = () => useStored<Note[]>(KEYS.notes, SEED_NOTES)
export const useAttempts = () => useStored<Attempt[]>(KEYS.attempts, [])
export const useCardStates = () => useStored<Record<string, CardState>>(KEYS.cards, {})
export const useChats = () => useStored<Record<string, ChatTurn[]>>(KEYS.chats, {})
export const useDays = () => useStored<string[]>(KEYS.days, [])

export function newId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2, 12)
}

export function blankNote(partial: Partial<Note> = {}): Note {
  const now = new Date().toISOString()
  return {
    id: newId(),
    title: 'Untitled note',
    subject: 'General',
    body: '',
    images: [],
    study: null,
    createdAt: now,
    updatedAt: now,
    ...partial,
  }
}

export function wordCount(note: Note) {
  const body = note.body.trim()
  return body ? body.split(/\s+/).length : 0
}

/** How the note is shown in lists: a photo-scanned page or a written note. */
export function noteKind(note: Note): DocKind {
  return note.images.length > 0 && !note.body.trim() ? 'png' : 'pdf'
}

export const noteTitle = (note: Note) => note.title.trim() || 'Untitled note'

export function useNoteActions() {
  const [, setNotes] = useNotes()
  const [, setChats] = useChats()
  const [, setStates] = useCardStates()
  const [, setAttempts] = useAttempts()

  const create = useCallback((note: Note) => setNotes((list) => [note, ...list.filter((n) => n.id !== note.id)]), [setNotes])

  const save = useCallback(
    (note: Note) => setNotes((list) => (list.some((n) => n.id === note.id) ? list.map((n) => (n.id === note.id ? note : n)) : [note, ...list])),
    [setNotes],
  )

  const remove = useCallback(
    (id: string) => {
      setNotes((list) => list.filter((n) => n.id !== id))
      setChats((c) => {
        const { [id]: _drop, ...rest } = c
        void _drop
        return rest
      })
      setStates((s) => Object.fromEntries(Object.entries(s).filter(([k]) => !k.startsWith(id + ':'))))
      setAttempts((a) => a.filter((x) => x.noteId !== id))
    },
    [setNotes, setChats, setStates, setAttempts],
  )

  return { create, save, remove }
}

/* ---------- streaks ---------- */

export function today(d = new Date()) {
  return d.toISOString().slice(0, 10)
}

/** Record that the student studied today (feeds the streak). */
export function markStudied() {
  const days = readStore<string[]>(KEYS.days, [])
  const t = today()
  if (!days.includes(t)) writeStore(KEYS.days, [...days, t].slice(-120))
}

export function streak(days: string[]) {
  const set = new Set(days)
  let n = 0
  const d = new Date()
  if (!set.has(today(d))) d.setUTCDate(d.getUTCDate() - 1)
  while (set.has(today(d))) {
    n++
    d.setUTCDate(d.getUTCDate() - 1)
  }
  return n
}

/* ---------- spaced repetition ---------- */

const DAY = 86_400_000
const INTERVALS = [0, 1, 3, 7, 16, 35]

export type Grade = 'again' | 'hard' | 'good' | 'easy'

export function nextState(prev: CardState | undefined, grade: Grade, now = Date.now()): CardState {
  const box = prev?.box ?? 0
  const next = grade === 'again' ? 0 : grade === 'hard' ? Math.max(1, box) : grade === 'good' ? box + 1 : box + 2
  const b = Math.min(next, INTERVALS.length - 1)
  return { box: b, due: grade === 'again' ? now : now + INTERVALS[b] * DAY, reviews: (prev?.reviews ?? 0) + 1 }
}

export const cardKey = (noteId: string, cardId: string) => `${noteId}:${cardId}`

export function dueCount(notes: Note[], states: Record<string, CardState>, now = Date.now()) {
  return notes.reduce(
    (n, note) => n + (note.study?.cards ?? []).filter((c) => (states[cardKey(note.id, c.id)]?.due ?? 0) <= now).length,
    0,
  )
}

export function quizAverage(attempts: Attempt[]) {
  if (!attempts.length) return null
  return Math.round((attempts.reduce((n, a) => n + (a.total ? a.score / a.total : 0), 0) / attempts.length) * 100)
}

export function resetWorkspace() {
  for (const k of Object.values(KEYS)) writeStore(k, undefined)
}
