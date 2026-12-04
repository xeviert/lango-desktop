import express, { Request, Response, NextFunction } from 'express'
import SpeakingService, { SpeakingError } from './speaking-service'
import { getModelStatus, loadModel } from './transcriber'

const speakingRouter = express.Router()
const jsonBodyParser = express.json()
const audioBodyParser = express.raw({ type: 'application/octet-stream', limit: '5mb' })

function handleError(error: unknown, res: Response, next: NextFunction) {
  if (error instanceof SpeakingError) return res.status(error.status).json({ error: error.message })
  next(error)
}

function parseId(value: unknown): number | null {
  const id = Number(value)
  return Number.isInteger(id) ? id : null
}

speakingRouter.get('/head', (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(SpeakingService.getHead())
  } catch (error) {
    handleError(error, res, next)
  }
})

// Body: mono 16 kHz audio as little-endian Float32 samples.
speakingRouter.post('/attempt', audioBodyParser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseId(req.query.id)
    if (id === null) return res.status(400).json({ error: `Missing 'id' query parameter` })
    if (!Buffer.isBuffer(req.body) || req.body.length < 4 || req.body.length % 4 !== 0)
      return res.status(400).json({ error: 'Expected Float32 audio as application/octet-stream' })

    const bytes = req.body.buffer.slice(req.body.byteOffset, req.body.byteOffset + req.body.length)
    const result = await SpeakingService.submitAttempt(id, new Float32Array(bytes))
    res.json(result)
  } catch (error) {
    handleError(error, res, next)
  }
})

speakingRouter.post('/override', jsonBodyParser, (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseId(req.body?.id)
    if (id === null) return res.status(400).json({ error: `Missing 'id' in request body` })
    res.json(SpeakingService.override(id))
  } catch (error) {
    handleError(error, res, next)
  }
})

speakingRouter.post('/skip', jsonBodyParser, (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseId(req.body?.id)
    if (id === null) return res.status(400).json({ error: `Missing 'id' in request body` })
    SpeakingService.skip(id)
    res.status(204).end()
  } catch (error) {
    handleError(error, res, next)
  }
})

speakingRouter.post('/reset', (_req: Request, res: Response, next: NextFunction) => {
  try {
    SpeakingService.reset()
    res.status(204).end()
  } catch (error) {
    handleError(error, res, next)
  }
})

speakingRouter.get('/model', (_req: Request, res: Response) => {
  res.json(getModelStatus())
})

speakingRouter.post('/model/load', (_req: Request, res: Response) => {
  loadModel().catch(() => {})
  res.status(202).json(getModelStatus())
})

export default speakingRouter
