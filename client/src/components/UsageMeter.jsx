import { useEffect, useRef, useState } from 'react';
import { resetInfo } from '../lib/credits.js';

export default function UsageMeter({ usage }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!usage) return null;

  const leftPct = Math.max(0, Math.min(100, (usage.remaining / usage.limit) * 100));
  const state = usage.remaining <= 0 ? 'empty' : leftPct <= 10 ? 'low' : 'ok';
  const reset = resetInfo(usage.resetsAt);
  const engine = usage.provider === 'mock' ? 'Test tones (no real voices)' : 'Google voices';

  return (
    <div className="usage" ref={rootRef}>
      <button
        type="button"
        className={`usage-btn usage-${state}`}
        aria-expanded={open}
        aria-controls="usage-panel"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="usage-text">
          {state === 'empty' ? (
            <>
              <strong>Out of credits</strong> until {reset.when}
            </>
          ) : (
            <>
              <strong>{usage.remaining.toLocaleString()}</strong> credits left today
            </>
          )}
        </span>
        <span className="usage-bar" aria-hidden="true">
          <span style={{ width: `${leftPct}%` }} />
        </span>
        <span className="usage-chevron" aria-hidden="true" />
      </button>

      {open && (
        <div id="usage-panel" className="usage-panel glass" role="region" aria-label="How credits work">
          <p className="usage-headline">
            {usage.remaining.toLocaleString()} of {usage.limit.toLocaleString()} credits left today
          </p>
          <dl className="faq">
            <div>
              <dt>Is this a daily limit?</dt>
              <dd>
                Yes. Everyone using this demo shares {usage.limit.toLocaleString()} free credits each day. Personal
                accounts with their own balance come later.
              </dd>
            </div>
            <div>
              <dt>When does it reset?</dt>
              <dd>
                {reset.when[0].toUpperCase() + reset.when.slice(1)}, in {reset.inText}.
              </dd>
            </div>
            <div>
              <dt>What does a credit buy?</dt>
              <dd>One credit is one character on a Standard voice. Other voices use more, shown on each voice card.</dd>
            </div>
            <div>
              <dt>Does Preview use credits?</dt>
              <dd>
                Yes, the first time. Playing the same preview again is free. A voice sample costs a few credits the
                first time anyone plays it, then it&apos;s free.
              </dd>
            </div>
            <div>
              <dt>What happens when I run out?</dt>
              <dd>
                Preview, Generate and new voice samples pause until the reset. Audio you already made still plays and
                downloads.
              </dd>
            </div>
          </dl>
          <p className="usage-foot">Voice engine: {engine}</p>
        </div>
      )}
    </div>
  );
}
