import { Router } from 'express';
import { getAirQuality } from '../services/airQuality.js';
import { generateDayPlan } from '../engine/dayPlan.js';
import { generateIndoorTips } from '../engine/indoorTips.js';
import { generateSwapTips } from '../engine/swapTips.js';
import {
  calculateImpactSummary,
  calculateCigaretteExposure,
  IMPACT_DISCLOSURES
} from '../engine/impact.js';
import { getBandDetails, isSensitive } from '../engine/aqiBands.js';
import { rewritePlanWithGemini } from '../ai/gemini.js';
import { generateCalendarReminderUrl } from '../services/calendar.js';
import { validate, cityQuerySchema, planBodySchema } from '../middleware/validate.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { AppError } from '../middleware/errorHandler.js';
import { stripHtmlTags, truncate } from '../utils/sanitize.js';

const router = Router();

/**
 * GET /api/air?city=
 * Geocode + live air quality lookup with server caching and graceful sample fallback.
 */
router.get('/air', validate('query', cityQuerySchema), async (req, res, next) => {
  try {
    const { city } = req.query;
    const reading = await getAirQuality(city);

    if (reading.notFound) {
      return next(
        new AppError(
          'CITY_NOT_FOUND',
          404,
          `Could not locate city "${city}". Please check the spelling or specify a nearby major city.`
        )
      );
    }

    res.status(200).json(reading);
  } catch (err) {
    next(err);
  }
});

async function resolvePlanReading(city, suppliedReading) {
  if (city) {
    const liveReading = await getAirQuality(city);
    if (liveReading.notFound) {
      throw new AppError('CITY_NOT_FOUND', 404, `Could not locate city "${city}".`);
    }
    return liveReading;
  }
  if (!suppliedReading) {
    throw new AppError('BAD_INPUT', 400, 'Either city or reading must be provided.');
  }
  return suppliedReading;
}

function buildDeterministicPlan(reading, profile, lang) {
  if (reading && reading.place) {
    reading.place = stripHtmlTags(truncate(reading.place, 100));
  }

  const aqi = reading.aqi;
  const band = getBandDetails(aqi);
  const day = generateDayPlan(aqi, profile);
  const indoor = generateIndoorTips(aqi, profile);
  const swaps = generateSwapTips(aqi, profile);
  const calc = calculateImpactSummary(reading.pm25, swaps);
  const cigaretteLine = calculateCigaretteExposure(reading.pm25);
  const sensitiveNotice = isSensitive(profile)
    ? ' Your household includes sensitive members, so we use stricter advice.'
    : '';
  const verdict = `${band.msg}${sensitiveNotice} ${cigaretteLine}`.trim();

  return {
    reading,
    band: { name: band.name, code: band.code, color: band.color, verdict },
    day,
    indoor,
    swaps,
    calc,
    disclosures: IMPACT_DISCLOSURES,
    aiEnhanced: false,
    lang
  };
}

/**
 * POST /api/plan
 * Single roundtrip: evaluates air reading + deterministic engine + optional Gemini rewrite.
 */
router.post('/plan', aiLimiter, validate('body', planBodySchema), async (req, res, next) => {
  try {
    const { city, profile, lang, useAi } = req.body;
    const reading = await resolvePlanReading(city, req.body.reading);
    const enginePlan = buildDeterministicPlan(reading, profile, lang);

    if (useAi) {
      const { plan, aiEnhanced } = await rewritePlanWithGemini({
        enginePlan,
        profile,
        aqi: reading.aqi,
        lang
      });
      return res.status(200).json({
        ...plan,
        reading,
        calc: enginePlan.calc,
        disclosures: IMPACT_DISCLOSURES,
        aiEnhanced,
        lang
      });
    }

    res.status(200).json(enginePlan);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/calendar-link
 * Generates Google Calendar TEMPLATE URL for daily 7 am reminder.
 */
router.get('/calendar-link', (req, res) => {
  const city = typeof req.query.city === 'string' ? req.query.city.slice(0, 60) : 'your city';
  const url = generateCalendarReminderUrl({ city });
  res.status(200).json({ url });
});

export default router;
