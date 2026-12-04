/*
  The Groq client. Groq serves `openai/gpt-oss-120b` behind an
  OpenAI-compatible chat completions endpoint on a free tier, so study packs and
  the tutor go through here.

  Set GROQ_API_KEY in .env. GROQ_MODEL overrides openai/gpt-oss-120b.

  gpt-oss-120b reads text only: photographs go to Gemini, and
  src/worker/providers.ts never sends an image here.
*/

import { AiError, type AiEnv, type CompleteOptions } from './types'

export const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b'
const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions'

export function hasGroqKey(env: AiEnv) {
  return typeof env.GROQ_API_KEY === 'string' && env.GROQ_API_KEY.trim().length > 8
}

export function groqTextModel(env: AiEnv) {
  return env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL
}

type GroqReply = {
  choices?: { message?: { content?: string }; finish_reason?: string }[]
  error?: { message?: string }
}

/** One Groq completion. Throws AiError with a message written for a student. */
export async function groqComplete(env: AiEnv, opts: CompleteOptions): Promise<string> {
  if (!hasGroqKey(env)) {
    throw new AiError(503, 'No Groq key is set. Add GROQ_API_KEY to this project’s environment and try again.', 'no-key')
  }

  let res: Response
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.GROQ_API_KEY!.trim()}` },
      body: JSON.stringify({
        model: opts.model,
        messages: opts.messages,
        temperature: opts.temperature ?? 0.3,
        // gpt-oss spends part of the budget on its private reasoning before it
        // writes the answer, so leave room on top of what the caller asked for.
        max_completion_tokens: (opts.maxTokens ?? 1600) + 1500,
        ...(opts.json ? { response_format: { type: 'json_object' } } : {}),
      }),
      signal: AbortSignal.timeout(45_000),
    })
  } catch {
    throw new AiError(504, 'Groq did not answer in time.', 'timeout')
  }

  const data = (await res.json().catch(() => null)) as GroqReply | null

  if (!res.ok) {
    const detail = data?.error?.message?.slice(0, 200)
    if (res.status === 401 || res.status === 403) {
      throw new AiError(502, 'Groq rejected the API key. Check GROQ_API_KEY in this project’s environment.', 'bad-key')
    }
    if (res.status === 404) {
      throw new AiError(502, `The model “${opts.model}” is not available on your Groq key.`, 'no-model')
    }
    if (res.status === 413) throw new AiError(413, 'That note is too large for one request. Try a shorter one.', 'too-large')
    if (res.status === 429) throw new AiError(429, 'Groq’s rate limit was reached.', 'rate-limit')
    throw new AiError(502, detail ? `Groq said: ${detail}` : 'Groq could not complete that request.', 'upstream')
  }

  const text = data?.choices?.[0]?.message?.content
  if (typeof text !== 'string' || !text.trim()) {
    const truncated = data?.choices?.[0]?.finish_reason === 'length'
    throw new AiError(
      502,
      truncated ? 'The answer was cut off before it finished. Try again.' : 'Groq sent back an empty answer.',
      'empty',
    )
  }
  return text
}
