import { useCallback, useEffect, useRef, useState } from 'react';
import { getSample } from '../lib/api.js';

/**
 * Plays one voice sample at a time. Samples are fetched once per voice per visit
 * (the server also caches them), and clicking the playing voice again stops it.
 */
export function useSamplePlayer({ onError, onUsed } = {}) {
  const [playingId, setPlayingId] = useState(null);
  const [loadingId, setLoadingId] = useState(null);
  const audioRef = useRef(null);
  const abortRef = useRef(null);
  const urlsRef = useRef(new Map());

  const stop = useCallback(() => {
    abortRef.current?.abort();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlayingId(null);
    setLoadingId(null);
  }, []);

  const toggle = useCallback(
    async (voiceId) => {
      if (playingId === voiceId || loadingId === voiceId) {
        stop();
        return;
      }
      stop();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoadingId(voiceId);
      try {
        let url = urlsRef.current.get(voiceId);
        if (!url) {
          const blob = await getSample(voiceId, controller.signal);
          url = URL.createObjectURL(blob);
          urlsRef.current.set(voiceId, url);
          onUsed?.(); // a first-time sample can spend a few credits
        }
        const audio = new Audio(url);
        audio.onended = () => setPlayingId((id) => (id === voiceId ? null : id));
        audioRef.current = audio;
        await audio.play();
        setLoadingId(null);
        setPlayingId(voiceId);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setLoadingId(null);
        setPlayingId(null);
        onError?.(err);
      }
    },
    [playingId, loadingId, stop, onError, onUsed],
  );

  useEffect(
    () => () => {
      abortRef.current?.abort();
      audioRef.current?.pause();
      urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    },
    [],
  );

  return { playingId, loadingId, toggle, stop };
}
