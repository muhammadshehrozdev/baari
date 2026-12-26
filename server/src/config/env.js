import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  VERCEL: z.string().optional(),
});

// Stops the server at startup with the names of the wrong settings. Values are never printed.
export function readEnv(source = process.env) {
  const result = schema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues
      .map(({ path, message }) => `  ${path[0]}: ${source[path[0]] ? message : 'is missing'}`)
      .join('\n');
    throw new Error(`Baari cannot start. Fix these environment variables:\n${problems}`);
  }
  const env = result.data;
  return {
    mongoUri: env.MONGODB_URI,
    port: env.PORT,
    production: env.NODE_ENV === 'production',
    // Vercel puts exactly one proxy in front of the app, and that proxy sets the visitor's address.
    trustProxy: env.VERCEL ? 1 : 0,
  };
}
