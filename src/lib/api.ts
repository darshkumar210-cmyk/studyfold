/** JSON helpers for the Worker routes. They resolve, and never throw. */

export type Result<T> = { ok: true; data: T } | { ok: false; error: string; code?: string; errors?: Record<string, string> }

async function read<T>(res: Response): Promise<Result<T>> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string; code?: string; errors?: Record<string, string> }
  if (!res.ok) return { ok: false, error: data.error ?? 'Something went wrong. Try again.', code: data.code, errors: data.errors }
  return { ok: true, data }
}

export async function postJson<T = Record<string, unknown>>(url: string, payload: unknown): Promise<Result<T>> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    })
    return await read<T>(res)
  } catch {
    return { ok: false, error: 'You appear to be offline. Check your connection and try again.', code: 'offline' }
  }
}

export async function getJson<T = Record<string, unknown>>(url: string): Promise<Result<T>> {
  try {
    return await read<T>(await fetch(url, { headers: { accept: 'application/json' } }))
  } catch {
    return { ok: false, error: 'You appear to be offline.', code: 'offline' }
  }
}
