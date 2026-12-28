import { env, pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers'

let asr: AutomaticSpeechRecognitionPipeline | null = null
let loaded = ''

self.onmessage = async (e: MessageEvent) => {
  const { id, type, model, audio, engine } = e.data
  try {
    if (type === 'load' && loaded !== model) {
      env.allowLocalModels = false
      const wasm = env.backends.onnx.wasm!
      wasm.wasmPaths = { mjs: engine + 'ort-wasm-simd-threaded.mjs', wasm: engine + 'ort-wasm-simd-threaded.wasm' }
      wasm.numThreads = self.crossOriginIsolated ? undefined : 1
      await asr?.dispose()
      const files: Record<string, { loaded: number; total: number }> = {}
      asr = (await pipeline('automatic-speech-recognition', model, {
        device: 'wasm', dtype: 'q8',
        progress_callback: (p: any) => {
          if (p.status !== 'progress' || !p.total) return
          files[p.file] = { loaded: p.loaded, total: p.total }
          const all = Object.values(files)
          self.postMessage({ id, type: 'progress', bytes: all.reduce((n, f) => n + f.loaded, 0) })
        },
      })) as AutomaticSpeechRecognitionPipeline
      loaded = model
    }
    if (type === 'transcribe') {
      if (!asr) throw new Error('Voice model is not loaded')
      const long = audio.length > 29 * 16000
      const out: any = await asr(audio, long ? { chunk_length_s: 29, stride_length_s: 4 } : {})
      self.postMessage({ id, type: 'done', text: (Array.isArray(out) ? out[0] : out).text })
      return
    }
    self.postMessage({ id, type: 'done' })
  } catch (err) {
    self.postMessage({ id, type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}
