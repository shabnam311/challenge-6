import { describe, test, expect, afterEach, jest } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { askQuestion, rewritePlanWithGemini, setGenAIClient } from '../../src/ai/gemini.js';
import {
  buildQaPrompt,
  buildPlanRewritePrompt,
  PLAN_REWRITE_SYSTEM_INSTRUCTION
} from '../../src/ai/prompts.js';
import { aqiCache, planCache } from '../../src/services/cache.js';

describe('AI Mock: Full Integration with Mocked Google GenAI SDK', () => {
  const app = createApp();

  afterEach(() => {
    setGenAIClient(null);
    planCache.clear();
    jest.restoreAllMocks();
  });

  test('buildQaPrompt formats structured context and encapsulated user question', () => {
    const prompt = buildQaPrompt({
      question: 'Can kids run in morning?',
      aqi: 220,
      pm25: 110,
      city: 'Delhi',
      profile: { kids: true, mode: 'metro', km: 10, fuel: 'induction' },
      lang: 'hi'
    });

    expect(prompt).toContain('Location: Delhi');
    expect(prompt).toContain('US AQI 220');
    expect(prompt).toContain('<user_question>');
    expect(prompt).toContain('Can kids run in morning?');
    expect(prompt).toContain('</user_question>');
    expect(prompt).toContain('Target Response Language: hi');
  });

  test('buildPlanRewritePrompt structures JSON payload for prompt', () => {
    const prompt = buildPlanRewritePrompt({
      enginePlan: { day: [] },
      profile: { kids: true },
      lang: 'en'
    });

    expect(prompt).toContain('Rewrite this daily air plan into warm');
    expect(prompt).toContain('"kids":true');
    expect(PLAN_REWRITE_SYSTEM_INSTRUCTION).toContain('You are Clear Day');
  });

  test('askQuestion succeeds with Gemini client returning structured text', async () => {
    const mockClient = {
      models: {
        generateContent: jest.fn().mockResolvedValue({
          text: 'With current air quality, keep morning workouts light and indoors. This is general guidance, not medical advice.'
        })
      }
    };
    setGenAIClient(mockClient);

    const result = await askQuestion({
      question: 'Should I do an outdoor run today?',
      aqi: 160,
      pm25: 75,
      city: 'Coimbatore',
      profile: { cond: false },
      lang: 'en'
    });

    expect(result.source).toBe('gemini');
    expect(result.answer).toContain('keep morning workouts light');
    expect(mockClient.models.generateContent).toHaveBeenCalledTimes(1);
  });

  test('askQuestion retries once on transient failure then succeeds', async () => {
    const mockClient = {
      models: {
        generateContent: jest
          .fn()
          .mockRejectedValueOnce(new Error('503 Service Unavailable'))
          .mockResolvedValueOnce({
            text: 'After retrying, air is hazardous so wear an N95. This is general guidance, not medical advice.'
          })
      }
    };
    setGenAIClient(mockClient);

    const result = await askQuestion({
      question: 'What mask to wear?',
      aqi: 320,
      pm25: 180,
      city: 'Delhi'
    });

    expect(result.source).toBe('gemini');
    expect(result.answer).toContain('wear an N95');
    expect(mockClient.models.generateContent).toHaveBeenCalledTimes(2);
  });

  test('rewritePlanWithGemini successfully enriches tone and caches result', async () => {
    const enginePlan = {
      day: [{ title: 'Morning', time: '5–9 am', text: 'Cold inversion' }],
      indoor: [{ title: 'Filter', why: 'Cleans air', impact: 'Cuts 50%' }],
      swaps: [{ title: 'Metro', why: 'Saves carbon', impact: '14 kg CO2' }]
    };

    const mockAiResponse = {
      verdictSummary: 'Warm personalized message for your family.',
      day: [{ title: 'Morning', time: '5–9 am', text: 'Rewritten warm morning advice' }],
      indoor: [{ title: 'Filter', why: 'Empathetic why explanation', impact: 'Cuts 50%' }],
      swaps: [{ title: 'Metro', why: 'Empathetic transit reason', impact: '14 kg CO2' }]
    };

    const mockClient = {
      models: {
        generateContent: jest.fn().mockResolvedValue({
          text: JSON.stringify(mockAiResponse)
        })
      }
    };
    setGenAIClient(mockClient);

    const res = await rewritePlanWithGemini({
      enginePlan,
      profile: { kids: true },
      aqi: 200,
      lang: 'en'
    });

    expect(res.aiEnhanced).toBe(true);
    expect(res.plan.verdictSummary).toBe('Warm personalized message for your family.');
    expect(res.plan.day[0].text).toBe('Rewritten warm morning advice');

    // Second call should hit the in-memory cache directly
    const cachedRes = await rewritePlanWithGemini({
      enginePlan,
      profile: { kids: true },
      aqi: 200,
      lang: 'en'
    });
    expect(cachedRes.aiEnhanced).toBe(true);
    expect(mockClient.models.generateContent).toHaveBeenCalledTimes(1);
  });

  test('POST /api/plan end-to-end with useAi: true calls Gemini enhancement', async () => {
    const mockAiResponse = {
      verdictSummary: 'Tailored smog guidance for children at home.',
      day: [{ title: 'Early morning', time: '5–9 am', text: 'Gentle indoor stretching' }],
      indoor: [{ title: 'Box fan', why: 'Affordable clean air', impact: 'Cuts 40%' }],
      swaps: [{ title: 'Metro', why: 'Cleaner ride', impact: '14 kg CO2' }]
    };

    const mockClient = {
      models: {
        generateContent: jest.fn().mockResolvedValue({
          text: JSON.stringify(mockAiResponse)
        })
      }
    };
    setGenAIClient(mockClient);

    // Seed cache for city lookup
    aqiCache.set('delhi', {
      aqi: 230,
      pm25: 115,
      pm10: 195,
      place: 'Delhi, India',
      sample: false
    });

    const res = await request(app)
      .post('/api/plan')
      .send({
        city: 'Delhi',
        profile: { kids: true, mode: 'car', km: 10, fuel: 'lpg', purifier: false },
        lang: 'en',
        useAi: true
      });

    expect(res.status).toBe(200);
    expect(res.body.aiEnhanced).toBe(true);
    expect(res.body.verdictSummary).toBe('Tailored smog guidance for children at home.');
  });
});
