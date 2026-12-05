import { Hono } from 'hono'

import { validatePhotos, validateQuestion, validateStudyInput } from '../shared/validate'
import { buildStudySet, scanPhotos, tutorReply } from './ai'
import type { ChatTurn } from './ai'
import { AiError } from './types'
import type { AiEnv } from './types'
import { aiStatus } from './providers'
import { injectSeo } from './seo'

/*
  The Worker in front of the site. Notes live in the browser (localStorage);
  these routes only hold the AI provider keys and the prompts, so the keys
  never reach the page. Every route validates its input with the same rules the
  browser uses (src/shared/validate.ts).
*/
type Env = AiEnv & { ASSETS: Fetcher }

const app = new Hono<{ Bindings: Env }>()

const invalidJson = { error: 'Send a JSON object.' }

async function body<T>(c: { req: { json: <J>() => Promise<J> } }): Promise<Partial<T> | null> {
  try {
    const v = await c.req.json<unknown>()
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Partial<T>) : null
  } catch {
    return null
  }
}

type Status = 400 | 404 | 413 | 422 | 429 | 500 | 502 | 503 | 504

function failed(c: { json: (b: unknown, s: Status) => Response }, err: unknown) {
  if (err instanceof AiError) return c.json({ error: err.message, code: err.code }, err.status as Status)
  return c.json({ error: 'Something went wrong on the server. Try again in a moment.', code: 'server' }, 500)
}

app.get('/api/health', (c) => c.json(aiStatus(c.env)))

/** Photos of notes in, clean transcript out (Gemini vision). */

app.post('/api/scan', async (c) => {
  const b = await body<{ images: { name: string; dataUrl: string }[] }>(c)
  if (!b) return c.json(invalidJson, 400)
  const problem = validatePhotos(b.images)
  if (problem) return c.json({ error: problem, code: 'invalid' }, 422)

  const images = (b.images ?? []).map((img) => ({ name: String(img.name ?? 'photo'), dataUrl: img.dataUrl }))
  try {
    // Vision models take a handful of images per request, so read in batches of three.
    const chunks: typeof images[] = []
    for (let i = 0; i < images.length; i += 3) chunks.push(images.slice(i, i + 3))
    const pages = []
    for (const chunk of chunks) pages.push(await scanPhotos(c.env, chunk))
    const scan = {
      title: pages[0]?.title ?? 'Scanned notes',
      subject: pages[0]?.subject ?? 'General',
      text: pages.map((p) => p.text).join('\n\n---\n\n'),
    }
    return c.json({ ok: true, scan })
  } catch (err) {
    return failed(c, err)
  }
})

/** One note in, a study pack out: summary, key points, flashcards and a quiz. */
app.post('/api/study', async (c) => {
  const b = await body<{ title: string; subject: string; body: string }>(c)
  if (!b) return c.json(invalidJson, 400)
  const errors = validateStudyInput(b)
  if (Object.keys(errors).length) return c.json({ error: 'That note is not ready yet.', errors, code: 'invalid' }, 422)

  const note = {
    title: String(b.title ?? '').trim(),
    subject: String(b.subject ?? '').trim(),
    body: String(b.body ?? '').trim(),
  }
  try {
    const study = await buildStudySet(c.env, note)
    return c.json({ ok: true, study })
  } catch (err) {
    return failed(c, err)
  }
})

/** The tutor: a question grounded in one note. */
app.post('/api/chat', async (c) => {
  const b = await body<{ note: { title?: string; subject?: string; body?: string }; message: string; history?: ChatTurn[] }>(c)
  if (!b) return c.json(invalidJson, 400)
  const problem = validateQuestion(b.message)
  if (problem) return c.json({ error: problem, code: 'invalid' }, 422)

  const note = {
    title: String(b.note?.title ?? 'Note').trim().slice(0, 120),
    subject: String(b.note?.subject ?? '').trim().slice(0, 40),
    body: String(b.note?.body ?? '').trim(),
  }
  if (note.body.length < 10) {
    return c.json({ error: 'Add some notes first, then ask about them.', code: 'empty-note' }, 422)
  }

  const history: ChatTurn[] = Array.isArray(b.history)
    ? b.history
        .filter((t): t is ChatTurn => !!t && (t.role === 'you' || t.role === 'tutor') && typeof t.text === 'string')
        .map((t) => ({ role: t.role, text: t.text.slice(0, 2000) }))
        .slice(-6)
    : []

  try {
    const reply = await tutorReply(c.env, note, history, String(b.message).trim())
    return c.json({ ok: true, reply: { text: reply } })
  } catch (err) {
    return failed(c, err)
  }
})

app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404))

/*
  Everything else is the static site. HTML gets its per-page SEO tags written
  in here, because every path is served by the same index.html.
*/
app.all('*', async (c) => {
  const res = await c.env.ASSETS.fetch(c.req.raw)
  const type = res.headers.get('content-type') ?? ''
  if (c.req.method !== 'GET' || !type.includes('text/html')) return res

  const html = injectSeo(await res.text(), new URL(c.req.url).pathname)
  const headers = new Headers(res.headers)
  for (const name of ['content-length', 'content-encoding', 'etag', 'last-modified']) headers.delete(name)
  headers.set('cache-control', 'public, max-age=0, must-revalidate')
  return new Response(html, { status: res.status, headers })
})

export default app
