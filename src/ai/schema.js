import { z } from 'zod';

/**
 * Zod schema for validating Gemini-rewritten plan output.
 */
export const planRewriteZodSchema = z.object({
  verdictSummary: z.string().min(5).max(400),
  day: z
    .array(
      z.object({
        title: z.string().min(2).max(100),
        time: z.string().min(2).max(50),
        text: z.string().min(5).max(500)
      })
    )
    .min(1),
  indoor: z
    .array(
      z.object({
        title: z.string().min(2).max(150),
        why: z.string().min(5).max(500),
        impact: z.string().min(5).max(300)
      })
    )
    .min(1),
  swaps: z
    .array(
      z.object({
        title: z.string().min(2).max(150),
        why: z.string().min(5).max(500),
        impact: z.string().min(5).max(300)
      })
    )
    .min(1)
});

/**
 * JSON Schema format for Gemini structured output API
 */
export const geminiPlanResponseSchema = {
  type: 'object',
  properties: {
    verdictSummary: { type: 'string', description: 'Brief warm summary for the family' },
    day: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          time: { type: 'string' },
          text: { type: 'string' }
        },
        required: ['title', 'time', 'text']
      }
    },
    indoor: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          why: { type: 'string' },
          impact: { type: 'string' }
        },
        required: ['title', 'why', 'impact']
      }
    },
    swaps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          why: { type: 'string' },
          impact: { type: 'string' }
        },
        required: ['title', 'why', 'impact']
      }
    }
  },
  required: ['verdictSummary', 'day', 'indoor', 'swaps']
};
