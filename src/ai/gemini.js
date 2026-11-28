import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { TIMEOUTS } from '../config/constants.js';
import {
  QA_SYSTEM_INSTRUCTION,
  PLAN_REWRITE_SYSTEM_INSTRUCTION,
  buildQaPrompt,
  buildPlanRewritePrompt
} from './prompts.js';
import { validatePreGuardrails, validatePostGuardrails } from './guardrails.js';
import { geminiPlanResponseSchema, planRewriteZodSchema } from './schema.js';
import { planCache } from '../services/cache.js';
import { getBandDetails, getBandIndex } from '../engine/aqiBands.js';
import { logger } from '../utils/logger.js';
import { hashForLog } from '../utils/sanitize.js';

let aiClient = null;

/**
 * Set mock client for unit testing
 */
export function setGenAIClient(client) {
  aiClient = client;
}

/**
 * Lazy initializer for GoogleGenAI client
 */
export function getGenAIClient() {
  if (!aiClient && env.GEMINI_API_KEY) {
    aiClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }
  return aiClient;
}

/**
 * Deterministic rule-based local answer fallback.
 * Works with zero network and zero API keys.
 *
 * @param {Object} params
 * @returns {string} Grounded local answer
 */
export function getLocalFallbackAnswer({ question, aqi, place = 'your area' }) {
  const s = String(question || '').toLowerCase();
  const band = getBandDetails(aqi);
  const lvl = getBandIndex(aqi);
  const disclaimer = ' This is general guidance, not medical advice.';

  if (/(child|kid|school|play|baby)/.test(s)) {
    return (
      (lvl >= 2
        ? `With AQI ${aqi}, keep outdoor play short or move it indoors. If your child goes out, choose midday and a well-fitted N95 or FFP2 mask made for small faces.`
        : `AQI ${aqi} is fine for most children. Watch for coughing or wheezing and ease off if it starts.`) +
      disclaimer
    );
  }
  if (/(mask|n95|ffp2|kn95|cloth)/.test(s)) {
    return `For smog, a well-fitted N95, FFP2 or KN95 mask filters most fine particles. Cloth and surgical masks do little. Check for gaps around the nose and cheeks, and replace the mask when it is damp or dirty.${disclaimer}`;
  }
  if (/(purifier|filter|hepa|box-fan|corsi)/.test(s)) {
    return `Pick a purifier with a HEPA filter and a clean-air rate suited to your room size. Run it in the room you use most, keep windows closed, and replace filters on schedule. A box-fan filter is a cheaper option.${disclaimer}`;
  }
  if (/(exercise|run|walk|jog|gym|workout|cycling)/.test(s)) {
    return (
      (lvl >= 2
        ? `AQI is ${aqi}. Move your workout indoors today. If you must go out, choose midday and keep it light.`
        : `AQI is ${aqi}. Outdoor exercise is reasonable. Choose quieter streets.`) + disclaimer
    );
  }
  return `I can help with children, masks, purifiers, exercise and your commute. Current AQI in ${place} is ${aqi} (${band.name}).${disclaimer}`;
}

/**
 * Ask a grounded question to Gemini with pre/post guardrails, timeouts, and fallbacks.
 *
 * @param {Object} params
 * @param {string} params.question
 * @param {number} params.aqi
 * @param {number|null} [params.pm25]
 * @param {string} [params.city]
 * @param {Object} [params.profile]
 * @param {string} [params.lang='en']
 * @returns {Promise<{answer: string, source: 'gemini'|'engine_fallback'|'guardrail_redirect'}>}
 */
