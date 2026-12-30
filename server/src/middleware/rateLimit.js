import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

const make = (limit) =>
  rateLimit({
    windowMs: 60 * 1000,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) =>
      res.status(429).json({
        error: { code: 'RATE_LIMITED', message: 'Too many requests, slow down.' },
      }),
  });

export const previewLimiter = make(env.PREVIEW_RATE_PER_MIN);
export const generateLimiter = make(env.GENERATE_RATE_PER_MIN);
