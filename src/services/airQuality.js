import { aqiCache } from './cache.js';
import { geocodeCity } from './geocode.js';
import { TIMEOUTS, CACHE_TTL, DEFAULT_SAMPLE_AIR } from '../config/constants.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { hashForLog } from '../utils/sanitize.js';

const inFlightRequests = new Map();

/**
 * Fallback sample air quality data when network is down or service is unreachable.
 *
 * @param {string} city
 * @returns {Object} Sample air quality reading
 */
export function getSampleAirData(city = 'Delhi') {
  return {
    aqi: DEFAULT_SAMPLE_AIR.aqi,
    pm25: DEFAULT_SAMPLE_AIR.pm25,
    pm10: DEFAULT_SAMPLE_AIR.pm10,
    place: `${city} (sample)`,
    sample: true,
    source: 'offline-sample'
  };
}

function parseGooglePollutants(data) {
  let aqi = 0;
  let pm25 = null;
  let pm10 = null;

  if (Array.isArray(data.indexes) && data.indexes.length > 0) {
    const uIndex = data.indexes.find((i) => i.code === 'usa_epa') || data.indexes[0];
    aqi = Math.round(uIndex.aqi || 0);
  }

  if (Array.isArray(data.pollutants)) {
    const p25Obj = data.pollutants.find((p) => p.code === 'pm25');
    if (p25Obj?.concentration) pm25 = p25Obj.concentration.value;
    const p10Obj = data.pollutants.find((p) => p.code === 'pm10');
    if (p10Obj?.concentration) pm10 = p10Obj.concentration.value;
  }

  return { aqi, pm25, pm10 };
}

/**
 * Fetch air quality from Google Air Quality API when GOOGLE_MAPS_API_KEY is configured.
 *
 * @param {Object} location
 * @returns {Promise<Object|null>}
 */
async function fetchGoogleAirQuality(location) {
  if (!env.GOOGLE_MAPS_API_KEY) return null;

  try {
    const url = `https://airquality.googleapis.com/v1/currentConditions:lookup?key=${env.GOOGLE_MAPS_API_KEY}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(TIMEOUTS.FETCH_MS),
      body: JSON.stringify({
        location: { latitude: location.latitude, longitude: location.longitude },
        extraComputations: ['POLLUTANT_CONCENTRATION', 'LOCAL_AQI']
      })
    });

    if (!res.ok) throw new Error(`Google Air Quality API HTTP ${res.status}`);

    const data = await res.json();
    const { aqi, pm25, pm10 } = parseGooglePollutants(data);

    return {
      aqi,
      pm25,
      pm10,
      place: location.formattedAddress,
      sample: false,
      source: 'google-air-quality'
    };
  } catch (err) {
    logger.warn('Google Air Quality lookup failed, falling back to Open-Meteo', {
      error: err.message
    });
    return null;
  }
}

/**
 * Fetch air quality from Open-Meteo CAMS API.
 *
 * @param {Object} location
 * @param {string} cityName
 * @returns {Promise<Object>}
 */
async function fetchOpenMeteoAirQuality(location, cityName) {
  try {
    const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${location.latitude}&longitude=${location.longitude}&current=us_aqi,pm2_5,pm10`;
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUTS.FETCH_MS) });
    if (!res.ok) throw new Error(`Open-Meteo AQ HTTP ${res.status}`);

    const data = await res.json();
    const current = data.current;
    return {
      aqi: Math.round(current.us_aqi),
      pm25: current.pm2_5 !== undefined ? current.pm2_5 : null,
      pm10: current.pm10 !== undefined ? current.pm10 : null,
      place: location.formattedAddress,
      sample: false,
      source: 'open-meteo-cams'
    };
  } catch (err) {
    logger.warn('Air quality lookup failed, falling back to sample data', {
      cityHash: hashForLog(cityName),
      error: err.message
    });
    return {
      ...getSampleAirData(cityName),
      sample: true,
      notFound: false,
      reason: 'telemetry_unavailable'
    };
  }
}

/**
 * Internal resolver executing geocode and live provider resolution.
 *
 * @param {string} cityName
 * @param {string} normalized
 * @returns {Promise<Object>}
 */
async function resolveAirQuality(cityName, normalized) {
  const geocodeResult = await geocodeCity(cityName);

  if (geocodeResult.status === 'not_found') {
    logger.info('City geocode confirmed not found', { cityHash: hashForLog(cityName) });
    return { ...getSampleAirData(cityName), notFound: true, reason: 'city_not_found' };
  }

  if (geocodeResult.status === 'unavailable' || !geocodeResult.location) {
    logger.warn('Geocoder service unavailable; returning sample telemetry with sample:true flag', {
      cityHash: hashForLog(cityName)
    });
    return {
      ...getSampleAirData(cityName),
      sample: true,
      notFound: false,
      reason: 'geocoder_unavailable'
    };
  }

  const location = geocodeResult.location;
  const googleAq = await fetchGoogleAirQuality(location);
  if (googleAq) {
    aqiCache.set(normalized, googleAq, CACHE_TTL.AQI_SECONDS);
    return googleAq;
  }

  const openMeteoAq = await fetchOpenMeteoAirQuality(location, cityName);
  if (!openMeteoAq.sample) {
    aqiCache.set(normalized, openMeteoAq, CACHE_TTL.AQI_SECONDS);
  }
  return openMeteoAq;
}

/**
 * Fetch live air quality reading for a city with LRU cache and in-flight deduplication.
 *
 * @param {string} cityName
 * @returns {Promise<{aqi: number, pm25: number|null, pm10: number|null, place: string, sample: boolean, notFound?: boolean, source: string, reason?: string}>}
 */
export async function getAirQuality(cityName) {
  if (!cityName || typeof cityName !== 'string' || cityName.trim().length === 0) {
    return { ...getSampleAirData('Default'), notFound: true, reason: 'empty_input' };
  }

  const normalized = cityName.trim().toLowerCase();
  const cached = aqiCache.get(normalized);
  if (cached) return cached;

  if (inFlightRequests.has(normalized)) {
    return inFlightRequests.get(normalized);
  }

  const fetchPromise = resolveAirQuality(cityName, normalized);
  inFlightRequests.set(normalized, fetchPromise);
  try {
    return await fetchPromise;
  } finally {
    inFlightRequests.delete(normalized);
  }
}
