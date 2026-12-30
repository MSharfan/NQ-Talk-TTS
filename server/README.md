# TTS Server (Milestone 1: engine proof of concept)

Express API that turns text into speech through a swappable provider adapter.
Ships with a **mock provider** (free, offline) and a **Google Cloud Text-to-Speech** adapter.

```
Client (Postman / React)
        |
   routes -> validate -> controller -> ttsService -> provider adapter -> Google / mock
                                           |
                       cost guards: length limits, preview cache, daily character budget
```

## Quick start (Google Cloud Text-to-Speech)

```bash
npm install
cp .env.example .env
npm run dev               # http://localhost:5000
```

Try it with `requests.http` (VS Code REST Client) or curl:

```bash
curl http://localhost:5000/api/voices
curl -X POST http://localhost:5000/api/tts/preview \
  -H "Content-Type: application/json" \
  -d '{"text":"Hello world","voiceId":"en-US-Standard-C"}' \
  --output preview.mp3
```

Google Cloud credentials are required for real synthesis. See **Switching to Google (real speech)**
below. Set `TTS_PROVIDER=mock` to use the offline beep provider during development.

## API contract

| Method | Path | Body / query | Success |
|---|---|---|---|
| GET | `/api/health` | | `{ status, provider, budget }` |
| GET | `/api/usage` | | `{ unit: "credits", scope: "shared", provider, used, limit, remaining, resetsAt }` |
| GET | `/api/voices?language=hi` | optional language prefix | `{ voices: [Voice] }` (see below) |
| GET | `/api/voices/:id/sample` | | a short spoken sample (audio bytes), made once then cached |
| POST | `/api/tts/preview` | `{ text (max 200), voiceId, settings? }` | audio bytes |
| POST | `/api/tts/generate` | `{ text (max 5000), voiceId, settings? }` | audio bytes |

`settings` (all optional): `{ speed: 0.5-2 (1), pitch: -10..10 semitones (0), volume: -10..6 dB (0), format: "mp3" | "wav" (mp3) }`.
Settings a voice doesn't support (see `supports` below) are dropped by the server, not rejected.

A `Voice`:

```json
{
  "id": "en-IN-Chirp3-HD-Zephyr", "name": "en-IN-Chirp3-HD-Zephyr", "displayName": "Zephyr",
  "language": "en-IN", "gender": "FEMALE",
  "tier": "chirp3-hd", "tierLabel": "Chirp 3 HD", "quality": 4, "premium": true,
  "creditsPerChar": 4, "blurb": "The most human-sounding and expressive voice.",
  "supports": { "speed": true, "pitch": false, "volume": true }, "hasSample": true
}
```

Audio responses are binary. Read these headers:

