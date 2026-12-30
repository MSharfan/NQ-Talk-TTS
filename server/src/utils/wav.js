/**
 * Tiny WAV helpers: build a PCM WAV, and stitch several PCM WAVs into one.
 * (MP3 chunks can simply be concatenated; WAV needs its header rewritten.)
 */

export function buildWav(pcm, { sampleRate = 24000, channels = 1, bitsPerSample = 16 } = {}) {
  const header = Buffer.alloc(44);
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // fmt chunk size
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE((channels * bitsPerSample) / 8, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

export function parseWav(buf) {
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Not a WAV file');
  }
  let offset = 12;
  let fmt = null;
  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (id === 'fmt ') {
      fmt = {
        channels: buf.readUInt16LE(start + 2),
        sampleRate: buf.readUInt32LE(start + 4),
        bitsPerSample: buf.readUInt16LE(start + 14),
      };
    } else if (id === 'data') {
      // Some encoders stream with a bogus size, so clamp to what we have
      const end = Math.min(start + size, buf.length);
      if (!fmt) throw new Error('WAV data before fmt chunk');
      return { ...fmt, data: buf.subarray(start, end) };
    }
    offset = start + size + (size % 2);
  }
  throw new Error('WAV has no data chunk');
}

export function stitchWavs(buffers) {
  if (buffers.length === 1) return buffers[0];
  const parsed = buffers.map(parseWav);
  const { sampleRate, channels, bitsPerSample } = parsed[0];
  return buildWav(Buffer.concat(parsed.map((p) => p.data)), { sampleRate, channels, bitsPerSample });
}

export function wavDurationMs(buf) {
  const { sampleRate, channels, bitsPerSample, data } = parseWav(buf);
  return Math.round((data.length / ((sampleRate * channels * bitsPerSample) / 8)) * 1000);
}
