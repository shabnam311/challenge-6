import { Router } from 'express';
import { env } from '../config/env.js';

const router = Router();

/**
 * Liveness probe for Google Cloud Run / Kubernetes.
 */
router.get('/healthz', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

/**
 * Readiness probe reporting subsystem availability without exposing secrets.
 */
router.get('/readyz', (_req, res) => {
  const ready = {
    status: 'ready',
    services: {
      gemini: Boolean(env.GEMINI_API_KEY),
      geminiModel: env.GEMINI_MODEL,
      googleMapsGeocoding: Boolean(env.GOOGLE_MAPS_API_KEY),
      openMeteoAirQuality: true,
      inMemoryCache: true
    },
    timestamp: new Date().toISOString()
  };

  res.status(200).json(ready);
});

export default router;
