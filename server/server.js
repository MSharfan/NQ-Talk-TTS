import app from './src/app.js';
import { env } from './src/config/env.js';
import { logger } from './src/utils/logger.js';

const server = app.listen(env.PORT, () => {
  logger.info('server_started', { port: env.PORT, provider: env.TTS_PROVIDER, env: env.NODE_ENV });
});

const shutdown = (signal) => {
  logger.info('shutting_down', { signal });
  server.close(() => process.exit(0));
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
