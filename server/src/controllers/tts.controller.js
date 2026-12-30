import { preview, generate } from '../services/tts/ttsService.js';

const MIME = { mp3: 'audio/mpeg', wav: 'audio/wav' };

export function sendAudio(res, result, extraHeaders = {}) {
  res.set({
    'Content-Type': MIME[result.format],
    'Content-Length': result.audio.length,
    'X-Chars-Billed': String(result.charsBilled),
    'X-Credits-Used': String(result.creditsUsed),
    'X-Cache': result.cached ? 'HIT' : 'MISS',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  if (result.chunks) res.set('X-Chunks', String(result.chunks));
  res.status(200).send(result.audio);
}

export async function previewController(req, res) {
  sendAudio(res, await preview(req.valid.body));
}

export async function generateController(req, res) {
  sendAudio(res, await generate(req.valid.body));
}
