/*
  The Gemini client. Gemini reads photographs of notes (gpt-oss-120b on Groq is
  text-only) and also answers study packs and tutor questions when Groq is out
  of quota or having a bad day. Its generateContent endpoint takes the same chat
  messages, so src/worker/providers.ts can hand either provider the same request.

  Set GEMINI_API_KEY in .env. GEMINI_MODEL (text) and GEMINI_VISION_MODEL
  (images) override the defaults; both fall back to gemini-2.5-flash.
  One key works for every model, but not every project has every model, so if
  Gemini answers 404 for the configured one we ask the key which models it does
  have and use the best one there before giving up.
*/

import { AiError, type AiEnv, type CompleteOptions, type Msg, type Part } from './types'

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash'
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models'

/** Tried in order when the configured model is not on the key. */
const FALLBACK_MODELS = ['gemini-2.0-flash', 'gemini-2.5-flash-lite', 'gemini-flash-latest', 'gemini-1.5-flash']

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

/** Every model name this key can call generateContent on. */
async function listModels(env: AiEnv): Promise<string[]> {
  try {
    const res = await fetch(`${ENDPOINT}?pageSize=200`, {
      headers: { 'x-goog-api-key': env.GEMINI_API_KEY!.trim() },
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) return []
    const data = (await res.json().catch(() => null)) as
      | { models?: { name?: string; supportedGenerationMethods?: string[] }[] }
      | null
    return (data?.models ?? [])
      .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
      .map((m) => String(m.name ?? '').replace(/^models\//, ''))
      .filter(Boolean)
  } catch {
    return []
  }
}

/** Models this key really has that we have not tried yet, flash models first. */
async function discoverModels(env: AiEnv, tried: string[]): Promise<string[]> {
  const available = (await listModels(env)).filter((m) => !tried.includes(m))
  if (!available.length) return []
  const usable = available.filter((m) => !/embedding|aqa|imagen|veo|tts/.test(m))
  const pool = usable.length ? usable : available
  return [...pool.filter((m) => /flash/.test(m)), ...pool.filter((m) => !/flash/.test(m))]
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

  const body = (model: string) => {
    const generationConfig: Record<string, unknown> = {
      temperature: opts.temperature ?? 0.3,
      maxOutputTokens: opts.maxTokens ?? 1600,
      ...(opts.json ? { responseMimeType: 'application/json' } : {}),
    }
    // 2.5 models spend output tokens on invisible "thinking"; off for speed and cost.
    if (/^gemini-2\.5/.test(model)) generationConfig.thinkingConfig = { thinkingBudget: 0 }
    return JSON.stringify({
      ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
      contents,
      generationConfig,
    })
  }

  const tried: string[] = []
  const ask = async (model: string) => {
    tried.push(model)
    try {
      return await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY!.trim() },
        body: body(model),
        signal: AbortSignal.timeout(45_000),
      })
    } catch {
      throw new AiError(504, 'Gemini did not answer in time.', 'timeout')
    }
  }

  // The key is the same for every model, but a project may not have the one we
  // asked for (404) and a model can be overloaded for a moment (503). Walk the
  // known-good list, then ask the key which models it really has, and stop at
  // the first model that answers anything else.
  const queue = [opts.model, ...FALLBACK_MODELS]
  let discovered = false
  let res: Response | null = null
  while (tried.length < 8) {
    const model = queue.shift()
    if (!model) {
      if (discovered) break
      discovered = true
      queue.push(...(await discoverModels(env, tried)).slice(0, 4))
      continue
    }
    if (tried.includes(model)) continue
    res = await ask(model)
    if (res.status !== 404 && res.status !== 503) break
  }

  if (!res) throw new AiError(502, 'No Gemini model answered. Check GEMINI_API_KEY in .env.', 'no-key')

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
      throw new AiError(
        502,
        `None of these Gemini models are on your key: ${tried.join(', ')}. Add GEMINI_MODEL with a model your key can use.`,
        'no-model',
      )
    }
    if (res.status === 503) throw new AiError(503, 'Gemini is busy right now. Try that again in a minute.', 'overloaded')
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
