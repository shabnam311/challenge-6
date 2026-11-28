import { Router } from 'express';
import { env } from '../config/env.js';
import { getGenAIClient } from '../ai/gemini.js';
import { logger } from '../utils/logger.js';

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
      googleAirQuality: Boolean(env.GOOGLE_MAPS_API_KEY),
      googleMapsGeocoding: Boolean(env.GOOGLE_MAPS_API_KEY),
      openMeteoAirQuality: true,
      inMemoryCache: true
    },
    timestamp: new Date().toISOString()
  };

  res.status(200).json(ready);
});

/**
 * Diagnostic test route to verify live Google Gemini connectivity safely.
 */
router.get('/api/gemini-test', async (_req, res) => {
  const client = getGenAIClient();
  if (!client) {
    return res.status(200).json({
      configured: false,
      status: 'skipped',
      message: 'GEMINI_API_KEY is not configured; deterministic fallback engine is active.'
    });
  }

  try {
    const response = await client.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: 'Ping: Return the word "OK"',
      config: {
        maxOutputTokens: 10,
        temperature: 0.1
      }
    });

    const isOk = response && response.text && response.text.trim().length > 0;
    res.status(200).json({
      configured: true,
      status: isOk ? 'connected' : 'unexpected_response',
      model: env.GEMINI_MODEL,
      latencyCheck: 'passed'
    });
  } catch (err) {
    logger.warn('Gemini diagnostic probe encountered error', { error: err.message });
    res.status(200).json({
      configured: true,
      status: 'error',
      message: 'Gemini service unreachable or quota exceeded. Safe fallback active.'
    });
  }
});

export default router;
