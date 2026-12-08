import fs from 'fs'
import config from '../config'
import { readData, writeData } from '../data-file'
import { isCloseEnough } from './fuzzy-match'
import type { DataFile, SeedWord, HeadResponse, GuessResponse, AllWordsLearnedResponse } from '../../../shared/types'

let seedVocabulary: string[] | null = null
let hints: Record<string, string> | null = null

function getHint(id: number): string | null {
  if (!hints) {
    try {
      hints = JSON.parse(fs.readFileSync(config.HINTS_FILE, 'utf8'))
    } catch {
      hints = {}
    }
  }
  return hints![id] ?? null
}

// Mastered words get removed from data.words, so the seed is the full vocabulary when available.
function getVocabulary(data: DataFile): string[] {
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

  getHead(): HeadResponse {
    const data = readData()
    const word = data.words[0]
    return {
      nextWord: word.original,
      correctCount: word.correct_count,
      incorrectCount: word.incorrect_count,
      score: data.language.total_score,
      hint: getHint(word.id),
    }
  },

  submitGuess(guess: string): GuessResponse | AllWordsLearnedResponse {
    const data = readData()
    const word = data.words[0]
    const isCorrect = isCloseEnough(guess, word.translation, getVocabulary(data))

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
      hint: getHint(next.id),
      translation: word.translation,
      isCorrect,
    }
  },

  resetCounts(): HeadResponse {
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
      hint: getHint(word.id),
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
