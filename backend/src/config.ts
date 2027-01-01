import { z } from 'zod';

// An empty value (TABLE_NAME=) means the same as not setting the variable.
const emptyToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optionalName = z.preprocess(emptyToUndefined, z.string().trim().optional());
const withDefault = (fallback: string) =>
  z.preprocess(emptyToUndefined, z.string().trim().default(fallback));

const envSchema = z.object({
  PORT: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(65535).default(8080)),
  AWS_REGION: withDefault('ap-south-1'),
  TABLE_NAME: optionalName,
  BUCKET_NAME: optionalName,
  APP_VERSION: withDefault('dev'),
  APP_ENV: withDefault('local'),
  LOG_LEVEL: z.preprocess(
    emptyToUndefined,
    z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  ),
});

export interface Config {
  port: number;
  awsRegion: string;
  tableName?: string;
  bucketName?: string;
  appVersion: string;
  appEnv: string;
  logLevel: string;
}

/** Reads and validates environment variables. Throws a readable error if any are invalid. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment variables:\n${problems.join('\n')}`);
  }
  const e = result.data;
  return {
    port: e.PORT,
    awsRegion: e.AWS_REGION,
    tableName: e.TABLE_NAME,
    bucketName: e.BUCKET_NAME,
    appVersion: e.APP_VERSION,
    appEnv: e.APP_ENV,
    logLevel: e.LOG_LEVEL,
  };
}
