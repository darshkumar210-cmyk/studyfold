/*
  The Modal client. Modal serves gpt-oss-120b behind an OpenAI-compatible chat
  completions endpoint, so study packs and the tutor go through here.

  Set MODAL_BASE_URL to the endpoint URL Modal shows (…modal.run, with /v1
  appended if it is missing) and MODAL_API_KEY to a Modal proxy token
  ("wk-….ws-…"). MODAL_MODEL overrides openai/gpt-oss-120b.

  gpt-oss-120b reads text only: photographs go to Gemini, and
  src/worker/providers.ts never sends an image here.
*/

import { AiError, type AiEnv, type CompleteOptions } from './types'

export const DEFAULT_MODAL_MODEL = 'openai/gpt-oss-120b'

/** `https://x--gpt-oss-120b-serve.modal.run` -> `…/v1/chat/completions`. */
export function modalEndpoint(env: AiEnv) {
  const raw = env.MODAL_BASE_URL?.trim()
  if (!raw || !/^https?:\/\//i.test(raw)) return ''
  const base = raw.replace(/\/+$/, '')
  return `${/\/v1$/i.test(base) ? base : `${base}/v1`}/chat/completions`
}

export function hasModalEndpoint(env: AiEnv) {
  return modalEndpoint(env).length > 0
}

export function modalModel(env: AiEnv) {
  return env.MODAL_MODEL?.trim() || DEFAULT_MODAL_MODEL
}

type ModalReply = {
  choices?: { message?: { content?: string }; finish_reason?: string }[]
  error?: { message?: string }
}

/** One Modal completion. Throws AiError with a message written for a student. */
export async function modalComplete(env: AiEnv, opts: CompleteOptions): Promise<string> {
  const endpoint = modalEndpoint(env)
  if (!endpoint) {
    throw new AiError(
      503,
      'No Modal endpoint is set. Add MODAL_BASE_URL (your gpt-oss-120b endpoint) to this project’s environment and try again.',
      'no-key',
    )
  }

  const key = env.MODAL_API_KEY?.trim()
  let res: Response
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify({
        model: opts.model,
        messages: opts.messages,
        temperature: opts.temperature ?? 0.3,
        // gpt-oss spends part of the budget on its private reasoning before it
        // writes the answer, so leave room on top of what the caller asked for.
        max_tokens: (opts.maxTokens ?? 1600) + 1500,
      }),
      // A scaled-to-zero endpoint has to load the model first, so be patient.
      signal: AbortSignal.timeout(60_000),
    })
  } catch {
    throw new AiError(504, 'Modal did not answer in time. Try again in a moment.', 'timeout')
  }

  const data = (await res.json().catch(() => null)) as ModalReply | null

  if (!res.ok) {
    const detail = data?.error?.message?.slice(0, 200)
    if (res.status === 401 || res.status === 403) {
      throw new AiError(502, 'Modal rejected the API key. Check MODAL_API_KEY in this project’s environment.', 'bad-key')
    }
    if (res.status === 404) {
      throw new AiError(502, `The model “${opts.model}” is not served by this Modal endpoint.`, 'no-model')
    }
    if (res.status === 413) throw new AiError(413, 'That note is too large for one request. Try a shorter one.', 'too-large')
    if (res.status === 429) throw new AiError(429, 'The Modal endpoint is at its rate limit.', 'rate-limit')
    throw new AiError(502, detail ? `Modal said: ${detail}` : 'Modal could not complete that request.', 'upstream')
  }

  const text = data?.choices?.[0]?.message?.content
  if (typeof text !== 'string' || !text.trim()) {
    const truncated = data?.choices?.[0]?.finish_reason === 'length'
    throw new AiError(
      502,
      truncated ? 'The answer was cut off before it finished. Try again.' : 'Modal sent back an empty answer.',
      'empty',
    )
  }
  return text
}
