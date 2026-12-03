import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'

/*
  localStorage with a namespace, JSON and graceful failure (private windows,
  blocked storage, a full quota). Everything the app remembers goes through
  here. An in-memory copy is the source of truth while the page is open, so the
  app still works when storage is unavailable; every hook reading a key
  re-renders when any component writes it.

  A failed write is NOT silent: the value stays in memory (so the student does
  not lose the sentence they just typed), the failure is published to the UI
  through useStorageFailure(), and retryPersist() tries the whole in-memory
  copy again once space is freed.
*/
// The prefix predates the StudyFold name. Keeping it means notes saved by an
// earlier version are still found instead of being orphaned by the rename.
const NS = 'cramly:'
const EVENT = 'studyfold:store'
const STATUS_EVENT = 'studyfold:storage-status'
const mem = new Map<string, unknown>()

type Reason = 'quota' | 'unavailable'
export type StorageFailure = { reason: Reason; at: number } | null

let failure: StorageFailure = null
let lastReason: Reason = 'quota'
/** Keys whose newest value is only in memory: a write for them was refused. */
const unsaved = new Set<string>()

function classify(error: unknown): { reason: Reason; at: number } {
  const name = typeof error === 'object' && error !== null && 'name' in error ? String((error as { name?: unknown }).name) : ''
  const code = typeof error === 'object' && error !== null && 'code' in error ? Number((error as { code?: unknown }).code) : 0
  const quota = name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || code === 22
  return { reason: quota ? 'quota' : 'unavailable', at: Date.now() }
}

/** Publish only when the kind of failure changes, so keystrokes do not thrash React. */
function setFailure(next: StorageFailure) {
  if ((failure?.reason ?? null) === (next?.reason ?? null)) return
  failure = next
  window.dispatchEvent(new CustomEvent(STATUS_EVENT))
}

/** This key is on disk again. The banner only clears when nothing is unsaved. */
function markSaved(key: string) {
  unsaved.delete(key)
  if (unsaved.size === 0) setFailure(null)
}

function markUnsaved(key: string, error: unknown) {
  unsaved.add(key)
  const next = classify(error)
  lastReason = next.reason
  setFailure(next)
}

function storageFailure() {
  return failure
}

function subscribeStatus(cb: () => void) {
  window.addEventListener(STATUS_EVENT, cb)
  return () => window.removeEventListener(STATUS_EVENT, cb)
}

/** The current persistence problem, or null when every write has landed. */
export function useStorageFailure() {
  return useSyncExternalStore(subscribeStatus, storageFailure, storageFailure)
}

export function readStore<T>(key: string, fallback: T): T {
  if (mem.has(key)) return mem.get(key) as T
  try {
    const raw = window.localStorage.getItem(NS + key)
    if (raw === null) return fallback
    const v = JSON.parse(raw) as T
    mem.set(key, v)
    return v
  } catch {
    return fallback
  }
}

/**
 * Persist one key. Returns false when the browser refused it — the value is
 * still in memory, so the UI keeps showing the edit, and the failure is
 * available through useStorageFailure().
 */
export function writeStore<T>(key: string, value: T): boolean {
  if (value === undefined) mem.delete(key)
  else mem.set(key, value)

  let persisted = true
  try {
    if (value === undefined) window.localStorage.removeItem(NS + key)
    else window.localStorage.setItem(NS + key, JSON.stringify(value))
    markSaved(key)
  } catch (error) {
    persisted = false
    markUnsaved(key, error)
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: key }))
  return persisted
}

/** Try to save the whole in-memory copy again, e.g. after removing photos. */
export function retryPersist(): boolean {
  let saved = true
  for (const [key, value] of mem) {
    if (value === undefined) continue
    try {
      window.localStorage.setItem(NS + key, JSON.stringify(value))
      unsaved.delete(key)
    } catch (error) {
      const next = classify(error)
      unsaved.add(key)
      lastReason = next.reason
      saved = false
    }
  }
  if (saved) setFailure(null)
  else setFailure({ reason: lastReason, at: Date.now() })
  return saved
}

/** useState that persists to localStorage and stays in sync between components. */
export function useStored<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => readStore(key, fallback))
  useEffect(() => {
    const sync = (e: Event) => {
      if (e.type === 'storage') {
        if ((e as StorageEvent).key !== NS + key) return
        mem.delete(key)
      } else if ((e as CustomEvent).detail !== key) return
      setValue(readStore(key, fallback))
    }
    window.addEventListener(EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [key])
  // Writes happen outside React's updater functions: read the latest value,
  // compute, persist, then notify every subscriber (this one included).
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      const prev = readStore(key, fallback)
      const v = typeof next === 'function' ? (next as (p: T) => T)(prev) : next
      writeStore(key, v)
    },
    [key],
  )
  return [value, set] as const
}
