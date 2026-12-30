import 'dotenv/config';
import { z } from 'zod';

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    CORS_ORIGIN: z.string().default('http://localhost:5173,https://nq-talk-tts.vercel.app,https://nq-talk-tts-git-main-sharfans-projects.vercel.app'),

    TTS_PROVIDER: z.enum(['mock', 'google']).default('google'),
    // Optional when Google Application Default Credentials are available (for example, on GCP).
    GOOGLE_APPLICATION_CREDENTIALS: z.string().optional(),
    // Comma separated. Keep to cheap tiers while developing.
    ALLOWED_VOICE_TIERS: z.string().default('standard,wavenet'),

    MAX_PREVIEW_CHARS: z.coerce.number().int().positive().default(200),
    MAX_GENERATE_CHARS: z.coerce.number().int().positive().default(5000),
    // Hard cap on credits spent per UTC day (cost guard). 1 credit = 1 character on a Standard voice.
    DAILY_CREDIT_BUDGET: z.coerce.number().int().positive().optional(),
    // Old name for the same setting, still accepted so existing .env files keep working
    DAILY_CHAR_BUDGET: z.coerce.number().int().positive().optional(),
    // Where generated voice samples are saved so they survive restarts (not used in tests)
    SAMPLE_CACHE_DIR: z.string().default('./.cache/samples'),

    PREVIEW_RATE_PER_MIN: z.coerce.number().int().positive().default(20),
    GENERATE_RATE_PER_MIN: z.coerce.number().int().positive().default(6),
  });

export function loadEnv(source = process.env) {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  const env = parsed.data;
  return {
    ...env,
    dailyCreditBudget: env.DAILY_CREDIT_BUDGET ?? env.DAILY_CHAR_BUDGET ?? 100000,
    allowedTiers: env.ALLOWED_VOICE_TIERS.split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean),
    isTest: env.NODE_ENV === 'test',
  };
}

// Fails fast at startup if anything is missing or wrong
export const env = loadEnv();
