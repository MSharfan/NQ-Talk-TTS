// Cost-guard tests run with their own tiny limits (separate process via node --test)
process.env.DAILY_CREDIT_BUDGET = '50';
process.env.PREVIEW_RATE_PER_MIN = '1000';
process.env.GENERATE_RATE_PER_MIN = '2';

import './helpers/env.js';
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

const { default: app } = await import('../src/app.js');
const { loadEnv } = await import('../src/config/env.js');

const VOICE = 'mock-en-US-Standard-A';

describe('daily character budget', () => {
  test('blocks synthesis once the budget is spent, cache hits stay free', async () => {
    const a = 'x'.repeat(30);
    const first = await request(app).post('/api/tts/preview').send({ text: a, voiceId: VOICE });
    assert.equal(first.status, 200); // 30/50 used

    const cached = await request(app).post('/api/tts/preview').send({ text: a, voiceId: VOICE });
    assert.equal(cached.status, 200); // free

    const over = await request(app)
      .post('/api/tts/preview')
      .send({ text: 'y'.repeat(30), voiceId: VOICE }); // would be 60/50
    assert.equal(over.status, 429);
    assert.equal(over.body.error.code, 'DAILY_BUDGET_EXCEEDED');
  });
});

describe('rate limiting', () => {
  test('generate endpoint is limited per minute', async () => {
    const send = () =>
      request(app).post('/api/tts/generate').send({ text: '', voiceId: VOICE }); // cheap 400s still count
    await send();
    await send();
    const third = await send();
    assert.equal(third.status, 429);
    assert.equal(third.body.error.code, 'RATE_LIMITED');
  });
});

describe('env validation', () => {
  test('google provider accepts Application Default Credentials', () => {
    assert.equal(loadEnv({ TTS_PROVIDER: 'google' }).TTS_PROVIDER, 'google');
  });

  test('bad numbers are rejected', () => {
    assert.throws(() => loadEnv({ PORT: 'abc' }), /Invalid environment/);
  });

  test('defaults are cost-safe', () => {
    const e = loadEnv({});
    assert.equal(e.TTS_PROVIDER, 'google');
    assert.deepEqual(e.allowedTiers, ['standard', 'wavenet']);
  });
});
