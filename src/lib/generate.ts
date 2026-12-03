import { useState } from 'react'

import type { Note, NoteImage, ScanResult, StudySet } from '../shared/types'
import { postJson } from './api'
import { useNoteActions } from './notes'

type Failure = { ok: false; error: string; code?: string; errors?: Record<string, string> }

/** Build (or rebuild) the summary, flashcards and quiz for a note. */
export function useBuildStudy() {
  const { save } = useNoteActions()
  const [building, setBuilding] = useState(false)

  const build = async (note: Note): Promise<{ ok: true; study: StudySet } | Failure> => {
    setBuilding(true)
    const res = await postJson<{ study: StudySet }>('/api/study', { title: note.title, subject: note.subject, body: note.body })
    setBuilding(false)
    if (!res.ok) return res
    save({ ...note, study: res.data.study, updatedAt: new Date().toISOString() })
    return { ok: true, study: res.data.study }
  }

  return { building, build }
}

/** Read photos of notes into text (Gemini vision, server-side). */
export function scanPhotos(images: NoteImage[]) {
  return postJson<{ scan: ScanResult }>('/api/scan', {
    images: images.map((img) => ({ name: img.name, dataUrl: img.dataUrl })),
  })
}
