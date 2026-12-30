let languageNames = null;
let regionNames = null;
try {
  languageNames = new Intl.DisplayNames(['en'], { type: 'language' });
  regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
} catch {
  /* older browsers: fall back to raw codes */
}

/** "hi-IN" -> "Hindi (India)" */
export function languageLabel(code) {
  try {
    return languageNames?.of(code) ?? code;
  } catch {
    return code;
  }
}

/** "en-IN" -> "India accent" */
export function accentLabel(code) {
  const region = (code || '').split('-')[1];
  if (!region) return '';
  try {
    return `${regionNames?.of(region.toUpperCase()) ?? region} accent`;
  } catch {
    return `${region} accent`;
  }
}

export function genderLabel(gender) {
  if (gender === 'FEMALE') return 'Female';
  if (gender === 'MALE') return 'Male';
  if (gender === 'NEUTRAL') return 'Neutral';
  return '';
}

export function baseLanguage(code) {
  return (code || '').split('-')[0].toLowerCase();
}

export function pickDefaultLanguage(languages) {
  const browser = (navigator.language || 'en-US').toLowerCase();
  return (
    languages.find((l) => l.toLowerCase() === browser) ||
    languages.find((l) => baseLanguage(l) === baseLanguage(browser)) ||
    languages.find((l) => l === 'en-US') ||
    languages[0] ||
    ''
  );
}

/** Premium voices first, then basic ones; best sounding first inside each group. */
export function groupVoices(voices) {
  const sorted = [...voices].sort(
    (a, b) => b.quality - a.quality || a.tierLabel.localeCompare(b.tierLabel) || a.displayName.localeCompare(b.displayName),
  );
  const premium = sorted.filter((v) => v.premium);
  const basic = sorted.filter((v) => !v.premium);
  return [
    premium.length && {
      key: 'premium',
      title: 'Premium voices',
      note: 'Most natural. They use more credits per character.',
      voices: premium,
    },
    basic.length && {
      key: 'basic',
      title: 'Basic voices',
      note: 'Clear and low cost. They use fewer credits.',
      voices: basic,
    },
  ].filter(Boolean);
}

export const countChars = (text) => [...text].length;
export const truncateChars = (text, max) => [...text].slice(0, max).join('');
