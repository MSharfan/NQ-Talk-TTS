import { DEFAULT_SETTINGS } from '../lib/constants.js';

function Slider({ id, label, value, min, max, step, format, onChange, minLabel, maxLabel, disabled, disabledNote }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="field">
      <div className="field-head">
        <label htmlFor={id} className="field-label">
          {label}
        </label>
        <output htmlFor={id} className="readout">
          {disabled ? 'Off' : format(value)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="slider"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        style={{ '--fill': `${pct}%` }}
        aria-describedby={disabled ? `${id}-note` : undefined}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {disabled ? (
        <p id={`${id}-note`} className="slider-note">
          {disabledNote}
        </p>
      ) : (
        <div className="slider-ends" aria-hidden="true">
          <span>{minLabel}</span>
          <span>{maxLabel}</span>
        </div>
      )}
    </div>
  );
}

const PREMIUM_CONTROLS = [
  { name: 'Stability', text: 'Keeps the voice steady across long text.' },
  { name: 'Noise clean', text: 'Removes background hiss from the audio.' },
  { name: 'Breath control', text: 'Sets how much natural breathing and pause you hear.' },
];

export default function Settings({ settings, onChange, voice }) {
  const set = (patch) => onChange({ ...settings, ...patch });
  const isDefault = Object.keys(DEFAULT_SETTINGS).every((k) => settings[k] === DEFAULT_SETTINGS[k]);
  const supports = voice?.supports ?? { speed: true, pitch: true, volume: true };
  const voiceName = voice ? `${voice.displayName} (${voice.tierLabel})` : 'This voice';

  return (
    <div className="settings">
      <Slider
        id="speed"
        label="Speed"
        value={settings.speed}
        min={0.5}
        max={2}
        step={0.05}
        format={(v) => `${v.toFixed(2)}x`}
        minLabel="Slower"
        maxLabel="Faster"
        disabled={!supports.speed}
        disabledNote={`${voiceName} doesn't support speed changes.`}
        onChange={(speed) => set({ speed })}
      />
      <Slider
        id="volume"
        label="Volume"
        value={settings.volume}
        min={-10}
        max={6}
        step={1}
        format={(v) => (v === 0 ? 'Normal' : v > 0 ? `+${v} dB` : `${v} dB`)}
        minLabel="Quieter"
        maxLabel="Louder"
        disabled={!supports.volume}
        disabledNote={`${voiceName} doesn't support volume changes.`}
        onChange={(volume) => set({ volume })}
      />
      <Slider
        id="pitch"
        label="Pitch"
        value={settings.pitch}
        min={-10}
        max={10}
        step={1}
        format={(v) => (v === 0 ? 'Normal' : v > 0 ? `+${v}` : `${v}`)}
        minLabel="Lower"
        maxLabel="Higher"
        disabled={!supports.pitch}
        disabledNote={`${voiceName} doesn't support pitch changes. Pick a Standard, WaveNet or Neural2 voice to use it.`}
        onChange={(pitch) => set({ pitch })}
      />

      <fieldset className="field">
        <legend className="field-label">File format</legend>
        <div className="segmented">
          {['mp3', 'wav'].map((f) => (
            <label key={f} className="seg">
              <input
                type="radio"
                name="format"
                value={f}
                checked={settings.format === f}
                onChange={() => set({ format: f })}
              />
              <span>{f.toUpperCase()}</span>
            </label>
          ))}
        </div>
        <p className="slider-note">MP3 is smaller. WAV is uncompressed, for editing.</p>
      </fieldset>

      <button
        type="button"
        className="link-btn"
        onClick={() => onChange({ ...DEFAULT_SETTINGS })}
        disabled={isDefault}
      >
        Reset settings
      </button>

      <section className="locked" aria-labelledby="locked-title">
        <div className="locked-head">
          <h3 id="locked-title" className="locked-title">
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
              <path d="M7 10V8a5 5 0 0 1 10 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h1Zm2 0h6V8a3 3 0 0 0-6 0v2Z" />
            </svg>
            Premium controls
          </h3>
          <span className="badge badge-premium">Coming soon</span>
        </div>
        <p className="slider-note">
          These need a different voice engine than the one running now, so they&apos;re switched off for the moment.
        </p>
        <ul className="locked-list">
          {PREMIUM_CONTROLS.map((c) => (
            <li key={c.name}>
              <span className="locked-name">{c.name}</span>
              <span className="locked-text">{c.text}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
