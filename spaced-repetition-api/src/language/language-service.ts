import fs from 'fs'
import config from '../config'
import { readData, writeData } from '../data-file'
import { isCloseEnough } from './fuzzy-match'
import type { AnswerLang, DataFile, SeedWord, Word, HeadResponse, GuessResponse, AllWordsLearnedResponse } from '../../../shared/types'

let seedVocabulary: string[] | null = null
let hints: Record<string, string> | null = null
let spanish: Record<string, SpanishEntry> | null = null

interface SpanishEntry {
  translation: string
  accept?: string[]
  hint?: string
}

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return fallback
  }
}

function getSpanish(): Record<string, SpanishEntry> {
  if (!spanish) spanish = readJson(config.ES_FILE, {})
  return spanish!
}

function getHint(id: number, lang: AnswerLang): string | null {
  if (lang === 'es') return getSpanish()[id]?.hint ?? null
  if (!hints) hints = readJson(config.HINTS_FILE, {})
  return hints![id] ?? null
}

// Falls back to English if a word has no Spanish entry.
function getTranslation(word: Word, lang: AnswerLang): string {
  return (lang === 'es' && getSpanish()[word.id]?.translation) || word.translation
}

// Mastered words get removed from data.words, so the seed is the full vocabulary when available.
function getVocabulary(data: DataFile, lang: AnswerLang): string[] {
  if (lang === 'es')
    return Object.values(getSpanish()).flatMap(e => [e.translation, ...(e.accept ?? [])])
  if (!seedVocabulary) {
    try {
      const seed: SeedWord[] = JSON.parse(fs.readFileSync(config.SEED_FILE, 'utf8'))
      seedVocabulary = seed.map(w => w.translation)
    } catch {
      seedVocabulary = []
    }
  }
  return [...new Set([...seedVocabulary, ...data.words.map(w => w.translation)])]
}

const LanguageService = {
  getUsersLanguage() {
    const data = readData()
    return data.language
  },

  getLanguageWords() {
    const data = readData()
    return data.words
  },

  getHead(lang: AnswerLang = 'en'): HeadResponse {
    const data = readData()
    const word = data.words[0]
    return {
      nextWord: word.original,
      correctCount: word.correct_count,
      incorrectCount: word.incorrect_count,
      score: data.language.total_score,
      hint: getHint(word.id, lang),
    }
  },

  submitGuess(guess: string, lang: AnswerLang = 'en'): GuessResponse | AllWordsLearnedResponse {
    const data = readData()
    const word = data.words[0]
    const translation = getTranslation(word, lang)
    const accept = lang === 'es' ? getSpanish()[word.id]?.accept : undefined
    const isCorrect = isCloseEnough(guess, translation, getVocabulary(data, lang), { lang, accept })

    if (isCorrect) {
      word.correct_count++
      data.language.total_score++
    } else {
      word.incorrect_count++
    }

    const threshold = data.language.total_score >= 340 ? 8 : 4;
    if (word.correct_count >= threshold) {
      data.words.shift()
    } else {
      data.words.shift()
      data.words.push(word)
    }

    writeData(data)

    if (data.words.length === 0) {
      return { allWordsLearned: true as const, score: data.language.total_score }
    }

    const next = data.words[0]
    return {
      nextWord: next.original,
      correctCount: next.correct_count,
      incorrectCount: next.incorrect_count,
      score: data.language.total_score,
      hint: getHint(next.id, lang),
      translation,
      isCorrect,
    }
  },

  resetCounts(lang: AnswerLang = 'en'): HeadResponse {
    const data = readData()
    const seed: SeedWord[] = JSON.parse(fs.readFileSync(config.SEED_FILE, 'utf8'))

    data.words = seed.map(w => ({
      ...w,
      correct_count: 0,
      incorrect_count: 0,
    }))

    for (let i = data.words.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [data.words[i], data.words[j]] = [data.words[j], data.words[i]]
    }

    data.language.total_score = 0
    writeData(data)

    const word = data.words[0]
    return {
      nextWord: word.original,
      correctCount: word.correct_count,
      incorrectCount: word.incorrect_count,
      score: 0,
      hint: getHint(word.id, lang),
    }
  },

  shuffleWords(): void {
    const data = readData()
    const words = [...data.words]
    for (let i = words.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [words[i], words[j]] = [words[j], words[i]]
    }
    data.words = words
    writeData(data)
  },
}

export default LanguageService
