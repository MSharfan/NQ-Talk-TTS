import { listVoices, sample } from '../services/tts/ttsService.js';
import { sendAudio } from './tts.controller.js';

export async function voicesController(req, res) {
  const voices = await listVoices({ language: req.valid.query.language });
  res.json({ voices });
}

export async function sampleController(req, res) {
  // A sample never changes for a given voice, so browsers may keep it for a day
  sendAudio(res, await sample(req.valid.params.id), { 'Cache-Control': 'public, max-age=86400' });
}
