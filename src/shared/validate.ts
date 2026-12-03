/*
  Input rules shared by the browser and the Worker, so the message the page
  shows is exactly what the server would answer.
*/

export type Errors = Record<string, string>

export const MAX_PHOTOS = 6
export const MAX_IMAGE_CHARS = 3_500_000
export const MAX_BODY = 60_000
export const MAX_TITLE = 120
export const MAX_SUBJECT = 40

const DATA_URL = /^data:image\/(png|jpe?g|webp);base64,/i

export function validateTitle(v: unknown): string | null {
  const s = typeof v === 'string' ? v.trim() : ''
  if (!s) return 'Give this note a title.'
  if (s.length > MAX_TITLE) return `Keep titles under ${MAX_TITLE} characters.`
  return null
}

export function validateBody(v: unknown): string | null {
  const s = typeof v === 'string' ? v.trim() : ''
  if (s.length < 20) return 'Write a little more before building a study pack.'
  if (s.length > MAX_BODY) return 'That note is too long. Split it into two notes.'
  return null
}

export type PhotoPayload = { name: string; dataUrl: string }

/** Photos sent for OCR: 1 to 6 small base64 images. */
export function validatePhotos(v: unknown): string | null {
  if (!Array.isArray(v) || v.length === 0) return 'Add at least one photo.'
  if (v.length > MAX_PHOTOS) return `Add up to ${MAX_PHOTOS} photos at a time.`
  for (const item of v) {
    if (!item || typeof item !== 'object') return 'Those photos could not be read.'
    const dataUrl = (item as { dataUrl?: unknown }).dataUrl
    if (typeof dataUrl !== 'string' || !DATA_URL.test(dataUrl)) return 'Photos must be PNG, JPG or WebP images.'
    if (dataUrl.length > MAX_IMAGE_CHARS) return 'One of those photos is too large. Try a smaller picture.'
  }
  return null
}

export function validateQuestion(v: unknown): string | null {
  const s = typeof v === 'string' ? v.trim() : ''
  if (!s) return 'Ask a question first.'
  if (s.length > 600) return 'Keep questions under 600 characters.'
  return null
}

export function validateStudyInput(b: { title?: unknown; body?: unknown; subject?: unknown }): Errors {
  const e: Errors = {}
  const body = validateBody(b.body)
  if (body) e.body = body
  const title = validateTitle(b.title)
  if (title) e.title = title
  if (typeof b.subject === 'string' && b.subject.length > MAX_SUBJECT) e.subject = `Keep subjects under ${MAX_SUBJECT} characters.`
  return e
}
