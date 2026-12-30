import { AppError } from '../utils/AppError.js';
import { countChars } from '../services/tts/chunker.js';

/**
 * Google Cloud Text-to-Speech adapter.
 * This is the ONLY file that imports the Google SDK.
 */

let clientPromise;
async function getClient() {
  if (!clientPromise) {
    clientPromise = import('@google-cloud/text-to-speech').then(
      (m) => new m.v1.TextToSpeechClient(), // reads GOOGLE_APPLICATION_CREDENTIALS
    );
  }
  return clientPromise;
}

// "en-US-Standard-A" -> "standard", "hi-IN-Wavenet-B" -> "wavenet", "en-US-Chirp3-HD-Aoede" -> "chirp3-hd"
export function tierFromName(name) {
  const lower = name.toLowerCase();
  if (lower.includes('chirp3-hd')) return 'chirp3-hd';
  if (lower.includes('chirp-hd')) return 'chirp-hd';
  if (lower.includes('neural2')) return 'neural2';
  if (lower.includes('wavenet')) return 'wavenet';
  if (lower.includes('studio')) return 'studio';
  if (lower.includes('polyglot')) return 'polyglot';
  if (lower.includes('news')) return 'news';
  if (lower.includes('standard')) return 'standard';
  return 'other';
}

// Voice names start with the language code, e.g. "en-US-..." or "cmn-CN-..."
export function languageFromName(name) {
  const [lang, region] = name.split('-');
  return region ? `${lang}-${region}` : lang;
}

const ENCODINGS = { mp3: 'MP3', wav: 'LINEAR16' };

/**
 * Only send settings that differ from the default. A voice that doesn't support, say, pitch
 * then never receives the field in normal use, so it can't reject the request.
 */
export function buildAudioConfig(settings, format) {
  const config = { audioEncoding: ENCODINGS[format] };
  if (settings.speed && settings.speed !== 1) config.speakingRate = settings.speed; // API range 0.25-4
  if (settings.pitch) config.pitch = settings.pitch; // semitones, API range -20..20
  if (settings.volume) config.volumeGainDb = settings.volume; // dB, API range -96..16
  return config;
}

// gRPC status codes -> our own error codes
function mapError(err) {
  switch (err?.code) {
    case 3: // INVALID_ARGUMENT
      return new AppError('INVALID_REQUEST', 'The provider rejected this text, voice or setting', 400);
    case 8: // RESOURCE_EXHAUSTED
      return new AppError('RATE_LIMITED', 'Provider quota reached, try again shortly', 429);
    case 7: // PERMISSION_DENIED
    case 16: // UNAUTHENTICATED
      return new AppError('PROVIDER_AUTH', 'Provider credentials are invalid or the API is not enabled', 502);
    case 14: // UNAVAILABLE
    case 4: // DEADLINE_EXCEEDED
      return new AppError('PROVIDER_DOWN', 'The speech provider is unavailable, try again', 502);
    default:
      return new AppError('PROVIDER_ERROR', 'The speech provider returned an error', 502);
  }
}

export default {
  name: 'google',

  async listVoices() {
    try {
      const client = await getClient();
      const [res] = await client.listVoices({});
      return (res.voices || []).map((v) => ({
        id: v.name,
        name: v.name,
        language: languageFromName(v.name),
        gender: v.ssmlGender || 'SSML_VOICE_GENDER_UNSPECIFIED',
        tier: tierFromName(v.name),
      }));
    } catch (err) {
      throw mapError(err);
    }
  },

  async synthesize({ text, voiceId, settings }) {
    const format = settings.format === 'wav' ? 'wav' : 'mp3';
    try {
      const client = await getClient();
      const [res] = await client.synthesizeSpeech({
        input: { text },
        voice: { name: voiceId, languageCode: languageFromName(voiceId) },
        audioConfig: buildAudioConfig(settings, format),
      });
      return { audio: Buffer.from(res.audioContent), format, charsBilled: countChars(text) };
    } catch (err) {
      throw mapError(err);
    }
  },
};
