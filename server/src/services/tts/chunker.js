/**
 * Split long text into chunks that fit a provider's per-request byte limit.
 * Prefers sentence boundaries, then clause boundaries, then whitespace,
 * and only hard-splits (on code points, never mid-character) as a last resort.
 * Works for multi-byte scripts (Hindi, Kannada, Chinese, ...).
 */

const byteLen = (s) => Buffer.byteLength(s, 'utf8');

// Sentence enders for Latin, Devanagari danda, CJK, Arabic, Armenian, Myanmar
const SENTENCE_END = /(?<=[.!?\u0964\u0965\u3002\uff01\uff1f\u061f\u06d4\u0589\u104b])\s+|\n+/u;
const CLAUSE_END = /(?<=[,;:\u3001\uff0c\uff1b\u060c])\s*/u;

function hardSplit(text, maxBytes) {
  const out = [];
  let cur = '';
  for (const ch of text) {
    if (byteLen(cur + ch) > maxBytes) {
      out.push(cur);
      cur = '';
    }
    cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

function splitBySeparator(text, regex, maxBytes) {
  const parts = text.split(regex).filter((p) => p && p.trim());
  const out = [];
  let cur = '';
  for (const part of parts) {
    const candidate = cur ? `${cur} ${part}` : part;
    if (byteLen(candidate) <= maxBytes) {
      cur = candidate;
    } else {
      if (cur) out.push(cur);
      cur = part;
    }
  }
  if (cur) out.push(cur);
  return out;
}

export function splitText(text, maxBytes = 4500) {
  const clean = text.trim();
  if (!clean) return [];
  if (byteLen(clean) <= maxBytes) return [clean];

  const chunks = [];
  for (const sentenceChunk of splitBySeparator(clean, SENTENCE_END, maxBytes)) {
    if (byteLen(sentenceChunk) <= maxBytes) {
      chunks.push(sentenceChunk);
      continue;
    }
    // A single "sentence" is too long: try clauses, then words, then hard split
    for (const clauseChunk of splitBySeparator(sentenceChunk, CLAUSE_END, maxBytes)) {
      if (byteLen(clauseChunk) <= maxBytes) {
        chunks.push(clauseChunk);
        continue;
      }
      for (const wordChunk of splitBySeparator(clauseChunk, /\s+/u, maxBytes)) {
        if (byteLen(wordChunk) <= maxBytes) chunks.push(wordChunk);
        else chunks.push(...hardSplit(wordChunk, maxBytes));
      }
    }
  }
  return chunks;
}

/** Characters as providers count them: code points, spaces and newlines included. */
export const countChars = (text) => [...text].length;
