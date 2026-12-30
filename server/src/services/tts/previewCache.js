import { createHash } from 'node:crypto';

/** Small in-memory LRU for preview audio. Keyed by hash(text + voice + settings). */
export class PreviewCache {
  constructor(maxEntries = 100) {
    this.max = maxEntries;
    this.map = new Map();
  }

  static key(text, voiceId, settings) {
    return createHash('sha256')
      .update(
        JSON.stringify([text, voiceId, settings.speed, settings.pitch, settings.volume, settings.format]),
      )
      .digest('hex');
  }

  get(key) {
    if (!this.map.has(key)) return undefined;
    const value = this.map.get(key);
    this.map.delete(key); // refresh recency
    this.map.set(key, value);
    return value;
  }

  set(key, value) {
    this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.max) this.map.delete(this.map.keys().next().value);
  }

  clear() {
    this.map.clear();
  }
}
