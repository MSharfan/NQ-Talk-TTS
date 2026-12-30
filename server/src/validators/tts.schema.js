import { z } from 'zod';

const settings = z
  .object({
    speed: z.number().min(0.5).max(2).default(1),
    pitch: z.number().min(-10).max(10).default(0), // semitones
    volume: z.number().min(-10).max(6).default(0), // dB
    format: z.enum(['mp3', 'wav']).default('mp3'),
  })
  .default({ speed: 1, pitch: 0, volume: 0, format: 'mp3' });

// Length limits live in ttsService (they differ for preview vs generate)
export const ttsBody = z.object({
  text: z.string().trim().min(1, 'text is required'),
  voiceId: z.string().min(1, 'voiceId is required').max(100),
  settings,
});

export const voicesQuery = z.object({
  language: z.string().min(2).max(10).optional(),
});

export const sampleParams = z.object({
  id: z.string().min(1).max(100),
});
