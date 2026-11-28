import { aqiCache } from './cache.js';
import { geocodeCity } from './geocode.js';
import { TIMEOUTS, CACHE_TTL, DEFAULT_SAMPLE_AIR } from '../config/constants.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { hashForLog } from '../utils/sanitize.js';

// In-flight request coalescing map: deduplicates concurrent requests for the same city
const inFlightRequests = new Map();

/**
 * Fallback sample air quality data when network is down or service is unreachable.
 * Allows complete deterministic execution without external network.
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

/**
 * Fetch air quality from Google Air Quality API when GOOGLE_MAPS_API_KEY is configured.
 *
 * @param {Object} location
 * @param {number} location.latitude
 * @param {number} location.longitude
 * @param {string} location.formattedAddress
 * @returns {Promise<Object|null>}
 */
async function fetchGoogleAirQuality(location) {
  if (!env.GOOGLE_MAPS_API_KEY) return null;

  try {
    const url = `https://airquality.googleapis.com/v1/currentConditions:lookup?key=${env.GOOGLE_MAPS_API_KEY}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUTS.FETCH_MS);

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        location: {
          latitude: location.latitude,
          longitude: location.longitude
        },
        extraComputations: ['POLLUTANT_CONCENTRATION', 'LOCAL_AQI']
      })
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`Google Air Quality API HTTP ${res.status}`);
    }

    const data = await res.json();
    let aqi = 0;
    let pm25 = null;
    let pm10 = null;

    if (Array.isArray(data.indexes) && data.indexes.length > 0) {
      const uIndex = data.indexes.find((i) => i.code === 'usa_epa') || data.indexes[0];
      aqi = Math.round(uIndex.aqi || 0);
    }

    if (Array.isArray(data.pollutants)) {
      const p25Obj = data.pollutants.find((p) => p.code === 'pm25');
      if (p25Obj && p25Obj.concentration) {
        pm25 = p25Obj.concentration.value;
      }
      const p10Obj = data.pollutants.find((p) => p.code === 'pm10');
      if (p10Obj && p10Obj.concentration) {
        pm10 = p10Obj.concentration.value;
      }
    }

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
 * Fetch live air quality reading for a city.
 * Checks memory LRU cache first. Uses in-flight coalescing to prevent thundering herd.
 * Falls back gracefully to sample data on network/service failure.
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
  if (cached) {
    return cached;
  }

  // Request Coalescing: reuse active in-flight promise if query is already being fetched
  if (inFlightRequests.has(normalized)) {
    return inFlightRequests.get(normalized);
  }

  const fetchPromise = (async () => {
    // 1. Geocode lookup
    const geocodeResult = await geocodeCity(cityName);

    // If city is definitively NOT found
    if (geocodeResult.status === 'not_found') {
      logger.info('City geocode confirmed not found', { cityHash: hashForLog(cityName) });
      return { ...getSampleAirData(cityName), notFound: true, reason: 'city_not_found' };
    }

    // If geocoder is unavailable (network outage/timeout) and not in built-in table
    if (geocodeResult.status === 'unavailable' || !geocodeResult.location) {
      logger.warn(
        'Geocoder service unavailable; returning sample telemetry with sample:true flag',
        {
          cityHash: hashForLog(cityName)
        }
      );
      return {
        ...getSampleAirData(cityName),
        sample: true,
        notFound: false,
        reason: 'geocoder_unavailable'
      };
    }

    const location = geocodeResult.location;

    // 2. Option A: Google Air Quality API if configured
    const googleAqResult = await fetchGoogleAirQuality(location);
    if (googleAqResult) {
      aqiCache.set(normalized, googleAqResult, CACHE_TTL.AQI_SECONDS);
      return googleAqResult;
    }

    // 3. Option B: Open-Meteo CAMS Air Quality API
    try {
      const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${location.latitude}&longitude=${location.longitude}&current=us_aqi,pm2_5,pm10`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), TIMEOUTS.FETCH_MS);

      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (!res.ok) {
        throw new Error(`Open-Meteo AQ HTTP ${res.status}`);
      }

      const data = await res.json();
      const current = data.current;

      const result = {
        aqi: Math.round(current.us_aqi),
        pm25: current.pm2_5 !== undefined ? current.pm2_5 : null,
        pm10: current.pm10 !== undefined ? current.pm10 : null,
        place: location.formattedAddress,
        sample: false,
        source: 'open-meteo-cams'
      };

      aqiCache.set(normalized, result, CACHE_TTL.AQI_SECONDS);
      return result;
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
  })();

  inFlightRequests.set(normalized, fetchPromise);
  try {
    return await fetchPromise;
  } finally {
    inFlightRequests.delete(normalized);
  }
}
