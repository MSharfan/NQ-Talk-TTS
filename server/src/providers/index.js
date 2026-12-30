import { env } from '../config/env.js';
import mockTts from './mockTts.js';
import googleTts from './googleTts.js';

/**
 * Provider contract (every adapter implements this):
 *
 *   name: string
 *   listVoices()  -> [{ id, name, language, gender, tier }]
 *   synthesize({ text, voiceId, settings })
 *                 -> { audio: Buffer, format: 'mp3'|'wav', durationMs?, charsBilled }
 *
 *   settings (already normalised by our API): { speed, pitch, format }
 *   Adapters map them onto their own API and throw AppError with OUR codes.
 */
const providers = { mock: mockTts, google: googleTts };

export function getProvider(name = env.TTS_PROVIDER) {
  const provider = providers[name];
  if (!provider) throw new Error(`Unknown TTS provider: ${name}`);
  return provider;
}
