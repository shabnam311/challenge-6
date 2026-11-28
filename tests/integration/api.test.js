import { describe, test, expect, beforeAll } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { aqiCache } from '../../src/services/cache.js';

describe('Integration: API Route Endpoints', () => {
  let app;

  beforeAll(() => {
    app = createApp();
  });

  describe('Health Probes', () => {
    test('GET /healthz returns 200 with uptime', async () => {
      const res = await request(app).get('/healthz');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(typeof res.body.uptime).toBe('number');
      expect(res.headers['x-request-id']).toBeDefined();
    });

    test('GET /readyz returns 200 with readiness subsystems without leaking secrets', async () => {
      const res = await request(app).get('/readyz');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ready');
      expect(res.body.services).toBeDefined();
      expect(res.body.services.gemini).toBeDefined();
      expect(res.body.services.openMeteoAirQuality).toBe(true);
      // Ensure no secret keys are exposed
      expect(JSON.stringify(res.body)).not.toContain('AIzaSy');
    });
  });

  describe('GET /api/air', () => {
    test('returns 200 and air reading for cached or sample city', async () => {
      // Pre-seed cache to avoid internet fetch during unit/integration tests
      aqiCache.set('delhi', {
        aqi: 245,
        pm25: 115,
        pm10: 190,
        place: 'Delhi, India',
        sample: false,
        source: 'open-meteo-cams'
      });

      const res = await request(app).get('/api/air?city=Delhi');
      expect(res.status).toBe(200);
      expect(res.body.aqi).toBe(245);
      expect(res.body.place).toBe('Delhi, India');
    });

    test('returns 400 on missing or invalid city query', async () => {
      const res = await request(app).get('/api/air?city=');
      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();
      expect(res.body.error.code).toBe('BAD_INPUT');
      expect(res.body.error.requestId).toBeDefined();
    });

    test('returns 400 on city with special characters outside Unicode pattern', async () => {
      const res = await request(app).get('/api/air?city=Delhi<script>');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('BAD_INPUT');
    });
  });

  describe('POST /api/plan', () => {
    test('returns 200 and deterministic plan with supplied reading', async () => {
      const payload = {
        reading: {
          aqi: 165,
          pm25: 78,
          pm10: 140,
          place: 'Delhi, India'
        },
        profile: {
          kids: true,
          elders: false,
          preg: false,
          cond: false,
          mode: 'car',
          km: 15,
          fuel: 'lpg',
          purifier: false
        },
        lang: 'en',
        useAi: false
      };

      const res = await request(app).post('/api/plan').send(payload);
      expect(res.status).toBe(200);
      expect(res.body.reading.aqi).toBe(165);
      expect(res.body.day).toHaveLength(5);
      expect(res.body.indoor.length).toBeGreaterThan(0);
      expect(res.body.swaps.length).toBeGreaterThan(0);
      expect(res.body.calc).toBeDefined();
      expect(res.body.calc.cigaretteEquivalent).toBe(3.5); // 78 / 22 = 3.5
      expect(res.body.disclosures).toBeDefined();
    });

    test('rejects unknown fields with strict validation', async () => {
      const badPayload = {
        reading: { aqi: 50 },
        profile: { kids: true },
        unknownExtraField: 'malicious'
      };

      const res = await request(app).post('/api/plan').send(badPayload);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('BAD_INPUT');
    });

    test('rejects km outside valid bounds (0..200)', async () => {
      const badPayload = {
        reading: { aqi: 50 },
        profile: { km: 350 }
      };

      const res = await request(app).post('/api/plan').send(badPayload);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('BAD_INPUT');
    });

    test('returns 413 Payload Too Large on oversize request body (>8KB)', async () => {
      const hugeString = 'x'.repeat(10 * 1024);
      const res = await request(app)
        .post('/api/plan')
        .set('Content-Type', 'application/json')
        .send(`{"city":"${hugeString}"}`);

      expect(res.status).toBe(413);
    });
  });

  describe('POST /api/ask', () => {
    test('returns 200 with grounded advice on happy path', async () => {
      const payload = {
        question: 'What mask should my child wear in smog?',
        aqi: 220,
        pm25: 110,
        city: 'Delhi',
        profile: { kids: true },
        lang: 'en'
      };

      const res = await request(app).post('/api/ask').send(payload);
      expect(res.status).toBe(200);
      expect(res.body.answer).toBeDefined();
      expect(res.body.answer).toContain('N95');
      expect(res.body.source).toBeDefined();
    });

    test('returns 400 when question is missing', async () => {
      const res = await request(app).post('/api/ask').send({ aqi: 150 });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('BAD_INPUT');
    });
  });

  describe('GET /api/calendar-link', () => {
    test('generates valid Google Calendar TEMPLATE URL', async () => {
      const res = await request(app).get('/api/calendar-link?city=Lucknow');
      expect(res.status).toBe(200);
      expect(res.body.url).toContain('calendar.google.com/calendar/render');
      expect(res.body.url).toContain('action=TEMPLATE');
      expect(res.body.url).toContain('Lucknow');
      expect(res.body.url).toContain('RRULE');
    });
  });

  describe('404 on undefined routes', () => {
    test('returns standard JSON 404 error for unknown /api path', async () => {
      const res = await request(app).get('/api/nonexistent-endpoint');
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });
});
