/*
  The Gemini client. Gemini reads photographs of notes (gpt-oss-120b on Modal is
  text-only) and also answers study packs and tutor questions when Modal is out
  of quota or having a bad day. Its generateContent endpoint takes the same chat
  messages, so src/worker/providers.ts can hand either provider the same request.

  Set GEMINI_API_KEY in .env. GEMINI_MODEL (text) and GEMINI_VISION_MODEL
  (images) override the defaults; both fall back to gemini-2.5-flash.
*/

import { AiError, type AiEnv, type CompleteOptions, type Msg, type Part } from './types'

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash'
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models'

export function hasGeminiKey(env: AiEnv) {
  return typeof env.GEMINI_API_KEY === 'string' && env.GEMINI_API_KEY.trim().length > 8
}

export function geminiTextModel(env: AiEnv) {
  return env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL
}

export function geminiVisionModel(env: AiEnv) {
  return env.GEMINI_VISION_MODEL?.trim() || geminiTextModel(env)
}

type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } }

/** `data:image/jpeg;base64,AAAA` -> the inline part Gemini wants. */
function toGeminiPart(part: Part): GeminiPart | null {
  if (part.type === 'text') return { text: part.text }
  const match = /^data:([^;,]+);base64,(.+)$/s.exec(part.image_url.url)
  if (!match) return null
  return { inlineData: { mimeType: match[1], data: match[2] } }
}

function toGeminiParts(content: Msg['content']): GeminiPart[] {
  if (typeof content === 'string') return [{ text: content }]
  return content.map(toGeminiPart).filter((p): p is GeminiPart => p !== null)
}

/** One Gemini completion. Throws AiError with a message written for a student. */
export async function geminiComplete(env: AiEnv, opts: CompleteOptions): Promise<string> {
  if (!hasGeminiKey(env)) {
    throw new AiError(503, 'No Gemini key is set. Add GEMINI_API_KEY to .env and restart the dev server.', 'no-key')
  }

  const system = opts.messages
    .filter((m) => m.role === 'system')
    .map((m) => (typeof m.content === 'string' ? m.content : toGeminiParts(m.content).map((p) => ('text' in p ? p.text : '')).join('\n')))
    .filter(Boolean)
    .join('\n\n')

  const contents = opts.messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: toGeminiParts(m.content) }))
    .filter((c) => c.parts.length > 0)

  if (!contents.length) throw new AiError(500, 'There was nothing to send to the AI service.', 'empty-request')

  const generationConfig: Record<string, unknown> = {
    temperature: opts.temperature ?? 0.3,
    maxOutputTokens: opts.maxTokens ?? 1600,
    ...(opts.json ? { responseMimeType: 'application/json' } : {}),
    // 2.5 models spend output tokens on invisible "thinking"; off for speed and cost.
    ...(/^gemini-2\.5/.test(opts.model) ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
  }

  let res: Response
  try {
    res = await fetch(`${ENDPOINT}/${encodeURIComponent(opts.model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY!.trim() },
      body: JSON.stringify({
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        contents,
        generationConfig,
      }),
      signal: AbortSignal.timeout(45_000),
    })
  } catch {
    throw new AiError(504, 'Gemini did not answer in time.', 'timeout')
  }

  const data = (await res.json().catch(() => null)) as
    | {
        candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[]
        promptFeedback?: { blockReason?: string }
        error?: { message?: string; status?: string }
      }
    | null

  if (!res.ok) {
    const detail = data?.error?.message?.slice(0, 200)
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new AiError(502, 'Gemini rejected the API key. Check GEMINI_API_KEY in .env and restart the dev server.', 'bad-key')
    }
    if (res.status === 404) {
      throw new AiError(502, `The model “${opts.model}” is not available on your Gemini key.`, 'no-model')
    }
    if (res.status === 413) throw new AiError(413, 'Those photos are too large for one request. Try fewer or smaller photos.', 'too-large')
    if (res.status === 429) throw new AiError(429, 'Gemini’s rate limit was reached.', 'rate-limit')
    throw new AiError(502, detail ? `Gemini said: ${detail}` : 'Gemini could not complete that request.', 'upstream')
  }

  const text = (data?.candidates?.[0]?.content?.parts ?? [])
    .map((p) => p.text ?? '')
    .join('')
    .trim()

  if (!text) {
    const blocked = data?.promptFeedback?.blockReason ?? data?.candidates?.[0]?.finishReason
    throw new AiError(
      502,
      blocked === 'SAFETY' ? 'The AI service declined to answer that. Try rephrasing.' : 'Gemini sent back an empty answer.',
      'empty',
    )
  }
  return text
}
