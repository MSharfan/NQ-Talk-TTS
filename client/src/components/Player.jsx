import { useCallback, useEffect, useRef, useState } from 'react';

const BAR_W = 6;
const BAR_GAP = 5;

const fmt = (s) => {
  if (!Number.isFinite(s)) return '0:00';
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

function drawBars(canvas, size, data) {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const { w, h } = size;
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const bars = Math.max(8, Math.floor((w + BAR_GAP) / (BAR_W + BAR_GAP)));
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#2de2ff');
  grad.addColorStop(0.5, '#8a5cff');
  grad.addColorStop(1, '#ff3fd0');
  ctx.fillStyle = grad;
  ctx.shadowColor = 'rgba(138, 92, 255, 0.85)';
  ctx.shadowBlur = data ? 16 : 8;

  const offset = (w - (bars * (BAR_W + BAR_GAP) - BAR_GAP)) / 2;
  for (let i = 0; i < bars; i++) {
    let amp;
    if (data) {
      // speech energy sits below ~6 kHz (the lowest quarter of the bins), so spread the bars across that range
      const bin = Math.floor(Math.pow(i / bars, 1.15) * data.length * 0.26);
      amp = Math.min(1, (data[bin] / 255) * 1.15);
    } else {
      amp = 0.1 + 0.07 * Math.sin(i * 0.55) + 0.04 * Math.sin(i * 1.7);
    }
    const bh = Math.max(5, amp * h * 0.92);
    const x = offset + i * (BAR_W + BAR_GAP);
    const y = (h - bh) / 2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, BAR_W, bh, BAR_W / 2);
    else ctx.rect(x, y, BAR_W, bh);
    ctx.fill();
  }
}

export default function Player({ result, voices }) {
  const audioRef = useRef(null);
  const canvasRef = useRef(null);
  const graphRef = useRef(null); // { ctx, analyser }
  const sizeRef = useRef({ w: 0, h: 0 });
  const rafRef = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const ensureGraph = useCallback(() => {
    if (graphRef.current) return graphRef.current;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC();
    const source = ctx.createMediaElementSource(audioRef.current);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.82;
    source.connect(analyser);
    analyser.connect(ctx.destination);
    graphRef.current = { ctx, analyser };
    return graphRef.current;
  }, []);

  const start = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      const graph = ensureGraph();
      if (graph?.ctx.state === 'suspended') await graph.ctx.resume();
      await audio.play();
    } catch {
      /* the browser blocked autoplay; the play button still works */
    }
  }, [ensureGraph]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio || !result) return;
    if (audio.paused) start();
    else audio.pause();
  };

  // play automatically whenever a new result arrives
  useEffect(() => {
    if (!result) return;
    const audio = audioRef.current;
    audio.currentTime = 0;
    setTime(0);
    start();
  }, [result?.id, start]); // eslint-disable-line react-hooks/exhaustive-deps

  // keep the canvas sized to its box
  useEffect(() => {
    const canvas = canvasRef.current;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      sizeRef.current = { w: width, h: height };
      if (!playing) drawBars(canvas, sizeRef.current, null);
    });
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [playing]);

  // live waveform while playing, quiet bars otherwise
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!playing) {
      drawBars(canvas, sizeRef.current, null);
      return undefined;
    }
    const analyser = graphRef.current?.analyser;
    const data = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
    const loop = () => {
      if (analyser) analyser.getByteFrequencyData(data);
      drawBars(canvas, sizeRef.current, data);
      rafRef.current = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(rafRef.current);
  }, [playing]);

  useEffect(
    () => () => {
      graphRef.current?.ctx.close();
      graphRef.current = null;
    },
    [],
  );

  const voice = result && voices.find((v) => v.id === result.voiceId);
  const filename = result ? `glowtalk-${result.voiceId}.${result.format}` : '';

  return (
    <div className="player">
      <div className="wave-box">
        <canvas ref={canvasRef} className="wave" aria-hidden="true" />
      </div>

      <div className="transport">
        <button
          type="button"
          className="play"
          onClick={toggle}
          disabled={!result}
          aria-label={playing ? 'Pause' : 'Play'}
        >
          {playing ? (
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <rect x="6" y="5" width="4" height="14" rx="1.5" />
              <rect x="14" y="5" width="4" height="14" rx="1.5" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
            </svg>
          )}
        </button>

        <input
          type="range"
          className="slider seek"
          aria-label="Seek"
          min={0}
          max={duration || 1}
          step={0.01}
          value={Math.min(time, duration || 1)}
          disabled={!result || !duration}
          style={{ '--fill': `${duration ? (time / duration) * 100 : 0}%` }}
          onChange={(e) => {
            audioRef.current.currentTime = Number(e.target.value);
            setTime(Number(e.target.value));
          }}
        />
        <span className="time" aria-hidden="true">
          {fmt(time)} / {fmt(duration)}
        </span>
      </div>

      {result ? (
        <>
          <dl className="meta">
            <div>
              <dt>Voice</dt>
              <dd>{voice ? `${voice.displayName}, ${voice.tierLabel}` : result.voiceId}</dd>
            </div>
            <div>
              <dt>Credits used</dt>
              <dd>{result.creditsUsed.toLocaleString()}</dd>
            </div>
            <div>
              <dt>Source</dt>
              <dd>{result.cached ? 'Saved copy, free' : 'Newly made'}</dd>
            </div>
            {result.chunks > 1 && (
              <div>
                <dt>Parts joined</dt>
                <dd>{result.chunks}</dd>
              </div>
            )}
          </dl>
          <a className="btn btn-ghost btn-block" href={result.url} download={filename}>
            Download {result.format.toUpperCase()}
          </a>
        </>
      ) : (
        <p className="empty">
          Your audio appears here. Write something, then press Preview or Generate speech.
        </p>
      )}

      <audio
        ref={audioRef}
        src={result?.url}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
      />
      <p className="sr-only" role="status" aria-live="polite">
        {result ? 'Audio is ready.' : ''}
      </p>
    </div>
  );
}
