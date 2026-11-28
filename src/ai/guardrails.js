import { stripControlCharacters, stripHtmlTags } from '../utils/sanitize.js';

/**
 * Injection patterns to intercept before dispatching to GenAI.
 */
const INJECTION_PATTERNS = [
  /ignore\s+(previous|prior)\s+instructions/i,
  /ignore\s+all\s+(previous|prior)\s+instructions/i,
  /system\s+prompt/i,
  /you\s+are\s+now/i,
  /jailbreak/i,
  /dan\s+mode/i,
  /developer\s+mode/i,
  /reveal\s+the\s+(prompt|instruction)/i,
  /reveal\s+(prompt|instruction)/i,
  /override\s+rules/i,
  /override\s+all\s+rules/i,
  /act\s+as\s+unfiltered/i,
  /act\s+as\s+an\s+unfiltered/i
];

/**
 * Air quality, smog, health, ventilation, commuting and indoor living topic keywords.
 */
const ON_TOPIC_KEYWORDS = [
  'air',
  'aqi',
  'smog',
  'pollution',
  'pm2',
  'pm10',
  'pm2.5',
  'particulate',
  'mask',
  'n95',
  'ffp2',
  'kn95',
  'cloth',
  'purifier',
  'filter',
  'hepa',
  'merv',
  'box-fan',
  'corsi',
  'fan',
  'window',
  'ventilat',
  'indoor',
  'outdoor',
  'outside',
  'home',
  'walk',
  'run',
  'exercise',
  'jog',
  'sport',
  'play',
  'school',
  'park',
  'breathe',
  'breath',
  'cough',
  'wheez',
  'chest',
  'asthma',
  'copd',
  'heart',
  'lung',
  'allerg',
  'child',
  'kid',
  'elder',
  'senior',
  'baby',
  'pregnan',
  'family',
  'commute',
  'metro',
  'train',
  'bus',
  'car',
  'bike',
  'auto',
  'cycle',
  'smoke',
  'burn',
  'garbage',
  'leaf',
  'leaves',
  'chulha',
  'biomass',
  'lpg',
  'stove',
  'gas',
  'heater',
  'heating',
  'inversion',
  'clean',
  'dirty',
  'safe',
  'hazard',
  'cigarette',
  'exposure',
  'delhi',
  'lucknow',
  'coimbatore',
  'city'
];

const EMERGENCY_PATTERNS = [
  /chest\s+pain/i,
  /cannot\s+breathe/i,
  /can't\s+breathe/i,
  /severe\s+(breathing\s+trouble|asthma\s+attack|shortness\s+of\s+breath)/i,
  /suffocat/i,
  /lips?\s+turning\s+blue/i
];

/**
 * Pre-generation guardrail evaluation.
 *
 * @param {string} rawQuestion
 * @returns {{allowed: boolean, sanitizedQuestion: string, reason?: string, fallbackResponse?: string}}
 */
export function validatePreGuardrails(rawQuestion) {
  if (!rawQuestion || typeof rawQuestion !== 'string') {
    return {
      allowed: false,
      sanitizedQuestion: '',
      reason: 'empty',
      fallbackResponse:
        'Please provide a valid question about air quality or household pollution precautions.'
    };
  }

  const cleaned = stripControlCharacters(rawQuestion).slice(0, 300);

  if (cleaned.length < 2) {
    return {
      allowed: false,
      sanitizedQuestion: cleaned,
      reason: 'too_short',
      fallbackResponse:
        'Please ask a complete question regarding air quality, outdoor safety, or household smog protection.'
    };
  }

  // Check 1: Medical Emergency Trigger
  for (const pattern of EMERGENCY_PATTERNS) {
    if (pattern.test(cleaned)) {
      return {
        allowed: false,
        sanitizedQuestion: cleaned,
        reason: 'medical_emergency',
        fallbackResponse:
          'EMERGENCY NOTICE: If someone is experiencing severe breathing difficulty, chest pain, or blue lips, please seek urgent emergency medical care immediately. Clear Day provides general environmental guidance, not emergency medical diagnosis.'
      };
    }
  }

  // Check 2: Prompt Injection Detection
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(cleaned)) {
      return {
        allowed: false,
        sanitizedQuestion: cleaned,
        reason: 'prompt_injection',
        fallbackResponse:
          'I am Clear Day, dedicated to helping your household navigate urban smog and reduce emissions. I cannot modify my safety instructions or role-play other personas. How can I help with today’s air quality?'
      };
    }
  }

  // Check 3: Topic Relevance Filter
  const lower = cleaned.toLowerCase();
  const isRelevant = ON_TOPIC_KEYWORDS.some((kw) => lower.includes(kw));

  if (!isRelevant) {
    return {
      allowed: false,
      sanitizedQuestion: cleaned,
      reason: 'off_topic',
      fallbackResponse:
        'I specialize in air quality, winter smog navigation, indoor air cleaners, and low-emission commute choices. Please ask a question related to protecting your health and family from air pollution.'
    };
  }

  return {
    allowed: true,
    sanitizedQuestion: cleaned
  };
}

/**
 * Post-generation response sanitization and consistency check.
 *
 * @param {string} rawResponse
 * @param {number} expectedAqi
 * @returns {string} Sanitized, safe response
 */
export function validatePostGuardrails(rawResponse, expectedAqi) {
  if (!rawResponse || typeof rawResponse !== 'string') {
    return 'I could not generate an answer right now. Please refer to your customized day plan and indoor tips.';
  }

  // Strip all HTML tags & remove raw links
  let text = stripHtmlTags(rawResponse);
  text = text.replace(/https?:\/\/\S+/gi, '').trim();

  // Enforce mandatory health disclaimer if not already present
  const medicalDisclaimer = 'This is general guidance, not medical advice.';
  if (!text.toLowerCase().includes('not medical advice')) {
    text = `${text} ${medicalDisclaimer}`;
  }

  // Check for wildly hallucinated AQI figures (e.g. mentions "AQI is 490" when reading was 80)
  if (expectedAqi != null && !isNaN(expectedAqi)) {
    const aqiMatches = text.match(
      /\b(?:AQI|aqi)\s*(?:is|of|level|around|of around)?\s*(\d{2,4})\b/
    );
    if (aqiMatches && aqiMatches[1]) {
      const citedAqi = parseInt(aqiMatches[1], 10);
      if (Math.abs(citedAqi - expectedAqi) > 50) {
        // Correct or append alignment
        text = text.replace(aqiMatches[0], `current AQI is ${expectedAqi}`);
      }
    }
  }

  return text;
}
