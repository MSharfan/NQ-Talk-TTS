import './helpers/env.js';
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

const { tierFromName, languageFromName } = await import('../src/providers/googleTts.js');

describe('google adapter helpers', () => {
  test('tierFromName', () => {
    assert.equal(tierFromName('en-US-Standard-A'), 'standard');
    assert.equal(tierFromName('hi-IN-Wavenet-B'), 'wavenet');
    assert.equal(tierFromName('en-US-Neural2-C'), 'neural2');
    assert.equal(tierFromName('en-US-Chirp3-HD-Aoede'), 'chirp3-hd');
    assert.equal(tierFromName('en-US-Studio-O'), 'studio');
  });

  test('languageFromName handles 2 and 3 letter language codes', () => {
    assert.equal(languageFromName('en-US-Standard-A'), 'en-US');
    assert.equal(languageFromName('kn-IN-Wavenet-A'), 'kn-IN');
    assert.equal(languageFromName('cmn-CN-Standard-A'), 'cmn-CN');
  });
});
