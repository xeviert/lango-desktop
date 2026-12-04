import fs from 'fs'
import config from './config'
import type { DataFile } from '../../shared/types'

export function readData(): DataFile {
  return JSON.parse(fs.readFileSync(config.DATA_FILE, 'utf8'))
}

export function writeData(data: DataFile): void {
  fs.writeFileSync(config.DATA_FILE, JSON.stringify(data, null, 2))
}
