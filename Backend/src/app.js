import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { notFound, errorHandler } from './middleware/error.js';
import { LOCAL_UPLOAD_DIR, serveMedia } from './services/storage.js';

const app = express();

// Cloud Run / reverse proxies set X-Forwarded-* headers.
app.set('trust proxy', 1);

// Images are loaded cross-origin by the storefront, admin and mobile app.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    // Mobile apps and payment webhooks send no Origin header, so requests without one are allowed.
    origin: (origin, cb) => {
      if (!origin || env.clientOrigins.length === 0 || env.clientOrigins.includes(origin)) return cb(null, true);
      if (env.nodeEnv !== 'production') {
        try {
          const host = new URL(origin).hostname;
          if (host === 'localhost' || host === '127.0.0.1') return cb(null, true);
        } catch {
          /* ignore malformed origins */
        }
      }
      cb(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  })
);
// rawBody is kept for verifying payment webhook signatures.
app.use(express.json({ limit: '2mb', verify: (req, _res, buf) => (req.rawBody = buf) }));
if (env.nodeEnv !== 'test') app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));

app.use('/uploads', serveMedia);
app.use('/uploads', express.static(LOCAL_UPLOAD_DIR, { maxAge: '30d', immutable: true }));
app.get('/', (_req, res) => res.json({ name: 'EBK API', version: '1.1.0', docs: '/api/health' }));
app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

export default app;
