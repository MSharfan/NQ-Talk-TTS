import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { requestId } from './middleware/requestId.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import { logger } from './utils/logger.js';

const app = express();

// CORS allowed origins
const allowedOrigins = env.CORS_ORIGIN
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

console.log('Allowed CORS origins:', allowedOrigins);

app.disable('x-powered-by');
app.use(requestId);
app.use(helmet());

// CORS configuration
app.use(
  cors({
    origin: (origin, callback) => {
      const allowed = !origin || allowedOrigins.includes(origin);

      console.log('CORS check:', {
        origin,
        allowed,
      });

      callback(null, allowed);
    },
    exposedHeaders: [
      'X-Request-Id',
      'X-Chars-Billed',
      'X-Credits-Used',
      'X-Cache',
      'X-Chunks',
    ],
  }),
);

app.use(express.json({ limit: '50kb' }));

// Request log: ids, status and timing only. Never the text.
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    logger.info('request', {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl.split('?')[0],
      status: res.statusCode,
      ms: Date.now() - start,
    });
  });
  next();
});

// Root endpoint
app.get('/', (req, res) => {
  res.status(200).json({
    name: 'NQ SADA API',
    version: '0.1.0',
    status: 'online',
    mode: 'demo',
  });
});

// API routes
app.use('/api', routes);

// Error handling
app.use(notFound);
app.use(errorHandler);

export default app;