- `Content-Type`: `audio/mpeg` or `audio/wav`
- `X-Chars-Billed`: characters sent to the provider (0 on a cache hit)
- `X-Credits-Used`: credits spent (characters x the voice's rate, 0 on a cache hit)
- `X-Cache`: `HIT` or `MISS` (preview only)
- `X-Chunks`: how many provider calls a generate request needed
- `X-Request-Id`

Every error has the same shape: `{ "error": { "code": "...", "message": "..." } }`

| Code | Status | Meaning |
|---|---|---|
| `INVALID_REQUEST` / `INVALID_JSON` | 400 | bad body, out-of-range settings |
| `VOICE_NOT_FOUND` | 404 | unknown voice, or a voice from a blocked tier |
| `TEXT_TOO_LONG` | 413 | over the preview / generate limit |
| `RATE_LIMITED` | 429 | per-minute limit or provider quota |
| `DAILY_BUDGET_EXCEEDED` | 429 | daily character budget spent |
| `PROVIDER_AUTH` / `PROVIDER_DOWN` / `PROVIDER_ERROR` | 502 | upstream problems |

React example:

```js
const res = await fetch('http://localhost:5000/api/tts/preview', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ text, voiceId }),
});
if (!res.ok) throw (await res.json()).error;
const url = URL.createObjectURL(await res.blob());
new Audio(url).play();
```

## Switching to Google (real speech)

1. Create a Google Cloud project and **enable billing** (required, even for the free tier).
2. Enable the **Cloud Text-to-Speech API**.
3. **Before anything else, set protections:** a budget alert (Billing -> Budgets & alerts) and a
   per-day quota on the API (APIs & Services -> Cloud Text-to-Speech API -> Quotas).
4. Create a service account with the *Cloud Text-to-Speech* user role and download its JSON key.
   Put it in `credentials/` (git-ignored) and **never commit it**.
5. In `.env`:
   ```
   TTS_PROVIDER=google
   GOOGLE_APPLICATION_CREDENTIALS=./credentials/google-tts.json
   ```
6. Set `TTS_PROVIDER=google`, restart, and call `GET /api/voices`. Check that the languages you want (Hindi, Kannada, Tamil...) appear.

Free allowances and prices change, so confirm them on Google's pricing page.

## Cost guards (all on by default)

- Only the voice families in `ALLOWED_VOICE_TIERS` are exposed (default `standard,wavenet`).
  To offer Neural2, Chirp 3 HD or Studio voices, list them there and restart the server.
- `MAX_PREVIEW_CHARS=200`, `MAX_GENERATE_CHARS=5000`
- `DAILY_CREDIT_BUDGET=100000`: a global cap on credits spent per UTC day, shared by all visitors
  (in memory, so it resets on restart; move it to PostgreSQL per user when accounts arrive).
  The old name `DAILY_CHAR_BUDGET` still works.
- Preview results are cached, so repeat previews cost nothing
- Rate limits per minute on preview and generate
- Failed provider calls refund their reserved budget
- Env vars are validated at startup. Google authentication uses `GOOGLE_APPLICATION_CREDENTIALS` when set, or Google Application Default Credentials otherwise.
- User text is never logged

## Credits

1 credit = 1 character on a Standard voice. Other voice families use more credits per character:

| Family | Credits per character | Group in the UI |
|---|---|---|
| Standard | 1 | Basic |
| WaveNet | 2 | Basic |
| Neural2 | 3 | Premium |
| Chirp 3 HD | 4 | Premium |
| Studio | 6 | Premium |

These rates are **the app's own pricing**, not Google's. They live in `src/services/tts/tiers.js`, together with each
family's plain-language description, naturalness score and the settings it supports. Edit that one file and the API,
the daily budget and the whole UI follow. Real Google prices differ between families (Studio costs far more than
the rest), so line the rates up with your real costs before charging anyone.

Repeated previews and cached voice samples cost 0. A sample is a fixed line per language
(`src/services/tts/sampleTexts.js`), synthesized once per voice and saved in `.cache/samples/` so it survives restarts.
Languages without a sample line simply have no play button (`hasSample: false`).

## How long text works

`generate` splits text on sentence boundaries (including the Hindi danda and CJK punctuation)
into chunks under 4500 bytes, calls the provider once per chunk **in order**, and stitches the
audio: MP3 by concatenation, WAV by rewriting the header. Characters are counted as code points,
so Hindi and Kannada text isn't over-counted by byte length.

## Adding another provider

Create `src/providers/azureTts.js` that exports `{ name, listVoices(), synthesize() }` as
described in `src/providers/index.js`, register it there, and add it to the `TTS_PROVIDER`
enum in `src/config/env.js`. Nothing else changes.

## Structure

```
server.js                 starts the server
src/app.js                Express setup
src/config/env.js         validated environment
src/routes/               URL -> controller wiring, rate limits, validation
src/controllers/          HTTP in/out only
src/services/tts/         ttsService, tiers, sampleTexts, chunker, previewCache, dailyBudget
src/providers/            mockTts, googleTts (the only file that imports the Google SDK)
src/middleware/           requestId, validate, rateLimit, errorHandler
src/validators/           zod schemas
src/utils/                AppError, logger, wav helpers
tests/                    node:test + supertest
```

## Next (Milestone 2+)

Frontend against this contract, then auth, PostgreSQL (users, credits, generations),
object storage for audio, and billing. `X-Chars-Billed` / `charsBilled` is where credits plug in.
