// Loads the marking model in the background and applies it to written answers.
import { useSyncExternalStore } from 'react'
import { decide, guard } from './judge'
import type { Row } from './match'

type Status = { state: 'off' | 'loading' | 'ready'; mb: number; error?: string }
let status: Status = { state: 'off', mb: 0 }
const listeners = new Set<() => void>()
const setStatus = (s: Status) => { status = s; listeners.forEach((f) => f()) }
export const isMeaningLoading = () => status.state === 'loading'
export const useMeaning = () =>
  useSyncExternalStore((f) => { listeners.add(f); return () => void listeners.delete(f) }, () => status)

const KEY = 'archer-smart-marking'
const saved = () => { try { return localStorage.getItem(KEY) } catch { return null } }
const save = (v: string) => { try { localStorage.setItem(KEY, v) } catch { /* storage blocked */ } }
/** The person said "Not now", so the offer moves to Settings. */
export const wasDeclined = () => saved() === 'off'
export const decline = () => { save('off'); setStatus({ ...status }) }

const modelFiles = async () => {
  const store = await caches.open('transformers-cache')
  return { store, files: (await store.keys()).filter((r) => r.url.includes('MiniLM')) }
}

/** Never downloads by itself: only loads a model that is already on this phone. */
export async function resumeMeaning() {
  if (saved() === 'off') return
  try {
    if (saved() === 'on' || (await modelFiles()).files.some((r) => r.url.endsWith('.onnx'))) await installMeaning()
  } catch { /* no offline storage in this browser */ }
}

export async function removeMeaning() {
  save('off')
  fail('Removed')
  const { store, files } = await modelFiles()
  await Promise.all(files.map((r) => store.delete(r)))
}

let worker: Worker | null = null
let bank: number[][] = []
let next = 0
const waiting = new Map<number, { ok: (v: number[][]) => void; fail: (e: Error) => void }>()

function fail(message: string) {
  waiting.forEach((w) => w.fail(new Error(message)))
  waiting.clear()
  worker?.terminate()
  worker = null
  setStatus({ state: 'off', mb: 0 })
}
function call(msg: object): Promise<number[][]> {
  const id = ++next
  return new Promise((ok, no) => {
    waiting.set(id, { ok, fail: no })
    worker!.postMessage({ id, ...msg })
  })
}

export async function installMeaning() {
  if (status.state !== 'off') return
  setStatus({ state: 'loading', mb: 0 })
  try {
    // Offline storage must be running first, or the engine file is not kept.
    if (import.meta.env.PROD && navigator.serviceWorker)
      await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(r, 5000))])
    worker = new Worker(new URL('./judge.worker.ts', import.meta.url), { type: 'module' })
    worker.onerror = () => fail('Marking model stopped')
    worker.onmessage = ({ data }) => {
      if (data.type === 'progress') return setStatus({ state: 'loading', mb: data.mb })
      const w = waiting.get(data.id)
      waiting.delete(data.id)
      if (data.type === 'done') w?.ok(data.vectors)
      else w?.fail(new Error(data.message))
    }
    bank = await call({ type: 'load', engine: new URL('./ort/', document.baseURI).href })
    setStatus({ state: 'ready', mb: 23 })
    save('on')
    navigator.storage?.persist?.().catch(() => {})
  } catch (e) {
    console.warn('Smart marking unavailable', e)
    if ((status as Status).state !== 'loading') return // removed while loading
    fail('Marking model unavailable')
    setStatus({ state: 'off', mb: 0, error: navigator.onLine ? 'The model could not be installed. Try again.' : 'You are offline. Connect once to install the model.' })
  }
}

const FINAL = /^(Wrong action|Different item|Flap speeds swapped|Right item, wrong place)/

/** Lets the model turn misses into passes. Falls back to the key-word marks if it is not ready. */
export async function reviewRows(rows: Row[]): Promise<Row[]> {
  if (status.state !== 'ready') return rows
  const open = rows.filter((r) => r.verdict !== 'correct' && !FINAL.test(r.note) && guard(r.given, r.expected))
  if (!open.length) return rows
  try {
    const vectors = await Promise.race([
      call({ type: 'embed', texts: open.map((r) => r.given.toLowerCase()) }),
      new Promise<never>((_, no) => setTimeout(() => no(new Error('timeout')), 6000)),
    ])
    const passed = new Set(open.filter((r, i) => decide(vectors[i], r.expected, bank).ok))
    return rows.map((r) => (passed.has(r)
      ? { ...r, verdict: 'correct', score: 1, byMeaning: true, aiAsked: true, note: 'Accepted by meaning, so compare it with the card' }
      : open.includes(r) ? { ...r, aiAsked: true } : r))
  } catch {
    return rows
  }
}
