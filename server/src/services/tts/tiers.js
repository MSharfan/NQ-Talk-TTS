/**
 * Everything the app knows about each voice family ("tier").
 *
 * creditsPerChar is OUR pricing, not Google's. 1 credit = 1 character on a Standard voice.
 * Change the numbers here to change what every screen shows and what the daily budget spends.
 *
 * supports: which settings the voice accepts. The service zeroes out anything unsupported
 * before calling the provider, and the UI disables those controls.
 * (Pitch on Studio and Chirp 3 HD is treated as unsupported: verify against Google's docs.)
 */
export const TIERS = {
  standard: {
    label: 'Standard',
    quality: 1,
    premium: false,
    creditsPerChar: 1,
    blurb: 'Clear and low cost, with a slightly synthetic sound.',
    supports: { speed: true, pitch: true, volume: true },
  },
  wavenet: {
    label: 'WaveNet',
    quality: 2,
    premium: false,
    creditsPerChar: 2,
    blurb: 'A natural-sounding neural voice. A good everyday choice.',
    supports: { speed: true, pitch: true, volume: true },
  },
  neural2: {
    label: 'Neural2',
    quality: 3,
    premium: true,
    creditsPerChar: 3,
    blurb: 'A newer neural voice with smoother, more natural flow.',
    supports: { speed: true, pitch: true, volume: true },
  },
  'chirp3-hd': {
    label: 'Chirp 3 HD',
    quality: 4,
    premium: true,
    creditsPerChar: 4,
    blurb: 'The most human-sounding and expressive voice.',
    supports: { speed: true, pitch: false, volume: true },
  },
  studio: {
    label: 'Studio',
    quality: 4,
    premium: true,
    creditsPerChar: 6,
    blurb: 'A polished voice made for narration and long listening.',
    supports: { speed: true, pitch: false, volume: true },
  },
};

const FALLBACK = {
  label: 'Other',
  quality: 2,
  premium: true,
  creditsPerChar: 3,
  blurb: 'A specialty voice.',
  supports: { speed: true, pitch: false, volume: false },
};

export const tierInfo = (tier) => TIERS[tier] ?? FALLBACK;

/**
 * "en-IN-Chirp3-HD-Zephyr" -> "Zephyr"; "en-IN-Standard-A" -> "Voice A"
 * Works with prefixed ids too ("mock-en-US-Standard-A").
 */
export function displayName(id, language) {
  const idx = id.indexOf(`${language}-`);
  const tail = idx >= 0 ? id.slice(idx + language.length + 1) : id;
  const last = tail.split('-').at(-1) || tail;
  return last.length === 1 ? `Voice ${last}` : last;
}
