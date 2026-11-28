import { z } from 'zod';
import { AppError } from './errorHandler.js';

// City regex allowing Unicode letters, digits, spaces, and punctuation .,'-
const CITY_REGEX = /^[\p{L}\p{N}\s.,'-]{2,60}$/u;

export const cityQuerySchema = z
  .object({
    city: z
      .string({ required_error: 'City parameter is required.' })
      .min(2, 'City must have at least 2 characters.')
      .max(60, 'City must not exceed 60 characters.')
      .regex(CITY_REGEX, 'City contains invalid characters.')
  })
  .strict();

export const householdProfileSchema = z
  .object({
    kids: z.boolean().default(false),
    elders: z.boolean().default(false),
    preg: z.boolean().default(false),
    cond: z.boolean().default(false),
    mode: z.enum(['car', 'bike', 'auto', 'bus', 'metro', 'walk']).default('car'),
    km: z
      .number()
      .min(0, 'Distance must be at least 0 km.')
      .max(200, 'Distance cannot exceed 200 km.')
      .default(10),
    fuel: z.enum(['lpg', 'induction', 'biomass']).default('lpg'),
    purifier: z.boolean().default(false)
  })
  .strict();

export const planBodySchema = z
  .object({
    city: z
      .string()
      .min(2, 'City must have at least 2 characters.')
      .max(60, 'City must not exceed 60 characters.')
      .regex(CITY_REGEX, 'City contains invalid characters.')
      .optional(),
    reading: z
      .object({
        aqi: z.number().min(0).max(1000),
        pm25: z.number().nullable().optional(),
        pm10: z.number().nullable().optional(),
        place: z.string().max(120).optional(),
        sample: z.boolean().optional()
      })
      .strict()
      .optional(),
    profile: householdProfileSchema.default({}),
    lang: z.enum(['en', 'hi', 'ta']).default('en'),
    useAi: z.boolean().default(true)
  })
  .strict();

export const askBodySchema = z
  .object({
    question: z
      .string({ required_error: 'Question is required.' })
      .min(2, 'Question must be at least 2 characters.')
      .max(300, 'Question must not exceed 300 characters.'),
    aqi: z.number({ required_error: 'AQI value is required.' }).min(0).max(1000),
    pm25: z.number().nullable().optional(),
    city: z.string().max(100).optional(),
    profile: householdProfileSchema.optional().default({}),
    lang: z.enum(['en', 'hi', 'ta']).default('en')
  })
  .strict();

/**
 * Higher-order middleware for Zod validation with standard AppError throwing.
 *
 * @param {'query'|'body'} source
 * @param {z.ZodSchema} schema
 */
export function validate(source, schema) {
  return (req, _res, next) => {
    const target = source === 'query' ? req.query : req.body;
    const result = schema.safeParse(target);

    if (!result.success) {
      const issue = result.error.issues[0];
      const message = issue ? `${issue.path.join('.')}: ${issue.message}` : 'Invalid input format.';
      return next(new AppError('BAD_INPUT', 400, message));
    }

    if (source === 'query') {
      req.query = result.data;
    } else {
      req.body = result.data;
    }

    next();
  };
}
