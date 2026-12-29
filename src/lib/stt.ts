// On-device speech to text (Whisper). Audio never leaves the phone.
export const MODELS = [
  { id: 'Xenova/whisper-tiny.en', name: 'Fast', size: 41, hint: 'Best for most phones' },
  { id: 'Xenova/whisper-base.en', name: 'Accurate', size: 77, hint: 'Slower, better with accents' },
] as const

const KEY = 'archer-voice-model'
export const installedModel = () => { try { return localStorage.getItem(KEY) } catch { return null } }

let worker: Worker | null = null
let next = 0
const waiting = new Map<number, { ok: (t: string) => void; fail: (e: Error) => void; progress?: (mb: number) => void }>()

function call(msg: object, progress?: (mb: number) => void, transfer: Transferable[] = []): Promise<string> {
  if (!worker) {
    worker = new Worker(new URL('./stt.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => {
      const w = waiting.get(data.id)
      if (!w) return
      if (data.type === 'progress') return w.progress?.(data.bytes / 1e6)
      waiting.delete(data.id)
      if (data.type === 'done') w.ok(data.text ?? '')
      else w.fail(new Error(data.message))
    }
    worker.onerror = () => {
      waiting.forEach((w) => w.fail(new Error('The voice engine could not start')))
      waiting.clear()
      worker = null
    }
  }
  const id = ++next
  return new Promise((ok, fail) => {
    waiting.set(id, { ok, fail, progress })
    worker!.postMessage({ id, ...msg }, transfer)
  })
}

export async function loadModel(model: string, progress?: (mb: number) => void) {
  // Wait for offline storage, so the engine file is kept on the first install too.
  if (import.meta.env.PROD && navigator.serviceWorker)
    await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(r, 5000))])
  await call({ type: 'load', model, engine: new URL('./ort/', document.baseURI).href }, progress)
  localStorage.setItem(KEY, model)
  navigator.storage?.persist?.().catch(() => {})
}

export async function removeModel() {
  worker?.terminate()
  worker = null
  localStorage.removeItem(KEY)
  // The marking model shares this store and the engine, so remove only the voice files.
  const store = await caches.open('transformers-cache')
  for (const req of await store.keys()) if (req.url.includes('whisper')) await store.delete(req)
}

export async function transcribe(blob: Blob): Promise<string> {
  const ctx = new AudioContext()
  const raw = await ctx.decodeAudioData(await blob.arrayBuffer())
  void ctx.close()
  const off = new OfflineAudioContext(1, Math.ceil(raw.duration * 16000), 16000)
  const src = off.createBufferSource()
  src.buffer = raw
  src.connect(off.destination)
  src.start()
  const audio = (await off.startRendering()).getChannelData(0)
  if (audio.length < 8000) return ''
  // Whisper invents words on silence, so skip recordings with nothing in them.
  let peak = 0
  for (const x of audio) peak = Math.max(peak, Math.abs(x))
  if (peak < 0.01) return ''
  const text = await call({ type: 'transcribe', audio }, undefined, [audio.buffer])
  return text.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').trim()
}
