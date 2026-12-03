/*
  A thin Groq client. Groq serves an OpenAI-compatible chat completions
  endpoint, so one function covers vision (photo reading) and text (study
  packs, the tutor). The key stays in the Worker: the browser never sees it.

  Models are configurable because Groq's lineup moves. Set GROQ_MODEL (text)
  and GROQ_VISION_MODEL (image input) in .env to override the defaults.
*/

export type AiEnv = { GROQ_API_KEY?: string; GROQ_MODEL?: string; GROQ_VISION_MODEL?: string }

export const DEFAULT_MODEL = 'qwen/qwen3.8-27b'
const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions'

export class AiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: string = 'ai-error',
  ) {
    super(message)
  }
}

type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }
export type Msg = { role: 'system' | 'user' | 'assistant'; content: string | Part[] }

export function hasKey(env: AiEnv) {
  return typeof env.GROQ_API_KEY === 'string' && env.GROQ_API_KEY.trim().length > 8
}

export function textModel(env: AiEnv) {
  return env.GROQ_MODEL?.trim() || DEFAULT_MODEL
}

export function visionModel(env: AiEnv) {
  return env.GROQ_VISION_MODEL?.trim() || textModel(env)
}

type CompleteOptions = { messages: Msg[]; model?: string; json?: boolean; maxTokens?: number; temperature?: number }

/** One completion. Throws AiError with a message written for a student. */
export async function complete(env: AiEnv, opts: CompleteOptions): Promise<string> {
  if (!hasKey(env)) {
    throw new AiError(
      503,
      'No AI key is set yet. Add GROQ_API_KEY to this project’s .env file, restart the dev server and try again.',
      'no-key',
    )
  }
  const model = opts.model ?? textModel(env)
  let res: Response
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.GROQ_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: opts.messages,
        temperature: opts.temperature ?? 0.3,
        max_completion_tokens: opts.maxTokens ?? 1600,
        ...(opts.json ? { response_format: { type: 'json_object' } } : {}),
      }),
      signal: AbortSignal.timeout(45_000),
    })
  } catch {
    throw new AiError(504, 'The AI service did not answer in time. Check your connection and try again.', 'timeout')
  }

  const data = (await res.json().catch(() => null)) as
    | { choices?: { message?: { content?: string } }[]; error?: { message?: string } }
    | null

  if (!res.ok) {
    const detail = data?.error?.message?.slice(0, 200)
    if (res.status === 401 || res.status === 403) {
      throw new AiError(502, 'Groq rejected the API key. Check GROQ_API_KEY in .env and restart the dev server.', 'bad-key')
    }
    if (res.status === 404) {
      throw new AiError(
        502,
        `The model “${model}” is not available on your Groq key. Set GROQ_MODEL (and GROQ_VISION_MODEL) in .env to a model your account can use.`,
        'no-model',
      )
    }
    if (res.status === 413) throw new AiError(413, 'Those photos are too large for one request. Try fewer or smaller photos.', 'too-large')
    if (res.status === 429) throw new AiError(429, 'Groq’s rate limit was reached. Wait a minute and try again.', 'rate-limit')
    throw new AiError(502, detail ? `The AI service said: ${detail}` : 'The AI service could not complete that request.', 'upstream')
  }

  const text = data?.choices?.[0]?.message?.content
  if (typeof text !== 'string' || !text.trim()) {
    throw new AiError(502, 'The model sent back an empty answer. Try again.', 'empty')
  }
  return text
}

/** Models sometimes wrap JSON in prose or fences; keep the object only. */
export function parseJson(raw: string): unknown {
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  const body = start >= 0 && end > start ? raw.slice(start, end + 1) : raw
  try {
    return JSON.parse(body)
  } catch {
    throw new AiError(502, 'The model returned something unreadable. Try again.', 'bad-json')
  }
}
