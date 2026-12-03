import { useNotes } from '../../lib/notes'
import type { Note } from '../../shared/types'
import { navigate, useLocation } from '../../lib/router'

/** The note named by `?note=`, else the most recently updated one. */
export function useActiveNote(): [Note | null, Note[], (id: string) => void] {
  const { path, search } = useLocation()
  const [notes] = useNotes()
  const id = new URLSearchParams(search).get('note')
  const newest = [...notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
  const note = notes.find((n) => n.id === id) ?? newest ?? null
  return [note, notes, (next: string) => navigate(`${path}?note=${encodeURIComponent(next)}`, { replace: true })]
}