export async function askQuestion({
  question,
  aqi,
  pm25 = null,
  city = 'your area',
  profile = {},
  lang = 'en'
}) {
  // Step 1: Pre-guardrail check
  const guardrailCheck = validatePreGuardrails(question);
  if (!guardrailCheck.allowed) {
    logger.info('Pre-guardrail caught query', {
      reason: guardrailCheck.reason,
      cityHash: hashForLog(city)
    });
    return {
      answer: guardrailCheck.fallbackResponse,
      source: 'guardrail_redirect'
    };
  }

  const client = getGenAIClient();
  if (!client) {
    logger.info('No GEMINI_API_KEY configured, utilizing deterministic engine answer');
    return {
      answer: getLocalFallbackAnswer({
        question: guardrailCheck.sanitizedQuestion,
        aqi,
        place: city
      }),
      source: 'engine_fallback'
    };
  }

  const prompt = buildQaPrompt({
    question: guardrailCheck.sanitizedQuestion,
    aqi,
    pm25,
    city,
    profile,
    lang
  });

  // Call Gemini with timeout and retry logic
  try {
    const executeCall = async () => {
      const response = await client.models.generateContent({
        model: env.GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction: QA_SYSTEM_INSTRUCTION,
          temperature: 0.3,
          maxOutputTokens: 250
        }
      });
      return response.text;
    };

    let text;
    try {
      text = await Promise.race([
        executeCall(),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), TIMEOUTS.GEMINI_MS)
        )
      ]);
    } catch (firstErr) {
      // 1 retry with jitter on transient error
      logger.warn('First Gemini attempt failed, retrying once...', { error: firstErr.message });
      await new Promise((r) => setTimeout(r, 150 + Math.random() * 100));
      text = await Promise.race([
        executeCall(),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), TIMEOUTS.GEMINI_MS)
        )
      ]);
    }

    const safeAnswer = validatePostGuardrails(text, aqi);
    return {
      answer: safeAnswer,
      source: 'gemini'
    };
  } catch (err) {
    logger.error('Gemini Q&A failed, gracefully falling back to deterministic engine', {
      error: err.message,
      cityHash: hashForLog(city)
    });
    return {
      answer: getLocalFallbackAnswer({
        question: guardrailCheck.sanitizedQuestion,
        aqi,
        place: city
      }),
      source: 'engine_fallback'
    };
  }
}

/**
 * Rewrites a deterministic plan into warm, personalized language using Gemini.
 * Discards and returns engine plan if anything fails or numbers are altered.
 *
 * @param {Object} params
 * @param {Object} params.enginePlan - The deterministic day, indoor, and swap tips
 * @param {Object} params.profile - Household profile
 * @param {number} params.aqi - Current AQI
 * @param {string} [params.lang='en'] - Target language
 * @returns {Promise<{plan: Object, aiEnhanced: boolean}>}
 */
export async function rewritePlanWithGemini({ enginePlan, profile, aqi, lang = 'en' }) {
  const cacheKey = `${getBandIndex(aqi)}_${JSON.stringify(profile)}_${lang}`;
  const cached = planCache.get(cacheKey);
  if (cached) {
    return { plan: cached, aiEnhanced: true };
  }

  const client = getGenAIClient();
  if (!client) {
    return { plan: enginePlan, aiEnhanced: false };
  }

  const prompt = buildPlanRewritePrompt({ enginePlan, profile, lang });

  try {
    const executeCall = async () => {
      const response = await client.models.generateContent({
        model: env.GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction: PLAN_REWRITE_SYSTEM_INSTRUCTION,
          temperature: 0.3,
          maxOutputTokens: 1200,
          responseMimeType: 'application/json',
          responseSchema: geminiPlanResponseSchema
        }
      });
      return response.text;
    };

    const rawJson = await Promise.race([
      executeCall(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), TIMEOUTS.GEMINI_MS)
      )
    ]);

    const parsed = JSON.parse(rawJson);
    const validated = planRewriteZodSchema.safeParse(parsed);

    if (!validated.success) {
      logger.warn('Gemini plan rewrite failed schema validation, discarding', {
        errors: validated.error.issues
      });
      return { plan: enginePlan, aiEnhanced: false };
    }

    // Preserve original impact statements to guarantee 100% mathematical fidelity
    const mergedPlan = {
      ...enginePlan,
      verdictSummary: validated.data.verdictSummary,
      day: validated.data.day,
      indoor: validated.data.indoor.map((tip, idx) => ({
        ...tip,
        impact: enginePlan.indoor[idx]?.impact || tip.impact
      })),
      swaps: validated.data.swaps.map((tip, idx) => ({
        ...tip,
        impact: enginePlan.swaps[idx]?.impact || tip.impact
      }))
    };

    planCache.set(cacheKey, mergedPlan);
    return { plan: mergedPlan, aiEnhanced: true };
  } catch (err) {
    logger.warn('Plan rewrite call failed or timed out, returning engine plan', {
      error: err.message
    });
    return { plan: enginePlan, aiEnhanced: false };
  }
}
