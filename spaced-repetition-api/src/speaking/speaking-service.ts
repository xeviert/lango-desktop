import fs from 'fs'
import config from '../config'
import { readData, writeData } from '../data-file'
import { gradeAttempt } from './speech-match'
import { transcribe } from './transcriber'
import type {
  DataFile,
  SeedSentence,
  SpeakingData,
  SpeakingSentence,
  SpeakingMode,
  SpeakingProgress,
  SpeakingHeadResponse,
  SpeakingDoneResponse,
  SpeakingAttemptResponse,
} from '../../../shared/types'

export const TARGETS = { read: 2, translate: 2 }

// How many other sentences come up before this one returns.
const GAP_AFTER_WRONG = 3
const GAP_AFTER_RIGHT_PER_STEP = 5
const GAP_AFTER_SKIP = 8

export class SpeakingError extends Error {
  constructor(message: string, public status: number) {
    super(message)
  }
}

function loadSeed(): SeedSentence[] {
  return JSON.parse(fs.readFileSync(config.SPEAKING_SEED_FILE, 'utf8'))
}

function fresh(s: SeedSentence): SpeakingSentence {
  return { ...s, read_correct: 0, translate_correct: 0, incorrect_count: 0, learned: false }
}

// Creates the speaking section on first use and picks up any sentences added to or edited in the seed.
function ensureSpeaking(data: DataFile): SpeakingData {
  const seed = loadSeed()
  const sp: SpeakingData = data.speaking ?? { score: 0, sentences: [], last_attempt: null }
  const byId = new Map(sp.sentences.map(s => [s.id, s]))
  const seedIds = new Set(seed.map(s => s.id))

  sp.sentences = sp.sentences.filter(s => seedIds.has(s.id))
  for (const s of seed) {
    const existing = byId.get(s.id)
    if (existing) Object.assign(existing, { french: s.french, english: s.english, spanish: s.spanish, alternatives: s.alternatives })
    else sp.sentences.push(fresh(s))
  }
  data.speaking = sp
  return sp
}

function head(sp: SpeakingData): SpeakingSentence | undefined {
  return sp.sentences.find(s => !s.learned)
}

function modeOf(s: SpeakingSentence): SpeakingMode {
  return s.read_correct < TARGETS.read ? 'read' : 'translate'
}

function progress(sp: SpeakingData): SpeakingProgress {
  return {
    total: sp.sentences.length,
    learned: sp.sentences.filter(s => s.learned).length,
    score: sp.score,
  }
}

function requeue(sp: SpeakingData, sentence: SpeakingSentence, gap: number): void {
  sp.sentences = sp.sentences.filter(s => s !== sentence)
  const active = sp.sentences.filter(s => !s.learned)
  if (gap >= active.length) sp.sentences.push(sentence)
  else sp.sentences.splice(sp.sentences.indexOf(active[gap]), 0, sentence)
}

function applyCorrect(sp: SpeakingData, s: SpeakingSentence, mode: SpeakingMode): void {
  if (mode === 'read') s.read_correct++
  else s.translate_correct++
  sp.score++
  if (s.translate_correct >= TARGETS.translate) {
    s.learned = true
    requeue(sp, s, Infinity)
  } else {
    requeue(sp, s, GAP_AFTER_RIGHT_PER_STEP * (s.read_correct + s.translate_correct))
  }
}

function applyWrong(sp: SpeakingData, s: SpeakingSentence): void {
  s.incorrect_count++
  requeue(sp, s, GAP_AFTER_WRONG)
}

function requireHead(sp: SpeakingData, id: number): SpeakingSentence {
  const current = head(sp)
  if (!current || current.id !== id)
    throw new SpeakingError('That sentence is no longer current. Reload and try again.', 409)
  return current
}

const SpeakingService = {
  getHead(): SpeakingHeadResponse | SpeakingDoneResponse {
    const data = readData()
    const sp = ensureSpeaking(data)
    writeData(data)
    const s = head(sp)
    if (!s) return { allSentencesLearned: true, ...progress(sp) }
    return {
      allSentencesLearned: false,
      sentence: { id: s.id, french: s.french, english: s.english, spanish: s.spanish },
      mode: modeOf(s),
      readCorrect: s.read_correct,
      translateCorrect: s.translate_correct,
      incorrectCount: s.incorrect_count,
      targets: TARGETS,
      ...progress(sp),
    }
  },

  async submitAttempt(id: number, audio: Float32Array): Promise<SpeakingAttemptResponse> {
    requireHead(ensureSpeaking(readData()), id)
    const transcript = await transcribe(audio)

    // Re-read after the slow transcription so nothing written meanwhile gets clobbered.
    const data = readData()
    const sp = ensureSpeaking(data)
    const s = requireHead(sp, id)
    const mode = modeOf(s)
    const targets = mode === 'read' ? [s.french] : [s.french, ...(s.alternatives ?? [])]

    if (!transcript) {
      return {
        sentenceId: s.id, mode, noSpeech: true, transcript: '', isCorrect: false, accuracy: 0,
        expected: s.french, english: s.english, spanish: s.spanish, words: [], justLearned: false, ...progress(sp),
      }
    }

    const grade = gradeAttempt(transcript, targets)
    if (grade.isCorrect) applyCorrect(sp, s, mode)
    else applyWrong(sp, s)
    sp.last_attempt = { id: s.id, mode, isCorrect: grade.isCorrect }
    writeData(data)

    return {
      sentenceId: s.id,
      mode,
      noSpeech: false,
      transcript,
      isCorrect: grade.isCorrect,
      accuracy: grade.accuracy,
      expected: grade.expected,
      english: s.english,
      spanish: s.spanish,
      words: grade.words,
      justLearned: s.learned,
      ...progress(sp),
    }
  },

  // "I said it right": turns the last wrong attempt into a correct one.
  override(id: number): SpeakingProgress & { justLearned: boolean } {
    const data = readData()
    const sp = ensureSpeaking(data)
    const last = sp.last_attempt
    const s = sp.sentences.find(x => x.id === id)
    if (!last || last.id !== id || last.isCorrect || !s)
      throw new SpeakingError('Nothing to override.', 409)

    s.incorrect_count = Math.max(0, s.incorrect_count - 1)
    applyCorrect(sp, s, last.mode)
    sp.last_attempt = { ...last, isCorrect: true }
    writeData(data)
    return { ...progress(sp), justLearned: s.learned }
  },

  skip(id: number): void {
    const data = readData()
    const sp = ensureSpeaking(data)
    const s = requireHead(sp, id)
    requeue(sp, s, GAP_AFTER_SKIP)
    sp.last_attempt = null
    writeData(data)
  },

  reset(): void {
    const data = readData()
    data.speaking = { score: 0, sentences: loadSeed().map(fresh), last_attempt: null }
    writeData(data)
  },
}

export default SpeakingService
