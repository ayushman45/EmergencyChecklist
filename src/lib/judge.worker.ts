import { env, pipeline, type FeatureExtractionPipeline } from '@huggingface/transformers'
import { BANK } from './judge'

let model: FeatureExtractionPipeline
const embed = async (texts: string[]): Promise<number[][]> =>
  (await model(texts, { pooling: 'mean', normalize: true })).tolist()

self.onmessage = async (e: MessageEvent) => {
  const { id, type, engine, texts } = e.data
  try {
    if (type === 'load') {
      env.allowLocalModels = false
      const wasm = env.backends.onnx.wasm!
      wasm.wasmPaths = { mjs: engine + 'ort-wasm-simd-threaded.mjs', wasm: engine + 'ort-wasm-simd-threaded.wasm' }
      wasm.numThreads = 1
      model = (await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
        device: 'wasm', dtype: 'q8',
        progress_callback: (p: any) => {
          if (p.status === 'progress' && p.total > 1e6) self.postMessage({ type: 'progress', mb: p.loaded / 1e6 })
        },
      })) as FeatureExtractionPipeline
      const bank: number[][] = []
      for (let i = 0; i < BANK.length; i += 16) bank.push(...(await embed(BANK.slice(i, i + 16))))
      self.postMessage({ id, type: 'done', vectors: bank })
    } else {
      // One at a time: padding a batch shifts the small model's scores slightly.
      const vectors: number[][] = []
      for (const t of texts) vectors.push((await embed([t]))[0])
      self.postMessage({ id, type: 'done', vectors })
    }
  } catch (err) {
    self.postMessage({ id, type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}
