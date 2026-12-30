import './helpers/env.js';
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

const { default: app } = await import('../src/app.js');
const { _resetForTests } = await import('../src/services/tts/ttsService.js');
const { parseWav, wavDurationMs } = await import('../src/utils/wav.js');

const VOICE = 'mock-en-US-Standard-A';
const binary = (res, cb) => {
  const chunks = [];
  res.on('data', (c) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
};

beforeEach(() => _resetForTests());

describe('GET /api/health', () => {
  test('reports provider and budget', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.provider, 'mock');
    assert.ok(res.body.budget.limit > 0);
  });
});

describe('GET /api/voices', () => {
  test('returns voices with the fields the UI needs', async () => {
    const res = await request(app).get('/api/voices');
    assert.equal(res.status, 200);
    const v = res.body.voices.find((x) => x.id === VOICE);
    for (const key of ['id', 'name', 'displayName', 'language', 'gender', 'tierLabel', 'quality', 'premium', 'creditsPerChar', 'blurb', 'supports', 'hasSample']) {
      assert.ok(key in v, `missing ${key}`);
    }
    assert.equal(v.displayName, 'Voice A');
    assert.equal(v.premium, false);
  });

  test('hides voices from tiers that are not allowed (premium)', async () => {
    const res = await request(app).get('/api/voices');
    assert.ok(!res.body.voices.some((v) => v.id.includes('Chirp3')));
  });

  test('filters by language prefix', async () => {
    const res = await request(app).get('/api/voices?language=hi');
    assert.ok(res.body.voices.length >= 1);
    assert.ok(res.body.voices.every((v) => v.language.startsWith('hi')));
  });
});

describe('POST /api/tts/preview', () => {
  const body = { text: 'Hello world, this is a preview.', voiceId: VOICE };

  test('returns playable WAV bytes with billing headers', async () => {
    const res = await request(app).post('/api/tts/preview').send(body).buffer().parse(binary);
    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /audio\/wav/);
    assert.equal(res.headers['x-chars-billed'], String(body.text.length));
    assert.equal(res.headers['x-cache'], 'MISS');
    assert.ok(res.headers['x-request-id']);
    assert.ok(parseWav(res.body).data.length > 0);
  });

  test('second identical request is served from cache and bills 0', async () => {
    await request(app).post('/api/tts/preview').send(body);
    const res = await request(app).post('/api/tts/preview').send(body);
    assert.equal(res.headers['x-cache'], 'HIT');
    assert.equal(res.headers['x-chars-billed'], '0');
  });

  test('different settings do not share a cache entry', async () => {
    await request(app).post('/api/tts/preview').send(body);
    const res = await request(app)
      .post('/api/tts/preview')
      .send({ ...body, settings: { speed: 1.5 } });
    assert.equal(res.headers['x-cache'], 'MISS');
  });

  test('rejects text over the preview limit', async () => {
    const res = await request(app)
      .post('/api/tts/preview')
      .send({ text: 'a'.repeat(201), voiceId: VOICE });
    assert.equal(res.status, 413);
    assert.equal(res.body.error.code, 'TEXT_TOO_LONG');
  });

  test('counts characters, not bytes, for non-Latin text', async () => {
    const hindi = 'नमस्ते '.repeat(25).trim(); // ~174 code points, far more than 200 bytes
    const res = await request(app)
      .post('/api/tts/preview')
      .send({ text: hindi, voiceId: 'mock-hi-IN-Standard-A' });
    assert.equal(res.status, 200);
  });

  test('unknown voice -> 404 VOICE_NOT_FOUND', async () => {
    const res = await request(app).post('/api/tts/preview').send({ text: 'hi', voiceId: 'nope' });
    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, 'VOICE_NOT_FOUND');
  });

  test('premium-tier voice is refused even if the id is known', async () => {
    const res = await request(app)
      .post('/api/tts/preview')
      .send({ text: 'hi', voiceId: 'mock-en-US-Chirp3-HD-Aoede' });
    assert.equal(res.status, 404);
  });

  test('validation errors use the standard error shape', async () => {
    const res = await request(app).post('/api/tts/preview').send({ text: '', voiceId: VOICE });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'INVALID_REQUEST');
    assert.equal(typeof res.body.error.message, 'string');
  });

  test('out-of-range settings are rejected', async () => {
    const res = await request(app)
      .post('/api/tts/preview')
      .send({ ...body, settings: { speed: 9 } });
    assert.equal(res.status, 400);
  });

  test('malformed JSON -> INVALID_JSON', async () => {
    const res = await request(app)
      .post('/api/tts/preview')
      .set('Content-Type', 'application/json')
      .send('{"text": ');
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'INVALID_JSON');
  });
});

describe('POST /api/tts/generate', () => {
  test('short text -> one chunk', async () => {
    const res = await request(app)
      .post('/api/tts/generate')
      .send({ text: 'A short sentence.', voiceId: VOICE })
      .buffer()
      .parse(binary);
    assert.equal(res.status, 200);
    assert.equal(res.headers['x-chunks'], '1');
  });

  test('long text is chunked and stitched into one valid WAV', async () => {
    const sentence = 'This is one fairly ordinary sentence for testing purposes. ';
    const text = sentence.repeat(82).trim(); // ~4840 chars: under the 5000 limit, over one 4500-byte chunk
    assert.ok(text.length > 4500 && text.length <= 5000);
    const res = await request(app)
      .post('/api/tts/generate')
      .send({ text, voiceId: VOICE })
      .buffer()
      .parse(binary);
    assert.equal(res.status, 200);
    assert.ok(Number(res.headers['x-chunks']) >= 2);
    assert.ok(wavDurationMs(res.body) > 0);
  });

  test('over the generate limit -> TEXT_TOO_LONG', async () => {
    const res = await request(app)
      .post('/api/tts/generate')
      .send({ text: 'a'.repeat(5001), voiceId: VOICE });
    assert.equal(res.status, 413);
    assert.equal(res.body.error.code, 'TEXT_TOO_LONG');
  });
});

describe('misc', () => {
  test('unknown route -> NOT_FOUND in standard shape', async () => {
    const res = await request(app).get('/api/nothing');
    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, 'NOT_FOUND');
  });
});
