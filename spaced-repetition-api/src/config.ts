import path from 'path'

const config = {
  PORT: process.env.PORT || 3001,
  NODE_ENV: process.env.NODE_ENV || 'development',
  DATA_FILE: path.join(__dirname, '../data/data.json'),
  SEED_FILE: path.join(__dirname, '../data/seed.json'),
  HINTS_FILE: path.join(__dirname, '../data/hints.json'),
  ES_FILE: path.join(__dirname, '../data/es.json'),
  SPEAKING_SEED_FILE: path.join(__dirname, '../data/phase2-seed.json'),
  CIVIC_FILE: path.join(__dirname, '../data/civic.json'),
  MODEL_CACHE_DIR: path.join(__dirname, '../.models'),
  WHISPER_MODEL: 'onnx-community/whisper-small',
}

export = config
