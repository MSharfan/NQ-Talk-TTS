const BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:5000').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(code, message, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function request(path, options) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, options);
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('NETWORK', `Can't reach the server at ${BASE}. Check that it's running.`, 0);
  }
  if (!res.ok) {
    let body = null;
    try {
      body = await res.json();
    } catch {
      /* not JSON */
    }
    throw new ApiError(
      body?.error?.code ?? 'UNKNOWN',
      body?.error?.message ?? `Request failed (${res.status})`,
      res.status,
    );
  }
  return res;
}

export async function getHealth(signal) {
  return (await request('/api/health', { signal })).json();
}

export async function getUsage(signal) {
  return (await request('/api/usage', { signal })).json();
}

/** A short spoken sample of one voice. The server makes it once and then serves it from cache. */
export async function getSample(voiceId, signal) {
  return (await request(`/api/voices/${encodeURIComponent(voiceId)}/sample`, { signal })).blob();
}

export async function getVoices(signal) {
  const data = await (await request('/api/voices', { signal })).json();
  return data.voices;
}

/** kind: 'preview' | 'generate'. Resolves with the audio blob plus the billing headers. */
export async function synthesize(kind, body, signal) {
  const res = await request(`/api/tts/${kind}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  const blob = await res.blob();
  const type = res.headers.get('Content-Type') ?? blob.type;
  return {
    blob,
    format: type.includes('mpeg') ? 'mp3' : 'wav', // trust what the server actually sent
    charsBilled: Number(res.headers.get('X-Chars-Billed') ?? 0),
    creditsUsed: Number(res.headers.get('X-Credits-Used') ?? 0),
    cached: res.headers.get('X-Cache') === 'HIT',
    chunks: Number(res.headers.get('X-Chunks') ?? 1),
  };
}
