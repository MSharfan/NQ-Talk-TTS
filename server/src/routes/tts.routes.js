import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { previewLimiter, generateLimiter } from '../middleware/rateLimit.js';
import { ttsBody } from '../validators/tts.schema.js';
import { asyncHandler } from '../utils/AppError.js';
import { previewController, generateController } from '../controllers/tts.controller.js';

const router = Router();

router.post('/preview', previewLimiter, validate(ttsBody), asyncHandler(previewController));
router.post('/generate', generateLimiter, validate(ttsBody), asyncHandler(generateController));

export default router;
