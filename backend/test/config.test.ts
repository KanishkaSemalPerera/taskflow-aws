import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';
import { createLogger } from '../src/logger.js';
import { createRepository } from '../src/repositories/index.js';

describe('loadConfig', () => {
  it('uses defaults when nothing is set', () => {
    expect(loadConfig({})).toEqual({
      port: 8080,
      awsRegion: 'ap-south-1',
      tableName: undefined,
      bucketName: undefined,
      appVersion: 'dev',
      appEnv: 'local',
      logLevel: 'info',
    });
  });

  it('treats empty values as not set', () => {
    const config = loadConfig({ PORT: '', TABLE_NAME: '', BUCKET_NAME: ' ' });
    expect(config.port).toBe(8080);
    expect(config.tableName).toBeUndefined();
    expect(config.bucketName).toBeUndefined();
  });

  it('names every invalid variable in the error', () => {
    const load = () => loadConfig({ PORT: 'abc', LOG_LEVEL: 'loud' });
    expect(load).toThrow(/PORT/);
    expect(load).toThrow(/LOG_LEVEL/);
  });
});

describe('createRepository', () => {
  const logger = createLogger('silent');

  it('uses memory when TABLE_NAME is not set', () => {
    expect(createRepository(loadConfig({ BUCKET_NAME: 'b' }), logger).storage).toBe('memory');
  });

  it('uses DynamoDB when TABLE_NAME is set', () => {
    const config = loadConfig({ TABLE_NAME: 't', BUCKET_NAME: 'b' });
    expect(createRepository(config, logger).storage).toBe('dynamodb');
  });
});
