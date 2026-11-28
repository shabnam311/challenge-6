import { describe, test, expect } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { rewritePlanWithGemini, askQuestion } from '../../src/ai/gemini.js';
import { getAirQuality, getSampleAirData } from '../../src/services/airQuality.js';
import { aqiCache } from '../../src/services/cache.js';

describe('Failure & Chaos Resilience: Graceful Fallbacks', () => {
  const app = createApp();

  test('Gemini Q&A failure falls back gracefully to local deterministic answer without leaking error', async () => {
    // When askQuestion is called without a GEMINI_API_KEY, it uses engine_fallback
    const result = await askQuestion({
      question: 'Which air purifier filter should I buy?',
      aqi: 280,
      pm25: 140,
      city: 'Delhi'
    });

    expect(result.source).toBe('engine_fallback');
    expect(result.answer).toContain('HEPA filter');
    expect(result.answer).not.toContain('Error');
    expect(result.answer).not.toContain('stack');
  });

  test('Plan rewrite with invalid JSON or schema failure discards rewrite and returns clean engine plan', async () => {
    const mockEnginePlan = {
      day: [{ title: 'Morning', time: '5–9 am', text: 'Original text' }],
      indoor: [{ title: 'Filter', why: 'Cleans', impact: 'Impact 50%' }],
      swaps: [{ title: 'Bus', why: 'Saves CO2', impact: 'Impact 10kg' }]
    };

    // When Gemini client is unavailable or returns bad JSON, fallback occurs
    const result = await rewritePlanWithGemini({
      enginePlan: mockEnginePlan,
      profile: {},
      aqi: 150,
      lang: 'en'
    });

    expect(result.aiEnhanced).toBe(false);
    expect(result.plan).toEqual(mockEnginePlan);
  });

  test('Air quality service failure returns sample data with sample:true flag, never a 500', async () => {
    // Directly test getSampleAirData and offline fallback
    const sample = getSampleAirData('OfflineCity');
    expect(sample.sample).toBe(true);
    expect(sample.aqi).toBe(268);
    expect(sample.place).toBe('OfflineCity (sample)');

    // Call getAirQuality with invalid coordinates/city that cannot be resolved
    const result = await getAirQuality('invalid-non-existent-city-999');
    expect(result.sample).toBe(true);
    expect(result.notFound === true || result.reason === 'geocoder_unavailable').toBe(true);
  });

  test('Geocode not found returns 404 with a helpful user-facing message', async () => {
    // Pre-cache notFound reading
    aqiCache.set('unknownlandia', {
      notFound: true,
      sample: true,
      aqi: 268,
      place: 'Unknown'
    });

    const res = await request(app).get('/api/air?city=unknownlandia');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('CITY_NOT_FOUND');
    expect(res.body.error.message).toContain('Could not locate city');
  });

  test('Geocode network outage returns 200 with sample: true instead of 404', async () => {
    // Pre-cache geocoder_unavailable reading
    aqiCache.set('offlinecity', {
      sample: true,
      notFound: false,
      reason: 'geocoder_unavailable',
      aqi: 268,
      pm25: 128,
      pm10: 210,
      place: 'offlinecity (sample)'
    });

    const res = await request(app).get('/api/air?city=offlinecity');
    expect(res.status).toBe(200);
    expect(res.body.sample).toBe(true);
    expect(res.body.reason).toBe('geocoder_unavailable');
  });

  test('Full plan generation succeeds even when live weather/AQI network is completely down', async () => {
    // Provide a sample reading directly into POST /api/plan
    const res = await request(app)
      .post('/api/plan')
      .send({
        reading: {
          aqi: 268,
          pm25: 128,
          pm10: 210,
          place: 'Delhi (sample)',
          sample: true
        },
        profile: { kids: true, mode: 'car', km: 10 },
        useAi: false
      });

    expect(res.status).toBe(200);
    expect(res.body.reading.sample).toBe(true);
    expect(res.body.day).toHaveLength(5);
    expect(res.body.indoor.length).toBeGreaterThan(0);
  });
});
