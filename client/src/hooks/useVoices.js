import { useCallback, useEffect, useState } from 'react';
import { getVoices } from '../lib/api.js';

export function useVoices() {
  const [state, setState] = useState({ voices: [], status: 'loading', error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, status: 'loading', error: null }));
    getVoices(controller.signal)
      .then((voices) => setState({ voices, status: 'ready', error: null }))
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setState({ voices: [], status: 'error', error: err.message });
      });
    return () => controller.abort();
  }, [attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, reload };
}
