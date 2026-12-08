import type { AnswerLang } from '../../../shared/types'

// Extra accepted English answers, keyed by the normalized stored translation.
const SYNONYMS: Record<string, string[]> = {
  'the': ['it', 'him', 'her'],
  'of': ['from', 'some', 'about'],
  'a': ['an', 'one'],
  'to': ['at', 'in', 'into'],
  'and': ['plus'],
  'in': ['into', 'inside', 'within', 'some', 'of it', 'of them'],
  'to have': ['to own', 'to possess'],
  'that': ['what', 'which', 'than', 'who', 'whom'],
  'for': ['in order to'],
  'this': ['that', 'it', 'these'],
  'he': ['it'],
  'she': ['it'],
  'who': ['whom', 'which', 'that'],
  'not': ['no', 'dont', 'do not', 'none'],
  'on': ['upon', 'onto', 'about', 'over'],
  'oneself': ['himself', 'herself', 'itself', 'themselves', 'self', 'each other'],
  'more': ['most', 'plus', 'additional'],
  'to be able to': ['to be able', 'can', 'could', 'to can'],
  'by': ['through', 'per', 'via'],
  'all': ['everything', 'every', 'everyone', 'whole', 'entire', 'everybody'],
  'to do': ['to make'],
  'to put': ['to place', 'to set', 'to put on'],
  'other': ['another', 'else', 'different'],
  'one': ['we', 'you', 'people', 'someone', 'they'],
  'like': ['as', 'such as', 'how'],
  'where': ['when', 'in which'],
  'if': ['whether', 'so', 'yes'],
  'there': ['it', 'to it', 'in it'],
  'to say': ['to tell'],
  'to have to': ['must', 'to need to', 'need to', 'should', 'to owe', 'to must', 'have to', 'has to', 'got to'],
  'before': ['in front of', 'prior to', 'ahead'],
  'trip': ['journey', 'voyage', 'travel'],
  'work': ['job', 'labor', 'labour'],
  'house': ['home'],
  'sentence': ['phrase'],
  'you all': ['you', 'yall', 'you guys', 'you plural', 'you formal'],
  'you': ['thou', 'you informal'],
  'his, her': ['its', 'his/her/its'],
  'simple': ['easy', 'plain'],
  'hard': ['difficult', 'tough', 'firm', 'solid'],
  'small': ['little', 'short', 'tiny'],
  'big': ['large', 'tall', 'great', 'huge'],
  'thin': ['slim', 'slender', 'skinny'],
  'hot': ['warm'],
  'good': ['nice', 'fine', 'tasty', 'right'],
  'bad': ['wrong', 'evil', 'poor'],
  'old': ['elderly', 'aged'],
  'happy': ['glad', 'joyful', 'cheerful'],
  'sad': ['unhappy'],
  'against': ['versus', 'vs'],
  'since': ['for', 'from'],
  'in front of': ['in front', 'before', 'ahead', 'ahead of', 'front'],
  'during': ['while', 'for', 'throughout'],
  'between': ['among', 'amongst'],
  'under': ['below', 'beneath', 'underneath'],
  'close': ['near', 'nearby', 'close to', 'near to'],
  'far': ['far away', 'faraway', 'distant'],
  'enough': ['sufficient', 'quite', 'rather'],
  'a lot': ['lots', 'alot', 'many', 'much', 'a lot of', 'lots of', 'plenty'],
  'few': ['little', 'a little', 'not much', 'not many', 'a few'],
  'very': ['really', 'so'],
  'long time': ['a long time', 'long', 'for a long time'],
  'to love': ['to like'],
  'to want': ['to wish', 'to wish for'],
  'to try': ['to attempt'],
  'to listen': ['to listen to', 'to hear'],
  'to talk': ['to speak'],
  'to build': ['to construct'],
  'to take': ['to grab'],
  'to get': ['to obtain', 'to receive', 'to gain'],
  'to think': ['to believe'],
  'to mean': ['to signify'],
  'to look': ['to look at', 'to watch'],
}

const LEADING_STRIP: Record<AnswerLang, RegExp[]> = {
  en: [/^to /, /^(a|an|the) /],
  es: [/^(el|la|los|las|un|una|unos|unas) /],
}

