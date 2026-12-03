/*
  Shapes shared by the browser and the Worker: a note, the study pack built
  from it, and the parts of a printed PDF.
*/

/** How a note is drawn in lists: a written note or a scanned photo. */
export type DocKind = 'pdf' | 'doc' | 'png'

export type Card = { id: string; front: string; back: string }

export type Question = { id: string; prompt: string; options: string[]; answer: number; why: string }

export type StudySet = {
  summary: string
  keyPoints: string[]
  cards: Card[]
  quiz: Question[]
  builtAt: string
  model: string
}

export type NoteImage = { id: string; name: string; dataUrl: string; width: number; height: number }

export type Note = {
  id: string
  title: string
  subject: string
  body: string
  images: NoteImage[]
  study: StudySet | null
  createdAt: string
  updatedAt: string
}

/** What the scanner reads out of a photo. */
export type ScanResult = { title: string; subject: string; text: string }

export type PdfParts = { notes: boolean; cards: boolean; quiz: boolean }
