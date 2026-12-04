import config from '../config'
import type { AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers'
import type { ModelStatusResponse } from '../../../shared/types'

export const SAMPLE_RATE = 16000
const MAX_SECONDS = 30

// Whisper invents these on silence or noise, mostly from subtitle training data.
const HALLUCINATIONS = [
  /amara/i,
  /sous[- ]titr/i,
  /merci d'avoir regard/i,
  /abonnez[- ]vous/i,
  /^\W*(merci|musique|\.\.\.)\W*$/i,
]

let pipelinePromise: Promise<AutomaticSpeechRecognitionPipeline> | null = null
let status: ModelStatusResponse = { status: 'idle', progress: 0 }
const fileProgress = new Map<string, { loaded: number; total: number }>()

function updateProgress(info: any) {
  if (info.status === 'progress' && info.file && info.total) {
    fileProgress.set(info.file, { loaded: info.loaded, total: info.total })
    let loaded = 0, total = 0
    for (const f of fileProgress.values()) { loaded += f.loaded; total += f.total }
    status = { status: 'loading', progress: total ? Math.round((loaded / total) * 100) : 0 }
  }
}

export function getModelStatus(): ModelStatusResponse {
  return status
}

export function loadModel(): Promise<AutomaticSpeechRecognitionPipeline> {
  if (pipelinePromise) return pipelinePromise
  status = { status: 'loading', progress: 0 }
  fileProgress.clear()

  pipelinePromise = (async () => {
    const { pipeline, env } = await import('@huggingface/transformers')
    env.cacheDir = config.MODEL_CACHE_DIR
    const asr = await pipeline('automatic-speech-recognition', config.WHISPER_MODEL, {
      dtype: { encoder_model: 'fp32', decoder_model_merged: 'q8' },
      progress_callback: updateProgress,
    })
    status = { status: 'ready', progress: 100 }
    return asr as AutomaticSpeechRecognitionPipeline
  })()

  pipelinePromise.catch((err: Error) => {
    status = { status: 'error', progress: 0, error: err.message }
    pipelinePromise = null
  })

  return pipelinePromise
}

export function isSilent(audio: Float32Array): boolean {
  if (audio.length < SAMPLE_RATE * 0.3) return true
  let peak = 0
  for (let i = 0; i < audio.length; i++) peak = Math.max(peak, Math.abs(audio[i]))
  return peak < 0.02
}

export async function transcribe(audio: Float32Array): Promise<string> {
  if (isSilent(audio)) return ''
  const clipped = audio.length > SAMPLE_RATE * MAX_SECONDS ? audio.subarray(0, SAMPLE_RATE * MAX_SECONDS) : audio
  const asr = await loadModel()
  const result = await asr(clipped, { language: 'french', task: 'transcribe' })
  const text = (Array.isArray(result) ? result[0].text : result.text).trim()
  return HALLUCINATIONS.some(re => re.test(text)) ? '' : text
}
