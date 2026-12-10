import express, { Request, Response, NextFunction } from 'express'
import CivicService, { CivicError } from './civic-service'

const civicRouter = express.Router()
const jsonBodyParser = express.json()

function handleError(error: unknown, res: Response, next: NextFunction) {
  if (error instanceof CivicError) return res.status(error.status).json({ error: error.message })
  next(error)
}

civicRouter.get('/head', (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(CivicService.getHead())
  } catch (error) {
    handleError(error, res, next)
  }
})

civicRouter.post('/answer', jsonBodyParser, (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Number(req.body?.id)
    const choice = req.body?.choice
    if (!Number.isInteger(id) || typeof choice !== 'string')
      return res.status(400).json({ error: `Expected 'id' and 'choice' in request body` })
    res.json(CivicService.answer(id, choice))
  } catch (error) {
    handleError(error, res, next)
  }
})

civicRouter.post('/reset', (_req: Request, res: Response, next: NextFunction) => {
  try {
    CivicService.reset()
    res.status(204).end()
  } catch (error) {
    handleError(error, res, next)
  }
})

export default civicRouter
