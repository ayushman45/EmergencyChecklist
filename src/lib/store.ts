// Progress lives on this phone only.
import { useSyncExternalStore } from 'react'

export type Kind = 'arrange' | 'write' | 'speak'
export type MockRun = { kind: Kind; pct: number; count: number; seconds: number; at: number }
type State = { learned: string[]; best: Record<string, Partial<Record<Kind, number>>>; mocks: MockRun[]; exactOrder: boolean }

export const PASS = 80
const KEY = 'archer-drill'
const empty: State = { learned: [], best: {}, mocks: [], exactOrder: false }

function load(): State {
  try { return { ...empty, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return empty }
}
let state = load()
const listeners = new Set<() => void>()
function set(next: State) {
  state = next
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* storage full or blocked */ }
  listeners.forEach((f) => f())
}
export const useStore = () =>
  useSyncExternalStore((f) => { listeners.add(f); return () => void listeners.delete(f) }, () => state)

export const markLearned = (id: string) => {
  if (!state.learned.includes(id)) set({ ...state, learned: [...state.learned, id] })
}
export const saveScore = (id: string, kind: Kind, pct: number) => {
  const old = state.best[id] ?? {}
  if ((old[kind] ?? -1) < pct) set({ ...state, best: { ...state.best, [id]: { ...old, [kind]: pct } } })
}
export const setExactOrder = (exactOrder: boolean) => set({ ...state, exactOrder })
export const saveMock = (run: MockRun) => set({ ...state, mocks: [run, ...state.mocks].slice(0, 20) })
export const isDone = (s: State, id: string) =>
  (s.best[id]?.arrange ?? 0) >= PASS && (s.best[id]?.write ?? 0) >= PASS
