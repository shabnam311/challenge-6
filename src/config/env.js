import { z } from 'zod';

/**
 * Validated environment configuration schema
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z
    .string()
    .default('3000')
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().int().min(1).max(65535)),
  HOST: z.string().default('0.0.0.0'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  GOOGLE_MAPS_API_KEY: z.string().optional(),
  RATE_LIMIT_DISABLED: z
    .string()
    .optional()
    .transform((v) => v === 'true')
});

/**
 * Parse and validate process.env
 * Throws a descriptive error if required environment variables are invalid
 */
export function getEnv(source = process.env) {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const errorDetails = JSON.stringify(result.error.format(), null, 2);
    throw new Error(`Invalid environment configuration:\n${errorDetails}`);
  }
  return result.data;
}

export const env = getEnv();
