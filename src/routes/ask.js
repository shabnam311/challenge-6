import { Router } from 'express';
import { askQuestion } from '../ai/gemini.js';
import { validate, askBodySchema } from '../middleware/validate.js';
import { aiLimiter } from '../middleware/rateLimit.js';

const router = Router();

/**
 * POST /api/ask
 * Grounded natural language Q&A about air quality, winter smog, and indoor health.
 */
router.post('/ask', aiLimiter, validate('body', askBodySchema), async (req, res, next) => {
  try {
    const { question, aqi, pm25, city, profile, lang } = req.body;

    const result = await askQuestion({
      question,
      aqi,
      pm25,
      city,
      profile,
      lang
    });

    res.status(200).json({
      answer: result.answer,
      source: result.source,
      lang
    });
  } catch (err) {
    next(err);
  }
});

export default router;
