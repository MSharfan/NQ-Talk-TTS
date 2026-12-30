import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../../config/env.js';
import { getProvider } from '../../providers/index.js';
import { AppError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';
import { stitchWavs } from '../../utils/wav.js';
import { splitText, countChars } from './chunker.js';
import { PreviewCache } from './previewCache.js';
import { DailyBudget } from './dailyBudget.js';
import { tierInfo, displayName } from './tiers.js';
import { sampleTextFor } from './sampleTexts.js';

const VOICE_CACHE_MS = 60 * 60 * 1000;
const MAX_CHUNK_BYTES = 4500; // Google's limit is ~5000 bytes per request

const previewCache = new PreviewCache(100);
const budget = new DailyBudget(env.dailyCreditBudget);
const sampleMemory = new Map(); // `${provider}:${voiceId}` -> { audio, format }
const sampleInflight = new Map(); // same key -> Promise (so two clicks make one provider call)

let voiceCache = { at: 0, voices: null };

/** Adds the app's own knowledge (tier label, quality, credit rate, supported settings) to a provider voice. */
function enrich(v) {
  const tier = tierInfo(v.tier);
  return {
    id: v.id,
    name: v.name,
    displayName: displayName(v.id, v.language),
    language: v.language,
    gender: v.gender,
    tier: v.tier,
    tierLabel: tier.label,
    quality: tier.quality,
    premium: tier.premium,
    creditsPerChar: tier.creditsPerChar,
    blurb: tier.blurb,
    supports: tier.supports,
    hasSample: Boolean(sampleTextFor(v.language)),
  };
}

async function allVoices() {
  if (!voiceCache.voices || Date.now() - voiceCache.at > VOICE_CACHE_MS) {
    const raw = await getProvider().listVoices();
    voiceCache = {
      at: Date.now(),
      voices: raw.filter((v) => env.allowedTiers.includes(v.tier)).map(enrich),
    };
  }
  return voiceCache.voices;
}

export async function listVoices({ language } = {}) {
  const voices = await allVoices();
  if (!language) return voices;
  const prefix = language.toLowerCase();
  return voices.filter((v) => v.language.toLowerCase().startsWith(prefix));
}

async function findVoice(voiceId) {
  const voice = (await allVoices()).find((v) => v.id === voiceId);
  if (!voice) throw new AppError('VOICE_NOT_FOUND', 'Unknown or unavailable voice', 404);
  return voice;
}

/** Drops settings the voice can't use, so the provider never receives them. */
function normalizeSettings(voice, settings) {
  return {
    ...settings,
    pitch: voice.supports.pitch ? settings.pitch : 0,
    volume: voice.supports.volume ? settings.volume : 0,
  };
}

function assertLength(text, max) {
  if (countChars(text) > max) {
    throw new AppError('TEXT_TOO_LONG', `Text is too long (max ${max} characters)`, 413);
  }
}

/** Calls the provider with budget reservation; refunds if the call fails. */
async function synthesizeChunk(chunk, voice, settings) {
  const credits = countChars(chunk) * voice.creditsPerChar;
  budget.reserve(credits);
  try {
    return await getProvider().synthesize({ text: chunk, voiceId: voice.id, settings });
  } catch (err) {
    budget.refund(credits);
    throw err;
  }
}

export async function preview({ text, voiceId, settings: requested }) {
  assertLength(text, env.MAX_PREVIEW_CHARS);
  const voice = await findVoice(voiceId);
  const settings = normalizeSettings(voice, requested);

  const key = PreviewCache.key(text, voiceId, settings);
  const hit = previewCache.get(key);
  if (hit) return { ...hit, cached: true, charsBilled: 0, creditsUsed: 0 };

  const result = await synthesizeChunk(text, voice, settings);
  const out = { ...result, creditsUsed: result.charsBilled * voice.creditsPerChar };
  previewCache.set(key, out);
  return { ...out, cached: false };
}

export async function generate({ text, voiceId, settings: requested }) {
  assertLength(text, env.MAX_GENERATE_CHARS);
  const voice = await findVoice(voiceId);
  const settings = normalizeSettings(voice, requested);

  const chunks = splitText(text, MAX_CHUNK_BYTES);

  // Reserve the whole job up front so a long request can't half-finish and then hit the cap
  const total = chunks.reduce((n, c) => n + countChars(c), 0) * voice.creditsPerChar;
  budget.reserve(total);

  const results = [];
  try {
    for (const chunk of chunks) {
      // Sequential on purpose: predictable quota use and ordered audio
      results.push(await getProvider().synthesize({ text: chunk, voiceId, settings }));
    }
  } catch (err) {
    const spent = results.reduce((n, r) => n + r.charsBilled, 0) * voice.creditsPerChar;
    budget.refund(total - spent);
    throw err;
  }

  const format = results[0].format;
  const audio =
    format === 'wav'
      ? stitchWavs(results.map((r) => r.audio))
      : Buffer.concat(results.map((r) => r.audio)); // MP3 frames concatenate cleanly

  const charsBilled = results.reduce((n, r) => n + r.charsBilled, 0);
  return {
    audio,
    format,
    charsBilled,
    creditsUsed: charsBilled * voice.creditsPerChar,
    chunks: chunks.length,
    cached: false,
  };
}

/* ---------- Voice samples ---------- */

async function readDisk(file) {
  if (env.isTest) return null;
  for (const format of ['mp3', 'wav']) {
    try {
      return { audio: await readFile(`${file}.${format}`), format };
    } catch {
      /* not cached on disk */
    }
  }
  return null;
}

async function writeDisk(file, { audio, format }) {
  if (env.isTest) return;
  try {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(`${file}.${format}`, audio);
  } catch (err) {
    logger.warn('sample_cache_write_failed', { message: err.message });
  }
}

/** A short fixed line in the voice's language. Made once per voice, then served from cache for free. */
export async function sample(voiceId) {
  const voice = await findVoice(voiceId);
  const text = sampleTextFor(voice.language);
  if (!text) throw new AppError('NO_SAMPLE', 'No sample is available for this language', 404);

  const provider = getProvider().name;
  const key = `${provider}:${voiceId}`;

  const cached = sampleMemory.get(key);
  if (cached) return { ...cached, cached: true, charsBilled: 0, creditsUsed: 0 };

  if (!sampleInflight.has(key)) {
    const job = (async () => {
      const file = path.join(env.SAMPLE_CACHE_DIR, `${provider}-${voiceId}`);
      const disk = await readDisk(file);
      if (disk) return { ...disk, charsBilled: 0, creditsUsed: 0, cached: true };

      const settings = normalizeSettings(voice, { speed: 1, pitch: 0, volume: 0, format: 'mp3' });
      const result = await synthesizeChunk(text, voice, settings);
      await writeDisk(file, result);
      return {
        ...result,
        charsBilled: result.charsBilled,
        creditsUsed: result.charsBilled * voice.creditsPerChar,
        cached: false,
      };
    })().finally(() => sampleInflight.delete(key));
    sampleInflight.set(key, job);
  }

  const result = await sampleInflight.get(key);
  sampleMemory.set(key, { audio: result.audio, format: result.format });
  return result;
}

export const usage = () => budget.snapshot();

// Test helper
export function _resetForTests() {
  previewCache.clear();
  sampleMemory.clear();
  voiceCache = { at: 0, voices: null };
}
