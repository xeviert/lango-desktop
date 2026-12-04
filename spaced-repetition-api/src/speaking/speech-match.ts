import type { WordResult } from '../../../shared/types'

export const PASS_ACCURACY = 0.75

function stripAccents(str: string): string {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

// "L'homme prend-il ?" -> ["lhomme", "prend", "il"]
export function tokenize(str: string): string[] {
  return stripAccents(str.toLowerCase().replace(/ç/g, 's'))
    .replace(/['\u2018\u2019`]/g, '')
    .replace(/[-\u2010-\u2015]/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
}

// Rough French pronunciation key so homophones match: est/et, ils/il, vert/verre/vers, ce/se, jouent/joue.
export function soundKey(token: string): string {
  let k = token
    .replace(/qu/g, 'k')
    .replace(/ph/g, 'f')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/c/g, 'k')
    .replace(/h/g, '')
    .replace(/y/g, 'i')
    .replace(/eau|au/g, 'o')
    .replace(/ai|ei/g, 'e')
  if (k.length > 5) k = k.replace(/ent$/, 'e')
  k = k.replace(/(er|ez|et)$/, 'e')
  k = k.replace(/(.)\1+/g, '$1')
  while (k.length > 1 && /[sxtdzp]$/.test(k)) k = k.slice(0, -1)
  if (k.length > 1) k = k.replace(/([^nm])e$/, '$1')
  return k || token
}

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  )
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      )
  return dp[a.length][b.length]
}

function sameWord(expected: string, heard: string): boolean {
  if (expected === heard) return true
  const a = soundKey(expected), b = soundKey(heard)
  if (a === b) return true
  return Math.min(a.length, b.length) >= 5 && levenshtein(a, b) <= 1
}

// Display words keep their punctuation; a lone "?" sticks to the word before it.
function displayWords(sentence: string): { word: string; tokens: string[] }[] {
  const out: { word: string; tokens: string[] }[] = []
  for (const raw of sentence.split(/\s+/).filter(Boolean)) {
    const tokens = tokenize(raw)
    if (tokens.length === 0 && out.length) out[out.length - 1].word += ` ${raw}`
    else out.push({ word: raw, tokens })
  }
  return out
}

interface Score {
  accuracy: number
  words: WordResult[]
}

function scoreAgainst(target: string, heard: string[]): Score {
  const display = displayWords(target)
  const expected = display.flatMap((d, wi) => d.tokens.map(t => ({ t, wi })))
  const m = expected.length, n = heard.length

  // Longest common subsequence where "common" means sameWord().
  const dp = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0))
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = sameWord(expected[i - 1].t, heard[j - 1])
        ? dp[i - 1][j - 1] + 1
        : Math.max(dp[i - 1][j], dp[i][j - 1])

  const matched = new Array<boolean>(m).fill(false)
  for (let i = m, j = n; i > 0 && j > 0; ) {
    if (sameWord(expected[i - 1].t, heard[j - 1]) && dp[i][j] === dp[i - 1][j - 1] + 1) {
      matched[i - 1] = true
      i--; j--
    } else if (dp[i - 1][j] >= dp[i][j - 1]) i--
    else j--
  }

  const words = display.map((d, wi) => ({
    word: d.word,
    matched: expected.every((e, idx) => e.wi !== wi || matched[idx]),
  }))
  const accuracy = m === 0 ? 0 : dp[m][n] / Math.max(m, n)
  return { accuracy, words }
}

export interface Grade extends Score {
  isCorrect: boolean
  expected: string
}

export function gradeAttempt(transcript: string, targets: string[]): Grade {
  const heard = tokenize(transcript)
  let best: Grade | null = null
  for (const target of targets) {
    const score = scoreAgainst(target, heard)
    if (!best || score.accuracy > best.accuracy)
      best = { ...score, expected: target, isCorrect: score.accuracy >= PASS_ACCURACY }
  }
  return best!
}
