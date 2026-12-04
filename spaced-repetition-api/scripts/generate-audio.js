#!/usr/bin/env node
// Run once: node scripts/generate-audio.js
// Generates MP3s for all French words into spaced-repetition/public/audio/
// and for Phase 2 sentences into spaced-repetition/public/audio/sentences/

const fs = require('fs');
const https = require('https');
const path = require('path');
const googleTTS = require('google-tts-api');

const DATA_FILE = path.join(__dirname, '../data/data.json');
const PHASE2_SEED_FILE = path.join(__dirname, '../data/phase2-seed.json');
const OUTPUT_DIR = path.join(__dirname, '../../spaced-repetition/public/audio');
const SENTENCE_DIR = path.join(OUTPUT_DIR, 'sentences');

function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, (res) => {
      if (res.statusCode !== 200) {
        file.close();
        fs.unlinkSync(dest);
        return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
      }
      res.pipe(file);
      file.on('finish', () => file.close(resolve));
    }).on('error', (err) => {
      file.close();
      if (fs.existsSync(dest)) fs.unlinkSync(dest);
      reject(err);
    });
  });
}

async function generate(items, dir, slow) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  for (const { text, filename } of items) {
    const dest = path.join(dir, filename);

    if (fs.existsSync(dest)) {
      console.log(`  skip  ${text}`);
      continue;
    }

    try {
      const url = googleTTS.getAudioUrl(text, { lang: 'fr', slow, host: 'https://translate.google.com' });
      await download(url, dest);
      console.log(`  ok    ${text}`);
    } catch (err) {
      console.error(`  FAIL  ${text}: ${err.message}`);
    }

    // small delay to avoid hammering the endpoint
    await new Promise((r) => setTimeout(r, 150));
  }
}

async function main() {
  const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  const words = data.words.map((w) => ({ text: w.original, filename: `${encodeURIComponent(w.original)}.mp3` }));
  console.log(`Generating audio for ${words.length} words...`);
  await generate(words, OUTPUT_DIR, true);

  const sentences = JSON.parse(fs.readFileSync(PHASE2_SEED_FILE, 'utf8'))
    .map((s) => ({ text: s.french, filename: `${s.id}.mp3` }));
  console.log(`Generating audio for ${sentences.length} sentences...`);
  await generate(sentences, SENTENCE_DIR, false);

  console.log('Done.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
