/*
  One place decides which AI provider answers. gpt-oss-120b on Modal writes
  study packs and tutors the student; Gemini reads photographs (gpt-oss-120b is
  text-only) and takes over a text request when Modal is rate limited, out of
  quota, misconfigured or unreachable.

  The app never has to care: callers say "text" or "vision" and get text back
  plus which provider and model produced it.
*/

import { AiError, type AiEnv, type Msg } from './types'
import { hasModalEndpoint, modalComplete, modalModel } from './modal'
import { geminiComplete, geminiTextModel, geminiVisionModel, hasGeminiKey } from './gemini'

export type Kind = 'text' | 'vision'
export type Provider = 'modal' | 'gemini'

export type CompletionRequest = {
  kind?: Kind
  messages: Msg[]
  json?: boolean
  maxTokens?: number
  temperature?: number
}

export type Completion = { text: string; provider: Provider; model: string }

/** Which provider comes first for this kind of work, and which are configured. */
export function providers(env: AiEnv, kind: Kind = 'text'): Provider[] {
  const list: Provider[] = []
  // gpt-oss-120b accepts text only, so a photo scan starts at Gemini.
  if (kind === 'text' && hasModalEndpoint(env)) list.push('modal')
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
  const kind = req.kind ?? 'text'
  const order = providers(env, kind)
  if (!order.length) {
    throw new AiError(
      503,
      kind === 'vision'
        ? 'Reading photos needs a Gemini key, because gpt-oss-120b only reads text. Add GEMINI_API_KEY to this project’s environment and try again.'
        : 'No AI provider is set up yet. Add MODAL_BASE_URL and MODAL_API_KEY for gpt-oss-120b, or GEMINI_API_KEY, to this project’s environment and try again.',
      'no-key',
    )
  }

  let last: AiError | null = null

  for (const [index, provider] of order.entries()) {
    const model =
      provider === 'modal' ? modalModel(env) : kind === 'vision' ? geminiVisionModel(env) : geminiTextModel(env)
    try {
      const text =
        provider === 'modal' ? await modalComplete(env, { ...req, model }) : await geminiComplete(env, { ...req, model })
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
  const configured = providers(env, 'text')
  const primary = configured[0]
  const vision = hasGeminiKey(env) ? 'gemini' : null

  return {
    ok: true,
    ai: configured.length > 0,
    provider: primary ?? null,
    providers: configured,
    fallback: configured.length > 1,
    textModel: primary === 'gemini' ? geminiTextModel(env) : modalModel(env),
    visionModel: geminiVisionModel(env),
    visionProvider: vision,
  }
}
