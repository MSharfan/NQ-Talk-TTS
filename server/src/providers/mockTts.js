import { buildWav, wavDurationMs } from '../utils/wav.js';
import { countChars } from '../services/tts/chunker.js';

const SAMPLE_RATE = 16000;

export default {
  name: 'google-tts',

  async listVoices() {
    return VOICES.map(({ base, ...voice }) => voice);
  },

  async synthesize({ text, voiceId, settings }) {
    const voice = VOICES.find((v) => v.id === voiceId);
    const freq = (voice?.base ?? 300) * Math.pow(2, (settings.pitch ?? 0) / 12);
    const chars = countChars(text);
    const seconds = Math.min(Math.max((chars / 15) / (settings.speed || 1), 0.3), 30);
    const samples = Math.floor(seconds * SAMPLE_RATE);

    const gain = Math.pow(10, (settings.volume ?? 0) / 20); // dB -> amplitude, like volumeGainDb
    const pcm = Buffer.alloc(samples * 2);
    for (let i = 0; i < samples; i++) {
      // short fade in/out to avoid clicks, quiet amplitude
      const fade = Math.min(1, i / 400, (samples - i) / 400);
      const v = Math.max(-1, Math.min(1, Math.sin((2 * Math.PI * freq * i) / SAMPLE_RATE) * 0.2 * gain * fade));
      pcm.writeInt16LE(Math.round(v * 32767), i * 2);
    }

    const audio = buildWav(pcm, { sampleRate: SAMPLE_RATE });
    return { audio, format: 'wav', durationMs: wavDurationMs(audio), charsBilled: chars };
  },
};
