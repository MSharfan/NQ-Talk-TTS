// Import this FIRST in every test file so config/env.js sees test values.
process.env.NODE_ENV = 'test';
process.env.TTS_PROVIDER = 'mock';
delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
process.env.PREVIEW_RATE_PER_MIN ??= '1000';
process.env.GENERATE_RATE_PER_MIN ??= '1000';
process.env.DAILY_CREDIT_BUDGET ??= '1000000';
