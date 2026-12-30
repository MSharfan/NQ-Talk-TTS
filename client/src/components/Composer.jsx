import { GENERATE_MAX, PREVIEW_MAX } from '../lib/constants.js';
import { plural } from '../lib/credits.js';

function Spinner() {
  return <span className="spinner" aria-hidden="true" />;
}

/**
 * cost: { rate, generate, preview, previewChars, chars }   (credits, already multiplied by the voice rate)
 * left: credits remaining today, or null while unknown
 */
export default function Composer({
  text,
  onText,
  count,
  sample,
  onSample,
  busy,
  canRun,
  cost,
  left,
  onPreview,
  onGenerate,
}) {
  const over = count > GENERATE_MAX;
  const hasText = cost.chars > 0;
  const generateShort = left !== null && hasText && cost.generate > left;
  const previewShort = left !== null && hasText && cost.preview > left;
  const outOfCredits = left !== null && left <= 0;

  return (
    <div className="composer">
      <div className="field">
        <div className="field-head">
          <label htmlFor="text" className="field-label">
            Your text
          </label>
          {sample && (
            <button type="button" className="link-btn" onClick={onSample}>
              Use sample text
            </button>
          )}
        </div>
        <textarea
          id="text"
          className="textarea"
          value={text}
          onChange={(e) => onText(e.target.value)}
          placeholder="Type or paste what you want to hear…"
          rows={8}
          aria-describedby="text-hint"
        />
        <div id="text-hint" className="hint-row">
          <span className={over ? 'hint hint-bad' : 'hint'}>
            {over
              ? `Over the limit. Remove ${(count - GENERATE_MAX).toLocaleString()} characters to generate.`
              : `Up to ${GENERATE_MAX.toLocaleString()} characters per audio file.`}
          </span>
          <span className={over ? 'counter counter-bad' : 'counter'}>
            {count.toLocaleString()} / {GENERATE_MAX.toLocaleString()}
          </span>
        </div>
      </div>

      <div className="actions">
        <div className="action action-primary">
          <button
            type="button"
            className="btn btn-primary"
            onClick={onGenerate}
            disabled={!canRun || over || generateShort || busy !== null}
            aria-busy={busy === 'generate'}
            aria-describedby="generate-note"
          >
            {busy === 'generate' ? (
              <>
                <Spinner /> Generating…
              </>
            ) : (
              'Generate speech'
            )}
          </button>
          <p id="generate-note" className="action-note">
            Creates the full audio file to play and download.{' '}
            {hasText ? (
              generateShort ? (
                <span className="note-bad">
                  Needs {plural(cost.generate, 'credit')}, and you have {left.toLocaleString()} left today.
                </span>
              ) : (
                <strong>
                  Uses about {plural(cost.generate, 'credit')} ({cost.chars.toLocaleString()} characters
                  {cost.rate > 1 ? ` × ${cost.rate}` : ''}).
                </strong>
              )
            ) : (
              'Add some text to see the cost.'
            )}
          </p>
        </div>

        <div className="action action-secondary">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onPreview}
            disabled={!canRun || previewShort || busy !== null}
            aria-busy={busy === 'preview'}
            aria-describedby="preview-note"
          >
            {busy === 'preview' ? (
              <>
                <Spinner /> Previewing…
              </>
            ) : (
              'Preview'
            )}
          </button>
          <p id="preview-note" className="action-note">
            A quick test of the first {PREVIEW_MAX} characters.{' '}
            {hasText ? (
              <strong>
                Up to {plural(cost.preview, 'credit')}. Repeats are free.
              </strong>
            ) : (
              'Repeats are free.'
            )}
          </p>
        </div>
      </div>

      {outOfCredits && (
        <p className="out-note" role="status">
          You&apos;ve used all of today&apos;s credits. Preview and Generate start working again after the reset.
        </p>
      )}
    </div>
  );
}
