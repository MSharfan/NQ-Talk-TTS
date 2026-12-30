import { Router } from 'express';
import ttsRoutes from './tts.routes.js';
import voicesRoutes from './voices.routes.js';
import { env } from '../config/env.js';
import { usage } from '../services/tts/ttsService.js';

const router = Router();

router.get('/health', (_req, res) => res.json({ status: 'ok', provider: env.TTS_PROVIDER, budget: usage() }));

// What the UI shows in its credits panel. Shared by everyone until accounts exist.
router.get('/usage', (_req, res) =>
  res.json({ unit: 'credits', scope: 'shared', provider: env.TTS_PROVIDER, ...usage() }),
);

router.use('/voices', voicesRoutes);
router.use('/tts', ttsRoutes);

export default router;
