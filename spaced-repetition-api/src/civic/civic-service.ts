import fs from 'fs'
import config from '../config'
import { readData, writeData } from '../data-file'
import type {
  DataFile,
  CivicSeedQuestion,
  CivicQuestionState,
  CivicData,
  CivicProgress,
  CivicHeadResponse,
  CivicDoneResponse,
  CivicAnswerResponse,
} from '../../../shared/types'

// Correct answers in a row needed to master a question.
export const STREAK_TARGET = 2

// How many other questions come up before this one returns.
const GAP_AFTER_WRONG = 3
const GAP_AFTER_RIGHT_PER_STREAK = 6

export class CivicError extends Error {
  constructor(message: string, public status: number) {
    super(message)
  }
}

function loadSeed(): CivicSeedQuestion[] {
  return JSON.parse(fs.readFileSync(config.CIVIC_FILE, 'utf8'))
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function fresh(q: CivicSeedQuestion): CivicQuestionState {
  return { id: q.id, streak: 0, correct_count: 0, incorrect_count: 0, learned: false }
}

// Creates the civic section on first use and syncs it with questions added to or removed from the seed.
function ensureCivic(data: DataFile, seed: CivicSeedQuestion[]): CivicData {
  const civic: CivicData = data.civic ?? { score: 0, queue: [] }
  const seedIds = new Set(seed.map(q => q.id))
  const known = new Set(civic.queue.map(q => q.id))

  civic.queue = civic.queue.filter(q => seedIds.has(q.id))
  civic.queue.push(...shuffle(seed.filter(q => !known.has(q.id))).map(fresh))
  data.civic = civic
  return civic
}

function head(civic: CivicData): CivicQuestionState | undefined {
  return civic.queue.find(q => !q.learned)
}

function progress(civic: CivicData): CivicProgress {
  return {
    total: civic.queue.length,
    learned: civic.queue.filter(q => q.learned).length,
    score: civic.score,
  }
}

function requeue(civic: CivicData, item: CivicQuestionState, gap: number): void {
  civic.queue = civic.queue.filter(q => q !== item)
  const active = civic.queue.filter(q => !q.learned)
  if (gap >= active.length) civic.queue.push(item)
  else civic.queue.splice(civic.queue.indexOf(active[gap]), 0, item)
}

const CivicService = {
  getHead(): CivicHeadResponse | CivicDoneResponse {
    const seed = loadSeed()
    const data = readData()
    const civic = ensureCivic(data, seed)
    writeData(data)

    const current = head(civic)
    if (!current) return { allLearned: true, ...progress(civic) }

    const q = seed.find(s => s.id === current.id)!
    return {
      allLearned: false,
      question: {
        id: q.id,
        category: q.category,
        question: q.question,
        choices: shuffle([q.answer, ...q.incorrect]),
      },
      streak: current.streak,
      target: STREAK_TARGET,
      ...progress(civic),
    }
  },

  answer(id: number, choice: string): CivicAnswerResponse {
    const seed = loadSeed()
    const data = readData()
    const civic = ensureCivic(data, seed)
    const current = head(civic)
    if (!current || current.id !== id)
      throw new CivicError('That question is no longer current. Reload and try again.', 409)

    const q = seed.find(s => s.id === id)!
    const isCorrect = choice === q.answer

    if (isCorrect) {
      current.streak++
      current.correct_count++
      civic.score++
      if (current.streak >= STREAK_TARGET) {
        current.learned = true
        requeue(civic, current, Infinity)
      } else {
        requeue(civic, current, GAP_AFTER_RIGHT_PER_STREAK * current.streak)
      }
    } else {
      current.streak = 0
      current.incorrect_count++
      requeue(civic, current, GAP_AFTER_WRONG)
    }
    writeData(data)

    return {
      questionId: id,
      isCorrect,
      correctAnswer: q.answer,
      justLearned: current.learned,
      ...progress(civic),
    }
  },

  reset(): void {
    const data = readData()
    data.civic = { score: 0, queue: shuffle(loadSeed()).map(fresh) }
    writeData(data)
  },
}

export default CivicService
