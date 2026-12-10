// Data model (mirrors data.json)
export interface Word {
  id: number;
  original: string;
  translation: string;
  correct_count: number;
  incorrect_count: number;
}

export interface Language {
  name: string;
  total_score: number;
}

export interface DataFile {
  language: Language;
  words: Word[];
  speaking?: SpeakingData;
  civic?: CivicData;
}

// Examen civique (CSP) multiple choice
export interface CivicSeedQuestion {
  id: number;
  category: string;
  question: string;
  answer: string;
  incorrect: string[];
}

export interface CivicQuestionState {
  id: number;
  streak: number;
  correct_count: number;
  incorrect_count: number;
  learned: boolean;
}

export interface CivicData {
  score: number;
  queue: CivicQuestionState[];
}

export interface CivicProgress {
  total: number;
  learned: number;
  score: number;
}

export interface CivicHeadResponse extends CivicProgress {
  allLearned: false;
  question: { id: number; category: string; question: string; choices: string[] };
  streak: number;
  target: number;
}

export interface CivicDoneResponse extends CivicProgress {
  allLearned: true;
}

export interface CivicAnswerResponse extends CivicProgress {
  questionId: number;
  isCorrect: boolean;
  correctAnswer: string;
  justLearned: boolean;
}

// Phase 2: speaking sentences
export type SpeakingMode = 'read' | 'translate';

export interface SeedSentence {
  id: number;
  french: string;
  english: string;
  spanish?: string;
  alternatives?: string[];
}

export interface SpeakingSentence extends SeedSentence {
  read_correct: number;
  translate_correct: number;
  incorrect_count: number;
  learned: boolean;
}

export interface SpeakingData {
  score: number;
  sentences: SpeakingSentence[];
  last_attempt: { id: number; mode: SpeakingMode; isCorrect: boolean } | null;
}

export interface SpeakingProgress {
  total: number;
  learned: number;
  score: number;
}

export interface SpeakingHeadResponse extends SpeakingProgress {
  allSentencesLearned: false;
  sentence: { id: number; french: string; english: string; spanish?: string };
  mode: SpeakingMode;
  readCorrect: number;
  translateCorrect: number;
  incorrectCount: number;
  targets: { read: number; translate: number };
}

export interface SpeakingDoneResponse extends SpeakingProgress {
  allSentencesLearned: true;
}

export interface WordResult {
  word: string;
  matched: boolean;
}

export interface SpeakingAttemptResponse extends SpeakingProgress {
  sentenceId: number;
  mode: SpeakingMode;
  noSpeech: boolean;
  transcript: string;
  isCorrect: boolean;
  accuracy: number;
  expected: string;
  english: string;
  spanish?: string;
  words: WordResult[];
  justLearned: boolean;
}

export type ModelStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface ModelStatusResponse {
  status: ModelStatus;
  progress: number;
  error?: string;
}

export interface SeedWord {
  id: number;
  original: string;
  translation: string;
}

// API responses
export type AnswerLang = 'en' | 'es';

export interface HeadResponse {
  nextWord: string;
  correctCount: number;
  incorrectCount: number;
  score: number;
  hint: string | null;
}

export interface GuessResponse extends HeadResponse {
  translation: string;
  isCorrect: boolean;
}

export interface AllWordsLearnedResponse {
  allWordsLearned: true;
  score: number;
}

export interface GuessRequestBody {
  guess: string;
}

export interface LanguageAndWordsResponse {
  language: Language;
  words: Word[];
}
