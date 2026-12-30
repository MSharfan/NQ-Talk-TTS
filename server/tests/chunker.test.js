import './helpers/env.js';
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { splitText, countChars } from '../src/services/tts/chunker.js';

const bytes = (s) => Buffer.byteLength(s, 'utf8');

describe('splitText', () => {
  test('short text stays whole', () => {
    assert.deepEqual(splitText('Hello there.', 100), ['Hello there.']);
  });

  test('empty text -> no chunks', () => {
    assert.deepEqual(splitText('   ', 100), []);
  });

  test('splits on sentence boundaries and respects the byte limit', () => {
    const text = 'First sentence here. Second sentence here! Third one? Fourth sentence ends.';
    const chunks = splitText(text, 45);
    assert.ok(chunks.length > 1);
    assert.ok(chunks.every((c) => bytes(c) <= 45));
    // every chunk should end at a sentence end
    assert.ok(chunks.every((c) => /[.!?]$/.test(c)));
  });

  test('no words are lost or cut', () => {
    const text = Array.from({ length: 60 }, (_, i) => `Word${i}`).join(' ') + '.';
    const chunks = splitText(text, 80);
    assert.equal(chunks.join(' ').split(/\s+/).join(' '), text);
  });

  test('handles the Devanagari danda as a sentence end', () => {
    const text = 'यह पहला वाक्य है। यह दूसरा वाक्य है। यह तीसरा वाक्य है।';
    const chunks = splitText(text, 60); // Hindi is ~3 bytes per code point
    assert.ok(chunks.length > 1);
    assert.ok(chunks.every((c) => bytes(c) <= 60));
    assert.ok(chunks.every((c) => c.endsWith('।')));
  });

  test('never splits inside a multi-byte character, even with no spaces', () => {
    const text = 'ಕನ್ನಡ'.repeat(100); // one very long "word"
    const chunks = splitText(text, 50);
    assert.ok(chunks.every((c) => bytes(c) <= 50));
    assert.equal(chunks.join(''), text); // rejoined losslessly, no broken surrogates
  });

  test('a single oversized sentence falls back to clauses then words', () => {
    const text = Array.from({ length: 40 }, (_, i) => `clause${i}`).join(', ') + '.';
    const chunks = splitText(text, 60);
    assert.ok(chunks.every((c) => bytes(c) <= 60));
  });
});

describe('countChars', () => {
  test('counts code points, including spaces and newlines', () => {
    assert.equal(countChars('a b\nc'), 5);
    assert.equal(countChars('नमस्ते'), 6);
    assert.equal(countChars('😀'), 1);
  });
});
