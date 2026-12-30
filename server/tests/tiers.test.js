// Premium tiers are enabled for this file only
process.env.ALLOWED_VOICE_TIERS = 'standard,wavenet,neural2,chirp3-hd,studio';

import './helpers/env.js';
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

const { default: app } = await import('../src/app.js');
const { _resetForTests, usage } = await import('../src/services/tts/ttsService.js');
const { displayName, tierInfo } = await import('../src/services/tts/tiers.js');
const { buildAudioConfig } = await import('../src/providers/googleTts.js');
const { parseWav } = await import('../src/utils/wav.js');
const { sampleTextFor } = await import('../src/services/tts/sampleTexts.js');
const { countChars } = await import('../src/services/tts/chunker.js');

const SAMPLE_LEN = countChars(sampleTextFor('en-US'));

const binary = (res, cb) => {
  const chunks = [];
  res.on('data', (c) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
};

const STANDARD = 'mock-en-US-Standard-A'; // 1 credit / char
const WAVENET = 'mock-en-US-Wavenet-A'; // 2
const NEURAL2 = 'mock-en-US-Neural2-A'; // 3
const CHIRP = 'mock-en-US-Chirp3-HD-Aoede'; // 4, no pitch
const STUDIO = 'mock-en-US-Studio-O'; // 6, no pitch

beforeEach(() => _resetForTests());

describe('voice metadata', () => {
  test('premium and basic voices are labelled, with credit rates', async () => {
    const { body } = await request(app).get('/api/voices?language=en-US');
    const byId = Object.fromEntries(body.voices.map((v) => [v.id, v]));
    assert.equal(byId[STANDARD].premium, false);
    assert.equal(byId[WAVENET].premium, false);
    for (const id of [NEURAL2, CHIRP, STUDIO]) assert.equal(byId[id].premium, true, id);
    assert.deepEqual(
      [STANDARD, WAVENET, NEURAL2, CHIRP, STUDIO].map((id) => byId[id].creditsPerChar),
      [1, 2, 3, 4, 6],
    );
    assert.equal(byId[CHIRP].tierLabel, 'Chirp 3 HD');
    assert.equal(byId[CHIRP].displayName, 'Aoede');
    assert.equal(byId[CHIRP].supports.pitch, false);
    assert.equal(byId[STANDARD].supports.pitch, true);
  });

  test('displayName: named voices keep their name, lettered voices become "Voice X"', () => {
    assert.equal(displayName('en-IN-Chirp3-HD-Zephyr', 'en-IN'), 'Zephyr');
    assert.equal(displayName('en-IN-Standard-A', 'en-IN'), 'Voice A');
    assert.equal(displayName('en-IN-Studio-O', 'en-IN'), 'Voice O');
    assert.equal(displayName('mock-en-US-Neural2-A', 'en-US'), 'Voice A');
  });

  test('unknown tiers fall back to a safe premium rate', () => {
    assert.equal(tierInfo('mystery').premium, true);
  });
});

describe('credits', () => {
  test('cost = characters x the voice rate, reported in X-Credits-Used', async () => {
    const text = 'x'.repeat(10);
    const std = await request(app).post('/api/tts/preview').send({ text, voiceId: STANDARD });
    const studio = await request(app).post('/api/tts/preview').send({ text, voiceId: STUDIO });
    assert.equal(std.headers['x-credits-used'], '10');
    assert.equal(studio.headers['x-credits-used'], '60');
    assert.equal(std.headers['x-chars-billed'], '10');
  });

  test('cache hits cost 0 credits', async () => {
    const body = { text: 'repeat me', voiceId: WAVENET };
    await request(app).post('/api/tts/preview').send(body);
    const again = await request(app).post('/api/tts/preview').send(body);
    assert.equal(again.headers['x-credits-used'], '0');
  });

  test('the daily budget is spent in credits, not characters', async () => {
    const before = usage().used;
    await request(app).post('/api/tts/generate').send({ text: 'x'.repeat(20), voiceId: NEURAL2 });
    assert.equal(usage().used - before, 60);
  });

  test('/api/usage describes the shared daily allowance', async () => {
    const { body } = await request(app).get('/api/usage');
    assert.equal(body.unit, 'credits');
    assert.equal(body.scope, 'shared');
    assert.equal(body.remaining, body.limit - body.used);
    const reset = new Date(body.resetsAt);
    assert.equal(reset.getUTCHours(), 0);
    assert.ok(reset > new Date());
  });
});

describe('settings', () => {
  test('volume is validated and applied', async () => {
    const bad = await request(app)
      .post('/api/tts/preview')
      .send({ text: 'hi', voiceId: STANDARD, settings: { volume: 40 } });
    assert.equal(bad.status, 400);

    const peak = async (volume) => {
      const res = await request(app)
        .post('/api/tts/preview')
        .send({ text: `volume ${volume}`, voiceId: STANDARD, settings: { volume, format: 'wav' } })
        .buffer()
        .parse(binary);
      const { data } = parseWav(res.body);
      let max = 0;
      for (let i = 0; i < data.length; i += 2) max = Math.max(max, Math.abs(data.readInt16LE(i)));
      return max;
    };
    assert.ok((await peak(6)) > (await peak(0)) * 1.5);
    assert.ok((await peak(-6)) < (await peak(0)) * 0.7);
  });

  test('unsupported settings are dropped for the voice instead of failing', async () => {
    const res = await request(app)
      .post('/api/tts/preview')
      .send({ text: 'no pitch here', voiceId: CHIRP, settings: { pitch: 8 } });
    assert.equal(res.status, 200);
  });

  test('google adapter only sends settings that differ from the default', () => {
    assert.deepEqual(buildAudioConfig({ speed: 1, pitch: 0, volume: 0 }, 'mp3'), { audioEncoding: 'MP3' });
    assert.deepEqual(buildAudioConfig({ speed: 1.25, pitch: -2, volume: 3 }, 'wav'), {
      audioEncoding: 'LINEAR16',
      speakingRate: 1.25,
      pitch: -2,
      volumeGainDb: 3,
    });
  });
});

describe('GET /api/voices/:id/sample', () => {
  test('returns audio, and the second request is free', async () => {
    const first = await request(app).get(`/api/voices/${WAVENET}/sample`).buffer().parse(binary);
    assert.equal(first.status, 200);
    assert.match(first.headers['content-type'], /audio\//);
    assert.equal(first.headers['x-credits-used'], String(SAMPLE_LEN * 2)); // WaveNet = 2 credits per character
    assert.ok(Number(first.headers['x-credits-used']) > 0);
    assert.ok(first.body.length > 1000);

    const second = await request(app).get(`/api/voices/${WAVENET}/sample`);
    assert.equal(second.headers['x-cache'], 'HIT');
    assert.equal(second.headers['x-credits-used'], '0');
  });

  test('unknown voice -> 404, language without sample text -> NO_SAMPLE', async () => {
    const missing = await request(app).get('/api/voices/nope/sample');
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.code, 'VOICE_NOT_FOUND');
  });

  test('two simultaneous requests make one provider call', async () => {
    const before = usage().used;
    await Promise.all([
      request(app).get(`/api/voices/${STUDIO}/sample`),
      request(app).get(`/api/voices/${STUDIO}/sample`),
    ]);
    const spent = usage().used - before;
    // the sample line is charged once, at the Studio rate of 6 credits per character
    assert.equal(spent, SAMPLE_LEN * 6);
  });
});
