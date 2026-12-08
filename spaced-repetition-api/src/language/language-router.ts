import express, { Request, Response, NextFunction } from 'express'
import LanguageService from './language-service'
import type { AnswerLang, Language } from '../../../shared/types'

declare module 'express-serve-static-core' {
  interface Request {
    language?: Language
  }
}

const languageRouter = express.Router()
const jsonBodyParser = express.json()

function parseLang(value: unknown): AnswerLang {
  return value === 'es' ? 'es' : 'en'
}

languageRouter.use(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const language = LanguageService.getUsersLanguage()
    if (!language)
      return res.status(404).json({ error: `No language configured` })
    req.language = language
    next()
  } catch (error) {
    next(error)
  }
})

languageRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const words = LanguageService.getLanguageWords()
    res.json({
      language: req.language,
      words,
    })
    next()
  } catch (error) {
    next(error)
  }
})

languageRouter.get('/head', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const head = LanguageService.getHead(parseLang(req.query.lang))
    res.status(200).send(head)
  } catch (error) {
    next(error)
  }
})

languageRouter.post('/guess', jsonBodyParser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { guess, lang } = req.body
    if (!guess)
      return res.status(400).send({ error: `Missing 'guess' in request body` })

    const result = LanguageService.submitGuess(guess, parseLang(lang))
    res.send(result)
  } catch (error) {
    next(error)
  }
})

languageRouter.post('/reset', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = LanguageService.resetCounts(parseLang(req.query.lang))
    res.json(result)
  } catch (error) {
    next(error)
  }
})

export default languageRouter
