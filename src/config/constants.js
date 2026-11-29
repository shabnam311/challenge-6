/**
 * Application constants for Clear Day
 * Centralized configuration to prevent magic numbers and duplication
 */

export const AQI_BANDS = [
  {
    max: 50,
    name: 'Good',
    code: 'good',
    msg: 'Air is clean. Enjoy the outdoors.',
    color: '#2e7d32'
  },
  {
    max: 100,
    name: 'Moderate',
    code: 'moderate',
    msg: 'Acceptable for most. Very sensitive people should take it easier.',
    color: '#8a6d00'
  },
  {
    max: 150,
    name: 'Unhealthy for sensitive groups',
    code: 'sensitive',
    msg: 'Children, older adults and people with lung or heart conditions should cut back on outdoor effort.',
    color: '#b45309'
  },
  {
    max: 200,
    name: 'Unhealthy',
    code: 'unhealthy',
    msg: 'Everyone may feel effects. Limit time outdoors, especially exercise.',
    color: '#b3261e'
  },
  {
    max: 300,
    name: 'Very unhealthy',
    code: 'very_unhealthy',
    msg: 'Stay indoors where you can. Wear a well-fitted N95 or FFP2 mask if you must go out.',
    color: '#7b1fa2'
  },
  {
    max: Infinity,
    name: 'Hazardous',
    code: 'hazardous',
    msg: 'Emergency conditions. Stay indoors with windows shut and avoid all outdoor effort.',
    color: '#6d1b3b'
  }
];

export const CIGARETTE_EQUIVALENT_FACTOR = 22; // 22 ug/m3 PM2.5 over 24h ~= 1 cigarette (Berkeley Earth)

/**
 * Standard offline sample telemetry values.
 * Centralized to avoid duplicate hard-coded numbers across client and server.
 */
export const DEFAULT_SAMPLE_AIR = {
  aqi: 268,
  pm25: 128,
  pm10: 210
};

export const SUPPORTED_LANGUAGES = ['en', 'hi', 'ta'];
export const DEFAULT_LANGUAGE = 'en';

export const CACHE_TTL = {
  AQI_SECONDS: 60, // 60s TTL for live weather/AQI
  GEOCODE_SECONDS: 3600, // 1 hour for city coordinates
  PLAN_SECONDS: 600 // 10 minutes for Gemini-enhanced plans
};

export const RATE_LIMITS = {
  GLOBAL: { windowMs: 60 * 1000, max: 60 },
  AI: { windowMs: 60 * 1000, max: 10 }
};

export const TIMEOUTS = {
  FETCH_MS: 8000,
  GEMINI_MS: 8000
};

export const GEMINI_CONFIG = {
  MODEL: 'gemini-2.5-flash',
  TEMPERATURE: 0.3,
  MAX_TOKENS_QA: 250,
  MAX_TOKENS_REWRITE: 1200,
  RETRY_JITTER_BASE_MS: 150,
  RETRY_JITTER_RANDOM_MS: 100
};

export const SENSITIVE_PROFILES = ['kids', 'elders', 'preg', 'cond'];
