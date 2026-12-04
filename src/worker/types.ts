/*
  The AI types every provider shares: the error the routes turn into a reply,
  the chat message shape, and the environment the Worker reads.

  Providers: gpt-oss-120b on Groq (src/worker/groq.ts) answers study packs and
  the tutor; Gemini (src/worker/gemini.ts) reads photos and takes over when
  Groq is busy. src/worker/providers.ts decides who answers.
*/

export type AiEnv = {
  GROQ_API_KEY?: string
  GROQ_MODEL?: string
  MODAL_BASE_URL?: string
  MODAL_API_KEY?: string
  MODAL_MODEL?: string
  GEMINI_API_KEY?: string
  GEMINI_MODEL?: string
  GEMINI_VISION_MODEL?: string
}

export class AiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: string = 'ai-error',
  ) {
    super(message)
  }
}

export type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }
export type Msg = { role: 'system' | 'user' | 'assistant'; content: string | Part[] }

export type CompleteOptions = {
  messages: Msg[]
  model: string
  json?: boolean
  maxTokens?: number
  temperature?: number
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
