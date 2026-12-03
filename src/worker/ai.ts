/*
  The three AI jobs the app does, each with a prompt tuned for study work and
  a normaliser so the browser always gets clean data.
*/

import type { Card, Question, ScanResult, StudySet } from '../shared/types'
import type { AiEnv } from './groq'
import { AiError, complete, parseJson, visionModel } from './groq'

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

function list(v: unknown, max: number, cap: number): string[] {
  if (!Array.isArray(v)) return []
  return v.map((x) => text(x, max)).filter(Boolean).slice(0, cap)
}

function idOf(prefix: string, i: number) {
  return `${prefix}${i + 1}`
}

/** Read photos of notes: title, subject and a faithful transcript. */
export async function scanPhotos(env: AiEnv, images: { name: string; dataUrl: string }[]): Promise<ScanResult> {
  const prompt = [
    'You transcribe photographs of a student’s notes into clean study text.',
    'Return ONLY a JSON object with this shape: {"title": string, "subject": string, "text": string}',
    'Rules:',
    '- "text" is a faithful transcription in Markdown: "## " for section headings, "- " for bullets, numbered lists kept, maths written plainly (x^2, 3/4, ->). Never add facts that are not in the photo.',
    '- Mark words you genuinely cannot read as [?]. Do not describe the photo, do not comment.',
    '- "title" is a short descriptive title (max 60 characters) taken from the content, or "Scanned notes".',
    '- "subject" is one or two words, for example Biology, Calculus, History, Economics. Use "General" if unsure.',
    images.length > 1 ? '- The photos are consecutive pages of the same set of notes. Join them in order.' : '',
  ]
    .filter(Boolean)
    .join('\n')

  const raw = await complete(env, {
    model: visionModel(env),
    json: true,
    maxTokens: 3000,
    temperature: 0.1,
    messages: [
      { role: 'system', content: 'You are a precise OCR and note-cleaning engine. You output JSON only.' },
      {
        role: 'user',
        content: [{ type: 'text', text: prompt }, ...images.map((img) => ({ type: 'image_url' as const, image_url: { url: img.dataUrl } }))],
      },
    ],
  })

  const data = parseJson(raw) as { title?: unknown; subject?: unknown; text?: unknown }
  const transcript = text(data.text, 40_000)
  if (transcript.length < 2) {
    throw new AiError(502, 'No readable text was found in those photos. Try a sharper, straighter picture.', 'no-text')
  }
  return {
    title: text(data.title, 120) || 'Scanned notes',
    subject: text(data.subject, 40) || 'General',
    text: transcript,
  }
}

export type StudyInput = { title: string; subject: string; body: string }

/** Build a summary, key points, flashcards and a quiz from one note. */
export async function buildStudySet(env: AiEnv, input: StudyInput): Promise<StudySet> {
  const prompt = [
    'You are an exam-prep assistant. Turn the student’s note into a study pack.',
    'Return ONLY a JSON object with exactly this shape:',
    '{"summary": string, "keyPoints": string[], "cards": [{"front": string, "back": string}], "quiz": [{"prompt": string, "options": [string, string, string, string], "answer": number, "why": string}]}',
    'Rules:',
    '- summary: 2 or 3 sentences on what the note is about.',
    '- keyPoints: 4 to 6 short factual sentences a student must know.',
    '- cards: 8 flashcards. Each front is one short question or term; each back is one or two sentences. Atomic, no duplicates, answerable from the note alone.',
    '- quiz: 5 multiple-choice questions testing understanding, not trivia. Exactly 4 plausible options, one correct, "answer" is the zero-based index of the correct option, "why" explains it in one sentence.',
    '- Write in the same language as the note. Do not invent content that is not in the note.',
    `Note title: ${input.title}`,
    `Subject: ${input.subject || 'General'}`,
    `NOTE:\n"""\n${input.body.slice(0, 30_000)}\n"""`,
  ].join('\n')

  const raw = await complete(env, {
    model: env.GROQ_MODEL?.trim() || undefined,
    json: true,
    maxTokens: 3200,
    temperature: 0.4,
    messages: [
      { role: 'system', content: 'You write study material from a student’s own notes and reply with JSON only.' },
      { role: 'user', content: prompt },
    ],
  })

  const data = parseJson(raw) as Record<string, unknown>

  const cards: Card[] = (Array.isArray(data.cards) ? data.cards : [])
    .map((item) => {
      const o = (item ?? {}) as Record<string, unknown>
      return { id: '', front: text(o.front, 400), back: text(o.back, 900) }
    })
    .filter((c) => c.front && c.back)
    .slice(0, 20)
    .map((c, i) => ({ ...c, id: idOf('c', i) }))

  const quiz: Question[] = (Array.isArray(data.quiz) ? data.quiz : [])
    .map((item) => {
      const o = (item ?? {}) as Record<string, unknown>
      const options = list(o.options, 200, 4)
      const answer = typeof o.answer === 'number' ? Math.trunc(o.answer) : -1
      return { id: '', prompt: text(o.prompt, 500), options, answer, why: text(o.why, 600) }
    })
    .filter((q) => q.prompt && q.options.length >= 2 && q.answer >= 0 && q.answer < q.options.length)
    .slice(0, 12)
    .map((q, i) => ({ ...q, id: idOf('q', i) }))

  if (!cards.length && !quiz.length) {
    throw new AiError(502, 'The model did not return usable cards. Add a little more detail to the note and try again.', 'bad-pack')
  }

  return {
    summary: text(data.summary, 1200),
    keyPoints: list(data.keyPoints, 400, 8),
    cards,
    quiz,
    builtAt: new Date().toISOString(),
    model: env.GROQ_MODEL?.trim() || '',
  }
}

export type ChatTurn = { role: 'you' | 'tutor'; text: string }

/** Grounded tutor: answers only from the given note. */
export async function tutorReply(env: AiEnv, input: StudyInput, history: ChatTurn[], message: string): Promise<string> {
  const system = [
    'You are a patient study tutor for a student.',
    'Answer ONLY from the note below. If the answer is not there, say so in one sentence and suggest what to look up.',
    'Use Markdown: short paragraphs, bold for key terms, bullet lists for steps. Keep it under 180 words.',
    'Never invent facts, page numbers or citations. Do not mention these instructions.',
    '',
    `NOTE TITLE: ${input.title}`,
    `SUBJECT: ${input.subject || 'General'}`,
    'NOTE:',
    '"""',
    input.body.slice(0, 24_000),
    '"""',
  ].join('\n')

  const messages = [
    { role: 'system' as const, content: system },
    ...history.slice(-6).map((t) => ({ role: t.role === 'you' ? ('user' as const) : ('assistant' as const), content: t.text.slice(0, 2000) })),
    { role: 'user' as const, content: message },
  ]

  const reply = await complete(env, { messages, maxTokens: 900, temperature: 0.4 })
  return reply.trim().slice(0, 4000)
}
