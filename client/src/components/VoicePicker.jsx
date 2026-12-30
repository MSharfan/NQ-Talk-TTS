import { accentLabel, genderLabel, groupVoices, languageLabel } from '../lib/voices.js';
import { plural } from '../lib/credits.js';

const MAX_QUALITY = 4;

function Dots({ quality }) {
  return (
    <span className="dots" role="img" aria-label={`Naturalness ${quality} out of ${MAX_QUALITY}`}>
      {Array.from({ length: MAX_QUALITY }, (_, i) => (
        <i key={i} className={i < quality ? 'on' : ''} />
      ))}
    </span>
  );
}

function SampleButton({ voice, loading, playing, onToggle }) {
  if (!voice.hasSample) return null;
  const label = playing ? `Stop the sample of ${voice.displayName}` : `Play a sample of ${voice.displayName}`;
  return (
    <button
      type="button"
      className={playing ? 'sample-btn is-playing' : 'sample-btn'}
      onClick={() => onToggle(voice.id)}
      aria-label={loading ? `Loading the sample of ${voice.displayName}` : label}
      aria-pressed={playing}
    >
      {loading ? (
        <span className="spinner" aria-hidden="true" />
      ) : playing ? (
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <rect x="6" y="6" width="12" height="12" rx="2" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
        </svg>
      )}
    </button>
  );
}

function VoiceCard({ voice, selected, onSelect, sampler }) {
  return (
    <div className={voice.premium ? 'voice is-premium' : 'voice'}>
      <label className="voice-pick">
        <input type="radio" name="voice" value={voice.id} checked={selected} onChange={() => onSelect(voice.id)} />
        <span className="voice-face">
          <span className="voice-top">
            <span className="voice-name">{voice.displayName}</span>
            <span className={voice.premium ? 'badge badge-premium' : 'badge'}>{voice.tierLabel}</span>
          </span>
          <span className="voice-sub">
            {accentLabel(voice.language)}
            {genderLabel(voice.gender) && `, ${genderLabel(voice.gender).toLowerCase()}`}
          </span>
          <span className="voice-bottom">
            <Dots quality={voice.quality} />
            <span className="rate">{plural(voice.creditsPerChar, 'credit')} per character</span>
          </span>
        </span>
      </label>
      <SampleButton
        voice={voice}
        loading={sampler.loadingId === voice.id}
        playing={sampler.playingId === voice.id}
        onToggle={sampler.toggle}
      />
    </div>
  );
}

export default function VoicePicker({
  languages,
  language,
  onLanguage,
  voices,
  allVoices,
  voiceId,
  onVoice,
  disabled,
  sampler,
}) {
  const groups = groupVoices(voices);
  const selected = voices.find((v) => v.id === voiceId);
  const tiers = [...new Map(allVoices.map((v) => [v.tier, v])).values()].sort((a, b) => a.quality - b.quality);

  return (
    <div className="voice-picker">
      <div className="field">
        <label htmlFor="language" className="field-label">
          Language
        </label>
        <div className="select-wrap">
          <select
            id="language"
            className="select"
            value={language}
            onChange={(e) => onLanguage(e.target.value)}
            disabled={disabled}
          >
            {languages.map((code) => (
              <option key={code} value={code}>
                {languageLabel(code)} ({code})
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="field" disabled={disabled}>
        <legend className="field-label">Voice</legend>

        <div className="voice-scroll">
        {groups.map((group) => (
          <div key={group.key} className="voice-group">
            <div className="group-head">
              <h3 className={group.key === 'premium' ? 'group-title group-premium' : 'group-title'}>{group.title}</h3>
              <p className="group-note">{group.note}</p>
            </div>
            <div className="voice-grid">
              {group.voices.map((v) => (
                <VoiceCard key={v.id} voice={v} selected={v.id === voiceId} onSelect={onVoice} sampler={sampler} />
              ))}
            </div>
          </div>
        ))}
        </div>

        {selected && (
          <p className="voice-note" aria-live="polite">
            <strong>{selected.displayName}</strong> is a {selected.tierLabel} voice. {selected.blurb} It uses{' '}
            {plural(selected.creditsPerChar, 'credit')} per character.
          </p>
        )}
      </fieldset>

      {tiers.length > 1 && (
        <details className="legend">
          <summary>What do Standard, WaveNet and the other voice types mean?</summary>
          <dl>
            {tiers.map((t) => (
              <div key={t.tier} className="legend-row">
                <dt>
                  <span className={t.premium ? 'badge badge-premium' : 'badge'}>{t.tierLabel}</span>
                  <Dots quality={t.quality} />
                </dt>
                <dd>
                  {t.blurb} {plural(t.creditsPerChar, 'credit')} per character.
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </div>
  );
}
