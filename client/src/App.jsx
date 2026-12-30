import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getUsage, synthesize } from './lib/api.js';
import { APP_NAME, DEFAULT_SETTINGS, PREVIEW_MAX, SAMPLES } from './lib/constants.js';
import { creditRate, resetInfo } from './lib/credits.js';
import {
  baseLanguage,
  countChars,
  languageLabel,
  pickDefaultLanguage,
  truncateChars,
} from './lib/voices.js';
import { useVoices } from './hooks/useVoices.js';
import { useSamplePlayer } from './hooks/useSamplePlayer.js';
import VoicePicker from './components/VoicePicker.jsx';
import Composer from './components/Composer.jsx';
import Settings from './components/Settings.jsx';
import Player from './components/Player.jsx';
import Alert from './components/Alert.jsx';
import UsageMeter from './components/UsageMeter.jsx';

const PREFS_KEY = 'NQ-Talk:prefs:v2';

function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY)) ?? {};
  } catch {
    return {};
  }
}

function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* storage can be blocked; preferences just won't persist */
  }
}

export default function App() {
  const { voices, status, error: voicesError, reload } = useVoices();
  const saved = useMemo(loadPrefs, []);

  const [language, setLanguage] = useState(saved.language ?? '');
  const [voiceId, setVoiceId] = useState(saved.voiceId ?? '');
  const [settings, setSettings] = useState({ ...DEFAULT_SETTINGS, ...saved.settings });
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(null); // 'preview' | 'generate' | null
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [usage, setUsage] = useState(null);

  const abortRef = useRef(null);
  const urlRef = useRef(null);

  const refreshUsage = useCallback(() => {
    getUsage()
      .then(setUsage)
      .catch(() => {});
  }, []);
  useEffect(refreshUsage, [refreshUsage]);

  // Shows an error, using the visitor's own time zone when the daily allowance runs out
  const usageRef = useRef(null);
  usageRef.current = usage;
  const showError = useCallback((err) => {
    if (err.code === 'DAILY_BUDGET_EXCEEDED' && usageRef.current) {
      setError(`You've used all of today's credits. They reset ${resetInfo(usageRef.current.resetsAt).when}.`);
    } else {
      setError(err.message || 'Something went wrong. Try again.');
    }
  }, []);

  const sampler = useSamplePlayer({ onError: showError, onUsed: refreshUsage });

  const languages = useMemo(
    () =>
      [...new Set(voices.map((v) => v.language))].sort((a, b) =>
        languageLabel(a).localeCompare(languageLabel(b)),
      ),
    [voices],
  );
  const languageVoices = useMemo(() => voices.filter((v) => v.language === language), [voices, language]);
  const voice = languageVoices.find((v) => v.id === voiceId);

  // choose a sensible language once voices arrive (saved choice, then browser language, then English)
  useEffect(() => {
    if (languages.length && !languages.includes(language)) {
      setLanguage(pickDefaultLanguage(languages));
    }
  }, [languages]); // eslint-disable-line react-hooks/exhaustive-deps

  // keep the selected voice inside the chosen language (prefer a basic voice as the starting point)
  useEffect(() => {
    if (languageVoices.length && !languageVoices.some((v) => v.id === voiceId)) {
      const first = languageVoices.find((v) => !v.premium) ?? languageVoices[0];
      setVoiceId(first.id);
    }
  }, [languageVoices]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (language && voiceId) savePrefs({ language, voiceId, settings });
  }, [language, voiceId, settings]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  const trimmed = text.trim();
  const count = countChars(text);
  const chars = countChars(trimmed);
  const rate = creditRate(voice);
  const cost = {
    rate,
    chars,
    generate: chars * rate,
    preview: Math.min(chars, PREVIEW_MAX) * rate,
  };
  const canRun = chars > 0 && Boolean(voice) && status === 'ready';
  const sample = SAMPLES[baseLanguage(language)];

  async function run(kind) {
    sampler.stop();
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(kind);
    setError('');
    try {
      const payload = kind === 'preview' ? truncateChars(trimmed, PREVIEW_MAX) : trimmed;
      const out = await synthesize(kind, { text: payload, voiceId, settings }, controller.signal);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(out.blob);
      setResult({ ...out, url: urlRef.current, voiceId, id: crypto.randomUUID() });
    } catch (err) {
      if (err.name !== 'AbortError') showError(err);
    } finally {
      refreshUsage();
      if (abortRef.current === controller) setBusy(null);
    }
  }

  return (
    <>
      <div className="backdrop" aria-hidden="true">
        <span className="orb orb-cyan" />
        <span className="orb orb-violet" />
        <span className="orb orb-magenta" />
      </div>

      <div className="shell">
        <header className="topbar">
          <h1 className="brand">{APP_NAME}</h1>
          <p className="tagline">Turn text into natural speech in your language.</p>
          <UsageMeter usage={usage} />
        </header>

        {status === 'error' && <Alert message={voicesError} action={reload} actionLabel="Try again" />}
        <Alert message={error} onDismiss={() => setError('')} />

        <main className="grid">
          <section className="glass panel panel-main" aria-labelledby="h-write">
            <h2 id="h-write" className="panel-title">
              Choose a voice and write your text
            </h2>
            {status === 'loading' ? (
              <p className="empty">Loading voices…</p>
            ) : (
              <>
                <VoicePicker
                  languages={languages}
                  language={language}
                  onLanguage={setLanguage}
                  voices={languageVoices}
                  allVoices={voices}
                  voiceId={voiceId}
                  onVoice={setVoiceId}
                  disabled={status !== 'ready'}
                  sampler={sampler}
                />
                <Composer
                  text={text}
                  onText={setText}
                  count={count}
                  sample={sample}
                  onSample={() => setText(sample)}
                  busy={busy}
                  canRun={canRun}
                  cost={cost}
                  left={usage ? usage.remaining : null}
                  onPreview={() => run('preview')}
                  onGenerate={() => run('generate')}
                />
              </>
            )}
          </section>

          <div className="side">
            <section className="glass panel" aria-labelledby="h-tune">
              <h2 id="h-tune" className="panel-title">
                Tune the voice
              </h2>
              <Settings settings={settings} onChange={setSettings} voice={voice} />
            </section>

            <section className="glass panel panel-player" aria-labelledby="h-listen">
              <h2 id="h-listen" className="panel-title">
                Listen
              </h2>
              <Player result={result} voices={voices} />
            </section>
          </div>
        </main>
      </div>
    </>
  );
}
