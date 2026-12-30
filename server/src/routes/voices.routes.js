import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { previewLimiter } from '../middleware/rateLimit.js';
import { voicesQuery, sampleParams } from '../validators/tts.schema.js';
import { asyncHandler } from '../utils/AppError.js';
import { voicesController, sampleController } from '../controllers/voices.controller.js';

const router = Router();

router.get('/', validate(voicesQuery, 'query'), asyncHandler(voicesController));
router.get(
  '/:id/sample',
  previewLimiter,
  validate(sampleParams, 'params'),
  asyncHandler(sampleController),
);

export default router;
