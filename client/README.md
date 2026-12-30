# Glowtalk client

React + Vite frontend for the TTS server. Glassmorphism panels over neon light, with a live glowing waveform in the player.

## Run it

```bash
npm install
npm run dev          # http://localhost:5173
```

Start the API first (`npm run dev` in `server/`). The client expects it at `http://localhost:5000`.
If yours runs elsewhere, copy `.env.example` to `.env.local` and change `VITE_API_URL`.
The server's `CORS_ORIGIN` must include the client's address (default `http://localhost:5173`).

## What it does

- Loads voices from `GET /api/voices` and groups them by language (names come from `Intl.DisplayNames`)
- Voice cards show the voice name, accent, gender, model family, a 1-4 naturalness score, credits per character and a
  play button for a short sample. Premium voices (magenta) are listed apart from basic ones (cyan), and a
  "what do these mean?" panel explains each family in plain words.
- Picks a default language from your browser language, and remembers your choices in `localStorage`
- **Generate speech** is the main action (full audio file, up to 5,000 characters). **Preview** is the quiet one
  (first 200 characters). Both show the credits they will use before you press them.
- Speed, volume, pitch and MP3/WAV map onto the API's `settings`. Controls a voice can't use are switched off with a reason.
- Stability, Noise clean and Breath control appear as locked "Coming soon" controls. The current voice engine has no
  such settings, so nothing is wired to them.
- The player autoplays new audio, shows a live waveform (Web Audio analyser), a seek bar, and a download button
- Shows credits used and whether the audio was a free saved copy (`X-Credits-Used`, `X-Cache`)
- The meter at the top shows credits left today (`GET /api/usage`). Opening it answers: is this daily, when does it
  reset (in the visitor's time zone), does Preview cost credits, what happens when credits run out.
- Buttons switch off with an explanation when a job needs more credits than are left
- Server errors appear as readable messages. If the API is down, you get a "Try again" action.

## Structure

```
src/
  App.jsx               state, API calls, layout
  lib/api.js            fetch helpers + ApiError
  lib/constants.js      app name, limits, sample sentences
  lib/voices.js         language / voice labels, character counting
  lib/credits.js        credit rates, reset-time formatting
  hooks/useVoices.js    voice loading
  hooks/useSamplePlayer.js  one-at-a-time voice samples
  components/           VoicePicker, Composer, Settings, Player, UsageMeter, Alert
  styles.css            design tokens, glass + neon styling
```

## Change the look

All colors, radii and fonts are tokens at the top of `src/styles.css`
(`--cyan`, `--violet`, `--magenta`, `--glass-fill`, `--font-display`...). The product name is
`APP_NAME` in `src/lib/constants.js`. Fonts (Unbounded and Figtree) load from Google Fonts in `index.html`,
and the page falls back to system fonts if they can't load.

## Notes

- `PREVIEW_MAX` and `GENERATE_MAX` in `src/lib/constants.js` must match the server's limits.
- Sample sentences exist for English, Hindi, Kannada and Tamil. Add more in `SAMPLES`; languages without one hide the button.
- Playing the waveform uses a blob URL from the API response, so it works without any extra CORS setup.
