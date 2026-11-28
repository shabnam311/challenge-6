import { describe, test, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { geocodeCity } from '../../src/services/geocode.js';
import { lookupBuiltinCity } from '../../src/config/cityCoordinates.js';
import { getAirQuality, getSampleAirData } from '../../src/services/airQuality.js';
import { geocodeCache, aqiCache } from '../../src/services/cache.js';
import { env } from '../../src/config/env.js';
import {
  truncate,
  stripControlCharacters,
  escapeHtml,
  stripHtmlTags,
  hashForLog
} from '../../src/utils/sanitize.js';
import { getEnv } from '../../src/config/env.js';

describe('Services: Geocoding & AirQuality with Mock Network', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    geocodeCache.clear();
    aqiCache.clear();
    env.GOOGLE_MAPS_API_KEY = undefined;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    env.GOOGLE_MAPS_API_KEY = undefined;
    jest.restoreAllMocks();
  });

  test('geocodeCity handles null or invalid city string', async () => {
    expect(await geocodeCity(null)).toEqual({ status: 'not_found', location: null });
    expect(await geocodeCity('')).toEqual({ status: 'not_found', location: null });
    expect(await geocodeCity(123)).toEqual({ status: 'not_found', location: null });
  });

  test('geocodeCity succeeds with Open-Meteo mock fetch and caches result', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        results: [
          {
            latitude: 28.6139,
            longitude: 77.209,
            name: 'New Delhi',
            admin1: 'Delhi',
            country: 'India'
          }
        ]
      })
    });

    const result = await geocodeCity('New Delhi');
    expect(result.status).toBe('ok');
    expect(result.location.latitude).toBe(28.6139);
    expect(result.location.formattedAddress).toBe('New Delhi, Delhi, India');

    // Second call should come from cache
    const cached = await geocodeCity('New Delhi');
    expect(cached.location).toEqual(result.location);
    expect(cached.source).toBe('cache');
  });

  test('geocodeCity succeeds with Google Maps API when key is configured', async () => {
    env.GOOGLE_MAPS_API_KEY = 'mock-google-maps-key';

    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        status: 'OK',
        results: [
          {
            geometry: { location: { lat: 12.9716, lng: 77.5946 } },
            address_components: [{ long_name: 'Bengaluru' }],
            formatted_address: 'Bengaluru, Karnataka, India'
          }
        ]
      })
    });

    const result = await geocodeCity('Bengaluru');
    expect(result.status).toBe('ok');
    expect(result.location.latitude).toBe(12.9716);
    expect(result.location.formattedAddress).toBe('Bengaluru, Karnataka, India');
  });

  test('geocodeCity handles Google Maps ZERO_RESULTS with built-in table fallback', async () => {
    env.GOOGLE_MAPS_API_KEY = 'mock-key';

    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ status: 'ZERO_RESULTS', results: [] })
    });

    // Lucknow is in built-in table
    const result = await geocodeCity('Lucknow');
    expect(result.status).toBe('ok');
    expect(result.source).toBe('builtin_table');
    expect(result.location.name).toBe('Lucknow');
  });

  test('geocodeCity handles Google Maps ZERO_RESULTS for completely unknown city', async () => {
    env.GOOGLE_MAPS_API_KEY = 'mock-key';

    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ status: 'ZERO_RESULTS', results: [] })
    });

    const result = await geocodeCity('NonExistentFantasyTown123');
    expect(result.status).toBe('not_found');
    expect(result.location).toBeNull();
  });

  test('geocodeCity handles Open-Meteo empty results with built-in table fallback', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ results: [] })
    });

    // Agra is in built-in table
    const result = await geocodeCity('Agra');
    expect(result.status).toBe('ok');
    expect(result.source).toBe('builtin_table');
    expect(result.location.name).toBe('Agra');
  });

  test('geocodeCity handles Open-Meteo HTTP 500 error falling back to built-in table', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: false,
      status: 500
    });

    // Patna is in built-in table
    const result = await geocodeCity('Patna');
    expect(result.status).toBe('ok');
    expect(result.source).toBe('builtin_table');
    expect(result.location.name).toBe('Patna');
  });

  test('geocodeCity handles Open-Meteo HTTP 500 error for unlisted city returning unavailable', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: false,
      status: 500
    });

    const result = await geocodeCity('UnlistedTown404Error');
    expect(result.status).toBe('unavailable');
    expect(result.location).toBeNull();
  });

  test('geocodeCity resolves via built-in table when network is offline for known smog city', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('Network unreachable'));

    // Kanpur is in BUILTIN_CITY_COORDINATES
    const result = await geocodeCity('Kanpur');
    expect(result.status).toBe('ok');
    expect(result.location.latitude).toBeCloseTo(26.4499);
    expect(result.location.formattedAddress).toContain('Kanpur');
    expect(result.source).toBe('builtin_table');
  });

  test('geocodeCity returns status unavailable when network fails for unlisted city', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('Network down'));

    const result = await geocodeCity('CompletelyUnlistedTownXYZ');
    expect(result.status).toBe('unavailable');
    expect(result.location).toBeNull();
  });

  test('geocodeCity returns status not_found when service returns empty results', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ results: [] })
    });

    const result = await geocodeCity('ImaginaryPlace999');
    expect(result.status).toBe('not_found');
    expect(result.location).toBeNull();
  });

  test('lookupBuiltinCity finds known cities case-insensitively', () => {
    const delhi = lookupBuiltinCity('delhi');
    expect(delhi).toBeDefined();
    expect(delhi.latitude).toBe(28.6139);

    const unknown = lookupBuiltinCity('atlantis');
    expect(unknown).toBeNull();
  });

  test('getAirQuality fetches live CAMS air data via Open-Meteo', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [{ latitude: 28.6, longitude: 77.2, name: 'Delhi', country: 'India' }]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          current: {
            us_aqi: 215.4,
            pm2_5: 98.2,
            pm10: 172.0
          }
        })
      });

    const reading = await getAirQuality('Delhi');
    expect(reading.aqi).toBe(215);
    expect(reading.pm25).toBe(98.2);
    expect(reading.pm10).toBe(172);
    expect(reading.sample).toBe(false);
    expect(reading.source).toBe('open-meteo-cams');
  });

  test('getAirQuality fetches from Google Air Quality API when GOOGLE_MAPS_API_KEY is configured', async () => {
    env.GOOGLE_MAPS_API_KEY = 'mock-google-key';

    global.fetch = jest
      .fn()
      // 1. Google Maps Geocode
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          status: 'OK',
          results: [
            {
              geometry: { location: { lat: 28.6, lng: 77.2 } },
              formatted_address: 'Delhi, India'
            }
          ]
        })
      })
      // 2. Google Air Quality API
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          indexes: [
            {
              code: 'usa_epa',
              aqi: 240,
              category: 'Very Unhealthy'
            }
          ],
          pollutants: [
            { code: 'pm25', concentration: { value: 110.5 } },
            { code: 'pm10', concentration: { value: 195.2 } }
          ]
        })
      });

    const reading = await getAirQuality('Delhi');
    expect(reading.aqi).toBe(240);
    expect(reading.pm25).toBe(110.5);
    expect(reading.pm10).toBe(195.2);
    expect(reading.source).toBe('google-air-quality');
    expect(reading.sample).toBe(false);
  });

  test('getAirQuality handles null and empty string input', async () => {
    const resEmpty = await getAirQuality('');
    expect(resEmpty.notFound).toBe(true);
    expect(resEmpty.reason).toBe('empty_input');

    const resNull = await getAirQuality(null);
    expect(resNull.notFound).toBe(true);
    expect(resNull.reason).toBe('empty_input');
  });

  test('getAirQuality coalesces concurrent requests for the same city', async () => {
    let callCount = 0;
    global.fetch = jest.fn().mockImplementation(async () => {
      callCount++;
      return {
        ok: true,
        json: async () => ({
          results: [{ latitude: 19.076, longitude: 72.8777, name: 'Mumbai', country: 'India' }],
          current: { us_aqi: 180, pm2_5: 75, pm10: 120 }
        })
      };
    });

    // Invoke getAirQuality in parallel
    const [res1, res2] = await Promise.all([getAirQuality('Mumbai'), getAirQuality('Mumbai')]);

    expect(res1.aqi).toBe(180);
    expect(res2.aqi).toBe(180);
    // Request coalescing ensures only one network in-flight execution occurred
    expect(callCount).toBe(2); // 1 geocode + 1 aqi
  });

  test('getAirQuality falls back to sample data if air quality HTTP request fails', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [{ latitude: 28.6, longitude: 77.2, name: 'Delhi', country: 'India' }]
        })
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 503
      });

    const reading = await getAirQuality('Delhi');
    expect(reading.sample).toBe(true);
    expect(reading.aqi).toBe(268);
  });

  test('getAirQuality returns geocoder_unavailable sample reading when geocoder is unreachable', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('Total network blackout'));

    const reading = await getAirQuality('UnreachableTown123');
    expect(reading.sample).toBe(true);
    expect(reading.notFound).toBe(false);
    expect(reading.reason).toBe('geocoder_unavailable');
  });

  test('getAirQuality returns notFound: true when city is genuinely not found', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ results: [] })
    });

    const reading = await getAirQuality('NonExistentCityXYZ');
    expect(reading.notFound).toBe(true);
    expect(reading.sample).toBe(true);
  });

  test('getSampleAirData returns configured telemetry with sample: true', () => {
    const sample = getSampleAirData('Jaipur');
    expect(sample.sample).toBe(true);
    expect(sample.place).toContain('Jaipur');
    expect(sample.aqi).toBe(268);
    expect(sample.pm25).toBe(128);
    expect(sample.pm10).toBe(210);
  });
});

describe('Utils: Sanitize and Logger Unit Tests', () => {
  test('truncate limits long strings and preserves short ones', () => {
    expect(truncate('short', 10)).toBe('short');
    expect(truncate('very long string exceeding maximum allowed character limit', 10)).toBe(
      'very long '
    );
    expect(truncate(null)).toBe('');
    expect(truncate(123)).toBe('');
  });

  test('hashForLog handles empty strings safely', () => {
    expect(hashForLog('')).toBe('empty');
    expect(hashForLog(null)).toBe('empty');
    expect(hashForLog('Delhi')).toHaveLength(10);
  });

  test('stripControlCharacters and escapeHtml edge cases', () => {
    expect(stripControlCharacters(null)).toBe('');
    expect(escapeHtml(null)).toBe('');
    expect(stripHtmlTags(null)).toBe('');
  });

  test('getEnv throws error on invalid config', () => {
    expect(() => getEnv({ PORT: 'invalid-port' })).toThrow('Invalid environment configuration');
  });
});