function normalize(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['\u2018\u2019`]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9/,;() ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function splitAlternatives(str: string): string[] {
  return str
    .split(/\s*(?:[/,;]|\bor\b)\s*/)
    .map(s => s.trim())
    .filter(Boolean)
}

// "you (plural)" -> ["you (plural)", "you", "you plural"]
function expandParentheticals(str: string): string[] {
  if (!str.includes('(')) return [str]
  const without = str.replace(/\([^)]*\)/g, ' ')
  const flattened = str.replace(/[()]/g, ' ')
  return [without, flattened].map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean)
}

function variants(str: string, lang: AnswerLang): Set<string> {
  const out = new Set<string>([str])
  let changed = true
  while (changed) {
    changed = false
    for (const v of [...out]) {
      for (const re of LEADING_STRIP[lang]) {
        const stripped = v.replace(re, '')
        if (stripped && stripped !== v && !out.has(stripped)) {
          out.add(stripped)
          changed = true
        }
      }
    }
  }
  return out
}

// Optimal string alignment distance: Levenshtein plus adjacent transpositions.
function editDistance(a: string, b: string): number {
  const m = a.length, n = b.length
  const dp = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  )
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1)
    }
  }
  return dp[m][n]
}

function isTransposition(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  const diff = [...a].map((c, i) => (c === b[i] ? -1 : i)).filter(i => i >= 0)
  return diff.length === 2 && diff[1] === diff[0] + 1 &&
    a[diff[0]] === b[diff[1]] && a[diff[1]] === b[diff[0]]
}

function typoAllowance(len: number): number {
  if (len <= 4) return 0
  if (len <= 8) return 1
  return 2
}

function core(str: string, lang: AnswerLang): string {
  let out = str
  for (let prev = ''; prev !== out; ) {
    prev = out
    for (const re of LEADING_STRIP[lang]) {
      const stripped = out.replace(re, '')
      if (stripped) out = stripped
    }
  }
  return out
}

function isTypoOf(guess: string, target: string): boolean {
  if (target.length >= 3 && isTransposition(guess, target)) return true
  return editDistance(guess, target) <= typoAllowance(target.length)
}

const formsCache = new Map<string, Set<string>>()

function acceptedForms(answer: string, lang: AnswerLang, extra: string[] = []): Set<string> {
  const key = `${lang}|${answer}|${extra.join('|')}`
  const cached = formsCache.get(key)
  if (cached) return cached
  const normAnswer = normalize(answer)
  const synonyms = lang === 'en' ? SYNONYMS[normAnswer] ?? [] : []
  const raw = [normAnswer, ...splitAlternatives(normAnswer), ...[...synonyms, ...extra].map(normalize)]
  const forms = new Set<string>()
  for (const r of raw)
    for (const e of expandParentheticals(r))
      for (const v of variants(e.replace(/[/,;]/g, ' ').replace(/\s+/g, ' ').trim(), lang))
        forms.add(v)
  formsCache.set(key, forms)
  return forms
}

function knownWords(vocabulary: string[], lang: AnswerLang): Set<string> {
  const known = new Set<string>()
  const answers = lang === 'en' ? [...vocabulary, ...Object.keys(SYNONYMS)] : vocabulary
  for (const answer of answers)
    for (const f of acceptedForms(answer, lang)) known.add(f)
  return known
}

function matchesPiece(piece: string, forms: Set<string>, known: Set<string>, lang: AnswerLang): boolean {
  const guessForms = variants(piece, lang)
  for (const g of guessForms) if (forms.has(g)) return true
  // A real vocabulary word that isn't accepted here is a wrong answer, not a typo ("cold" vs "could").
  for (const g of guessForms) if (known.has(g)) return false
  const g = core(piece, lang)
  for (const f of forms) if (isTypoOf(g, core(f, lang))) return true
  return false
}

export interface MatchOptions {
  lang?: AnswerLang
  // Extra accepted answers for this word, on top of the built-in English synonyms.
  accept?: string[]
}

export function isCloseEnough(guess: string, answer: string, vocabulary: string[] = [], options: MatchOptions = {}): boolean {
  const { lang = 'en', accept = [] } = options
  const normGuess = normalize(guess).replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!normGuess) return false
  const forms = acceptedForms(answer, lang, accept)
  const known = knownWords(vocabulary, lang)

  const whole = normGuess.replace(/[/,;]/g, ' ').replace(/\s+/g, ' ').trim()
  if (matchesPiece(whole, forms, known, lang)) return true

  // "his/her" or "his or her": every part must be a valid answer on its own.
  const pieces = splitAlternatives(normGuess)
  return pieces.length > 1 && pieces.every(p => matchesPiece(p, forms, known, lang))
}
