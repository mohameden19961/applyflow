import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z
    .string({ error: 'is required' })
    .regex(/^postgres(ql)?:\/\//, 'must be a postgresql:// URL'),
  JWT_SECRET: z.string({ error: 'is required' }).min(32, 'must be at least 32 characters'),
  PORT: z.coerce.number().int().positive().default(3001),
  /** Set by Vercel on every deployment. */
  VERCEL: z.string().optional(),
});

const result = envSchema.safeParse(process.env);
if (!result.success) {
  // Names the variables, never their values.
  const problems = result.error.issues.map((i) => `  ${i.path.join('.')} ${i.message}`);
  throw new Error(`Invalid environment variables:\n${problems.join('\n')}`);
}

export const env = result.data;
export const isProduction = env.NODE_ENV === 'production';
export const isVercel = Boolean(env.VERCEL);
