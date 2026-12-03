/*
  One place decides which AI provider answers. Groq is tried first because its
  free tier is fast and its vision models read handwriting well; when Groq is
  rate limited, out of quota, misconfigured or unreachable, the same request is
  retried on Gemini, if a Gemini key is set.

  The app never has to care: callers say "text" or "vision" and get text back
  plus which provider and model produced it.
*/

import {
  AiError,
  groqComplete,
  groqTextModel,
  groqVisionModel,
  hasGroqKey,
  type AiEnv,
  type Msg,
} from './groq'
import { geminiComplete, geminiTextModel, geminiVisionModel, hasGeminiKey } from './gemini'

export type Kind = 'text' | 'vision'
export type Provider = 'groq' | 'gemini'

export type CompletionRequest = {
  kind?: Kind
  messages: Msg[]
  json?: boolean
  maxTokens?: number
  temperature?: number
}

export type Completion = { text: string; provider: Provider; model: string }

/** Which provider comes first, and which are configured at all. */
export function providers(env: AiEnv): Provider[] {
  const list: Provider[] = []
  if (hasGroqKey(env)) list.push('groq')
  if (hasGeminiKey(env)) list.push('gemini')
  return list
}

/**
 * Worth trying the backup? A rate limit, quota, bad key, missing model,
 * timeout or 5xx on one provider says nothing about the other. Input problems
 * (too many photos) would fail the same way twice, so those surface at once.
 */
function worthRetrying(err: AiError) {
  return err.status === 429 || err.status === 502 || err.status === 503 || err.status === 504
}

/** Run one completion, falling back to the next configured provider. */
export async function complete(env: AiEnv, req: CompletionRequest): Promise<Completion> {
  const order = providers(env)
  if (!order.length) {
    throw new AiError(
      503,
      'No AI key is set yet. Add GROQ_API_KEY (recommended) or GEMINI_API_KEY to this project’s .env file, restart the dev server and try again.',
      'no-key',
    )
  }

  const kind = req.kind ?? 'text'
  let last: AiError | null = null

  for (const [index, provider] of order.entries()) {
    const model = provider === 'groq' ? (kind === 'vision' ? groqVisionModel(env) : groqTextModel(env)) : kind === 'vision' ? geminiVisionModel(env) : geminiTextModel(env)
    try {
      const text =
        provider === 'groq'
          ? await groqComplete(env, { ...req, model })
          : await geminiComplete(env, { ...req, model })
      return { text, provider, model }
    } catch (err) {
      last = err instanceof AiError ? err : new AiError(502, 'The AI service could not complete that request.', 'upstream')
      const more = index < order.length - 1
      if (!more || !worthRetrying(last)) throw last
    }
  }

  throw last ?? new AiError(502, 'The AI service could not complete that request.', 'upstream')
}

/** What /api/health reports: is AI usable, on which providers and models. */
export function aiStatus(env: AiEnv) {
  const configured = providers(env)
  const primary = configured[0]
  // With no key set, show the Groq defaults so the app can say what it expects.
  const models =
    primary === 'gemini'
      ? { text: geminiTextModel(env), vision: geminiVisionModel(env) }
      : { text: groqTextModel(env), vision: groqVisionModel(env) }

  return {
    ok: true,
    ai: configured.length > 0,
    provider: primary ?? null,
    providers: configured,
    fallback: configured.length > 1,
    textModel: models.text,
    visionModel: models.vision,
  }
}
